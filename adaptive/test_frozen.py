import json
from pathlib import Path
import unittest
import torch
import experiment as lab
import frozen

class FrozenChecks(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.net=lab.Local()
        state=json.loads(Path(__file__).with_name('gpu.json').read_text())['state']
        cls.net.load_state_dict({k:torch.tensor(v) for k,v in state.items()})

    def test_partial_functions_with_repeated_destinations(self):
        for a in (4,6,8,16,32):
            g=torch.Generator().manual_seed(985+a)
            links=lab.hot(torch.randint(a,(200,a),generator=g),a)
            links*=torch.rand(200,a,1,generator=g)>.35
            q=torch.randint(a,(200,),generator=g)
            actual=frozen.Frozen(self.net,a)(links,q)
            expected=lab.dist(self.net,links,q)
            torch.testing.assert_close(actual,expected,rtol=1e-5,atol=1e-6)

    def test_rejects_bad_inputs(self):
        cache=frozen.Frozen(self.net,4)
        matrix=torch.eye(4)[None]
        for x,q in [(matrix,[4]),(matrix,[-1]),(matrix*2,[0]),(matrix[:,:,:3],[2]),
                    (torch.ones(1,4,4),[0]),(matrix*float('nan'),[0])]:
            with self.assertRaises(ValueError):
                cache(x,torch.tensor(q))
        with self.assertRaises(ValueError):
            frozen.Frozen(self.net,33)
