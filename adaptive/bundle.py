"""Make a single offline Python script for the follow-up GPU job, including seed 31."""
import json
from pathlib import Path
import sys
def source():
    d=Path(__file__).parent
    original=(d/'experiment.py').read_text()
    follow=(d/'frozen.py').read_text().split("if __name__=='__main__':")[0]
    state=json.loads((d/'gpu.json').read_text())['state']
    return ("import sys,types\nlab=types.ModuleType('experiment')\n"
            "sys.modules['experiment']=lab\n"
            + "exec("+repr(original)+",vars(lab))\n" + follow +
            "lab.DEVICE = 'cpu' if '--cpu' in sys.argv else 'cuda'\n"
            "lab.emit(run("+repr(state)+"))\n")
if __name__ == '__main__':
    sys.stdout.write(source())
