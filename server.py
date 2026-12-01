"""Local static preview only. GitHub Pages serves public/ without Python."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import os

if __name__ == '__main__':
    port = int(os.environ.get('PORT', '8000'))
    handler = partial(SimpleHTTPRequestHandler, directory=str(Path(__file__).parent / 'public'))
    print(f'Orbit static preview: http://127.0.0.1:{port}', flush=True)
    ThreadingHTTPServer(('127.0.0.1', port), handler).serve_forever()
