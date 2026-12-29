"""NeuroGenesis 02. Public, offline benchmark. Only dependency is PyTorch 2.5.1."""
import argparse, base64, hashlib, json, statistics, time, zlib
import torch
from torch import nn
import torch.nn.functional as F

EVAL_SEED = 8200001
STEPS = 800
BATCH = 192
SEEDS = (31, 71, 151)
DEVICE = 'cpu'
torch.set_num_threads(1)
torch.backends.cuda.matmul.allow_tf32 = False
torch.set_float32_matmul_precision('highest')


def clock():
    if DEVICE == 'cuda':
        torch.cuda.synchronize()
    return time.perf_counter()


def rand(n, a, g):
    return torch.rand(n, a, generator=g).argsort(1)


def worlds(n, a, seed, mode='missing'):
    """A world has a list of object pairs, a query and a private scoring function.
    All data generation is on the CPU. Identical stimuli across devices.
    """
    g = torch.Generator().manual_seed(seed)
    x, y = rand(n, a, g), rand(n, a, g)
    q = x[:, -1]
    count = a-1
    if mode == 'direct':
        q = x[:, 0]
    elif mode == 'ambiguous':
        count = a-2
    elif mode in ('many', 'collision'):
        # The first two objects have the same destination.
        y[:, 1] = y[:, 0]
        y[:, -1] = torch.randint(a, (n,), generator=g)
        if mode == 'many':
            q = x[:, 1]
    elif mode == 'mixed':
        exception = torch.rand(n, generator=g) < .10
        y[exception, -1] = y[exception, 0]
    elif mode == 'exception':
        # The hidden output violates the one-to-one relationship.
        y[:, -1] = y[:, 0]
    elif mode != 'missing':
        raise ValueError(mode)
    mapping = torch.zeros_like(x).scatter_(1, x, y)
    return tuple(v.to(DEVICE) for v in (x[:, :count], y[:, :count], q, mapping))


def hot(i, a):
    return (i[..., None] == torch.arange(a, device=i.device)).float()


def graph(x, y, a):
    return hot(x, a).transpose(-1, -2) @ hot(y, a)


def ring(delay, enabled=True):
    """Simulate one active 3-cell context assembly. Other rings stay at rest.
    All active assemblies share the same pulse phase. A gate pools the ring.
    """
    if delay < 0:
        raise ValueError('negative delay')
    if not enabled:
        return float(1.14 * .965 ** delay > .36)
    v = [0., 0., 0.]
    last = [1, 0, 0]
    for _ in range(delay):
        v = [0. if last[i] else .72*v[i] + 1.14*last[(i-1) % 3] for i in range(3)]
        last = [int(u >= 1.) for u in v]
        v = [0. if spike else u for spike, u in zip(last, v)]
    return float(sum(last) > 0)


