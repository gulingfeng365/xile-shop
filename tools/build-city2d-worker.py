"""Build a self-contained Cloudflare module for the /city2d* route."""
from pathlib import Path
import base64
import gzip
import hashlib
import json
import argparse
import re

parser = argparse.ArgumentParser()
parser.add_argument('--integrated', action='store_true',
                    help='emit the combined module beside development/society/entry.mjs')
parser.add_argument('--national-route-candidate', action='store_true',
                    help='enable the 63-city shell in the integrated candidate only; does not deploy')
parser.add_argument('--world63-auth-readonly', action='store_true',
                    help='package an isolated, authenticated 63-city surface')
parser.add_argument('--world63-play-fixture', action='store_true',
                    help='emit a localhost-only in-memory playable 63-city fixture')
parser.add_argument('--world63-owner-rollout', action='store_true',
                    help='emit the namespaced owner-gated 63-city play route; does not deploy')
parser.add_argument('--world63-motion-pilot-assets', action='store_true',
                    help='include the private bus client only in an explicit regional pilot bundle')
args = parser.parse_args()
if args.world63_motion_pilot_assets and not args.world63_owner_rollout:
    parser.error('--world63-motion-pilot-assets requires the owner rollout entry')
if args.world63_owner_rollout and (args.integrated or args.national_route_candidate or args.world63_auth_readonly or args.world63_play_fixture):
    parser.error('--world63-owner-rollout has its own isolated entry')
scoped_play = args.world63_play_fixture or args.world63_owner_rollout
if args.world63_play_fixture and (args.integrated or args.national_route_candidate or args.world63_auth_readonly):
    parser.error('--world63-play-fixture has its own isolated entry')
namespaced = args.world63_auth_readonly or scoped_play
if args.world63_auth_readonly and (args.integrated or args.national_route_candidate):
    parser.error('--world63-auth-readonly has its own scoped entry')
integrated = args.integrated
if args.national_route_candidate and not integrated:
    parser.error('--national-route-candidate requires the shared-world integrated entry')

site = Path(__file__).resolve().parents[1] / 'site'


def map_shell(content):
    """Derive all builds from the tracked owner page, preserving secondary headers."""
    def once(old, new):
        nonlocal content
        if content.count(old) != 1:
            raise ValueError(f'Unexpected map shell near {old[:55]}')
        content = content.replace(old, new, 1)

    owner = '<body data-world63-owner-play data-world63-map-loading>'
    pilot = owner[:-1] + ' data-world63-private-motion-pilot>'
    bodies = re.findall(r'<body\b[^>]*>', content)
    if bodies not in ([owner], [pilot]):
        raise ValueError('Expected a single prepared owner shell')
    if bodies == [pilot]:
        once(pilot, owner)
    if 'data-world63-private-motion-pilot' in content:
        raise ValueError('Extra private motion pilot marker')

    # Never search all headers for a place to inject links. The tracked
    # header already contains the exact owner links, including the home link.
    header = re.search(re.escape(owner) + r'\s*<div class="frame">\s*'
                       r'(<header><div class="brand">(?:(?!</?header\b).)*?</header>)(?=\s*<main>)',
                       content, re.S)
    if not header:
        raise ValueError('Owner main map header changed')
    main_header = header.group(1)
    for marker in ('<h1>开放世界</h1>', '<span class="local">63 城 · 正式世界</span>',
                   'id="world63PhoneLink"', 'id="world63HomeLink"', 'id="world63NpcLink"',
                   'id="npcOpen"', '<button id="npcOpen" hidden '):
        if main_header.count(marker) != 1 or content.count(marker) != 1:
            raise ValueError(f'Owner main map header marker changed: {marker}')
    viewport = '<section class="world" aria-label="可步行地图">'
    loading = (viewport[:-1] + ' aria-busy="true">'
               '<section id="world63Loading" aria-label="开放世界连接状态">'
               '<div><h2>正在进入开放世界</h2>'
               '<p id="world63LoadingText" role="status">正在同步你的位置和世界时间。'
               '</p><a href="/open-world">重新连接</a></div></section>')
    for marker in ('<html data-module="open-world" data-nation="63" ', ' data-nation=',
                   loading, 'id="world63Loading"', 'id="world63LoadingText"'):
        if content.count(marker) != 1:
            raise ValueError(f'National map shell changed: {marker[:55]}')
    if 'id="far"' in content or 'id="mobility"' in content:
        raise ValueError('Owner map has duplicate navigation controls')
    if args.world63_owner_rollout:
        return content

    # Restore standalone controls only outside owner builds. Read-only and
    # fixture modes then apply their own visibility rules and status text.
    header_out, removed = re.subn(r'<a [^>]*id="world63(?:Npc|Phone|Home)Link"[^>]*>(?:(?!</a>).)*</a>',
                                  '', main_header, flags=re.S)
    if removed != 3:
        raise ValueError('Missing owner navigation links')
    header_out = header_out.replace('63 城 · 正式世界', '喜乐.shop', 1)
    header_out = header_out.replace('<button id="npcOpen" hidden ', '<button id="npcOpen" ', 1)
    content = content[:header.start(1)] + header_out + content[header.end(1):]
    if not (namespaced or args.national_route_candidate):
        once(' data-nation="63"', '')
    once(owner, '<body>' if integrated or namespaced else '<body data-static-map>')
    once(loading, viewport)
    once('<div id="routes">', '<div id="routes"><select id="far" aria-label="跨区步行"></select>')
    once('<button id="trip">远行</button>', '<button id="trip">远行</button><button id="mobility">交通</button>')
    once('id="routeMode"></div>', 'id="routeMode">推荐目的地</div>')
    once('id="step"></strong>', 'id="step">喜乐超市</strong>')
    once('id="routeIntro"></div>', 'id="routeIntro">进店逛货架，或去服务台找乔粒。</div>')
    return content


