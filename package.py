from pathlib import Path
import base64
import json
import zipfile

web = Path('web')
dist = Path('dist')
dist.mkdir(exist_ok=True)

def script(*names):
    return '\n'.join((web / (name + '.js')).read_text() for name in names)

app = script('icons', 'tuning', 'scope', 'demo', 'app')
app = app.replace('WORKER_CODE', json.dumps(script('spectrum', 'decoder', 'worker')))
app = app.replace('CAPTURE_CODE', json.dumps(script('capture')))
app = app.replace('WASM_DATA', json.dumps(base64.b64encode(Path('build/vail.wasm').read_bytes()).decode()))
page = (web / 'index.html').read_text().replace('/*CSS*/', (web / 'style.css').read_text())
(dist / 'index.html').write_text(page.replace('/*APP*/', app))
with zipfile.ZipFile(dist / 'source.zip', 'w', zipfile.ZIP_DEFLATED) as archive:
    for name in ['Makefile', 'package.py', 'bump.sh', 'test.mjs', 'LICENSE', 'README.md', 'ARCHITECTURE.md', '.gitignore', 'AGENTS.md', 'GEMINI.md', 'CLAUDE.md']:
        archive.write(name)
    for folder in ['native', 'vendor', 'web']:
        for path in Path(folder).rglob('*'):
            if path.is_file():
                archive.write(path)
