"""Offline cross-checks for the archived GPU output. Run with Python 3.10+."""
import base64
import hashlib
import json
from pathlib import Path
import statistics
import zlib

folder = Path(__file__).resolve().parent
load = lambda f: json.loads((folder / f).read_text())
digest = lambda data: hashlib.sha256(data).hexdigest()
raw = (folder / 'gpu-output.log').read_text().splitlines()
rows = [json.loads(x.removeprefix('NGDATA ')) for x in raw if x.startswith('NGDATA ')]
encoded = ''
for r in rows:
    if 'pos' in r:
        assert r['pos'] == len(encoded)
        encoded += r['payload']
content = zlib.decompress(base64.b64decode(encoded, validate=True))
assert digest(content) == rows[-1]['digest'] == '2da011f0324af30c4cb006f2d24b9afe02206ecc8fedf7337ef39d712f0bfc50'
assert digest((folder / 'experiment.py').read_bytes()) == '67547085e939f7555dfd860b174f9f9fe4dcc9efb75a7a1ddf6f14596653f084'
assert digest((folder.parent / 'brain.js').read_bytes()) == 'd233d7fce4507d5dff0a4c87b4ceca1dcc9fe20c4eb968053744b61691f5679d'
gpu, cpu = load('gpu-results.json'), load('cpu-results.json')
assert gpu == json.loads(content)
assert gpu['machine'] == rows[0]['machine']
assert gpu['parity']['match'] and gpu['parity']['sha256'] == cpu['parity']['sha256']
for k in ('spike', 'weights_relay', 'table', 'table_relay', 'delayed_silent', 'shift_240'):
    assert cpu[k] == gpu[k]
runs = [r for r in rows if 'iteration' in r]
assert len(runs) == len(gpu['train_seconds']) == 4
for i, run in enumerate(runs):
    assert run['iteration'] == i and run['same_scores'] and run['seconds'] == gpu['train_seconds'][i]
medians = list(map(statistics.median, zip(*gpu['train_seconds'][1:])))
print('Warm median seconds for circuit, table, Transformer and replay Transformer', medians)
records = load('counterbalance-results.json')
assert len(records) == 288
assert [(r['world'], r['rotation']) for r in records] == [(i//3, i%3) for i in range(288)]
for k in ('spike', 'weights_relay', 'table', 'table_relay'):
    assert [int(r[k]==r['truth']) for r in records[::3]] == gpu[k]['stress_held'][2]
for k in ('weights_relay', 'table_relay'):
    assert sum(r[k]==r['truth'] for r in records if r['supported']) == 192
    assert sum(r[k]==r['truth'] for r in records if not r['supported']) == 32
assert sum(r['permutation_unique'] is not None for r in records) == 267
assert all(r['permutation_unique'] in (None, r['truth']) for r in records)
print('Verified GPU archive, reference hashes, selected CPU scores and balanced controls.')
