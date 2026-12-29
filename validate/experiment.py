"""NeuroGenesis transfer experiment. Python 3.10+ and PyTorch 2.5.1."""
import base64
import zlib
import hashlib
import itertools
import json
import random
import time
import sys
import torch as T
from torch import nn
from torch.nn import functional as F

CPU = '--cpu' in sys.argv
device = 'cpu' if CPU else 'cuda'
if not CPU:
    assert T.cuda.is_available(), 'CUDA required. Use --cpu explicitly for a reference run.'
T.set_num_threads(1)
T.manual_seed(93194)
T.backends.cuda.matmul.allow_tf32 = False
T.set_float32_matmul_precision('highest')
D = T.float64
JS = 'e3484fef52e4d8d151181432b73ce032a0d0a81e089788c0d0c727f9da7cb5ba'
result = {}

def report(k,v):
    result[k]=v
    if k=='machine': print('NGDATA '+json.dumps({k:v}),flush=True)

def clock():
    if not CPU: T.cuda.synchronize()
    return time.perf_counter()

def arr(x,dtype=None):
    return T.tensor(x,dtype=dtype,device=device)

def zeros(*shape):
    return T.zeros(*shape,dtype=D,device=device)

class RNG:
    # Same 32-bit stream as brain.js
    def __init__(self,x): self.x=x
    def next(self):
        self.x=(1664525*self.x+1013904223)&0xffffffff
        return self.x/4294967296
    def draw(self,n): return int(self.next()*n)
    def motor(self,explore):
        drive=self.draw(3) if self.next()<explore else -1
        for _ in range(36): self.next() # six zero-dropout pulses of six cells
        return drive,self.next()

