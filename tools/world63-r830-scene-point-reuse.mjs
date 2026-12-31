// Offline exact artifact candidate. No file/API writes, deployment, routing,
// static topology or authority changes. Exact named two-module slots only.
import {createHash} from 'node:crypto';
export const R830_SCENE_PINS=Object.freeze({
  "parent": {
    "scene": "6e8dde998c6f850ebb86f324401a71234e520fa7efec6a311c5d6c2253282ae0",
    "append": "a46914b0c4b7a5b554b7cd0244146d4e69ac1b0878dd1e173d5894614accc96b"
  },
  "after": {
    "scene": "f4129acd7554b741803294e823cca29af3d6191a3cc753baf0d905f6d009d574",
    "append": "2486bbb8933ce312313adafb2d7bcfc4b6c0b1305c3403f19dbe588ad926eb6c"
  },
  "main": "ec7fe308e00c0db24911633b22aa0a0959cfc5f6a8e494701301f26035d92d0a"
});
const patch={
  "ops": [
    [
      "scene",
      "function O9(t,e,o,n,r){",
      "function O9(t,e,o,n,r,requestMemo=null){"
    ],
    [
      "scene",
      "const routeLocalPoints=new Map;let routeLocalCount=0;function routeLocalLegal(x,y){const column=routeLocalPoints.get(x);if(column?.has(y))return column.get(y);const ok=h2(t,e,[x,y]);if(routeLocalCount<24000){const rows=column??new Map;if(!column)routeLocalPoints.set(x,rows);rows.set(y,ok);routeLocalCount++}return ok}",
      "const routeLocalPoints=new Map;let routeLocalCount=0;const shared=requestMemo?(requestMemo.districts.get(e.id)??new Map):null;if(shared&&!requestMemo.districts.has(e.id))requestMemo.districts.set(e.id,shared);function routeLocalLegal(x,y){const column=routeLocalPoints.get(x),sharedColumn=shared?.get(x);if(column?.has(y))return column.get(y);if(sharedColumn?.has(y))return sharedColumn.get(y);const ok=h2(t,e,[x,y]);if(routeLocalCount<24000){const rows=column??new Map;if(!column)routeLocalPoints.set(x,rows);rows.set(y,ok);routeLocalCount++}if(shared&&requestMemo.count<24000){const rows=sharedColumn??new Map;if(!sharedColumn)shared.set(x,rows);rows.set(y,ok);requestMemo.count++}return ok}"
    ],
    [
      "scene",
      "function z9(t,e,o,n){",
      "function z9(t,e,o,n,requestMemo=null){"
    ],
    [
      "scene",
      "let s=Z9(t,e,o,n);",
      "let s=Z9(t,e,o,n,requestMemo);"
    ],
    [
      "scene",
      "function Z9(t,e,o,n){",
      "function Z9(t,e,o,n,requestMemo=null){"
    ],
    [
      "scene",
      "let b=O9(t,r,c.position,E.position,n.topologyRevision);",
      "let b=O9(t,r,c.position,E.position,n.topologyRevision,requestMemo);"
    ],
    [
      "scene",
      "if(batchVisual&&batchJobs.length){const batchValues=await g10BatchSceneVisual(t,batchJobs,r);",
      "if(batchVisual&&batchJobs.length){const batchValues=await g10BatchSceneVisual(t,batchJobs,r);const requestMemo={districts:new Map,count:0};"
    ],
    [
      "segment",
      "route:O9",
      "route:(...args)=>O9(...args,requestMemo)"
    ],
    [
      "segment",
      ":z9(e,G,g,r);",
      ":z9(e,G,g,r,requestMemo);"
    ],
    [
      "scene",
      "for(const shard of appendShards.values())if(shard&&!await appendScene.stillActive(t,r,shard))return J4(\"scene-changed-during-read\")",
      "const checkedAppendScopes=new Set;for(const shard of appendShards.values())if(shard){const key=publicVisual&&batchVisual&&typeof appendScene.activeScopeKey===\"function\"?appendScene.activeScopeKey(r,shard):null;if(key&&checkedAppendScopes.has(key))continue;if(!await appendScene.stillActive(t,r,shard))return J4(\"scene-changed-during-read\");if(key)checkedAppendScopes.add(key)}"
    ],
    [
      "append",
      "const appendStillActive=async(db,scope,shard)=>",
      "const activeScopeKey=(scope,shard)=>shard?.append===true&&[scope?.epochId,shard.planHash,shard.activationId,shard.approvalId].every(S)&&Number.isSafeInteger(scope?.epochAt)?JSON.stringify([scope.epochId,scope.epochAt,shard.planHash,shard.activationId,shard.approvalId]):null;\nconst appendStillActive=async(db,scope,shard)=>"
    ],
    [
      "append",
      "stillActive:appendStillActive,publicOrigin",
      "stillActive:appendStillActive,activeScopeKey,publicOrigin"
    ]
  ],
  "begin": "if(batchVisual&&batchJobs.length){const batchValues=await g10BatchSceneVisual(t,batchJobs,r);",
  "end": "if(!await g0(t,r,publicVisual))return J4(\"scene-changed-during-read\")"
};
const sha=s=>createHash('sha256').update(s,'utf8').digest('hex');
const one=(s,a,b)=>{const i=s.indexOf(a);if(i<0||s.indexOf(a,i+1)>=0)throw Error('missing or non-unique scene patch slot');return s.slice(0,i)+b+s.slice(i+a.length)};
export function transformSceneModules(input,{reverse=false,expected=null}={}){
 if(typeof input?.scene!=='string'||typeof input?.append!=='string')throw Error('two complete JS modules required');
 const pin=expected??(reverse?R830_SCENE_PINS.after:R830_SCENE_PINS.parent);
 if(sha(input.scene)!==pin.scene||sha(input.append)!==pin.append)throw Error('scene/append parent pin mismatch');
 let {scene,append}=input;
 const ops=reverse?[...patch.ops].reverse().map(([k,a,b])=>[k,b,a]):patch.ops;
 for(const [k,a,b] of ops){
  if(k==='append')append=one(append,a,b);
  else if(k==='scene')scene=one(scene,a,b);
  else{const i=scene.indexOf(patch.begin),j=scene.indexOf(patch.end,i);if(i<0||j<0)throw Error('batch visual boundaries missing');scene=scene.slice(0,i)+one(scene.slice(i,j),a,b)+scene.slice(j)}
 }
 const after={scene:sha(scene),append:sha(append)},want=reverse?R830_SCENE_PINS.parent:R830_SCENE_PINS.after;
 if(!expected&&(after.scene!==want.scene||after.append!==want.append))throw Error('R830 output pin mismatch');
 return Object.freeze({scene,append,after});
}
export const R830_SCENE_PATCH=Object.freeze(patch);
