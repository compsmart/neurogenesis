"""Reproduce the offline demonstration using the archived GPU checkpoint."""
from pathlib import Path
import json
folder = Path(__file__).parent
read = lambda name: (folder/name).read_text(encoding='utf-8')
html = read('lab.template.html')
html = html.replace('__WEIGHTS__',json.dumps(json.loads(read('gpu.json'))['state'],separators=(',',':')))
html = html.replace('__CIRCUIT__',read('circuit.js')).replace('__INTERFACE__',read('interface.js'))
(folder.parent/'NeuroGenesis-Adaptive.html').write_text(html,encoding='utf-8')