owner_version = '?v=w63owner2-bridge-walk'
assets = {}
for name in ('open-world.html','city2d.html','city2d.css','city2d-scene-condition.js','city2d-routine.js','city2d-npc-activity.js','city2d-leisure.js','city2d-habits.js','city2d-footfall.js','city2d-life.js','city2d-grid.js','city2d-ferry-pilot.js','city2d-coast-ferry.js','city2d-replay.js','city2d-works.js','city2d-associations.js','city2d-market.js','city2d-farm-sites.js','city2d-farm-visual.js','city2d-visual-return.js','city2d-world-calendar.js','city2d-avatar.js','city2d-reading.js','city2d-stalls.js','city2d-schools.js','city2d-enterprise.js','city2d-employment.js','city2d-occupation-panel.js','city2d-occupation-pilot.js','city2d-occupation-service-pilot.js','city2d-occupation-clinic-pilot.js','city2d-occupation-cleaning-pilot.js','city2d-employment-data.js','city2d-highway.js','city2d-national-cover.js','city2d-jet.js','city2d-institutions.js','city2d-development.js','city2d-parcels.js','city2d-aviation.js','city2d-nation-data.js','city2d-nation.js','city2d-cities.js','city2d-alignment.js','city2d-rail-land.js','city2d-rail-resume.js','city2d-rail-time.js','city2d-g102-cabin.js','city2d-rail-cover.js','city2d-hubs.js','city2d-terminal.js','city2d.js','city2d-art.js',
             'city2d-formal-population-panel.js','city2d-public-service-panel.js','city2d-occupation-catalog.js','city2d-farm-panel.js', 'city2d-municipal-panel.js','city2d-farm-crops.js',
             'city2d-population-lifecycle-pilot.js','city2d-occupation-market-pilot.js','city2d-occupation-retail-pilot.js',
             'city2d-home-interior.js','city2d-build-model.js','city2d-build-access.js','city2d-build-art.js','city2d-build-draft.js','city2d-build-editor.js','city2d-build.css',
             'city2d-aim-gesture.js','city2d-aim-practice.js','city2d-apricot-lines.js','city2d-apricot-network.js',
             'city2d-apricot-previous.js','city2d-apricot-transfer.js','city2d-crosstown.js','city2d-drive-practice.js',
             'city2d-housing-return.js','city2d-registered-owner.js','city2d-residential-units.js','city2d-road-view.js',
             'city2d-steering.js','city2d-through-service.js','city2d-vehicle-owner.js','city2d-apricot-timing.js',
             'city2d-formal-encounter.js','city2d-urban-apartment-panel.js','city2d-area-prices.js',
             'city2d-credit-market.js','city2d-career-development.js','city2d-labor-relations.js','city2d-community-activities.js',
             'city2d-urban-independent-interiors.js','city2d-urban-family-interiors.js',
             'city2d-rural-district-shard-loader.js','city2d-rural-existing.js','city2d-rural-existing-manifest.js',
             'city2d-rural-feeder-mount.js','city2d-rural-feeder-manifest.js','city2d-rural-feeder.js',
             'city2d-rural-housing-mount.js','city2d-rural-housing-manifest.js','city2d-rural-housing.js',
             'city2d-rural-interior.js','city2d-rural-family-interior.js','city2d-rural-parcel-mount.js',
             'city2d-rural-shard-index.js','city2d-rural-terrain-gate.js',
             'city2d-crosstown-survey.js',
             'city2d-armory.js','city2d-armory-ui.js','city2d-armory-art.js','city2d-gear-catalog.js','city2d-weapon-art.js','city2d-police-visual.js','city2d-combat-fx.js','city2d-combat-controls.js','city2d-combat-vehicles.js','city2d-combat-parking.js','city2d-path-budget.js','city2d-vehicle-impact.js','city2d-npc-street-mobility.js','city2d-street-actions.js','city2d-street-combat.js','city2d-traffic-panic.js','city2d-equipment-panel.js','city2d-vehicle-durability.js','city2d-geometry.js','city2d-law.js','city2d-perspective.js','city2d-reactions.js','city2d-lesson.js','city2d-everyday.js','city2d-family.js','city2d-culture.js','city2d-region.js','city2d-roam.js','city2d-district-infill.js','city2d-district-infill-geography.js','city2d-district-infill-manifest.js','city2d-district-infill-polygons.js','city2d-landscape.js','city2d-sport.js','city2d-escort.js','city2d-quay.js','city2d-witness.js','city2d-trades.js','city2d-projection.js','city2d-orbit.js','city2d-cull.js','city2d-body.js','city2d-catalog.js','city2d-coachwork.js','city2d-incident.js','city2d-cab.js','city2d-network.js','city2d-towers.js','city2d-boulevard.js','city2d-footbridge-nav.js','city2d-corridors.js','city2d-streets.js','city2d-fleet.js','city2d-traffic-desk.js','city2d-road-camera.js','city2d-junction.js','city2d-traffic.js','city2d-ambient-motion.js','city2d-drive-ground.js','city2d-depot-bays.js','city2d-depot-aprons.js','city2d-depot-title.js','city2d-two-wheel.js','city2d-traffic-clock.js','city2d-auto-nav-progress.js','city2d-bus-ride-resume.js','city2d-physical-bus.js','city2d-federal-bus.js','city2d-campus-federal-bus.js','city2d-xuelin-bus.js','city2d-bus-continuation.js','city2d-apricot-civic-geometry.js','city2d-apricot-civic-bus.js','city2d-city-bus-certified.js','city2d-bus-schedule.js','city2d-bus-shared-timetable.js','city2d-apricot-short-bus.js','city2d-interlined-bus.js','city2d-regional-bus.js','city2d-northeast-civic-bus-specs.js','city2d-city-bus-southwest.js','city2d-city-bus-south.js','city2d-city-bus-west.js','city2d-city-bus-regional-gap.js','city2d-vehicles.js','city2d-vehicle-lights.js','city2d-pocket.js','city2d-map-hud.js','city2d-official-backpack.js','city2d-service.js','city2d-atlas.js','city2d-online.js','city2d-crowd.js','city2d-settlement-population.js','city2d-transit.js','city2d-journey-guide.js','city2d-destination-search.js','city2d-waypoint.js','city2d-society.js','city2d-formal-local-scene-render.js','city2d-formal-local-scene-overlay.js','city2d-committed-scene-density.js','city2d-stride-sync.js','city2d-super-walk.js','city2d-owner-equipment-refresh.js','city2d-personal-journal.js','city2d-jobs.js','city2d-territories.js','city-lab-engine.mjs'):
    if '/' + name.replace('city-lab-', 'city2d-') in assets:
        raise ValueError(f'Duplicate map asset: {name}')
    content = (site / name).read_text().replace('city-lab-engine.mjs','city2d-engine.mjs')
    # Keep the previous release's dependencies separate when falling back.
    content = re.sub(r'''(city2d(?:-[a-z0-9]+)*\.(?:css|js|mjs))(?:\?v=[A-Za-z0-9._-]+)?(?=['"])''',
                     r'\1?v=r78', content)
    if namespaced and name == 'city2d.html':
        continue
    if name == 'city2d.html' and not integrated:
        content = content.replace('<body>', '<body data-static-map>')
    if name == 'open-world.html':
        content = map_shell(content)
    content = content.replace('/world63-assets/city2d', '/city2d')
    if namespaced:
        content = re.sub(r'''(["'])/(city2d(?:-[a-z0-9]+)*\.(?:html|css|js|mjs))\?v=r78(?=["'])''',
                         r'\1/world63-assets/\2?v=w63r1', content)
        content = re.sub(r'''(\./city2d(?:-[a-z0-9]+)*\.(?:css|js|mjs))\?v=r78(?=["'])''',
                         r'\1?v=w63r1', content)
        if name == 'open-world.html':
            content = content.replace('<body>','<body data-world63-auth-readonly>',1)
            content = content.replace('喜乐.shop</span>', '全国地图 · 只读，不保存地图内操作</span>', 1)
        elif name == 'city2d.css':
            content += '\nbody[data-world63-auth-readonly] :is(#wallet,#streetPhone,#npcOpen,#publicWorks,#grow,#armoryOpen,#eyeToggle){display:none!important}\n'
        if scoped_play:
            content = content.replace('?v=w63r1','?v=w63play1' if args.world63_play_fixture else owner_version)
            if name == 'open-world.html':
                content = content.replace('data-world63-auth-readonly',
                                          'data-world63-fixture-play' if args.world63_play_fixture else 'data-world63-owner-play')
                content = content.replace('全国地图 · 只读，不保存地图内操作',
                                          '63 城本地试玩 · 数据仅在内存' if args.world63_play_fixture else '63 城 · 正式世界')
            elif name == 'city2d-society.js':
                content = content.replace("const endpoint='/api/world/society';",
                                          "const endpoint='/api/world/world63/society';",1)
                before="fetch(url,command?{method:'POST',headers:{'Content-Type':'application/json'},body:heartbeat?requestBody():pending.body,...(command.type==='stride'&&command.run===false?{keepalive:true}:{})}:{})"
                after="fetch(url,command?{method:'POST',headers:{'Content-Type':'application/json','X-Xile-Map-Mode':'national-63'},body:heartbeat?requestBody():pending.body,...(command.type==='stride'&&command.run===false?{keepalive:true}:{})}:{headers:{'X-Xile-Map-Mode':'national-63'}})"
                if content.count(before)!=1:
                    raise ValueError('Society fixture fetch shape changed')
                content = content.replace(before,after,1)
            elif name == 'city2d-online.js':
                content = content.replace("'/api/world/society/presence'",
                                          "'/api/world/world63/society/presence'",1)
                before="headers:{'Content-Type':'application/json'}"
                if content.count(before)!=1:
                    raise ValueError('Presence fixture fetch shape changed')
                content = content.replace(before,"headers:{'Content-Type':'application/json','X-Xile-Map-Mode':'national-63'}",1)
            elif name == 'city2d.css':
                content += '\nbody:is([data-world63-fixture-play],[data-world63-owner-play]) :is(#streetPhone,#eyeToggle){display:none!important}\nbody[data-world63-fixture-play] #npcOpen{display:none!important}\n'
                if args.world63_owner_rollout:
                    content += '\nbody[data-world63-owner-play] :is(#world63NpcLink,#npcOpen)[hidden]{display:none!important}\n'
    if args.world63_motion_pilot_assets and name == 'open-world.html':
        marker='<body data-world63-owner-play data-world63-map-loading>'
        if content.count(marker)!=1:
            raise ValueError('Private motion pilot requires the normal authenticated owner route')
        content=content.replace(marker,marker[:-1]+' data-world63-private-motion-pilot>',1)
    encoded = gzip.compress(content.encode(), mtime=0)
    assets['/' + name.replace('city-lab-', 'city2d-')] = base64.b64encode(encoded).decode()