class Memory:
    """One bounded pool of binding cells per world. No pair-specific wiring at birth."""
    def __init__(self, n, slots, actions, seed=13, grow=True, limit=None):
        self.n, self.slots, self.a, self.grow = n, slots, actions, grow
        self.limit = slots if limit is None else limit
        self.slot_seed = seed
        if not (0 < slots <= self.limit):
            raise ValueError('invalid slot budget')
        self.ctx = torch.full((n, slots), -1, device=DEVICE, dtype=torch.long)
        self.obj = self.ctx.clone()
        self.age = self.ctx.clone()
        self.w = torch.zeros(n, slots, actions, device=DEVICE)
        self.b = torch.arange(n, device=DEVICE)
        g = torch.Generator().manual_seed(seed)
        self.priority = rand(n*slots, actions, g).view(n, slots, actions).to(DEVICE)
        self.step = 0
        self.created = torch.zeros(n, device=DEVICE, dtype=torch.long)
        self.evicted = torch.zeros_like(self.created)

    def expand(self):
        # The batch grows together. Empty capacity has no sensory or motor links.
        extra = min(self.slots, self.limit-self.slots)
        for k in ('ctx', 'obj', 'age'):
            setattr(self,k,F.pad(getattr(self,k),(0,extra),value=-1))
        self.w = F.pad(self.w,(0,0,0,extra))
        g = torch.Generator().manual_seed(self.slot_seed+self.slots)
        order = rand(self.n*extra,self.a,g).view(self.n,extra,self.a).to(DEVICE)
        self.priority = torch.cat((self.priority,order),1)
        self.slots += extra

    def bind(self, c, obj, pulse):
        # Sparse event step from rest. Either projection alone is subthreshold.
        return (.58 * pulse * (self.ctx == c[:, None]) +
                .58 * (self.obj == obj[:, None])) >= 1.

    def choose(self, c, obj, pulse=1., explore=True):
        fire = self.bind(c, obj, pulse)
        old = fire.any(1)
        new = (~old) & bool(self.grow and pulse and explore)
        if explore and self.slots < self.limit and (new & (self.age >= 0).all(1)).any():
            self.expand()
        i = torch.where(old, fire.long().argmax(1), self.age.argmin(1))
        if explore:
            self.evicted += new & (self.age[self.b, i] >= 0)
            self.created += new
            for v, cue in ((self.ctx, c), (self.obj, obj)):
                v[self.b, i] = torch.where(new, cue, v[self.b, i])
            self.w[self.b, i] *= (~new[:, None])
            self.age[self.b, i] = torch.where(new | old, self.step, self.age[self.b, i])
            self.step += 1
        active = old | new
        drive = self.w[self.b, i]
        motor = (drive >= 1.) & active[:, None]
        # A disinhibitory pulse selects the first non-vetoed channel on exploration.
        use = (~motor.any(1)) & active & explore
        candidate = (self.priority[self.b, i] - 100*(drive < 0).long()).argmax(1)
        spiked = motor | (use[:, None] & (torch.arange(self.a, device=DEVICE) == candidate[:, None]))
        action = spiked.long().argmax(1)
        return torch.where(spiked.any(1), action, -1), (i, active, spiked)

    def reinforce(self, trace, reward, lag=3):
        # Delayed eligibility is nonzero only at the active cell and chosen channel.
        i, active, post = trace
        w = self.w[self.b, i]
        err = reward[:, None]
        eligible = (.93**lag) * active[:, None] * post
        # A contradicted link disinhibits the other motor channels.
        changed = (err < 0) & ((w >= 1.) & post).any(1, keepdim=True)
        w = torch.where(changed, w.clamp_min(0.), w)
        w = (w + 2.1*err*eligible).clamp_(-.65, 1.12)
        self.w[self.b, i] = w

    def train(self, cues, answers, rounds, delay=40):
        pulse = ring(delay)
        hits = []
        for _ in range(rounds):
            correct = torch.zeros(self.n, device=DEVICE)
            for k, pair in enumerate(cues.unbind(1)):
                c, obj = pair.unbind(1)
                act, trace = self.choose(c, obj, pulse)
                ok = act == answers[:, k]
                self.reinforce(trace, 2.*ok-1.)
                correct += ok
            hits.append(correct)
        return torch.stack(hits).sum(1) / (self.n*len(cues[0]))

    def read(self, cues, delay=40, loop=True):
        pulse = ring(delay, loop)
        c, obj = cues.unbind(-1)
        v = (.58*pulse*(self.ctx[:, None, :] == c[..., None]) +
             .58*(self.obj[:, None, :] == obj[..., None]))
        # Frozen replay. No slot allocation, timestamps, preference sampling or edits.
        z = ((v >= 1.).float() @ self.w) >= 1.
        return torch.where(z.any(-1), z.long().argmax(-1), -1)


