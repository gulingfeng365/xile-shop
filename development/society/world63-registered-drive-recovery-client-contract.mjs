// Private client incremental contract — no networking, position writes, local
// storage, fake receipt generation, or production activation. Ordinary
// heartbeat must first return an actual original server-accepted anchor
// associated with one exact locally observed frame sequence.
const H=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x),N=x=>Number.isSafeInteger(x)&&x>=0;
const pose=x=>x&&Number.isSafeInteger(x.x)&&Number.isSafeInteger(x.y)&&Number.isFinite(x.angle);
const samePose=(a,b)=>pose(a)&&pose(b)&&a.x===b.x&&a.y===b.y&&Math.abs(Math.atan2(Math.sin(a.angle-b.angle),Math.cos(a.angle-b.angle)))<1e-9;
const sameOwner=(a,b)=>!!a&&!!b&&['scope','cid','generation','revision','geometryPin'].every(k=>a[k]===b[k]);
const fail=reason=>Object.freeze({ready:false,reason,writes:0});
function prepareOriginalRegisteredPath({trace,acceptedAnchor,anchor,requestId}={},raw=false){
 // acceptedAnchor is request-local receipt from future original heartbeat,
 // never a local prediction nor arbitrary matching coordinate. This is a
 // source contract; R1248 heartbeat has no such mounted receipt yet.
 if(!trace||!Array.isArray(trace.frames)||!acceptedAnchor||acceptedAnchor.source!=='world63-own-registered-drive-anchor-accepted-v1'||
    anchor?.source!=='world63-own-registered-drive-path-anchor-v1'||!H(anchor.anchorRef)||
    acceptedAnchor.anchorRef!==anchor.anchorRef||!sameOwner(trace,anchor)||!sameOwner(acceptedAnchor,anchor)||
    !N(acceptedAnchor.frameSeq)||!samePose(acceptedAnchor.pose,anchor.pose)||typeof requestId!=='string'||!/^[a-zA-Z0-9_-]{1,128}$/.test(requestId))return fail('original-accepted-anchor-missing');
 const matches=trace.frames.map((f,i)=>f.seq===acceptedAnchor.frameSeq?i:-1).filter(i=>i>=0);
 if(matches.length!==1)return fail('original-local-frame-missing');
 const start=matches[0],first=trace.frames[start];
 if(!samePose(first.pose,anchor.pose)||!Number.isFinite(first.observedAt)||first.observedAt<0||trace.truncated===true)return fail('original-trace-prefix-not-exact');
 const tail=trace.frames.slice(start+1);if(!tail.length||tail.length>(raw?256:64))return fail('original-path-window-exceeded');
 let prev=first,elapsed=0;const samples=[];
 for(const frame of tail){
  if(!N(frame.seq)||frame.seq!==prev.seq+1||!pose(frame.pose)||!Number.isFinite(frame.observedAt)||frame.observedAt<=prev.observedAt)return fail('local-frame-discontinuity');
  // Integer difference of observed monotonic local frame times; only a
  // claim, never a substitute for the server's elapsed receipt clock.
  // Do not fit a line, skip curved frames, or create an artificial delay
  // to make original v1's 100ms floor pass.
  const durationMs=Math.floor(frame.observedAt)-Math.floor(prev.observedAt);
  if(durationMs<(raw?1:100)||durationMs>5000)return fail(raw?'raw-physical-time-discontinuity':'raw-physics-frame-needs-v2-contract');
  elapsed+=durationMs;if(elapsed>320000)return fail('original-path-window-exceeded');
  samples.push(Object.freeze({seq:samples.length+1,durationMs,pose:Object.freeze({...frame.pose})}));prev=frame
 }
 return Object.freeze({ready:true,prospectiveOnly:true,writes:0,request:Object.freeze({...(raw?{format:'registered-path-raw-frame-v2'}:{}),anchorRef:anchor.anchorRef,requestId,samples:Object.freeze(samples)})})
}

// Explicit private protocol selection. Future route must not silently switch
// parsers from an unapproved client body. Raw v2 still carries every point.
export const prepareOriginalRegisteredPathV1=input=>prepareOriginalRegisteredPath(input,false);
export const prepareOriginalRegisteredRawPathV2=input=>prepareOriginalRegisteredPath(input,true);