def suite():
    # One row per independent policy. Rotations share initialization within seed.
    cases=[]
    for seed in range(101,111):
        w=RNG(seed)
        y=[]
        for _ in range(4):
            a=w.draw(3)
            y.extend([a,(a+1+w.draw(2))%3])
        obs=[(2*w.draw(4)+w.draw(2),w.draw(3)) for _ in range(384)]
        cases.append((seed,y,[],obs))
    for n in range(8):
        s=5141+7919*n
        g=RNG(s+493)
        base=[g.draw(3) for _ in range(4)]
        r=RNG(s+182)
        obs=[([0,1,2,3,4,7][r.draw(6)],r.draw(3)) for _ in range(128)]
        for rot in range(3):
            y=[(a+rot+c*(1+n%2))%3 for a in base for c in range(2)]
            cases.append((s,y,[5,6],obs))
    # Every permutation of the three actions, with each possible held-out pair.
    for p,perm in enumerate(itertools.permutations(range(3))):
        for h in range(8):
            s=426001+p*8009+h*977
            g=random.Random(s)
            base=[0,1,2]
            g.shuffle(base)
            base.insert(h//2,g.randrange(3))
            y=[a for b in base for a in (b,perm[b])]
            obs=[(g.choice([j for j in range(8) if j!=h]),g.randrange(3)) for _ in range(128)]
            cases.append((s,y,[h],obs))
    # Negative controls. Three different hidden answers for identical visible evidence.
    for i in range(16):
        seed=775573+i*271
        g=random.Random(seed)
        h=i%8
        obs=[(g.choice([j for j in range(8) if j!=h]),g.randrange(3)) for _ in range(128)]
        labels=[g.randrange(3) for _ in range(8)]
        for a in range(3):
            y=labels[:]
            y[h]=a
            cases.append((seed,y,[h],obs))
    # Fresh stress set: no requirement that all action links appear in training.
    for i in range(96):
        s=913739+7919*i
        g=random.Random(s)
        perm=list(range(3))
        g.shuffle(perm)
        h=g.randrange(8)
        base=[g.randrange(3) for _ in range(4)]
        y=[a for b in base for a in (b,perm[b])]
        obs=[(g.choice([j for j in range(8) if j!=h]),g.randrange(3)) for _ in range(128)]
        cases.append((s,y,[h],obs))
    for _,_,missing,obs in cases:
        assert set(k for k,_ in obs)==set(range(8))-set(missing)
    return cases

cases=suite()
N=len(cases)
seeds=[c[0] for c in cases]
targets=arr([c[1] for c in cases])
hidden=arr([[k in c[2] for k in range(8)] for c in cases])
stream=arr([c[3][:128] for c in cases]).transpose(0,1)
later=arr([c[3][128:] for c in cases[:10]]).transpose(0,1)
idx=T.arange(N,device=device)
motor=T.arange(3,device=device)

def init():
    weights=[]; textures=[]; rand=[]; test=[]
    for seed in seeds:
        r=RNG(seed+7919)
        w=[]; tex=[]
        for _ in range(64):
            tex.append(r.draw(12)//3)
            w.append([.095+.045*r.next() for _ in range(30)])
        weights.append(w); textures.append(tex)
        rand.append([r.motor(.14) for _ in range(384)])
        q=RNG(seed+43073)
        test.append([q.motor(0)[1] for _ in range(24)])
    return arr(weights,D),arr(textures),arr(rand,D).transpose(0,1),arr(test,D)

W,bg,variates,tie=init()
group=T.arange(64,device=device)//8
pool=T.arange(30,device=device)//10

def choose(votes,u):
    best=votes==votes.amax(-1,keepdim=True)
    target=(best.sum(-1)*u).long()
    return ((best.cumsum(-1)>target[:,None])&best).long().argmax(-1)

def decide(w,texture_map,obs,drive,draw,learning=True,delay=4):
    # Sensory LIF cells spike only on their injected ticks. Their outgoing
    # effects can be scheduled directly, preserving the one-tick delay.
    size=len(obs)
    cue=obs[:,0:1]
    ctx=((cue%2)==(group%2)).to(D)*1.14
    symbol=((cue//2)==(group//2)).to(D)*.96
    texture=(obs[:,1:2]==texture_map).to(D)*.06
    stimulate=(drive[:,None]==pool).to(D)*1.3
    v=zeros(size,102)
    prev=zeros(size,102)
    older=zeros(size,64)
    adapt=zeros(size,102)
    trace=zeros(size,64)
    votes=zeros(size,3)
    eligibility=T.zeros_like(w) if learning else None
    for t in range(delay+22+(3 if learning else 0)):
        pre=prev[:,:64]
        trace=ctx if t==1 else trace*.965
        bind=older.view(size,8,8).roll(1,2).reshape(size,64)*.09-prev[:,64:72][:,group]*.24
        if delay+2<=t<delay+20 and (t-delay)%3==2:
            bind=bind+texture+symbol*T.where(trace>.36,1.4*symbol.new_ones(()),.08)
        inh=pre.view(size,8,8).sum(-1)*.21
        mot=T.bmm(pre.unsqueeze(1),w).squeeze(1)
        if delay+1<=t<delay+22: mot=mot+stimulate
        adapt=adapt*.88
        v=(v*.72+T.cat((bind,inh,mot),dim=1)).clamp_(-2,5)
        sp=(v>=1+adapt)&(prev==0)
        v.masked_fill_(sp|(prev>0),0)
        older=pre
        prev=sp.to(D)
        adapt+=.07*prev
        out=prev[:,72:]
        if t<delay+22: votes+=out.view(size,3,10).sum(2)
        if learning:
            eligibility.mul_(.93).add_(pre.unsqueeze(2)*out.unsqueeze(1))
    return choose(votes,draw),votes,eligibility

def probe(w,tex,ties,texture=3,delay=4,repeats=1):
    b=len(w)
    k=T.arange(8*repeats,device=device).repeat(b)%8
    obs=T.stack([k,T.full_like(k,texture)],1)
    args=[a.repeat_interleave(8*repeats,0) for a in (w,tex)]
    act,votes,_=decide(*args,obs,-1-T.zeros_like(k),ties[:,:8*repeats].reshape(-1),False,delay)
    return act.view(b,-1),votes.view(b,-1,3)

def metrics(name,actions,truth=targets):
    ok=actions==truth
    seen=~hidden
    parts={}
    for tag,i,j in [('original',0,10),('audit',10,34),('permutation',34,82),('no_rule',82,130),('stress',130,N)]:
        for split,mask in [('seen',seen),('held',hidden)]:
            flags=mask[i:j]
            if flags.any():
                rows=(ok[i:j]&flags).sum(1).tolist()
                parts[tag+'_'+split]=[sum(rows),int(flags.sum()),rows]
    report(name,parts)

def relay(count,ties,original,shuffle=False):
    # Extra readout only. Rewarded co-activation leaves an action trace at
    # each input group. Replay pairs the two contexts for each shape.
    # No labels, known permutation, algebraic rule or hidden mask is read.
    fired=(count>0).to(D)
    left,right=fired[:,0::2],fired[:,1::2]
    link=left.transpose(1,2)@right
    if shuffle: link=link.roll(1,1)
    support=T.stack([right@link.transpose(1,2),left@link],2).reshape(-1,8,3)
    inferred=choose(support.flatten(0,1),ties[:,:8].reshape(-1)).view(-1,8)
    use=(fired.sum(-1)==0)&(support.sum(-1)>0)
    return T.where(use,inferred,original),use

@T.no_grad()
def spike():
    w=W.clone()
    start,_=probe(w,bg,tie)
    metrics('initial',start)
    def train(w,obs,randoms,truth):
        b=len(w)
        pred=zeros(b)
        evidence=zeros(b,8,3)
        trace=[]
        start=clock()
        for x,z in zip(obs,randoms):
            action,votes,e=decide(w,bg[:b],x,z[:,0],z[:,1])
            k=x[:,0]
            reward=2.*(truth[idx[:b],k]==action).to(D)-1.
            err=reward-pred
            pred.add_(err*.04)
            w.add_(.024*err[:,None,None]*e*(pool==action[:,None]).unsqueeze(1)).clamp_(.072,.32)
            evidence[idx[:b],k,action]+=(reward>0).to(D)
            trace.append(T.cat([k[:,None]//2,k[:,None]%2,x[:,1:],action[:,None],votes.long()],1))
        elapsed=clock()-start
        return evidence,T.stack(trace),elapsed
    evidence,trace,elapsed=train(w,stream,variates[:128],targets)
    check=trace[:,:10].reshape(-1,7).tolist()
    digest=hashlib.sha256(json.dumps(check,separators=(',',':')).encode()).hexdigest()
    report('parity',{'sha256':digest,'match':digest==JS,'seconds':elapsed,'instances':N})
    assert JS==digest
    pred,votes=probe(w,bg,tie)
    metrics('spike',pred)
    metrics('spike_familiar_texture',probe(w,bg,tie,0)[0])
    out,use=relay(evidence,tie,pred)
    report('relay_uses',[int((hidden[i:j]&use[i:j]).sum()) for i,j in [(10,34),(34,82),(82,130),(130,N)]])
    metrics('relay',out)
    metrics('shuffled_relay',relay(evidence,tie,pred,True)[0])
    # Replay using only plastic projections. A group with some potentiation
    # supplies its winning motor pool. No outcome trace or missing-pair labels.
    delta=(w-W).view(N,8,8,3,10).clamp_min(0).sum((2,4))
    source=F.one_hot(delta.argmax(-1),3)*(delta.amax(-1,keepdim=True)>0)
    metrics('weights_relay',relay(source,tie,pred)[0])
    metrics('weights_wrong_link',relay(source,tie,pred,True)[0])
    out,votes=probe(w[:10],bg[:10],tie[:10],delay=40,repeats=3)
    report('delayed_silent',int((votes.sum(-1)==0).sum()))
    train(w[:10],later,variates[128:,:10],(targets[:10]+1)%3)
    out,_=probe(w[:10],bg[:10],tie[:10],repeats=3)
    report('shift_240',int((out==((targets[:10]+1)%3).repeat(1,3)).sum()))

class TinyTransformer(nn.Module):
    """N independent one-block pre-LN Transformers batched along axis zero."""
    def __init__(self,width=12):
        super().__init__()
        first=arr([seeds.index(seed) for seed in seeds])
        def param(i,j):
            # Match initialisation across rotated labels / negative control copies.
            x=T.randn(N,i,j,device='cpu')/i**.5
            return nn.Parameter(x.to(device)[first])
        self.token=param(11,width)
        self.qkv=param(width,3*width)
        self.merge=param(width,width)
        self.up=param(width,width*2)
        self.down=param(width*2,width)
        self.read=param(width,3)
        self.d=width
    def forward(self,x):
        # Context, shape, background and readout tokens use disjoint ID ranges.
        a,b=x.unbind(-1)
        seq=T.stack([a%2,2+a//2,b+6,T.full_like(b,10)],-1)
        z=self.token[idx[:,None,None],seq]
        norm=lambda x:F.layer_norm(x,(self.d,))
        project=lambda x,m:T.bmm(x.flatten(1,2),m).view(*x.shape[:-1],-1)
        q,k,v=project(norm(z),self.qkv).chunk(3,-1)
        scores=((q@k.transpose(-1,-2))*(self.d**-.5)).softmax(-1)
        z=z+project(scores@v,self.merge)
        z=z+project(F.gelu(project(norm(z),self.up)),self.down)
        return T.bmm(norm(z[:,:,3]),self.read)

def transformer(replay):
    T.manual_seed(93194)
    net=TinyTransformer()
    opt=T.optim.Adam(net.parameters(),lr=.01)
    store=[]
    evidence=zeros(N,8,3)

    start=clock()
    for t,x in enumerate(stream):
        # The model sees its own chosen-action reward only. Random exploration
        # and cue streams use the same draws as the circuit.
        z=variates[t]
        count=min(len(store),replay)
        previous=random.Random(741+t).sample(range(t),count)
        batch=T.stack([x]+[stream[j] for j in previous],1)
        values=net(batch)
        with T.no_grad():
            a=T.where(z[:,0]>=0,z[:,0].long(),choose(values[:,0],z[:,1]))
            r=2*(targets[idx,x[:,0]]==a).float()-1
            evidence[idx,x[:,0],a]+=(r>0).to(D)

        store.append((a,r))
        actions,returns=[T.stack(v,1) for v in zip(*(store[j] for j in [t]+previous))]
        pred=values.gather(-1,actions.unsqueeze(-1)).squeeze(-1)
        loss=(pred-returns).square().mean(1).sum()
        opt.zero_grad(set_to_none=True)
        loss.backward()
        opt.step()
    elapsed=clock()-start
    tag='transformer_'+str(replay)
    report(tag+'_cost',[elapsed,sum(p.numel() for p in net.parameters())//N])
    with T.no_grad():
        for texture in (3,0):
            ids=T.arange(8,device=device).expand(N,-1)
            q=net(T.stack([ids,T.full_like(ids,texture)],-1))
            assert T.isfinite(q).all()
            action=q.argmax(-1)
            if texture==3:
                metrics(tag,action)
                metrics(tag+'_relay',relay(evidence,tie,action)[0])
            else: metrics(tag+'_familiar_texture',action)

def table():
    # Keep successful actions. Reject a wrong choice and try the next.
    memory=T.zeros(N,8,dtype=T.long,device=device)
    evidence=zeros(N,8,3)
    t0=clock()
    for x in stream:
        k=x[:,0]
        a=memory[idx,k]
        hit=targets[idx,k]==a
        evidence[idx,k,a]+=hit.to(D)
        memory[idx,k]=(a+(~hit).long())%3
    report('table_seconds',clock()-t0)
    metrics('table',memory)
    metrics('table_relay',relay(evidence,tie,memory)[0])

if __name__=='__main__':
    report('machine',dict(device='CPU' if CPU else T.cuda.get_device_name(),torch=T.__version__,
                          cuda=T.version.cuda,policy_count=N))
    timings=[]
    repeats=4 if '--repeat' in sys.argv else 1
    for i in range(repeats):
        spike()
        table()
        transformer(0)
        transformer(15)
        timings.append([result['parity']['seconds'],result['table_seconds'],
                        result['transformer_0_cost'][0],result['transformer_15_cost'][0]])
        # Replicate a whole run including seeding. Never silently average different results.
        scores={k:v for k,v in result.items() if isinstance(v,dict) and 'original_seen' in v}
        if i==0: first=scores
        print('NGDATA '+json.dumps({'iteration':i,'same_scores':scores==first,'seconds':timings[-1]}),flush=True)
        if i!=0 and scores!=first: result['alternate_'+str(i)]=scores
    report('train_seconds',timings)
    for v in result.values():
        if isinstance(v,dict) and 'no_rule_held' in v:
            assert v['no_rule_held'][0]==16, 'Uninformative-control imbalance'
    report('peak_bytes',0 if CPU else T.cuda.max_memory_allocated())
    if '--save' in sys.argv:
        with open('local-results.json','w') as f: json.dump(result,f,indent=2)
    raw=json.dumps(result,separators=(',',':'),allow_nan=False).encode()
    encoded=base64.b64encode(zlib.compress(raw,9)).decode()
    for pos in range(0,len(encoded),300):
        print('NGDATA '+json.dumps({'pos':pos,'payload':encoded[pos:pos+300]}),flush=True)
    print('NGDATA '+json.dumps({'digest':hashlib.sha256(raw).hexdigest()}),flush=True)
    print('NGCOMPLETE',flush=True)