def encode(x, y):
    """A random ordering of object pairs is independent of the action labels."""
    n, m = x.shape
    c = torch.arange(2*m, device=DEVICE).expand(n, -1)
    cues = torch.stack((c%2, c//2), -1)
    return cues, torch.stack((x, y), -1).flatten(1)


def acquire(x, y, a, slots=None, grow=True):
    cues, targets = encode(x, y)
    mem = Memory(len(x), slots or 2*x.shape[1], a, grow=grow)
    learning = mem.train(cues, targets, a)
    return mem, cues, targets, learning


def replay(actions, a):
    z = hot(actions.clamp_min(0), a) * (actions >= 0).unsqueeze(-1)
    return z[:, 0::2].transpose(1, 2) @ z[:, 1::2]


def features(links, q):
    """The same five currents are supplied to each candidate motor population."""
    a = links.shape[-1]
    row = links.gather(1, q[:, None, None].expand(-1, 1, a)).squeeze(1)
    dest = links.sum(1)
    pooled = torch.stack((row.sum(1), dest.sum(1), F.relu(dest-1).sum(1)), 1)
    return torch.cat((row[..., None], dest[..., None],
                      pooled[:, None, :].expand(-1, a, -1)/a), -1)


class Fire(torch.autograd.Function):
    @staticmethod
    def forward(ctx, x):
        ctx.save_for_backward(x)
        return (x >= 0).float()

    @staticmethod
    def backward(ctx, grad):
        x, = ctx.saved_tensors
        return grad / (1. + 4.*x.abs()).square()


class Local(nn.Module):
    def __init__(self, spiking=True):
        super().__init__()
        self.spiking = spiking
        self.pre = nn.Linear(5, 32)
        self.post = nn.Linear(32, 1)

    def forward(self, links, q):
        u = self.pre(features(links, q))
        if self.spiking:
            v, count = torch.zeros_like(u), torch.zeros_like(u)
            for _ in range(8):
                v = .8*v + u
                s = Fire.apply(v-1.)
                v = v - s.detach()
                count = count + s
            h = count / 8.
        else:
            h = F.silu(u)
        return self.post(h).squeeze(-1)


class Attention(nn.Module):
    """Transformer with a token for each source and a separate query token."""
    def __init__(self, a):
        super().__init__()
        self.src = nn.Parameter(torch.randn(1, a, 48)*.2)
        self.val = nn.Linear(a, 48)
        self.ask = nn.Linear(a, 48)
        self.layers = nn.ModuleList(nn.TransformerEncoderLayer(
            48, 4, 96, dropout=0., activation='gelu', batch_first=True, norm_first=True)
            for _ in range(2))
        self.head = nn.Sequential(nn.LayerNorm(48), nn.Linear(48, a))

    def forward(self, links, q):
        question = hot(q, links.shape[-1])
        seq = torch.cat((self.val(links) + self.src, self.ask(question)[:, None]), 1)
        for layer in self.layers:
            seq = layer(seq)
        return self.head(seq[:, -1])


def training_data(seed, steps, a=4):
    # Synthetic replay buffer. All policies see identical selected actions and rewards.
    n = steps*BATCH
    g = torch.Generator().manual_seed(410000+seed)
    x, y = rand(n, a, g), rand(n, a, g)
    mode = torch.randint(0, 10, (n,), generator=g)
    many = (mode == 3) | (mode == 4)
    y[many, 1] = y[many, 0]
    y[many, -1] = torch.randint(a, (int(many.sum()),), generator=g)
    # Occasional hidden exceptions prevent training toward false certainty.
    exception = (mode >= 6) & (torch.rand(n, generator=g) < .10)
    y[exception, -1] = y[exception, 0]
    idx = torch.where(mode < 4, torch.randint(a-1, (n,), generator=g), a-1)
    mask = torch.arange(a)[None] < (a-1-(mode==5).long())[:, None]
    # Some training objects cover every source, including corrected exceptions.
    mask[torch.rand(n, generator=g)<.12] = True
    links = (hot(x,a)*mask[...,None]).transpose(1,2) @ hot(y,a)
    action = torch.randint(a, (n,), generator=g)
    r = (action == y[torch.arange(n),idx]).float()
    q = x[torch.arange(n),idx]
    return [v.to(DEVICE).reshape(steps, BATCH, *v.shape[1:]) for v in (links, q, action, r)]


def fit(net, data, lr):
    opt = torch.optim.AdamW(net.parameters(), lr=lr, weight_decay=.002)
    history = []
    start = clock()
    for t, (links, q, act, success) in enumerate(zip(*data)):
        score = net(links, q).gather(1, act[:, None]).squeeze(1)
        loss = F.binary_cross_entropy_with_logits(score, success)
        opt.zero_grad(set_to_none=True)
        loss.backward()
        torch.nn.utils.clip_grad_norm_(net.parameters(), 1.)
        opt.step()
        if t % 100 == 0 or t == len(data[0])-1:
            history.append(loss.detach())
    elapsed = clock()-start
    net.eval()
    return dict(seconds=elapsed, loss=torch.stack(history).tolist(),
                parameters=sum(p.numel() for p in net.parameters()))


def dist(model, links, q):
    """Output mass, normalised per query. Unknown rows get a uniform fallback."""
    a = links.shape[-1]
    if isinstance(model, str):
        row = links.gather(1, q[:, None, None].expand(-1, 1, a))[:, 0]
        if model == 'solver':
            dest = links.sum(1)
            valid = (dest <= 1).all(1) & (row.sum(1) == 0)
            row = torch.where(valid[:, None], (dest == 0).float(), row)
        scores = row
    else:
        scores = model(links, q).sigmoid()
    total = scores.sum(1, keepdim=True)
    return torch.where(total > 0, scores / total.clamp_min(1e-12), torch.ones_like(scores)/a)


def stats(prob, truth):
    assert torch.isfinite(prob).all()
    conf, answer = prob.max(1)
    right = (answer == truth)
    selected = (conf >= .75)
    bits = ''.join(str(int(v)) for v in right.tolist())
    return dict(n=len(bits), correct=bits.count('1'), hits=hex(int(bits, 2))[2:],
                mean_conf=round(float(conf.mean()), 5), confident=int(selected.sum()),
                confident_wrong=int((selected & ~right).sum()))


@torch.no_grad()
def memory_tests(n, seed):
    x,y,_,_ = worlds(n,4,seed)
    x2,y2,_,_ = worlds(n,4,seed+1)
    out = {}
    for cap in (12, 8):
        mem,c,t,h = acquire(x,y,4,cap)
        if cap == 12:
            out['curve'] = h.tolist()
            for loop in (True, False):
                for delay in (4, 40, 128):
                    guess = mem.read(c, delay, loop)
                    out[f'delay_{delay}_{"loop" if loop else "decay"}'] = [
                        int((guess == t).sum()), int((guess == -1).sum()), t.numel()]
        d,u = encode(x2,y2)
        d[:,:,0] += 2
        mem.train(d,u,4)
        kept = (mem.read(c)==t)
        learned = (mem.read(d)==u)
        out[f'capacity_{cap}'] = dict(old=int(kept.sum()), new=int(learned.sum()),
              probes=t.numel(), created_per_world=float(mem.created.float().mean()),
              evicted_per_world=float(mem.evicted.float().mean()),
              occupied_per_world=float((mem.age>=0).float().sum(1).mean()))
        if cap == 12:
            changed = (u+1)%4
            out['reversal_curve'] = mem.train(d,changed,4).tolist()
            out['after_reversal'] = dict(old=int((mem.read(c)==t).sum()),
                    changed=int((mem.read(d)==changed).sum()),probes=t.numel())
    off,c,t,_ = acquire(x,y,4,grow=False)
    out['no_growth_silent'] = int((off.read(c)<0).sum())
    # Grow a single connected memory bank per stream and sample at powers of four.
    b = min(128,n)
    g = torch.Generator().manual_seed(seed+7)
    answers = torch.randint(4,(b,256),generator=g).to(DEVICE)
    codes = torch.arange(256,device=DEVICE)
    keys = torch.stack((codes%8,codes//8),-1).expand(b,-1,-1)
    mem = Memory(b,8,4,limit=256)
    out['growth'] = []
    start = clock()
    for i in range(0,256,8):
        mem.train(keys[:,i:i+8],answers[:,i:i+8],4)
        if i+8 in (8,16,64,256):
            sample = mem.read(keys[:,:i+8],128)
            out['growth'].append(dict(slots=mem.slots,active=int((mem.age>=0).sum())//b,
                evicted=int(mem.evicted.sum()),hits=int((sample==answers[:,:i+8]).sum()),
                total=sample.numel(),elapsed=clock()-start))
    return out


@torch.no_grad()
def make_tests(n, seed):
    sets = {}
    for a in (4, 6):
        modes = ['direct','missing','ambiguous','many','collision','exception','mixed']
        for i, mode in enumerate(modes):
            if a == 6 and mode not in ('direct','missing','mixed'):
                continue
            x,y,q,m = worlds(n,a,seed+100*a+i,mode)
            mem,c,t,_ = acquire(x,y,a)
            observed = mem.read(c,128)
            links = replay(observed,a)
            # Audit only. No scoring function enters the model input.
            assert torch.equal(links, graph(x,y,a))
            truth = m.gather(1, q[:, None])[:,0]
            sets[f'{mode}_{a}'] = (links,q,truth)
            if a == 4 and mode == 'missing':
                # Counterfactual worlds have identical visible demonstrations.
                sets['no_rule_4'] = (links.repeat_interleave(a,0), q.repeat_interleave(a),
                                     torch.arange(a, device=DEVICE).repeat(n))
                sets['no_replay_4'] = (torch.zeros_like(links),q,truth)
            if a == 4 and mode == 'exception':
                # Learn both sides of the exception from fresh reward using spare slots.
                mem,c,t,_ = acquire(x,y,a,slots=2*a)
                extra = torch.tensor([[0,a-1],[1,a-1]],device=DEVICE).expand(n,-1,-1)
                mem.train(extra,torch.stack((q,truth),1),a)
                sets['corrected_4'] = (replay(mem.read(torch.cat((c,extra),1)),a),q,truth)
    for noisy in (False, True):
        # Chain length is a fixed instruction. One bank per edge, independently mapped.
        x,y,q,m = worlds(n*8,4,seed+3000+int(noisy),'mixed' if noisy else 'missing')
        mem,c,t,_ = acquire(x,y,4)
        links = replay(mem.read(c,128),4).reshape(8,n,4,4)
        assert torch.equal(links.flatten(0,1), graph(x,y,4))
        sets['mixed_path' if noisy else 'path'] = links, q[:n], m.view(8,n,4)
    return sets


@torch.no_grad()
def evaluate(model, sets):
    results = {}
    for key, (links, q, truth) in sets.items():
        if isinstance(model, Attention) and links.shape[-1] != 4:
            continue
        if key.endswith('path'):
            predicted = actual = q
            for j in range(len(links)):
                p = dist(model,links[j],predicted)
                predicted = p.argmax(1)
                actual = truth[j].gather(1,actual[:,None])[:,0]
                if j+1 in (1,2,4,8):
                    # Only the final step's confidence is available for greedy execution.
                    results[f'{key}_{j+1}'] = stats(p,actual)
        else:
            results[key] = stats(dist(model,links,q),truth)
    assert results['no_rule_4']['correct']*4 == results['no_rule_4']['n']
    return results


@torch.no_grad()
def timing(model, case):
    links,q,_ = case
    for _ in range(4):
        dist(model, links, q)
    samples = []
    for _ in range(5):
        start = clock()
        for _ in range(20):
            dist(model, links, q)
        samples.append(1000*(clock()-start)/20)
    return statistics.median(samples)


def run(quick=False, dev=False):
    n = 64 if quick else 512
    seed = 6200003 if (dev or quick) else EVAL_SEED
    steps = 20 if quick else STEPS
    seeds = SEEDS[:1] if (quick or dev) else SEEDS
    result = dict(device=torch.cuda.get_device_name() if DEVICE=='cuda' else 'CPU',
                  torch=str(torch.__version__),cuda=torch.version.cuda,n=n,seed=seed,
                  steps=steps,batch=BATCH,policies={})
    print('NGDATA '+json.dumps({'device':result['device'],'n':n,'steps':steps}),flush=True)
    result['memory'] = memory_tests(n, seed)
    start = clock()
    cases = make_tests(n,seed)
    result['build_seconds'] = clock()-start
    result['parity'] = {'match':True,'meaning':'all replayed test associations matched observed training pairs before querying'}
    for name in ('lookup','solver'):
        result['policies'][name] = dict(tests=evaluate(name, cases),
                batch_ms=timing(name,cases['missing_4']),parameters=0)
    for s in seeds:
        data = training_data(s,steps)
        for k in ('spike','mlp','transformer'):
            torch.manual_seed(s)
            model = (Attention(4) if k == 'transformer' else Local(k=='spike')).to(DEVICE)
            if k == 'spike' and s == SEEDS[0]:
                result['policies']['untrained'] = dict(tests=evaluate(model,cases))
            record = fit(model,data,.002 if k=='transformer' else .018)
            record['tests'] = evaluate(model,cases)
            record['batch_ms'] = timing(model,cases['missing_4'])
            result['policies'][k+'_'+str(s)] = record
            if k == 'spike' and s == SEEDS[0]:
                result['state'] = {k:v.tolist() for k,v in model.state_dict().items()}
                # Export a small independent replay check for the interactive demo.
                links, q, _ = cases['missing_4']
                result['phone_check'] = dict(links=links[:4].tolist(),q=q[:4].tolist(),
                                             probs=dist(model,links[:4],q[:4]).detach().tolist())
            print('NGDATA '+json.dumps({'trained':k,'seed':s,'sec':round(record['seconds'],3)}),flush=True)
    result['peak_tensor_bytes'] = torch.cuda.max_memory_allocated() if DEVICE=='cuda' else None
    return result


def emit(result):
    raw = json.dumps(result,separators=(',',':'),allow_nan=False).encode()
    encoded = base64.b64encode(zlib.compress(raw,9)).decode()
    for pos in range(0,len(encoded),300):
        print('NGDATA '+json.dumps({'pos':pos,'payload':encoded[pos:pos+300]}),flush=True)
    print('NGDATA '+json.dumps({'digest':hashlib.sha256(raw).hexdigest()}),flush=True)
    print('NGCOMPLETE',flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--cpu',action='store_true')
    parser.add_argument('--quick',action='store_true',help='small development smoke test')
    parser.add_argument('--dev',action='store_true',help='one training seed on development worlds')
    parser.add_argument('--save')
    opt = parser.parse_args()
    DEVICE = 'cpu' if opt.cpu else 'cuda'
    if DEVICE == 'cuda':
        assert torch.cuda.is_available(), 'CUDA device required unless --cpu is specified'
    result = run(opt.quick,opt.dev)
    if opt.save:
        with open(opt.save,'w') as f:
            json.dump(result,f,indent=2)
    emit(result)
