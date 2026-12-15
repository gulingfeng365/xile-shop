"""Build a self-contained Cloudflare module for the /city2d* route."""
from pathlib import Path
import base64
import gzip
import json

site = Path(__file__).resolve().parents[1] / 'site'
assets = {}
for name in ('city2d.html','city2d.css','city2d.js','city2d-art.js',
             'city2d-region.js','city2d-roam.js','city2d-cab.js','city2d-network.js','city2d-towers.js','city2d-boulevard.js','city2d-corridors.js','city2d-streets.js','city2d-fleet.js','city2d-traffic.js','city2d-vehicles.js','city2d-pocket.js','city2d-service.js','city2d-atlas.js','city2d-online.js','city2d-crowd.js','city2d-transit.js','city2d-society.js','city2d-jobs.js','city2d-territories.js','city-lab-engine.mjs'):
    content = (site / name).read_text().replace('city-lab-engine.mjs','city2d-engine.mjs')
    if name == 'city2d.html':
        content = content.replace('<body>', '<body data-static-map>')
    encoded = gzip.compress(content.encode(), mtime=0)
    assets['/' + name.replace('city-lab-', 'city2d-')] = base64.b64encode(encoded).decode()
print('const files = '+json.dumps(assets)+';')
print("""
export default {
  async fetch(request) {
    let path = new URL(request.url).pathname;
    if (path === '/city2d' || path === '/city2d/') path = '/city2d.html';
    if (!files[path] || !['GET','HEAD'].includes(request.method)) return fetch(request);
    const mime = path.endsWith('.html') ? 'text/html' : path.endsWith('.css') ? 'text/css' : 'text/javascript';
    const raw = Uint8Array.from(atob(files[path]), c => c.charCodeAt(0));
    const stream = new Response(raw).body.pipeThrough(new DecompressionStream('gzip'));
    return new Response(request.method === 'HEAD' ? null : stream, {headers:{
      'Content-Type': mime+'; charset=utf-8', 'Cache-Control':'no-cache',
      'X-Content-Type-Options':'nosniff','X-City2D-Version':'transit-r64'
    }});
  }
}
""")
