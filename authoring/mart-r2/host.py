"""Serve only a local site copy, including extension-free street routes."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from pathlib import Path
from functools import partial


class Handler(SimpleHTTPRequestHandler):
    def do_GET(self):
        path = self.path.split('?')[0]
        if path in ['/explore', '/explore-legacy']:
            self.path = path+'.html'
        super().do_GET()

    def log_message(self, *args):
        if str(args[2]) != '200':
            super().log_message(*args)


def start():
    handler = partial(Handler, directory=str(Path(__file__).resolve().parents[2]/'site'))
    server = ThreadingHTTPServer(('127.0.0.1', 0), handler)
    Thread(target=server.serve_forever, daemon=True).start()
    return 'http://127.0.0.1:%d' % server.server_port
