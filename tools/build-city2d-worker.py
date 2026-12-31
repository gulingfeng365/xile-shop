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
integrated = parser.parse_args().integrated

site = Path(__file__).resolve().parents[1] / 'site'
assets = {}
for name in ('city2d-build-access.js','city2d-build-art.js','city2d-build-draft.js','city2d-build-editor.js','city2d-build-model.js','city2d-build-plot-art.js','city2d-build-plot-model.js','city2d-build-plot.js','city2d-build-site.js','city2d-build-suite.js','city2d-build.css','city2d-build.js',
             'open-world.html','city2d.html','city2d.css','city2d-routine.js','city2d-leisure.js','city2d-habits.js','city2d-footfall.js','city2d-life.js','city2d-grid.js','city2d-replay.js','city2d-works.js','city2d-associations.js','city2d-market.js','city2d-avatar.js','city2d-reading.js','city2d-stalls.js','city2d-schools.js','city2d-enterprise.js','city2d-employment.js','city2d-employment-data.js','city2d-highway.js','city2d-national-cover.js','city2d-jet.js','city2d-institutions.js','city2d-development.js','city2d-parcels.js','city2d-aviation.js','city2d-nation-data.js','city2d-nation.js','city2d-cities.js','city2d-alignment.js','city2d-rail-land.js','city2d-rail-cover.js','city2d-hubs.js','city2d-terminal.js','city2d.js','city2d-art.js','city2d-light.js','city2d-place.js','city2d-room-links.js',
             'city2d-armory.js','city2d-armory-ui.js','city2d-armory-art.js','city2d-geometry.js','city2d-law.js','city2d-perspective.js','city2d-reactions.js','city2d-lesson.js','city2d-everyday.js','city2d-region.js','city2d-roam.js','city2d-sport.js','city2d-escort.js','city2d-quay.js','city2d-witness.js','city2d-trades.js','city2d-projection.js','city2d-orbit.js','city2d-body.js','city2d-catalog.js','city2d-coachwork.js','city2d-incident.js','city2d-cab.js','city2d-network.js','city2d-towers.js','city2d-boulevard.js','city2d-corridors.js','city2d-streets.js','city2d-fleet.js','city2d-traffic-desk.js','city2d-road-camera.js','city2d-junction.js','city2d-traffic.js','city2d-vehicles.js','city2d-pocket.js','city2d-service.js','city2d-atlas.js','city2d-online.js','city2d-crowd.js','city2d-transit.js','city2d-society.js','city2d-jobs.js','city2d-territories.js','city-lab-engine.mjs'):
    content = (site / name).read_text().replace('city-lab-engine.mjs','city2d-engine.mjs')
    # Keep the previous release's dependencies separate when falling back.
    content = re.sub(r'''(city2d(?:-[a-z]+)*\.(?:css|js|mjs))(?:\?v=r[0-9]+)?(?=['"])''',
                     r'\1?v=r80', content)
    if name in ('city2d.html','open-world.html') and not integrated:
        content = content.replace('<body>', '<body data-static-map>')
    encoded = gzip.compress(content.encode(), mtime=0)
    assets['/' + name.replace('city-lab-', 'city2d-')] = base64.b64encode(encoded).decode()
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
      'X-Content-Type-Options':'nosniff','X-City2D-Version':'transit-r80'
    }});
  }
}
""")

if integrated:
    print("import {officialEntry} from './entry.mjs'; export default officialEntry(assets);")
else:
    print('export default assets;')