if args.world63_motion_pilot_assets:
    for pilot_name in ('city2d-confirmed-bus.js', 'city2d-private-motion-ui.js', 'city2d-isolated-lake-ui.js', 'city2d-isolated-login-ui.js'):
        pilot_client=(site / pilot_name).read_text()
        pilot_client=re.sub(r"(city2d(?:-[a-z0-9]+)*\.(?:css|js|mjs))(?:\?v=[A-Za-z0-9._-]+)?(?=['\"])",r'\1'+owner_version,pilot_client)
        assets['/'+pilot_name]=base64.b64encode(gzip.compress(pilot_client.encode(),mtime=0)).decode()
if args.world63_owner_rollout:
    # Only the national owner map creates the district loader, with or without the motion pilot.
    # Their exact bytes are covered by the published index.
    index = (site / 'city2d-rural-shard-index.js').read_text().strip()
    prefix = 'export const ruralDistrictShards='
    if not index.startswith(prefix) or not index.endswith(';'):
        raise ValueError('Invalid rural shard index format')
    rows = json.loads(index[len(prefix):-1])
    if not isinstance(rows, list) or not rows:
        raise ValueError('Empty or invalid rural shard index')
    for row in rows:
        district = row['district']
        name = f'rural-parcel-shard-{district}.js'
        if (not re.fullmatch(r'YD-(?:[A-Z0-9]+-){2,4}[A-Z0-9]+', district)
                or row['asset'] != '/world63-assets/' + name or '/' + name in assets):
            raise ValueError(f'Invalid or duplicate rural shard: {district}')
        raw = (site / name).read_bytes()
        if len(raw) != row['bytes'] or hashlib.sha256(raw).hexdigest() != row['sha256']:
            raise ValueError(f'Rural shard index mismatch: {name}')
        assets['/' + name] = base64.b64encode(gzip.compress(raw, mtime=0)).decode()
