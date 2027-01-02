// Static source paint recorder, no browser, official game, runtime, network, or data writes.
// The four fixtures are exact existing signed XLC ground.walkwayTransitions paths.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {stageR1263TransitionEntry,transitionEdits} from './compose-r1263-walkway-transition-texture.mjs';
const fixtures=[
  {
    "bounds": [
      7901040,
      8323920,
      840,
      720
    ],
    "record": [
      {
        "axis": 1,
        "half": 12,
        "points": [
          [
            7901304,
            8324528
          ],
          [
            7901308.962601303,
            8324546.666666667
          ],
          [
            7901321.36910456,
            8324565.333333333
          ],
          [
            7901337.497558795,
            8324584
          ],
          [
            7901353.626013029,
            8324602.666666667
          ],
          [
            7901366.032516287,
            8324621.333333333
          ],
          [
            7901370.99511759,
            8324640
          ]
        ],
        "clear": true,
        "finalOnSeam": true
      },
      {
        "axis": 1,
        "half": 12,
        "points": [
          [
            7901616,
            8324528
          ],
          [
            7901611.037398697,
            8324546.666666667
          ],
          [
            7901598.63089544,
            8324565.333333333
          ],
          [
            7901582.502441205,
            8324584
          ],
          [
            7901566.373986971,
            8324602.666666667
          ],
          [
            7901553.967483713,
            8324621.333333333
          ],
          [
            7901549.00488241,
            8324640
          ]
        ],
        "clear": true,
        "finalOnSeam": true
      }
    ]
  },
  {
    "bounds": [
      7900200,
      8323200,
      840,
      720
    ],
    "record": [
      {
        "axis": 0,
        "half": 12,
        "points": [
          [
            7900344,
            8323484
          ],
          [
            7900320,
            8323488.962674061
          ],
          [
            7900296,
            8323501.369359214
          ],
          [
            7900272,
            8323517.498049912
          ],
          [
            7900248,
            8323533.62674061
          ],
          [
            7900224,
            8323546.033425763
          ],
          [
            7900200,
            8323550.996099824
          ]
        ],
        "clear": true
      },
      {
        "axis": 0,
        "half": 12,
        "points": [
          [
            7900344,
            8323796
          ],
          [
            7900320,
            8323791.037325939
          ],
          [
            7900296,
            8323778.630640786
          ],
          [
            7900272,
            8323762.501950088
          ],
          [
            7900248,
            8323746.37325939
          ],
          [
            7900224,
            8323733.966574237
          ],
          [
            7900200,
            8323729.003900176
          ]
        ],
        "clear": true
      }
    ]
  }
];
const oldBody=transitionEdits[1].old;
const file=process.env.R1263_ENTRY_PATH;
const pointEq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
function recorder(scale,angle){
 let state={clip:null};const stack=[],operations=[];let path=[];
 const map=(x,y)=>[31+scale*(x*Math.cos(angle)-y*Math.sin(angle)),-17+scale*(x*Math.sin(angle)+y*Math.cos(angle))];
 return {operations,get clean(){return !state.clip&&!stack.length},
 c:{save(){stack.push({...state})},restore(){assert.ok(stack.length);state=stack.pop()},
   beginPath(){path=[]},moveTo(x,y){path.push(map(x,y))},lineTo(x,y){path.push(map(x,y))},closePath(){},
   fill(){operations.push({type:'fill',path:path.slice(),clip:state.clip})},
   clip(){state.clip=path.slice()},
   stroke(){operations.push({type:'stroke',path:path.slice(),clip:state.clip})},
   fillRect(x,y,w,h){operations.push({type:'rect',path:[map(x,y),map(x+w,y),map(x+w,y+h),map(x,y+h)],clip:state.clip})}}}
}
test('exact original polygons remain filled; all new paint clipped and bounded',async()=>{
 assert.ok(file,'supply exact immutable R1263_ENTRY_PATH');
 const result=await stageR1263TransitionEntry(readFileSync(file,'utf8'));
 const src=result.changed['city2d-rebuild-exterior.js'];
 const get=(from,to)=>{const a=src.indexOf(from),b=src.indexOf(to,a);assert.ok(a>=0&&b>a);return src.slice(a,b)};
 const rect=get('function rect(','function oval('),poly=get('function polygon(','function label(');
 const helper=get('function paintWalkwayTransition(','export function drawRebuildExterior(');
 const call=Function('c','transition','local','bounds',rect+poly+
   "const metre=24,paving='#d8c7a3';const overlaps=(a,b)=>a[0]<b[0]+b[2]&&a[0]+a[2]>b[0]&&a[1]<b[1]+b[3]&&a[1]+a[3]>b[1];"+helper+
   'return paintWalkwayTransition(c,transition,local,bounds)');
 const prior=Function('c','walkwayTransitions','local',poly+"const paving='#d8c7a3';"+oldBody);
 let cases=0,maxOps=0;
 for(const {bounds,record} of fixtures)for(const q of record){
   assert.equal(q.half,12);assert.equal(q.points.length,7);assert.equal(q.clear,true);
   const local=([x,y])=>[x-bounds[0],y-bounds[1]],raw=JSON.stringify(q);
   for(const zoom of [.5,1,2.5])for(const angle of [0,.37]){
     const a=recorder(zoom,angle),b=recorder(zoom,angle);
     prior(a.c,[q],local);call(b.c,q,local,bounds);
     assert.equal(a.operations.length,1);
     assert.deepEqual(b.operations[0],a.operations[0]);
     const extra=b.operations.slice(1);
     assert.equal(extra.filter(x=>x.type==='stroke').length,3);
     assert.ok(extra.filter(x=>x.type==='rect').length>=3&&extra.filter(x=>x.type==='rect').length<=6);
     for(const x of extra)assert.ok(pointEq(x.clip,a.operations[0].path),'all new paint confined to original polygon, under transform');
     assert.equal(b.clean,true);assert.equal(JSON.stringify(q),raw);
     cases++;maxOps=Math.max(maxOps,extra.length);
   }
   const absent=recorder(1,0);
   call(absent.c,q,([x,y])=>[x-bounds[0]+10000,y-bounds[1]+10000],bounds);
   assert.equal(absent.operations.length,0);assert.equal(absent.clean,true);
 }
 assert.equal(cases,24);assert.ok(maxOps<=9);
 console.log(JSON.stringify({actualSignedFixtures:4,transformCases:cases,maxExtraOperations:maxOps,offViewportNoPaint:4,sourceOnly:true,officialAcceptance:false}));
 assert.ok(src.includes("for(const transition of walkwayTransitions)paintWalkwayTransition(c,transition,local,bounds);"));
 assert.equal(src.split("'#78897e'").length,4); // original 3 shoulder anchors, unchanged
});