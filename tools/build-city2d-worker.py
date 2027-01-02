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

project = Path(__file__).resolve().parents[1]
site = project / 'site'
browser_sources = {
    'city2d-academic-vocational-panel.js': project / 'development/society/world63-academic-vocational-panel.mjs',
}
def map_shell(content):
    """Undo the checked-in owner decorations before selecting a build mode.

    R609 checked in an already prepared owner page. Its private motion marker
    must not be inherited by ordinary builds, readonly previews or fixtures.
    Only the known shell is reversible. Fail closed on partial conversions.
    """
    if '<body>' in content:
        if any(t in content for t in ('data-world63-', 'data-nation=', 'id="world63Loading"')):
            raise ValueError('Mixed template and owner shell')
        return content

    def once(old, new):
        nonlocal content
        if content.count(old) != 1:
            raise ValueError('Unexpected owner shell near ' + old[:45])
        content = content.replace(old, new, 1)

    once('<html data-module="open-world" data-nation="63" ', '<html data-module="open-world" ')
    once('<body data-world63-owner-play data-world63-map-loading data-world63-private-motion-pilot>', '<body>')
    once('<span class="local">63 城 · 正式世界</span>', '<span class="local">喜乐.shop</span>')
    once('<button id="npcOpen" hidden ', '<button id="npcOpen" ')
    for link in ('world63PhoneLink', 'world63NpcLink'):
        matches = re.findall(r'<a id="' + link + r'"[^>]*>(?:(?!</a>).)*</a>', content)
        if len(matches) != 1:
            raise ValueError('Expected one prepared header link: ' + link)
        once(matches[0], '')
    once('<section class="world" aria-label="可步行地图" aria-busy="true">'
         '<section id="world63Loading" aria-label="开放世界连接状态">'
         '<div><h2>正在进入开放世界</h2>'
         '<p id="world63LoadingText" role="status">正在同步你的位置和世界时间。'
         '</p><a href="/open-world">重新连接</a></div></section>',
         '<section class="world" aria-label="可步行地图">')
    if any(t in content for t in ('id="far"', 'id="mobility"', 'id="world63Loading"',
                                   'data-world63-', 'data-nation=')):
        raise ValueError('Duplicate map mode or controls')
    once('<button id="trip">远行</button>',
         '<button id="trip">远行</button><button id="mobility">交通</button>')
    once('<div id="routes">', '<div id="routes"><select id="far" aria-label="跨区步行"></select>')
    once('id="routeMode"></div>', 'id="routeMode">推荐目的地</div>')
    once('id="step"></strong>', 'id="step">喜乐超市</strong>')
    once('id="routeIntro"></div>', 'id="routeIntro">进店逛货架，或去服务台找乔粒。</div>')
    return content.replace('"/world63-assets/city2d', '"/city2d')


assets = {}
# Refresh the owner page and its changed home modules together. Other map
# dependencies retain the published keys used by existing browser clients.
home_modules = ('city2d.js','city2d-society.js','city2d-perspective.js','city2d-stride-sync.js',
                'city2d-map-hud.js','city2d.css','city2d-home-interior.js','city2d-build-editor.js','city2d-housing-return.js')
