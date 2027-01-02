import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {SourceTextModule} from 'node:vm';
const H=s=>createHash('sha256').update(s).digest('hex'),git=b=>createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex'),entry=readFileSync(process.argv[2],'utf8'),rawBytes=readFileSync(process.argv[3]),gridBytes=readFileSync(process.argv[4]),nationBytes=readFileSync(process.argv[5]);
const manifest=JSON.parse(readFileSync(new URL('./manifest.json',import.meta.url),'utf8')),proof=JSON.parse(readFileSync(new URL('./geometry-proof.json',import.meta.url),'utf8'));
assert.equal(H(entry),manifest.base.entry);assert.equal(git(rawBytes),manifest.geometry.gitBlob);assert.equal(git(gridBytes),manifest.sourcePins.grid);assert.equal(git(nationBytes),manifest.sourcePins.nationData);
const raw=JSON.parse(rawBytes),unpacked=new Map([...entry.matchAll(/"\/([^"]+?\.js)":"(H4sI[A-Za-z0-9+/=]+)"/g)].map(m=>[m[1],gunzipSync(Buffer.from(m[2],'base64')).toString('utf8')]));const candidate=new Map();
for(const leaf of manifest.candidate.leaves){const old=unpacked.get(leaf.name);assert.equal(H(old),leaf.oldSHA);let next=old;for(const[a,b]of manifest.spans[leaf.name]){assert.equal(next.split(a).length,2);next=next.replace(a,b)}let reverse=next;for(const[a,b]of [...manifest.spans[leaf.name]].reverse()){assert.equal(reverse.split(b).length,2);reverse=reverse.replace(b,a)}assert.equal(reverse,old);assert.equal(H(next),leaf.sha);candidate.set(leaf.name,next);new SourceTextModule(old);new SourceTextModule(next)}
for(const [k,path]of [['links','city2d-rebuild-links.js'],['physics','city2d-rebuild-physics.js'],['streets','city2d-rebuild-streets.js']])assert.equal(H(unpacked.get(path)),manifest.sourcePins[k]);
// Execute only the exact static mathematical owners. No browser/native game,
// account, storage or local game session. National grid is explicitly fixed.
const modules={};function staticModule(key,source,names){const imports=[...source.matchAll(/^import \{([\s\S]*?)\} from ['"]\.\/city2d-([^?'"]+)\.js(?:\?[^'"]*)?['"];\s*$/gm)],env={document:{documentElement:{dataset:{nation:'63'}}}};
 for(const m of imports){const o=modules[m[2]]??{};for(const p of m[1].split(',')){const [n,as]=p.trim().split(/\s+as\s+/);if(n in o)env[as??n]=o[n]}}
 for(const m of imports)source=source.replace(m[0],'');source=source.replace(/^export\s+/gm,'');return modules[key]=new Function(...Object.keys(env),source+'\nreturn {'+names.split(' ').join(',')+'}')(...Object.values(env));}
staticModule('nation-data',nationBytes.toString('utf8'),'seats land');const grid=staticModule('grid',gridBytes.toString('utf8'),'national across deep metre pixelsPerKm streetRow blockCoords blockKey coreI coreJ anchors placeBlock coreX coreY streetMotionMs localLane streetTop streetInset');
assert.equal(grid.national,true);assert.equal(grid.metre,24);
const module=(key,names)=>staticModule(key,unpacked.get('city2d-'+key+'.js'),names);
const block=module('rebuild-block','streetX streetY streetRect contains overlaps directions lane parkingDepth parkingLength walkLine verge pavement frontSetback layoutBlock fromFloor toFloor crossingWidth');
module('map-contract','mapFormat buildingPrefix requireId verifySpec segmentId rectangle streetSegment routeMetres');const district=module('rebuild-district','openDistrict readBlock').openDistrict(raw);
const physics=module('rebuild-physics','clip terrainClear');module('rebuild-streets','streetId createStreetNetwork shortestPath');const links=module('rebuild-links','settlementStreets crossesWater bridgeDeckRect bridgeRails');
const oldGround=module('rebuild-ground','streetGround').streetGround(district),nextGround=staticModule('rebuild-ground',candidate.get('city2d-rebuild-ground.js'),'streetGround').streetGround(district);
const local=links.settlementStreets(raw.footways),endpoints=new Map();
for(const {edge:[i,j,axis]}of raw.footways.bridges)for(const p of [[i,j],[i+1-axis,j+axis]])endpoints.set(p.join(','),p);
assert.equal(raw.footways.bridges.length,16);assert.equal(endpoints.size,22);
const ext=candidate.get('city2d-rebuild-exterior.js'),extract=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i);assert(i>=0&&j>i);return s.slice(i,j)};
const painter=new Function('overlaps',extract(ext,'function rect(','function oval(')+extract(ext,'function paintVerifiedBridgeDecks(','function paintVerifiedBridgeWet(')+'return paintVerifiedBridgeDecks')(block.overlaps);
const trace=(bounds,decks,wet)=>{let ops=[],c={fillStyle:null,save(){ops.push(['save'])},restore(){ops.push(['restore'])},beginPath(){ops.push(['begin'])},rect(...r){ops.push(['clipRect',...r])},clip(){ops.push(['clip'])},fillRect(...r){ops.push(['fill',this.fillStyle,...r])}};painter(c,bounds,([x,y,...p])=>[x-bounds[0],y-bounds[1],...p],decks,wet);return ops};
let fills=0;for(const [i,j]of endpoints.values()){const sf=local.surface(i,j),bounds=[i*840,grid.streetTop(j),840,560+grid.streetInset(j)];const prior=oldGround.lookup(i,j),current=nextGround.lookup(i,j);assert.deepEqual(current.bridgeDecks,sf.decks);
 for(const k of ['bounds','changed','terrain','bridgeWet','bridgeRails','bridgeSolids'])assert.deepEqual(current[k],prior[k],k);
 assert(!sf.decks.some(d=>sf.wet.some(w=>block.overlaps(d,w))));
 const ops=trace(bounds,sf.decks,sf.wet),actual=ops.filter(x=>x[0]==='fill'),expected=sf.decks.filter(r=>block.overlaps(bounds,r)).map(r=>['fill','#aeb4b3',r[0]-bounds[0],r[1]-bounds[1],r[2],r[3]]);
 assert.deepEqual(actual,expected);assert.deepEqual(ops.slice(0,4),[['save'],['begin'],['clipRect',0,0,bounds[2],bounds[3]],['clip']]);assert.deepEqual(ops.at(-1),['restore']);fills+=actual.length;
 const expectedRow=proof.rows.find(r=>r.i===i&&r.j===j);assert.deepEqual(expectedRow.decks,sf.decks);assert.deepEqual(expectedRow.wet,sf.wet);assert.deepEqual(expectedRow.rails,sf.rails);
}
assert.equal(fills,32);
const end=local.surface(9560,11562),bounds=[9560*840,grid.streetTop(11562),840,560+grid.streetInset(11562)],p=proof.localSample.qa,q=proof.localSample.safe,w=proof.localSample.wet;
assert(end.decks.some(r=>block.contains(r,...p,8)));assert(end.decks.some(r=>block.contains(r,...q,8)));assert(!end.decks.some(r=>block.contains(r,...w)));assert(end.wet.some(r=>block.contains(r,...w)));
assert.equal(oldGround.clear(p,q,8),true);assert.equal(nextGround.clear(p,q,8),true);assert.equal(oldGround.clear(w),false);assert.equal(nextGround.clear(w),false);
const segment=oldGround.segment(9560,11561,1);assert.deepEqual(segment,nextGround.segment(9560,11561,1));assert(segment.sidewalks.some(r=>block.contains(r,...p)));assert(!segment.sidewalks.some(r=>block.contains(r,...q)));
for(const e of [[9560,11562,1],[9559,11562,0],[9560,11562,0]]){assert.equal(oldGround.segment(...e),null);assert.equal(nextGround.segment(...e),null)}
for(const bad of [[null,end.wet],[end.decks,null],[[[1,2,0,4]],end.wet],[end.decks,[[8030976,8325048,1,1]]]])assert.deepEqual(trace(bounds,...bad),[]);
const originalExterior=unpacked.get('city2d-rebuild-exterior.js');assert.equal(extract(originalExterior,'function roads(','// Roof equipment'),extract(ext,'function roads(','// Roof equipment'));
const channel=ext.indexOf('    channels(c,bounds,visible,local);'),deck=ext.indexOf('    paintVerifiedBridgeDecks(c,bounds,local,bridgeDecks,bridgeWet);',channel),road=ext.indexOf('    roads(c,visible.sort',deck),wet=ext.indexOf('    paintVerifiedBridgeWet(c,bounds,visible,local,bridgeWet);',road);assert(channel>=0&&deck>channel&&road>deck&&wet>road);
console.log(JSON.stringify({sourceOnly:true,bridgeCount:16,tiles:22,exactClippedDeckFills:32,wetOverlap:0,malformedNoPaint:4,oldNewClearAndTopologyExact:true,originalRoadPaintExact:true,wholeESMSyntax:12}));
