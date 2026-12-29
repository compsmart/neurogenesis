"""Post hoc controls. Requires Python 3.10+ and Node.js. No GPU or PyTorch required."""
from pathlib import Path
import itertools
import json
import random
import subprocess

HERE = Path(__file__).resolve().parent
gpu = json.loads((HERE / 'gpu-results.json').read_text())


def cases():
    for i in range(96):
        seed = 913739 + 7919 * i
        g = random.Random(seed)
        perm = list(range(3))
        g.shuffle(perm)
        h = g.randrange(8)
        base = [g.randrange(3) for _ in range(4)]
        visible = [j for j in range(8) if j != h]
        obs = [(g.choice(visible), g.randrange(3)) for _ in range(128)]
        assert set(k for k, _ in obs) == set(visible)
        for rotation in range(3):
            targets = [(a + rotation) % 3 for b in base for a in (b, perm[b])]
            yield dict(seed=seed, h=h, obs=obs, targets=targets)


def table(case):
    memory = [0] * 8
    success = [None] * 8
    for k, _ in case['obs']:
        if memory[k] == case['targets'][k]:
            success[k] = memory[k]
        else:
            memory[k] = (memory[k] + 1) % 3
    return memory, success


def readout(memory, success, query):
    # Direct associations. Only successful choices in the training stream count.
    pairs = {(l, r) for l, r in zip(success[::2], success[1::2])
             if l is not None and r is not None}
    opposite = success[query ^ 1]
    direct = {pair[query % 2] for pair in pairs if pair[1-query % 2] == opposite}
    assert len(direct) <= 1
    answer = next(iter(direct)) if direct else memory[query]
    # Stronger baseline. Assume the context change is a bijection. Consider
    # every permutation consistent with the training data. Abstain on ambiguity.
    candidates = {p[opposite] if query % 2 else p.index(opposite)
                  for p in itertools.permutations(range(3))
                  if opposite is not None and all(p[l] == r for l, r in pairs)}
    unique = next(iter(candidates)) if len(candidates) == 1 else None
    return answer, bool(direct), unique


def run():
    batch = list(cases())
    js = json.loads(subprocess.run(['node', str(HERE / 'counterbalance.js')],
                                   input=json.dumps(batch), text=True, capture_output=True,
                                   check=True).stdout)
    records = []
    for pos, (case, model) in enumerate(zip(batch, js, strict=True)):
        h = case['h']
        memory, success = table(case)
        action, used, unique = readout(memory, success, h)
        truth = case['targets'][h]
        # Independently determine whether another shape demonstrates this correspondence.
        linked = any(case['targets'][j ^ 1] == case['targets'][h ^ 1]
                     for j in range(h % 2, 8, 2) if j != h)
        assert used == linked == model['used']
        scores = dict(spike=model['action'], weights_relay=model['prediction'],
                      table=memory[h], table_relay=action)
        if pos % 3 == 0:
            for name, response in scores.items():
                assert (response == truth) == gpu[name]['stress_held'][2][pos // 3]
        records.append(dict(world=pos//3, rotation=pos%3, supported=linked,
                            truth=truth, **scores, permutation_unique=unique))

    for group in ('original', 'balanced'):
        rows = records[::3] if group == 'original' else records
        for split in (True, False, None):
            part = [r for r in rows if split is None or r['supported'] == split]
            print(group, 'direct link', split, 'n', len(part))
            for name in ('spike', 'weights_relay', 'table', 'table_relay', 'permutation_unique'):
                hits = sum(r[name] == r['truth'] for r in part)
                answered = sum(r[name] is not None for r in part)
                print(' ', name, 'correct', hits, 'answered', answered)
    for i in range(0, len(records), 3):
        triple = records[i:i+3]
        assert len({r['spike'] for r in triple}) == 1
        assert len({r['truth'] for r in triple}) == 3
    print('All 96 original GPU hit indicators matched for all four policies.')
    (HERE / 'counterbalance-results.json').write_text(json.dumps(records, indent=2)+'\n')


if __name__ == '__main__':
    run()
