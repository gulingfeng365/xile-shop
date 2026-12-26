import http.server,os
os.chdir('site')
class H(http.server.SimpleHTTPRequestHandler):
 def do_GET(self):
  if self.path.startswith('/explore-legacy?'): self.path='/explore-legacy.html'
  if self.path.split('?')[0]=='/explore': self.path='/explore.html'
  super().do_GET()
http.server.ThreadingHTTPServer(('127.0.0.1',8111),H).serve_forever()