home_tag = hashlib.sha256(b'\0'.join((site / key).read_bytes() for key in home_modules)).hexdigest()[:16]
for name in ('city2d-formal-encounter.js',
             'city2d-rebuild-activity.js', 'city2d-rebuild-area.js',
             'city2d-rebuild-metro-book.js', 'city2d-rebuild-metro-atlas.js',
             'city2d-rebuild-air-place.js', 'city2d-rebuild-link-plan.js',
             'city2d-rebuild-rural-stop.js', 'city2d-rebuild-link-rail-view.js',
             'city2d-rebuild-air-career.js', 'city2d-rebuild-pay.js',
             'city2d-rebuild-population.js', 'city2d-anonymous-current-street-overlay.js',
             'city2d-anonymous-route-segments.js', 'city2d-retail-model-visitors.js',
             'city2d-sealed-shop-threshold.js', 'city2d-coast-port-access.js',
             'city2d-rebuild-vehicle-resume.js', 'city2d-rebuild-scope-read.js',
             'city2d-reviewed-frontage-hold.js', 'city2d-perspective-model-layer.js',
             'city2d-academic-vocational-panel.js', 'world63-pop-catalog-staffing-ui.js',
             'city2d-rebuild-air-hops.js','city2d-rebuild-air-hops-view.js',
             'city2d-rebuild-access.js', 'city2d-rebuild-fares.js',
             'city2d-rebuild-weapon-detail.js', 'city2d-rebuild-armor-art.js',
             'city2d-rebuild-damage.js', 'city2d-rebuild-impact-art.js',
             'city2d-rebuild-air-geometry.js', 'city2d-rebuild-air-roof.js',
             'city2d-rebuild-air-airfield.js', 'city2d-rebuild-air-airport.js',
             'city2d-rebuild-air-art.js', 'city2d-rebuild-air-carriage.js',
             'city2d-rebuild-air-board.js', 'city2d-rebuild-air-window.js',
             'city2d-rebuild-air-chase.js', 'city2d-rebuild-air-guidance.js',
             'city2d-rebuild-air-sim-view.js', 'city2d-rebuild-air-sim.js',
             'city2d-rebuild-air-simulator.js', 'city2d-rebuild-link-connection.js',
             'city2d-rebuild-link-surface-view.js',
             'city2d-rebuild-air-service-view.js', 'city2d-rebuild-air-shuttle-view.js',
             'city2d-rebuild-air-chart.js', 'city2d-rebuild-air-cockpit.js',
             'city2d-rebuild-air-connection.js', 'city2d-rebuild-air-connections.js',
             'city2d-rebuild-air-course.js', 'city2d-rebuild-air-routes.js',
             'city2d-rebuild-air-crew-view.js', 'city2d-rebuild-air-dispatch.js',
             'city2d-rebuild-air-docks.js', 'city2d-rebuild-air-express.js',
             'city2d-rebuild-air-flight.js', 'city2d-rebuild-air-game.js',
             'city2d-rebuild-air-grid.js', 'city2d-rebuild-air-hall.js',
             'city2d-rebuild-air-jet-art.js', 'city2d-rebuild-air-jet.js',
             'city2d-rebuild-air-journey.js', 'city2d-rebuild-air-kinematics.js',
             'city2d-rebuild-air-plane.js', 'city2d-rebuild-air-practice.js',
             'city2d-rebuild-air-rotations.js', 'city2d-rebuild-air-space.js',
             'city2d-rebuild-air-terminal-view.js', 'city2d-rebuild-air-terminal.js',
             'city2d-rebuild-air-trip.js', 'city2d-rebuild-air-ui.css',
             'city2d-rebuild-air-ui.js', 'city2d-rebuild-air-view.js',
             'city2d-rebuild-link-bus.js', 'city2d-rebuild-link-game.js',
             'city2d-rebuild-link-ground.js', 'city2d-rebuild-link-guide.js',
             'city2d-rebuild-link-intent.js', 'city2d-rebuild-link-legacy.js',
             'city2d-rebuild-link-resume.js', 'city2d-rebuild-link-ferry.js',
             'city2d-rebuild-link-motion.js', 'city2d-rebuild-link-rail.js',
             'city2d-rebuild-link-tram.js', 'city2d-rebuild-link-view.js',
             'city2d-rebuild-link-visit.js',
             'city2d-rebuild-air-sites.js', 'city2d-rebuild-air-catalog.js',
             'city2d-rebuild-place-roads.js', 'city2d-rebuild-place-finder.js',
             'city2d-rebuild-place-centres.js', 'city2d-rebuild-place-centre-data.js',
             'city2d-rebuild-block.js', 'city2d-rebuild-compat.js',
             'city2d-rebuild-counter.js', 'city2d-rebuild-district.js',
             'city2d-rebuild-exterior.js', 'city2d-rebuild-floor.js',
             'city2d-rebuild-game.js', 'city2d-rebuild-ground.js',
             'city2d-rebuild-guide.js', 'city2d-rebuild-housing.js',
             'city2d-rebuild-interior.js', 'city2d-rebuild-interior3d.js',
             'city2d-rebuild-links.js', 'city2d-rebuild-passage.js',
             'city2d-rebuild-passage-trip.js',
             'city2d-rebuild-itinerary.js', 'city2d-rebuild-metro-city.js',
             'city2d-rebuild-metro-session.js', 'city2d-rebuild-metro-trip.js',
             'city2d-rebuild-metro-view.js', 'city2d-rebuild-metro.js',
             'city2d-rebuild-native.js', 'city2d-rebuild-physics.js',
             'city2d-rebuild-services.js', 'city2d-rebuild-session.js',
             'city2d-rebuild-streets.js', 'city2d-rebuild-transit-station.js',
             'city2d-rebuild-transit.js', 'city2d-rebuild-walkers.js',
             'city2d-rebuild-world.js', 'city2d-rebuild-yard.js',
             'city2d-rebuild-line-panel.js', 'city2d-rebuild.css',
             'city2d-map-contract.js', 'city2d-map-reader.js',
             'city2d-reviewed-map-reader-core.js', 'city2d-reviewed-map-gate.js',
             'city2d-reviewed-retention-contract.js',
             'city2d-map-updates.js', 'three-walk/vendor/three.core.min.js',
             'three-walk/vendor/three.module.min.js',
             'city2d-rural-district-shard-loader.js', 'city2d-rural-shard-index.js',
             'city2d-rural-existing-manifest.js', 'city2d-rural-existing.js',
             'city2d-rural-family-interior.js', 'city2d-rural-interior.js',
             'city2d-rural-visit-layout.js', 'city2d-rural-visit.js',
             'city2d-rural-feeder-manifest.js', 'city2d-rural-feeder-mount.js', 'city2d-rural-feeder.js',
             'city2d-rural-housing-manifest.js', 'city2d-rural-housing-mount.js', 'city2d-rural-housing.js',
             'city2d-rural-parcel-mount.js', 'city2d-rural-terrain-gate.js',
             'city2d-urban-apartment-catalogue.js', 'city2d-urban-apartment-panel.js',
             'city2d-area-budget.js', 'city2d-area-prices.js',
             'city2d-urban-family-interiors.js', 'city2d-urban-independent-interiors.js',
             'open-world.html','city2d.html','city2d.css','city2d-scene-condition.js','city2d-routine.js','city2d-leisure.js','city2d-habits.js','city2d-footfall.js','city2d-life.js','city2d-grid.js','city2d-ferry-pilot.js','city2d-coast-ferry.js','city2d-replay.js','city2d-works.js','city2d-associations.js','city2d-market.js','city2d-farm-sites.js','city2d-farm-visual.js','city2d-visual-return.js','city2d-world-calendar.js','city2d-avatar.js','city2d-reading.js','city2d-stalls.js','city2d-schools.js','city2d-enterprise.js','city2d-employment.js','city2d-occupation-panel.js','city2d-occupation-pilot.js','city2d-occupation-service-pilot.js','city2d-occupation-clinic-pilot.js','city2d-occupation-cleaning-pilot.js','city2d-employment-data.js','city2d-highway.js','city2d-national-cover.js','city2d-jet.js','city2d-institutions.js','city2d-development.js','city2d-parcels.js','city2d-aviation.js','city2d-nation-data.js','city2d-nation.js','city2d-cities.js','city2d-alignment.js','city2d-rail-land.js','city2d-rail-resume.js','city2d-rail-time.js','city2d-g102-cabin.js','city2d-rail-cover.js','city2d-hubs.js','city2d-terminal.js','city2d.js','city2d-art.js',
             'city2d-formal-population-panel.js','city2d-public-service-panel.js','city2d-occupation-catalog.js','city2d-farm-panel.js', 'city2d-municipal-panel.js','city2d-farm-crops.js',
             'city2d-population-lifecycle-pilot.js','city2d-occupation-market-pilot.js','city2d-occupation-retail-pilot.js',
             'city2d-home-interior.js','city2d-build-model.js','city2d-build-access.js','city2d-build-art.js','city2d-build-draft.js','city2d-build-editor.js','city2d-build.css',
             'city2d-aim-gesture.js','city2d-aim-practice.js','city2d-apricot-lines.js','city2d-apricot-network.js',
             'city2d-apricot-previous.js','city2d-apricot-transfer.js','city2d-crosstown.js','city2d-drive-practice.js',
             'city2d-housing-return.js','city2d-registered-owner.js','city2d-residential-units.js','city2d-road-view.js',
             'city2d-steering.js','city2d-through-service.js','city2d-vehicle-owner.js','city2d-apricot-timing.js',
             'city2d-crosstown-survey.js',
             'city2d-current-activity-scene-readout.js','city2d-current-activity-scene-readout-cache.js',
             'city2d-armory.js','city2d-armory-ui.js','city2d-armory-art.js','city2d-gear-catalog.js','city2d-weapon-art.js','city2d-police-visual.js','city2d-combat-fx.js','city2d-combat-controls.js','city2d-combat-vehicles.js','city2d-combat-parking.js','city2d-path-budget.js','city2d-vehicle-impact.js','city2d-npc-street-mobility.js','city2d-street-actions.js','city2d-street-combat.js','city2d-traffic-panic.js','city2d-equipment-panel.js','city2d-vehicle-durability.js','city2d-geometry.js','city2d-law.js','city2d-perspective.js','city2d-reactions.js','city2d-lesson.js','city2d-everyday.js','city2d-family.js','city2d-culture.js','city2d-region.js','city2d-roam.js','city2d-district-infill.js','city2d-district-infill-geography.js','city2d-district-infill-manifest.js','city2d-district-infill-polygons.js','city2d-landscape.js','city2d-sport.js','city2d-escort.js','city2d-quay.js','city2d-witness.js','city2d-trades.js','city2d-projection.js','city2d-orbit.js','city2d-twilight-visual.js','city2d-cull.js','city2d-body.js','city2d-catalog.js','city2d-coachwork.js','city2d-incident.js','city2d-cab.js','city2d-network.js','city2d-towers.js','city2d-boulevard.js','city2d-footbridge-nav.js','city2d-corridors.js','city2d-streets.js','city2d-fleet.js','city2d-traffic-desk.js','city2d-road-camera.js','city2d-junction.js','city2d-traffic.js','city2d-ambient-motion.js','city2d-drive-ground.js','city2d-depot-bays.js','city2d-depot-aprons.js','city2d-depot-title.js','city2d-two-wheel.js','city2d-traffic-clock.js','city2d-auto-nav-progress.js','city2d-bus-ride-resume.js','city2d-physical-bus.js','city2d-federal-bus.js','city2d-campus-federal-bus.js','city2d-xuelin-bus.js','city2d-bus-continuation.js','city2d-apricot-civic-geometry.js','city2d-apricot-civic-bus.js','city2d-city-bus-certified.js','city2d-bus-schedule.js','city2d-bus-shared-timetable.js','city2d-apricot-short-bus.js','city2d-interlined-bus.js','city2d-regional-bus.js','city2d-northeast-civic-bus-specs.js','city2d-city-bus-southwest.js','city2d-city-bus-south.js','city2d-city-bus-west.js','city2d-city-bus-regional-gap.js','city2d-vehicles.js','city2d-vehicle-lights.js','city2d-pocket.js','city2d-map-hud.js','city2d-official-backpack.js','city2d-service.js','city2d-atlas.js','city2d-online.js','city2d-crowd.js','city2d-npc-activity.js','city2d-settlement-population.js','city2d-transit.js','city2d-journey-guide.js','city2d-destination-search.js','city2d-waypoint.js','city2d-society.js','city2d-formal-local-scene-render.js','city2d-formal-local-scene-overlay.js','city2d-committed-scene-density.js','city2d-stride-sync.js','city2d-super-walk.js','city2d-owner-equipment-refresh.js','city2d-personal-journal.js','city2d-jobs.js','city2d-territories.js','city-lab-engine.mjs'):
    content = browser_sources.get(name, site / name).read_text().replace('city-lab-engine.mjs','city2d-engine.mjs')
    if name == 'open-world.html':
        content = map_shell(content)
    # The independently verified budget and price table already pin their imports.
    content = re.sub(r'''(city2d(?!-area-(?:budget|prices)\.js)(?:-[a-z]+)*\.(?:css|js|mjs))(?:\?v=[A-Za-z0-9._-]+)?(?=['"])''',
                     r'\1?v=r78', content)
    if namespaced and name == 'city2d.html':
        continue
    if (args.national_route_candidate or namespaced) and name == 'open-world.html':
        if content.count('<html data-module="open-world" ') != 1:
            raise ValueError('national route shell markup changed')
        content = content.replace('<html data-module="open-world" ',
                                  '<html data-module="open-world" data-nation="63" ', 1)
    if name in ('city2d.html','open-world.html') and not integrated and not namespaced:
        content = content.replace('<body>', '<body data-static-map>')
    if namespaced:
        content = re.sub(r'''(["'])/(city2d(?:-[a-z]+)*\.(?:html|css|js|mjs))\?v=r78(?=["'])''',
                         r'\1/world63-assets/\2?v=w63r1', content)
        content = re.sub(r'''(\./city2d(?:-[a-z]+)*\.(?:css|js|mjs))\?v=r78(?=["'])''',
                         r'\1?v=w63r1', content)
        if name == 'open-world.html':
            content = content.replace('<body>','<body data-world63-auth-readonly>',1)
            content = content.replace('喜乐.shop</span>', '全国地图 · 只读，不保存地图内操作</span>', 1)
        elif name == 'city2d.css':
            content += '\nbody[data-world63-auth-readonly] :is(#wallet,#streetPhone,#npcOpen,#publicWorks,#grow,#armoryOpen,#eyeToggle){display:none!important}\n'
        if scoped_play:
            if args.world63_owner_rollout:
                for key in home_modules:
                    content = content.replace('/'+key+'?v=w63r1','/'+key+'?v=w63owner3-nation296-home-'+home_tag)
            content = content.replace('?v=w63r1','?v=w63play1' if args.world63_play_fixture else '?v=w63owner3-nation296')
            if name == 'open-world.html':
                content = content.replace('data-world63-auth-readonly',
                                          'data-world63-fixture-play' if args.world63_play_fixture else 'data-world63-owner-play')
                content = content.replace('全国地图 · 只读，不保存地图内操作',
                                          '63 城本地试玩 · 数据仅在内存' if args.world63_play_fixture else '63 城 · 正式世界')
                if args.world63_owner_rollout:
                    content = content.replace('<div class="small" id="routeMode">推荐目的地</div>', '<div class="small" id="routeMode"></div>', 1)
                    content = content.replace('<strong id="step">喜乐超市</strong>', '<strong id="step"></strong>', 1)
                    content = content.replace('<div id="routeIntro">进店逛货架，或去服务台找乔粒。</div>', '<div id="routeIntro"></div>', 1)
                    content = content.replace('<body data-world63-owner-play>',
                        '<body data-world63-owner-play data-world63-map-loading>', 1)
                    viewport = '<section class="world" aria-label="可步行地图">'
                    if content.count(viewport) != 1:
                        raise ValueError('Owner map loading viewport changed')
                    content = content.replace(viewport, viewport[:-1] + ' aria-busy="true">' +
                        '<section id="world63Loading" aria-label="开放世界连接状态">'
                        '<div><h2>正在进入开放世界</h2>'
                        '<p id="world63LoadingText" role="status">正在同步你的位置和世界时间。'
                        '</p><a href="/open-world">重新连接</a></div></section>', 1)
                    if content.count('<button id="npcOpen" ') != 1:
                        raise ValueError('Owner NPC button changed')
                    content = content.replace('<button id="npcOpen" ', '<button id="npcOpen" hidden ', 1)
                    legacy_walk = '<select id="far" aria-label="跨区步行"></select>'
                    if content.count(legacy_walk) != 1:
                        raise ValueError('Owner route shortcuts markup changed')
                    content = content.replace(legacy_walk, '', 1)
                    legacy_transit = '<button id="mobility">交通</button>'
                    if content.count(legacy_transit) != 1:
                        raise ValueError('Owner transit drawer markup changed')
                    content = content.replace(legacy_transit, '', 1)
                    headers = list(re.finditer(r'<body data-world63-owner-play data-world63-map-loading>\s*<div class="frame">\s*(<header><div class="brand">[\s\S]*?</header>)(?=\s*<main>)', content))
                    if len(headers) != 1:
                        raise ValueError('Owner main map header changed')
                    header_span = headers[0].span(1)
                    main_header = headers[0].group(1)
                    if main_header.count('<button id="npcOpen" ') != 1 or main_header.count('id="world63HomeLink"') != 1:
                        raise ValueError('Owner main map header markers changed')
                    main_header = main_header.replace('<button id="npcOpen" ',
                        '<a id="world63PhoneLink" href="/phone" target="_blank" rel="noopener noreferrer" aria-label="手机（新标签页）"><span class="mapHeaderWide">手机 ↗</span><span class="mapHeaderShort" aria-hidden="true">手机</span></a><button id="npcOpen" ', 1)
                    main_header = main_header.replace('</header>',
                        '<a id="world63NpcLink" href="/neighbors" target="_blank" rel="noopener noreferrer" aria-label="官方街坊名册（新标签页）" hidden><span class="mapHeaderWide">官方街坊名册 ↗</span><span class="mapHeaderShort" aria-hidden="true">街坊</span></a></header>', 1)
                    content = content[:header_span[0]] + main_header + content[header_span[1]:]
            elif name == 'city2d-society.js':
                legacy_endpoint = "const endpoint='/api/world/society';"
                owner_endpoint = "const endpoint='/api/world/world63/society';"
                before="fetch(url,command?{method:'POST',headers:{'Content-Type':'application/json'},body:heartbeat?requestBody():pending.body,...(command.type==='stride'&&command.run===false?{keepalive:true}:{})}:{})"
                after="fetch(url,command?{method:'POST',headers:{'Content-Type':'application/json','X-Xile-Map-Mode':'national-63'},body:heartbeat?requestBody():pending.body,...(command.type==='stride'&&command.run===false?{keepalive:true}:{})}:{headers:{'X-Xile-Map-Mode':'national-63'}})"
                # Current source already has the owner endpoint and request headers.
                # Preserve that request and the separate authenticated overview read.
                if (content.count(legacy_endpoint) == 1 and content.count(before) == 1
                        and owner_endpoint not in content and after not in content):
                    content = content.replace(legacy_endpoint, owner_endpoint, 1).replace(before, after, 1)
                elif (content.count(owner_endpoint) != 1 or content.count(after) != 1
                        or legacy_endpoint in content or before in content):
                    raise ValueError('Society fixture fetch shape changed')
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
        pilot_client=re.sub(r"(city2d(?:-[a-z]+)*\.(?:css|js|mjs))(?:\?v=[A-Za-z0-9._-]+)?(?=['\"])",r'\1?v=r78',pilot_client)
        assets['/'+pilot_name]=base64.b64encode(gzip.compress(pilot_client.encode(),mtime=0)).decode()
# District geometry is requested dynamically. Package only verified index
# entries and never rewrite their bytes or evaluate the index as JavaScript.
index = (site / 'city2d-rural-shard-index.js').read_text().strip()
prefix = 'export const ruralDistrictShards='
if not index.startswith(prefix) or not index.endswith(';'):
    raise ValueError('Unexpected district shard index')
districts = json.loads(index[len(prefix):-1])
if not isinstance(districts, list) or not districts:
    raise ValueError('District shard index must be a non-empty list')
for row in districts:
    district = row['district']
    if not re.fullmatch(r'YD-(?:[A-Z0-9]+-){2,4}[A-Z0-9]+', district):
        raise ValueError('Invalid district identifier')
    name = 'rural-parcel-shard-' + district + '.js'
    if row['asset'] != '/world63-assets/' + name or '/' + name in assets:
        raise ValueError('Unexpected or duplicate shard path: ' + name)
    data = (site / name).read_bytes()
    if len(data) != row['bytes'] or hashlib.sha256(data).hexdigest() != row['sha256']:
        raise ValueError('District geometry mismatch: ' + name)
    assets['/' + name] = base64.b64encode(gzip.compress(data, mtime=0)).decode()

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
