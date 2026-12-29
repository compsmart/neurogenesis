"""Follow-up test after the main run. Compile a frozen readout for repeated queries."""
import argparse, json, statistics, time
from pathlib import Path
import torch
import torch.nn.functional as F
import experiment as lab


@torch.no_grad()
def compile_rates(net, a):
    """Enumerate local integer current combinations. The answer labels are never inputs."""
    if not net.spiking or not 2 <= a <= 32:
        raise ValueError('requires the spiking readout and 2 to 32 channels')
    d = a+1
    idx = torch.arange(4*d**3,device=lab.DEVICE)
    x = torch.stack((idx//(2*d**3), (idx//(d*d))%d, (idx//(d**3))%2,
                     (idx//d)%d, idx%d),1).float()
    x[:,2:] /= a
    u = net.pre(x)
    v = torch.zeros_like(u)
    count = torch.zeros_like(u)
    for _ in range(8):
        v = .8*v + u
        fire = (v>=1.).float()
        count += fire
        v -= fire
    return net.post(count/8.).squeeze(1).sigmoid()


def checked(links,q,a):
    if (links.shape!=(q.numel(),a,a) or q.ndim!=1 or q.dtype!=torch.long or
            not ((links==0)|(links==1)).all() or (links.sum(2)>1).any() or
            (q<0).any() or (q>=a).any()):
        raise ValueError('expected binary links, at most one destination per input, and valid queries')


def _compiled(rates, links, q):
    """Fast path on an already validated stream of partial functions."""
    a = links.shape[-1]
    d = a+1
    row = links.gather(1,q[:,None,None].expand(-1,1,a))[:,0]
    dest = links.sum(1)
    total = dest.sum(1,keepdim=True)
    overlap = F.relu(dest-1).sum(1,keepdim=True)
    base = row.sum(1,keepdim=True)*d**3 + total*d + overlap
    addresses = row*(2*d**3) + dest*(d*d) + base
    scores = rates[addresses.long()]
    return scores/scores.sum(1,keepdim=True).clamp_min(1e-12)


class Frozen:
    def __init__(self, net, a):
        self.a = a
        self.rates = compile_rates(net,a)

    def __call__(self,links,q):
        checked(links,q,self.a)
        return _compiled(self.rates,links,q)


def timed(fn, repeats):
    for _ in range(3):
        fn()
    values=[]
    for _ in range(5):
        start=lab.clock()
        for _ in range(repeats):
            fn()
        values.append(1000*(lab.clock()-start)/repeats)
    return statistics.median(values)


@torch.no_grad()
def run(state):
    net=lab.Local().to(lab.DEVICE)
    net.load_state_dict({k:torch.tensor(v) for k,v in state.items()})
    net.eval()
    out=dict(device=torch.cuda.get_device_name() if lab.DEVICE=='cuda' else 'CPU',
             torch=str(torch.__version__),seed=9300201,rows=[])
    success=True
    for a,n in [(4,512),(4,8192),(6,512),(8,512),(16,512),(32,512)]:
        row=dict(a=a,n=n)
        # New worlds. All timings operate on prebuilt association matrices.
        samples={}
        for i,kind in enumerate(('missing','direct','mixed','many','ambiguous','collision')):
            x,y,q,m=lab.worlds(n,a,out['seed']+100*a+i,kind)
            links=lab.graph(x,y,a)
            samples[kind]=(links,q,m.gather(1,q[:,None])[:,0])
        frozen=Frozen(net,a)
        row['bytes']=frozen.rates.numel()*frozen.rates.element_size()
        row['compile_ms']=timed(lambda:compile_rates(net,a),2)
        err=0.
        disagree=0
        correct={}
        for kind,(links,q,truth) in samples.items():
            direct=lab.dist(net,links,q)
            cached=frozen(links,q)
            err=max(err,float((direct-cached).abs().max()))
            disagree+=int((direct.argmax(1)!=cached.argmax(1)).sum())
            correct[kind]=int((direct.argmax(1)==truth).sum())
        success &= disagree==0 and err<1e-5
        row.update(correct=correct,max_error=err,decisions_changed=disagree,comparisons=n*len(samples))
        links,q,_=samples['missing']
        fns=dict(spike=lambda:lab.dist(net,links,q),
                 compiled=lambda:_compiled(frozen.rates,links,q),
                 validated=lambda:frozen(links,q),
                 solver=lambda:lab.dist('solver',links,q))
        row['ms']={k:timed(fn,10 if n==512 else 4) for k,fn in fns.items()}
        out['rows'].append(row)
        print('NGDATA '+json.dumps({'actions':a,'batch':n,'changes':disagree}),flush=True)
    out['parity']={'match':success}
    return out


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--cpu',action='store_true')
    parser.add_argument('--save')
    opt=parser.parse_args()
    lab.DEVICE='cpu' if opt.cpu else 'cuda'
    state=json.loads(Path(__file__).with_name('gpu.json').read_text())['state']
    result=run(state)
    if opt.save:
        Path(opt.save).write_text(json.dumps(result,indent=2))
    lab.emit(result)
