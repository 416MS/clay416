"""Serve a local checkout with missing large photos linked to the public site."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit
import re

root = Path(__file__).resolve().parent / 'dist'


class Preview(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=root, **kwargs)

    def send_head(self):
        path = urlsplit(self.path).path
        if re.fullmatch(r'/(?:film-0[12]-still-\d\d.jpg|photo-\d\d.jpg|film-02-cover.png|contact-portrait-camera-bw.png)', path) and not (root / path[1:]).is_file():
            self.send_response(302)
            self.send_header('Location', 'https://clay416film.com' + path)
            self.end_headers()
            return None
        return super().send_head()


if __name__ == '__main__':
    print('http://127.0.0.1:4321/stills.html', flush=True)
    ThreadingHTTPServer(('127.0.0.1', 4321), Preview).serve_forever()
