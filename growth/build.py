"""Build the standalone lab with no external dependencies."""
from pathlib import Path
base = Path(__file__).resolve().parent
def read(name):
    return (base / name).read_text(encoding='utf8')
scripts = [
    'const EnglishWeights=' + read('../english/weights.json') + ';',
    'const EnglishCourse=' + read('../english/course.json') + ';',
    read('../adaptive/circuit.js'), read('../english/mind.js'),
    read('learner.js'), read('world.js'), read('app.js')
]
html = read('lab.html').replace('__SCRIPTS__', '\n'.join(scripts))
(base.parent / 'NeuroGenesis-Growth.html').write_text(html, encoding='utf8')
