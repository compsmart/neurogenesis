"""Standard-library integrity and score checks. Use Python 3.10+ without -O."""
import base64, hashlib, json, statistics, zlib
from pathlib import Path
import bundle

root=Path(__file__).parent
read=lambda s:(root/s).read_text(encoding='utf-8')
load=lambda s:json.loads(read(s))
digest=lambda b:hashlib.sha256(b).hexdigest()


def recover(stem, expected):
    packed=''
    rows=[json.loads(line.removeprefix('NGDATA ')) for line in read(stem+'.log').splitlines()]
    for r in rows:
        if 'payload' in r:
            assert len(packed)==r['pos']
            packed+=r['payload']
    data=zlib.decompress(base64.b64decode(packed,validate=True))
    assert digest(data)==rows[-1]['digest']==expected
    result=json.loads(data)
    assert result==load(stem+'.json') and result['parity']['match']
    return result


assert digest(read('experiment.py').encode())=='47df1e1c52ad5330b237250217b0ecacfad5239b5be6e93b9e69d51447e35f46'
assert digest(read('PLAN.md').encode())=='c28ff020770e6476407afcbac6e53188dbc088894b7fcb023c9bbe632c0a1329'
assert digest(bundle.source().encode())=='b4353429b3add7b6d68a1441ece211cb3aebd7ca379bd00b2514f523dd1aa1ca'
gpu=recover('gpu','a1e6f3638f2e9a46677b50f884573bdd2fe76aeeedfde9c248ad03a6ae4bc5de')
speed=recover('frozen-gpu','25189cb96811de73eafec59f847a0421b900546b5c0946b643ded71ec7a6b16d')
cpu=load('cpu.json')
assert gpu['seed']==cpu['seed']==8200001
assert gpu['n']==512 and gpu['steps']==800 and gpu['batch']==192
print(gpu['device'],gpu['torch'])
for run in (cpu,gpu):
    for name,p in run['policies'].items():
        for case,s in p['tests'].items():
            flags=int(s['hits'],16)
            assert flags.bit_length()<=s['n'] and flags.bit_count()==s['correct']
            assert 0<=s['confident_wrong']<=s['confident']<=s['n']
            if case=='no_rule_4':
                assert s['correct']*4==s['n']
for test in ('direct_4','missing_4','exception_4','corrected_4','path_8','mixed_path_8','mixed_4','missing_6'):
    for seed in (31,71,151):
        k='spike_'+str(seed)
        assert gpu['policies'][k]['tests'][test]['hits']==cpu['policies'][k]['tests'][test]['hits']
for p in ('spike','mlp','transformer'):
    runs=[gpu['policies'][p+'_'+str(seed)] for seed in (31,71,151)]
    print(p, 'params',runs[0]['parameters'],'median train seconds and evaluation ms',
          *[round(statistics.median(r[k] for r in runs),4) for k in ('seconds','batch_ms')])
    for key in runs[0]['tests']:
        print(' ',key, [r['tests'][key]['correct'] for r in runs], 'out of',runs[0]['tests'][key]['n'])
mem=gpu['memory']
assert mem['delay_128_loop']==[3072,0,3072] and mem['delay_128_decay']==[0,3072,3072]
assert mem['after_reversal']['old']==mem['after_reversal']['changed']==3072
assert mem['capacity_8']['old']==1024
assert [(s['active'],s['hits'],s['evicted']) for s in mem['growth']]==[(i,i*128,0) for i in (8,16,64,256)]
for target in (speed,load('frozen-cpu.json')):
    assert sum(r['comparisons'] for r in target['rows'])==64512
    for r in target['rows']:
        assert r['decisions_changed']==0 and r['max_error']<1e-5
        assert r['correct']['missing']==r['n']
print('Checked training source, both GPU payloads, counts, CPU comparisons and cache equivalence.')
