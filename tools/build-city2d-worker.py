"""Build a self-contained Cloudflare module for the /city2d* route."""
from pathlib import Path
import base64
import gzip
import json
import argparse
import re

parser = argparse.ArgumentParser()
parser.add_argument('--integrated', action='store_true',
                    help='emit the combined module beside development/society/entry.mjs')
parser.add_argument('--national-route-candidate', action='store_true',
                    help='enable the 63-city shell in the integrated candidate only; does not deploy')
parser.add_argument('--world63-readonly', action='store_true',
                    help='emit a standalone read-only preflight artifact with a disjoint asset namespace')
args = parser.parse_args()
if args.world63_readonly and (args.integrated or args.national_route_candidate):
    parser.error('--world63-readonly has its own restricted entry')
integrated = args.integrated
if args.national_route_candidate and not integrated:
    parser.error('--national-route-candidate requires the shared-world integrated entry')

site = Path(__file__).resolve().parents[1] / 'site'
assets = {}
for name in ('open-world.html','city2d.html','city2d.css','city2d-routine.js','city2d-leisure.js','city2d-habits.js','city2d-footfall.js','city2d-life.js','city2d-grid.js','city2d-replay.js','city2d-works.js','city2d-associations.js','city2d-market.js','city2d-farm-sites.js','city2d-farm-visual.js','city2d-avatar.js','city2d-reading.js','city2d-stalls.js','city2d-schools.js','city2d-enterprise.js','city2d-employment.js','city2d-employment-data.js','city2d-highway.js','city2d-national-cover.js','city2d-jet.js','city2d-institutions.js','city2d-development.js','city2d-parcels.js','city2d-aviation.js','city2d-nation-data.js','city2d-nation.js','city2d-cities.js','city2d-alignment.js','city2d-rail-land.js','city2d-rail-cover.js','city2d-hubs.js','city2d-terminal.js','city2d.js','city2d-art.js',
             'city2d-armory.js','city2d-armory-ui.js','city2d-armory-art.js','city2d-geometry.js','city2d-law.js','city2d-perspective.js','city2d-reactions.js','city2d-lesson.js','city2d-everyday.js','city2d-family.js','city2d-culture.js','city2d-region.js','city2d-roam.js','city2d-sport.js','city2d-escort.js','city2d-quay.js','city2d-witness.js','city2d-trades.js','city2d-projection.js','city2d-orbit.js','city2d-body.js','city2d-catalog.js','city2d-coachwork.js','city2d-incident.js','city2d-cab.js','city2d-network.js','city2d-towers.js','city2d-boulevard.js','city2d-corridors.js','city2d-streets.js','city2d-fleet.js','city2d-traffic-desk.js','city2d-road-camera.js','city2d-junction.js','city2d-traffic.js','city2d-vehicles.js','city2d-pocket.js','city2d-service.js','city2d-atlas.js','city2d-online.js','city2d-crowd.js','city2d-transit.js','city2d-society.js','city2d-jobs.js','city2d-territories.js','city-lab-engine.mjs'):
    content = (site / name).read_text().replace('city-lab-engine.mjs','city2d-engine.mjs')
    # Keep the previous release's dependencies separate when falling back.
    content = re.sub(r'''(city2d(?:-[a-z]+)*\.(?:css|js|mjs))(?:\?v=r[0-9]+)?(?=['"])''',
                     r'\1?v=r78', content)
    if args.world63_readonly and name == 'city2d.html':
        continue
    if (args.national_route_candidate or args.world63_readonly) and name == 'open-world.html':
        if content.count('<html data-module="open-world" ') != 1:
            raise ValueError('national route shell markup changed')
        content = content.replace('<html data-module="open-world" ',
                                  '<html data-module="open-world" data-nation="63" ', 1)
    if name in ('city2d.html','open-world.html') and not integrated:
        content = content.replace('<body>', '<body data-static-map>')
    if args.world63_readonly:
        content = re.sub(r'''(["'])/(city2d[.a-z-]+\?v=r78)(?=["'])''',
                         r'\1/world63-assets/\2', content)
        if name == 'open-world.html':
            content = content.replace('</head>', '<link rel="stylesheet" href="/world63-assets/preflight.css"><script type="module" src="/world63-assets/preflight.js"></script></head>', 1)
            content = content.replace('<a href="/">回首页 ↗</a>', '<output id="world63-authority" role="status">正在核对正式世界快照…</output>', 1)
    encoded = gzip.compress(content.encode(), mtime=0)
    assets['/' + name.replace('city-lab-', 'city2d-')] = base64.b64encode(encoded).decode()
for asset, encoded in assets.items():
    if not asset.endswith(('.js', '.mjs')):
        continue
    code = gzip.decompress(base64.b64decode(encoded)).decode()
    for specifier in re.findall(r'''(?:from\s*|import\s*\()\s*['"]([./a-z0-9-]+\.m?js)(?:\?[^'"]*)?['"]''', code):
        needed = '/' + specifier.removeprefix('./').removeprefix('/world63-assets/').removeprefix('/')
        if needed.startswith('/city2d') and needed not in assets:
            raise ValueError(f'{asset}: map module missing from release asset manifest: {needed}')
if args.world63_readonly:
    for filename in ('preflight.js','preflight.css'):
        body = (site.parent / 'development' / 'society' / 'world63-assets' / filename).read_bytes()
        assets['/' + filename] = base64.b64encode(gzip.compress(body,mtime=0)).decode()
    print('const files = '+json.dumps(assets)+';')
    print("import {world63Entry} from './world63-entry.mjs'; export default world63Entry(files);")
    raise SystemExit(0)
print('const files = '+json.dumps(assets)+';')
print("""
const assets = {
  async fetch(request) {
    let path = new URL(request.url).pathname;
    if (path === '/open-world' || path === '/open-world/') path = '/open-world.html';
    if (path === '/city2d' || path === '/city2d/') path = '/city2d.html';
    if (!files[path] || !['GET','HEAD'].includes(request.method)) return fetch(request);
    const mime = path.endsWith('.html') ? 'text/html' : path.endsWith('.css') ? 'text/css' : 'text/javascript';
    const raw = Uint8Array.from(atob(files[path]), c => c.charCodeAt(0));
    const stream = new Response(raw).body.pipeThrough(new DecompressionStream('gzip'));
    return new Response(request.method === 'HEAD' ? null : stream, {headers:{
      'Content-Type': mime+'; charset=utf-8', 'Cache-Control':'no-cache',
      'X-Content-Type-Options':'nosniff','X-City2D-Version':'transit-r78'
    }});
  }
}
""")

if integrated:
    print("import {officialEntry} from './entry.mjs'; export default officialEntry(assets);")
else:
    print('export default assets;')
