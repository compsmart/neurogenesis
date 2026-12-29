"""Small spiking language heads. Run with Python 3.10+ and PyTorch 2.5.1."""
import itertools, json, base64, array, sys
from pathlib import Path
import torch
from torch import nn
from torch.nn import functional as F
torch.set_num_threads(1)
torch.manual_seed(1773)
folder = Path(__file__).parent
families = ['be', 'place', 'home', 'action', 'can', 'age', 'named', 'on','under','behind','near','next to','from','born']
kinds = ['type', 'place', 'home', 'action', 'trait', 'can', 'specific']


class Spike(torch.autograd.Function):
    @staticmethod
    def forward(ctx, z):
        ctx.save_for_backward(z)
        return (z >= 0).float()

    @staticmethod
    def backward(ctx, delta):
        z, = ctx.saved_tensors
        return delta / (1 + 3*z.abs()).square()


class Population(nn.Module):
    def __init__(self, feature_count, hidden, outputs):
        super().__init__()
        self.currents = nn.Linear(feature_count, hidden)
        self.readout = nn.Linear(hidden, outputs)

    def forward(self, x):
        u = self.currents(x)
        v = torch.zeros_like(u)
        count = torch.zeros_like(v)
        for _ in range(8):
            v = .8*v + u
            s = Spike.apply(v-1.)
            v = v-s.detach()
            count = count+s
        return self.readout(count/8.)


def encode(tensor):
    a = array.array('f',tensor.detach().flatten().tolist())
    if sys.byteorder!='little':
        a.byteswap()
    return base64.b64encode(a.tobytes()).decode()


def train(rows, labels, hidden, seed):
    torch.manual_seed(seed)
    vocabulary = sorted(set(k for features,_ in rows for k in features))
    x = torch.tensor([[features.get(k,0) for k in vocabulary] for features,_ in rows],dtype=torch.float32)
    y = torch.tensor([labels.index(label) for _,label in rows])
    counts = torch.bincount(y).float()
    weights = (len(y)/counts.clamp_min(1)).sqrt()
    model = Population(len(vocabulary), hidden, len(labels))
    opt = torch.optim.AdamW(model.parameters(),lr=.019,weight_decay=.0005)
    for t in range(1500):
        p = model(x)
        loss = F.cross_entropy(p,y,weight=weights)
        opt.zero_grad()
        loss.backward()
        torch.nn.utils.clip_grad_norm_(model.parameters(),1.)
        opt.step()
        if t % 40 == 39:
            with torch.no_grad():
                logits = model(x)
                errors = int((logits.argmax(1)!=y).sum())
                confidence = float(logits.softmax(1).amax(1).amin())
            if not errors and confidence>.91:
                break
    print(len(rows),'lessons', len(vocabulary),'features',len(labels),'outputs',t+1,'updates',errors,'errors',flush=True)
    if errors:
        raise RuntimeError('training did not converge')
    return dict(features=vocabulary,labels=labels,width=hidden,lessons=len(rows),updates=t+1,
                weights=[encode(p) for p in model.parameters()],
                parameters=sum(p.numel() for p in model.parameters()))


def outputs():
    # Teacher grammar for offline training only. Actual names, verb phrases and
    # objects are open vocabulary pointers copied from replayed evidence.
    rows=[]
    for f,person,positive in itertools.product(families,('one','many','self'),(True,False)):
        be={'one':'is','many':'are','self':'am'}[person]
        do='does' if person=='one' else 'do'
        neg=[] if positive else ['not']
        if f in ('on','under','behind','near','next to','from'):
            words=['S',be]+neg+f.split()+['O']
        elif f=='born':
            words=['S','were' if person=='many' else 'was']+neg+['born','in','O']
        elif f in ('be','place','age','named'):
            words=['S',be]+neg+{'place':['in'],'be':[],'age':[],'named':['called']}[f]+['O']
        elif f=='can':
            words=['S','can' if positive else 'cannot','O']
        elif f in ('home','action'):
            base='live' if f=='home' else 'V'
            fin='lives' if f=='home' else 'Vs'
            verb=([fin if person=='one' else base] if positive else [do,'not',base])
            words=['S']+verb+(['in'] if f=='home' else [])+['O']
        if f=='age':words+=['years','old']
        prev='BOS'
        for pos,target in enumerate(words+['EOS']):
            feat=['form:'+f,'person:'+person,'pol:'+('yes' if positive else 'no'),
                  'last:'+prev,'at:'+str(pos)]
            rows.append((dict.fromkeys(feat,1),target))
            prev=target
    return rows


def path_rows():
    # Annotate short paths in a toy world. Longer chains are held out.
    # An output is either a valid conclusion category or a rejected path.
    rows=[]
    for depth in (1,2):
        for prefix in itertools.product(kinds,repeat=depth):
            for last in kinds:
                first=prefix[0]
                feat={'start:'+first:1, 'end:'+last:1}
                for middle in prefix[1:]:
                    feat['via:'+middle]=1
                verdict='reject'
                if all(k=='type' for k in prefix) and last in ('type','action','trait','can'):
                    verdict='inherit'
                if first in ('place','home') and all(k=='place' for k in prefix[1:]) and last=='place':
                    verdict='locate'
                rows.append((feat,verdict))
    return rows


if __name__=='__main__':
    rows=outputs()
    decoder=train(rows,sorted(set(t for _,t in rows)),96,1773)
    path=train(path_rows(),['reject','inherit','locate'],48,1774)
    data={'format':1,'decoder':decoder,'path':path}
    (folder/'weights.json').write_text(json.dumps(data,separators=(',',':'))+'\n')
