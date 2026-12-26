# R514 combined footway / zebra patch verified in isolation

Actual active R514 100%, version 0a4ec2c8-f1aa-4c1d-b9e2-2a49a39d8661, Git 4b9214ee61d2b86e1bdabacf04e678dc9e316206, main 446e4b58a8a5ef33651cec6287771f42c7aa422ffd184fd5a54534cfab5b2299; candidate ea9fd78e81a3cbcd835e8d560d8bead994977434bf709865110e725ae96e9a76. Exact delta concatenate part1 + part2 without separator, bytes 805767, SHA256 f66a34742d219fbda4f493d8c8ebedbc2934356fa0ff0e94549583ad6ff0212e. 188 assets,55 changed (3 behavior,52 cache-only parent imports with normalization equality),133 byte identical; all seven module hashes, server logic, R514 traffic and R513 employer behavior preserved. Canonical GitHub generator 7c416e426f580278d14f7627a2efeb7c811db86e, helper 00962b5b746e7bb75c33fed2cf6d6ec04dd48c47, street f7222e9dc066a4ea31e4bc68768e893c54faea92; input verified Git blob hashes with Python. Candidate exact guide contains helper original including whitespace, street normalization exactly canonical. Rejected R513 hash remains unusable. Node24 isolated exact Worker + SQLite, 8 synthetic authenticated GET unchanged balance100, both real map cases: 5 local footway trajectories438 steps,10 dynamic occupancy waits,3 negatives; five zebra synthetic actor locations (3 safe restored,1 still wait,1 prior path unchanged), full blocked waits and clearance restores. Exit0. No production writes or deployment; official website acceptance requires release owner. Test reproduction: home frontage [7843240,8347160] → 松庭公寓 road-965959733 [7842890,8347160], only walking; initial14.58m and previous11m block. Culture馆 road-965876413 [7842116,8346508], prior stopped at [7842801,8345803], close pedestrian/traffic; normal replan no clipping. Separate 54m route not claimed fixed. Replay input JSON {mods:[{name,sha,data:gzip-base64}],delta:string}; END line; actual test script validates input hash, exact assets, canonical helper.

