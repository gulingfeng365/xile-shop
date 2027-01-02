// Independent R1260 renderer spans for already-authored, unsigned sanitary/
// changing fixture concepts. No map, geometry, authority, asset load or game
// execution. The original interior visibility/collision owns the fixtures.
import {createHash} from 'node:crypto';import {gunzipSync,gzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
const sha=x=>createHash('sha256').update(x).digest('hex');
export const actualPins=Object.freeze({entry:'50367d898220a616a9f016aa5f6bb1bf1af66e414903c12aa1c1d227b23e8724',
 interior:'7219314ebda9d74df6d0142805c0ea62ecab265e19e0f237f5fb17d9c3279343',
 interior3d:'847f4a2ce264f47e919201e66fcfa5fd53567e6ffd709c95fbb15ab83c9980e4',
 floor:'b4385bd5ea55bd8ab7160e3ab1c32cb2f0f5e81766cd084af83b572940157fa3',
 services:'647dad72c9f36fde371daf0d24e97bf2e004ee4074b1498d3c9a9a00b652f0a9',
 housing:'d580cf36ef1f8a1bdbd85497a1a2654a553f96bcafebed2565af7fe84abd729d'});
export const originalSpanPins=Object.freeze({interior:'9560dd96afb1c5c61ce2c2f579e981dc38ea7a97d2c7e2712925f622363c8fb1',interior3d:'b6a5f252e6dedbbc2abec6b6e1fab1ed6c7955a98ee097dbda0be3972a621738'});
export const fixtureKinds=Object.freeze(['toilet','toilet-envelope','privacy-screen','sanitary-privacy-screen-envelope','changing-locker-envelope','changing-bench-envelope','shower-envelope']);
const leaves={interior:'city2d-rebuild-interior.js',interior3d:'city2d-rebuild-interior3d.js',floor:'city2d-rebuild-floor.js',services:'city2d-rebuild-services.js',housing:'city2d-rebuild-housing.js'};
const patch=Object.freeze({interior:{
 begin:'function detail(',end:'function paint(',anchor:"    case 'sanitary':case 'washbasin':\n",insertion:"    // Render only explicitly authored proposed fixture kinds. The existing\n    // layout already filters visibility and owns their exact footprints.\n    case 'toilet':case 'toilet-envelope':\n      box('#5c7b7e',10,68,80,29,6);box('#f5f7ef',14,70,72,24,6);\n      box('#d4e1d9',19,73,62,5,2);box('#8faeab',65,77,8,7,2);\n      oval(c,'#729490',50,40,44,37);\n      oval(c,'#fffdf4',50,38,39,34);\n      oval(c,'#a2c6c8',50,40,28,24);\n      oval(c,'#e0efee',50,39,21,17);\n      oval(c,'#76aab0',50,44,14,9);\n      box('#e0e8df',38,64,24,9,3);break;\n    case 'privacy-screen':case 'sanitary-privacy-screen-envelope':\n      box('#4a6767',0,0,100,100);\n      if(w>=h){\n        box('#92aaa0',3,13,94,74);box('#d4dfd5',6,13,88,10);\n        box('#536e6a',0,0,5,100);box('#536e6a',95,0,5,100);\n      }else{\n        box('#92aaa0',13,3,74,94);box('#d4dfd5',13,6,10,88);\n        box('#536e6a',0,0,100,5);box('#536e6a',0,95,100,5);\n      }break;\n    case 'changing-locker-envelope': {\n      const enclosed=v.rooms?.find(q=>q.kind==='changing'&&x>=q.rect[0]&&y>=q.rect[1]&&x+w<=q.rect[0]+q.rect[2]&&y+h<=q.rect[1]+q.rect[3]);\n      const front=(!enclosed||x+w/2<enclosed.rect[0]+enclosed.rect[2]/2)?92:0;\n      box('#42656b',0,0,100,100,4);box('#a0b9b5',5,5,90,90,3);\n      box('#d1ddd2',9,9,82,9);box('#6f9694',10,22,80,5);\n      box('#526f70',front,4,8,92);box('#ebeee0',front,56,8,18,2);break;\n    }\n    case 'changing-bench-envelope':\n      box('#5a7777',6,16,12,68,3);box('#5a7777',82,16,12,68,3);\n      for(let i=0;i<3;i++){\n        box('#9c7149',0,4+i*31,100,28,3);\n        box('#d2ad7f',4,6+i*31,92,5,2);\n      }break;\n    case 'shower-envelope':\n      box('#638b8e',0,0,100,100,6);box('#f0f4e9',4,4,92,92,5);\n      box('#bcd3ce',9,9,82,82,4);\n      oval(c,'#607d80',50,55,11,11);oval(c,'#eaf2e8',50,55,7,7);\n      for(let i=0;i<3;i++)box('#607d80',44,50+i*5,12,1);\n      box('#5d7d7e',42,2,16,20,3);oval(c,'#ddede8',50,22,16,7);break;\n"
},interior3d:{
 begin:'function furnish(',end:'function texture(',anchor:"    case 'washbasin':case 'sanitary':\n",insertion:"    // New authored solid fixture kinds only; keep exact measured x/z\n    // extents and use the same existing instanced batches. No new loop.\n    case 'toilet':case 'toilet-envelope':\n      add(.34,.22,.32,.45,0,.27,'#c7d9d4','round');\n      add(.1,.04,.8,.72,.25,.19,'#fafcf3','round');\n      add(.2,.13,.6,.5,.407,.04,'#759b9c','round');\n      add(.29,.2,.42,.36,.431,.012,'#d7ebea','round');\n      add(.15,.7,.7,.28,.02,.76,'#f1f5ed');\n      add(.13,.69,.74,.3,.77,.035,'#ffffff');\n      add(.67,.78,.12,.09,.805,.018,'#78a2a3');break;\n    case 'privacy-screen':case 'sanitary-privacy-screen-envelope': {\n      const top=Math.min(1.82,height-.04);if(top<=.26)break;\n      fill(0,.1,'#486567');fill(.1,top-.16,'#91aaa1');fill(top-.06,.06,'#486567');\n      if(w>=d)for(const a of [0,.94])add(a,0,.06,1,0,top,'#596f70');\n      else for(const b of [0,.94])add(0,b,1,.06,0,top,'#596f70');\n      break;\n    }\n    case 'changing-locker-envelope': {\n      const enclosed=v.rooms?.find(q=>q.kind==='changing'&&x>=q.rect[0]&&y>=q.rect[1]&&x+w<=q.rect[0]+q.rect[2]&&y+d<=q.rect[1]+q.rect[3]);\n      const right=!enclosed||x+w/2<enclosed.rect[0]+enclosed.rect[2]/2;\n      const top=Math.min(1.82,height-.04);if(top<=.35)break;\n      fill(0,.065,'#426469');add(.04,.04,.92,.92,.065,top-.13,'#a0b9b5');\n      add(0,0,1,1,top-.065,.065,'#6e9694');\n      add(right ? .93 : 0,.06,.07,.88,.1,top-.18,'#c5d5ca');\n      add(right ? .98 : 0,.6,.02,.13,top*.48,.13,'#4c696b');\n      for(let i=0;i<3;i++)add(right ? .98 : 0,.17+i*.16,.02,.1,top*.82,.014,'#5c7977');\n      break;\n    }\n    case 'changing-bench-envelope':\n      for(const a of [.06,.84]){\n        add(a,.1,.1,.1,0,.38,'#587476');\n        add(a,.8,.1,.1,0,.38,'#587476');\n      }\n      for(let i=0;i<3;i++)add(0,.04+i*.31,1,.28,.38,.07,'#bd9469');\n      break;\n    case 'shower-envelope': {\n      const top=Math.min(1.98,height-.05);if(top<=.3)break;\n      fill(0,.065,'#769b99');add(.04,.04,.92,.92,.065,.035,'#e8f1e9');\n      add(.42,.45,.16,.16,.1,.014,'#628386','round');\n      add(.45,.04,.1,.075,.1,top-.18,'#728f90');\n      add(.42,.06,.16,.28,top-.1,.055,'#718f90');\n      add(.33,.29,.34,.16,top-.12,.055,'#d8e9e5','round');\n      break;\n    }\n"
}});
export function packedFixtureLeaf(entry,key){
 const file=leaves[key];if(!file)throw Error('unknown fixture leaf');const p=JSON.stringify('/'+file)+':"',a=entry.indexOf(p);
 if(a<0||entry.indexOf(p,a+1)!==-1)throw Error('nonunique actual packed leaf');
 const start=a+p.length,end=entry.indexOf('"',start),encoded=entry.slice(start,end);
 if(!/^[A-Za-z0-9+/=]+$/.test(encoded))throw Error('invalid original gzip leaf');
 const source=gunzipSync(Buffer.from(encoded,'base64')).toString('utf8');return {start,end,encoded,source,sha256:sha(source)};
}
export function fixtureSourceSpan(key,source){
 const p=patch[key];if(!p)throw Error('unknown fixture renderer span');
 const a=source.indexOf(p.begin),b=source.indexOf(p.end,a);
 if(a<0||b<=a||source.indexOf(p.begin,a+1)!==-1||source.indexOf(p.end,b+1)!==-1)throw Error('nonunique original renderer functions');
 return {start:a,end:b,source:source.slice(a,b)};
}
// An integration coordinator may supply a reviewed composite leaf hash.
// Original drawing function span must still be byte-identical. This allows
// separate threshold/import/door fixes outside the span without accepting
// a modified existing renderer or overlapping edit.
export function composeSanitaryFixtureSpan(key,source,expectedParentSha=actualPins[key]){
 if(typeof expectedParentSha!=='string'||! /^[a-f0-9]{64}$/.test(expectedParentSha)||sha(source)!==expectedParentSha)throw Error('exact reviewed fixture parent required');
 const p=patch[key],span=fixtureSourceSpan(key,source);
 if(sha(span.source)!==originalSpanPins[key]||span.source.split(p.anchor).length!==2||source.includes(p.insertion))throw Error('actual renderer span differs');
 const next=span.source.replace(p.anchor,()=>p.insertion+p.anchor),out=source.slice(0,span.start)+next+source.slice(span.end);
 if(out.split(p.insertion).length!==2||out.replace(p.insertion,'')!==source)throw Error('exact fixture inverse failed');
 return {source:out,sha256:sha(out),parentSha:expectedParentSha,originalSpanSha:sha(span.source),newSpanSha:sha(next),insertionBytes:Buffer.byteLength(p.insertion),actualFormalFixtures:0,formalWriteAuthorized:false,mayActivate:false};
}
export const cacheTag='sanitary-fixture-art-v1';
export const fixtureDirectCacheEdges=Object.freeze({floor:['city2d-rebuild-interior.js','city2d-rebuild-interior3d.js'],interior3d:['city2d-rebuild-interior.js']});
// Direct cache references only. The coordinator owns transitive versioning
// of the combined floor/scene/worker graph; this does not repack/deploy it.
export function fixtureCacheOnly(key,source,expectedSha=actualPins[key]){
 if(!fixtureDirectCacheEdges[key]||sha(source)!==expectedSha)throw Error('exact approved direct cache parent required');
 let next=source;const changes=[];
 for(const name of fixtureDirectCacheEdges[key]){
  const needle="'./"+name+"?v=",a=next.indexOf(needle),b=next.indexOf("'",a+needle.length);
  if(a<0||b<0||next.indexOf(needle,b+1)!==-1)throw Error('nonunique direct fixture cache edge');
  const old=next.slice(a,b+1);if(!/^'\.\/[A-Za-z0-9.-]+\.js\?v=[A-Za-z0-9.-]+(?:&retry=1)?'$/.test(old)||old.includes(cacheTag))throw Error('invalid fixture cache edge');
  const value=old.includes('&retry=1')?old.replace('&retry=1','-'+cacheTag+'&retry=1'):old.slice(0,-1)+'-'+cacheTag+"'";
  next=next.slice(0,a)+value+next.slice(b+1);changes.push({old,value});
 }
 let inverse=next;for(const q of changes.slice().reverse()){if(inverse.split(q.value).length!==2)throw Error('fixture cache inverse');inverse=inverse.replace(q.value,q.old);}
 if(inverse!==source)throw Error('fixture cache inverse differs');return {source:next,sha256:sha(next),changes};
}
export function originalFixtureRenderInputs(entry){
 if(sha(entry)!==actualPins.entry)throw Error('exact actual R1260 entry required');
 const input=Object.fromEntries(Object.keys(leaves).map(k=>[k,packedFixtureLeaf(entry,k)]));
 for(const [k,v] of Object.entries(input))if(v.sha256!==actualPins[k])throw Error('actual fixture leaf mismatch '+k);
 // Neither original signed-source housing nor original service furniture
 // emits any proposed fixture kind; no new fixture is injected here.
 for(const k of ['housing','services'])for(const type of fixtureKinds)
  assert.ok(!input[k].source.includes("'"+type+"'")&&!input[k].source.includes('"'+type+'"'),'unexpected original type '+type);
 return input;
}
export function fixtureRenderPlan(entry){
 const i=originalFixtureRenderInputs(entry),two=composeSanitaryFixtureSpan('interior',i.interior.source),
  three=composeSanitaryFixtureSpan('interior3d',i.interior3d.source),
  floorCache=fixtureCacheOnly('floor',i.floor.source),threeCache=fixtureCacheOnly('interior3d',three.source,three.sha256);
 const states={interior:two,interior3d:threeCache,floor:floorCache},slots=[];
 for(const [key,v] of Object.entries(states)){const o=i[key],encoded=gzipSync(Buffer.from(v.source),{level:9}).toString('base64');
  assert.equal(gunzipSync(Buffer.from(encoded,'base64')).toString('utf8'),v.source);
  slots.push({key,start:o.start,end:o.end,originalEncodedSha:sha(o.encoded),replacement:encoded,leafSha:v.sha256,encodedSha:sha(encoded)});
 }
 return {slots,independentSpans:{interior:two,interior3d:three},directCache:{floor:floorCache,interior3d:threeCache},actualFormalFixtures:0,formalWriteAuthorized:false,mayActivate:false,transitiveCacheCoordinatorRequired:true};
}
