"""Recompute the aggregate table and paired comparisons from a result JSON."""
import sys
import json
from pathlib import Path
from math import comb

data=json.loads(Path(sys.argv[1] if len(sys.argv)>1 else 'gpu-results.json').read_text())
print(data['machine'])
assert data['parity']['match']
columns=list(data['spike'])
print('Scores by test condition (correct/total)')
print('model',*columns,sep='\t')
for k,v in data.items():
    if not isinstance(v,dict) or 'original_seen' not in v: continue
    for hit,obs,values in v.values():
        assert sum(values)==hit and 0<=hit<=obs
    print(k,*[f'{v[c][0]}/{v[c][1]}' for c in columns],sep='\t')
print('Paired comparison on 96 stress worlds. Each has one holdout.')
a=data['weights_relay']['stress_held'][2]
for name in ['spike','table_relay','transformer_0','transformer_15','transformer_0_relay','transformer_15_relay']:
    b=data[name]['stress_held'][2]
    assert len(a)==len(b)==96
    wins=sum(i>j for i,j in zip(a,b))
    losses=sum(i<j for i,j in zip(a,b))
    n=wins+losses
    p=min(1.,2.*sum(comb(n,k) for k in range(min(wins,losses)+1))/2**n)
    print(f'vs {name}: {wins} wins, {losses} losses, {96-n} ties, unadjusted exact McNemar p={p:.5g}')
