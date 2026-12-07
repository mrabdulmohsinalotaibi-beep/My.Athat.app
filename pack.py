"""Regenerate the Cloudflare worker from the website and legacy URL table."""
import base64, gzip, json
from pathlib import Path

FILES = {}
for f in sorted(Path('site').rglob('*')):
    if not f.is_file():
        continue
    relative = '/' + f.relative_to('site').as_posix()
    suffix = f.suffix
    if suffix not in {'.html', '.css', '.js', '.webp', '.xml', '.txt'}:
        raise ValueError(f'Unsupported asset: {relative}')
    destination = relative.removesuffix('index.html') if suffix == '.html' else relative
    content_type = {'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.webp':'image/webp','.xml':'application/xml; charset=utf-8','.txt':'text/plain; charset=utf-8'}[suffix]
    raw = f.read_bytes()
    compression = 'none' if suffix == '.webp' else 'gzip'
    packed = raw if compression == 'none' else gzip.compress(raw,mtime=0)
    FILES[destination] = [content_type,compression,base64.b64encode(packed).decode()]
aliases=json.loads(Path('aliases.json').read_text())
Path('worker.mjs').write_text('const FILES='+json.dumps(FILES,separators=(',',':'))+';\nconst ALIASES='+json.dumps(aliases,ensure_ascii=True,separators=(',',':'))+';\n'+Path('runtime.js').read_text())