```
exact composition verified, server unchanged [
  '/city2d-ambient-motion.js',
  '/city2d-apricot-civic-bus.js',
  '/city2d-apricot-lines.js',
  '/city2d-apricot-network.js',
  '/city2d-apricot-previous.js',
  '/city2d-apricot-short-bus.js',
  '/city2d-apricot-transfer.js',
  '/city2d-art.js',
  '/city2d-aviation.js',
  '/city2d-birth-trial.js',
  '/city2d-boulevard.js',
  '/city2d-bus-continuation.js',
  '/city2d-bus-schedule.js',
  '/city2d-cab.js',
  '/city2d-campus-federal-bus.js',
  '/city2d-coast-ferry.js',
  '/city2d-combat-parking.js',
  '/city2d-crowd.js',
  '/city2d-depot-bays.js',
  '/city2d-drive-ground.js',
  '/city2d-everyday.js',
  '/city2d-footbridge-nav.js',
  '/city2d-footfall.js',
  '/city2d-geometry.js',
  '/city2d-hubs.js',
  '/city2d-incident.js',
  '/city2d-interlined-bus.js',
  '/city2d-isolated-lake-ui.js',
  '/city2d-journey-guide.js',
  '/city2d-junction.js',
  '/city2d-life.js',
  '/city2d-npc-activity.js',
  '/city2d-npc-street-mobility.js',
  '/city2d-orbit.js',
  '/city2d-perspective.js',
  '/city2d-physical-bus.js',
  '/city2d-pocket.js',
  '/city2d-private-motion-ui.js',
  '/city2d-region.js',
  '/city2d-regional-bus.js',
  '/city2d-road-camera.js',
  '/city2d-road-view.js',
  '/city2d-roam.js',
  '/city2d-routine.js',
  '/city2d-society.js',
  '/city2d-streets.js',
  '/city2d-terminal.js',
  '/city2d-traffic-clock.js',
  '/city2d-traffic-desk.js',
  '/city2d-traffic.js',
  '/city2d-transit.js',
  '/city2d-waypoint.js',
  '/city2d-xuelin-bus.js',
  '/city2d.js',
  '/open-world.html'
]
exact Worker 8 synthetic authenticated GET, unchanged balance100
{"realWorkerAssetGet":8,"housingAssetByteIdentical":true,"housingReferencesPreserved":true,"geometryBehaviorChanged":false,"serverUnchanged":true,"changed":["/city2d-ambient-motion.js","/city2d-apricot-civic-bus.js","/city2d-apricot-lines.js","/city2d-apricot-network.js","/city2d-apricot-previous.js","/city2d-apricot-short-bus.js","/city2d-apricot-transfer.js","/city2d-art.js","/city2d-aviation.js","/city2d-birth-trial.js","/city2d-boulevard.js","/city2d-bus-continuation.js","/city2d-bus-schedule.js","/city2d-cab.js","/city2d-campus-federal-bus.js","/city2d-coast-ferry.js","/city2d-combat-parking.js","/city2d-crowd.js","/city2d-depot-bays.js","/city2d-drive-ground.js","/city2d-everyday.js","/city2d-footbridge-nav.js","/city2d-footfall.js","/city2d-geometry.js","/city2d-hubs.js","/city2d-incident.js","/city2d-interlined-bus.js","/city2d-isolated-lake-ui.js","/city2d-journey-guide.js","/city2d-junction.js","/city2d-life.js","/city2d-npc-activity.js","/city2d-npc-street-mobility.js","/city2d-orbit.js","/city2d-perspective.js","/city2d-physical-bus.js","/city2d-pocket.js","/city2d-private-motion-ui.js","/city2d-region.js","/city2d-regional-bus.js","/city2d-road-camera.js","/city2d-road-view.js","/city2d-roam.js","/city2d-routine.js","/city2d-society.js","/city2d-streets.js","/city2d-terminal.js","/city2d-traffic-clock.js","/city2d-traffic-desk.js","/city2d-traffic.js","/city2d-transit.js","/city2d-waypoint.js","/city2d-xuelin-bus.js","/city2d.js","/open-world.html"],"unchanged":133,"memoryOnly":true,"browserExecuted":false}
{"from":[7843240,8347160],"path":[[7843148,8347160],[7843148,8347190],[7843096,8347190],[7843096,8347160],[7842890,8347160]],"ms":22.391149999995832,"road":96,"steps":104,"car":{"path":null,"waiting":true},"person":{"path":null,"waiting":true}}
{"from":[7843154,8347160],"path":[[7843148,8347160],[7843148,8347190],[7843096,8347190],[7843096,8347160],[7842890,8347160]],"ms":5.365871000001789,"road":96,"steps":83,"car":{"path":null,"waiting":true},"person":{"path":null,"waiting":true}}
{"from":[7843150,8347160],"path":[[7843148,8347160],[7843148,8347190],[7843096,8347190],[7843096,8347160],[7842890,8347160]],"ms":14.747572999993281,"road":96,"steps":82,"car":{"path":null,"waiting":true},"person":{"path":null,"waiting":true}}
{"from":[7843154,8347155],"path":[[7843148,8347155],[7843148,8347191],[7843096,8347191],[7843096,8347155],[7842890,8347155],[7842890,8347160]],"ms":3.3100000000049477,"road":96,"steps":87,"car":{"path":null,"waiting":true},"person":{"path":null,"waiting":true}}
{"from":[7843154,8347164],"path":[[7843148,8347164],[7843148,8347192],[7843096,8347192],[7843096,8347164],[7842890,8347164],[7842890,8347160]],"ms":3.9206040000062785,"road":100,"steps":82,"car":{"path":null,"waiting":true},"person":{"path":null,"waiting":true}}
negatives: clear path, road origin, >420u passed
{"xy":[7842831,8345803],"old":{"point":null,"waiting":true},"res":{"point":[7842815,8345803],"waiting":false}}
{"xy":[7842821,8345816],"old":{"point":null,"waiting":true},"res":{"point":[7842815,8345799],"approach":[7842801,8345799],"waiting":false}}
{"xy":[7842821,8345790],"old":{"point":null,"waiting":true},"res":{"point":null,"waiting":true}}
{"xy":[7842821,8345803],"old":{"point":null,"waiting":true},"res":{"point":[7842815,8345787],"approach":[7842801,8345787],"waiting":false}}
{"xy":[7842801,8345803],"old":{"point":[7842821,8345803],"waiting":false},"res":{"point":[7842821,8345803],"waiting":false}}
{"changed":3,"fullyBlocked":"waiting","cleared":"original exit restored"}

```