for asset, encoded in assets.items():
    if not asset.endswith(('.js', '.mjs')):
        continue
    code = gzip.decompress(base64.b64decode(encoded)).decode()
    for specifier in re.findall(r'''(?:from\s*|import\s*\()\s*['"]([./a-z0-9-]+\.m?js)(?:\?[^'"]*)?['"]''', code):
        needed = '/' + specifier.removeprefix('./').removeprefix('/world63-assets/').removeprefix('/')
        if asset == '/city2d.js' and needed in ('/city2d-private-motion-ui.js', '/city2d-isolated-lake-ui.js', '/city2d-isolated-login-ui.js') and not args.world63_motion_pilot_assets:
            if "privatePilotRequested(document.body.hasAttribute('data-world63-private-motion-pilot'),location.search)" not in code:
                raise ValueError('Ordinary build includes an unguarded pilot loader')
            continue
        if needed.startswith('/city2d') and needed not in assets:
            raise ValueError(f'{asset}: map module missing from release asset manifest: {needed}')
if args.world63_owner_rollout:
    print('const files = '+json.dumps(assets)+';')
    print("import {world63OwnerEntry} from './world63-owner-entry.mjs'; export default world63OwnerEntry(files);")
    raise SystemExit(0)
if args.world63_play_fixture:
    print('const files = '+json.dumps(assets)+';')
    print("import {world63PlayFixture} from './world63-play-fixture.mjs'; export default config => world63PlayFixture(files,config);")
    raise SystemExit(0)
if args.world63_auth_readonly:
    print('const files = '+json.dumps(assets)+';')
    print("import {world63AuthEntry} from './world63-auth-entry.mjs'; export default world63AuthEntry(files);")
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
