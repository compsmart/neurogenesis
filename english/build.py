"""Bundle the course, v2 binding cells and trained LIF heads for offline use."""
from pathlib import Path
base=Path(__file__).resolve().parent
def read(name):return (base/name).read_text(encoding='utf8')
engine='\n'.join(['const EnglishWeights='+read('weights.json')+';',
                  'const EnglishCourse='+read('course.json')+';',
                  read('../adaptive/circuit.js'),read('mind.js'),read('parallel.js')])
html=read('lab.html').replace('__ENGINE__',engine).replace('__APP__',read('app.js'))
(base.parent/'NeuroGenesis-English.html').write_text(html,encoding='utf8')
