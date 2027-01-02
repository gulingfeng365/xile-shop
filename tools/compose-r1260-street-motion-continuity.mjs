// Exact ordinary R1260 steering/speed source only. Shared highway owner unchanged.
import{createHash}from'node:crypto';import{gunzipSync,gzipSync}from'node:zlib';const sha=x=>createHash('sha256').update(x).digest('hex');
export const pins=Object.freeze({
  "source": "853c9e93d1f3e6e9956e9eab344ffdf0d20b706092ca991f4e9313770cbcaa16",
  "candidate": "e9f48095e390959441b42b20c3aef7ee9bb64c4a3900e9dc5609e99c4ec1fc0b",
  "citySource": "acf96f511108d7930749ecdf7174daaee00ee0c14e60213e3665917e0109e156",
  "highwayOriginal": "caf07de39746b4014d8cdb36691df87e7bdd090a095b7224d407a41286b7b561",
  "actualEntry": "50367d898220a616a9f016aa5f6bb1bf1af66e414903c12aa1c1d227b23e8724"
});
export const edits=Object.freeze([
  {
    "start": 3023,
    "end": 3206,
    "before": "export function streetMotion(speed,dt,input,braking,limit,accel,heading){\n if(braking||input.brake||!input.strength)return roadMotion(speed,dt,false,braking||input.brake,limit,accel);",
    "after": "// The original highway integrator clamps its starting speed to the new\n// top. On the ordinary street only, a changed surface/cap must preserve\n// the actually reached speed and brake/coast through the excess before\n// rejoining that same original integrator. Collision and water owners\n// still reject/stop physical strides; this is not a new road permission.\nfunction streetReleaseOverNewLimit(speed,dt,brake,limit,accel){\n const cap=Math.max(0,limit);\n if(!(speed>cap))return roadMotion(speed,dt,false,brake,limit,accel);\n const elapsed=Math.max(0,dt),decel=brake?340:85;\n const part=Math.min(elapsed,(speed-cap)/decel),next=speed-part*decel;\n const distance=(speed+next)*part*.5;\n if(part>=elapsed)return {speed:next,distance};\n const tail=roadMotion(cap,elapsed-part,false,brake,limit,accel);\n return {speed:tail.speed,distance:distance+tail.distance};\n}\nexport function streetMotion(speed,dt,input,braking,limit,accel,heading){\n if(braking||input.brake||!input.strength)return streetReleaseOverNewLimit(speed,dt,braking||input.brake,limit,accel);"
  },
  {
    "start": 4155,
    "end": 4228,
    "before": "  const v=Math.min(speed,limit),t=Math.min(dt,Math.max(0,(v-cap)/decel));",
    "after": "  const v=Math.max(0,speed),t=Math.min(dt,Math.max(0,(v-cap)/decel));"
  }
]);
export const cacheEdge=Object.freeze({"before":"'./city2d-steering.js?v=street-dr-2'","after":"'./city2d-steering.js?v=street-dr-2-surface-continuity-e9f48095e390'","start":181998,"end":182034});
export function composeR1260StreetMotionContinuity(raw){if(sha(raw)!==pins.source)throw Error('actual source');let out=raw;for(const e of edits){if(out.split(e.before).length!==2)throw Error('anchor');out=out.replace(e.before,()=>e.after)}if(sha(out)!==pins.candidate)throw Error('candidate');return out;}
function slot(entry,name){const p=JSON.stringify('/'+name)+':"',at=entry.indexOf(p);if(at<0||entry.lastIndexOf(p)!==at)throw Error('slot');const start=at+p.length,end=entry.indexOf('"',start),before=entry.slice(start,end);return {start,end,before,raw:gunzipSync(Buffer.from(before,'base64')).toString('utf8')}}
export function composeR1260StreetMotionContinuityEntry(entry){if(sha(entry)!==pins.actualEntry)throw Error('actual entry');const s=slot(entry,'city2d-steering.js'),h=slot(entry,'city2d.js'),st=composeR1260StreetMotionContinuity(s.raw);if(sha(h.raw)!==pins.citySource||h.raw.split(cacheEdge.before).length!==2)throw Error('city cache');const ct=h.raw.replace(cacheEdge.before,()=>cacheEdge.after);const rows=[[s,st],[h,ct]].map(([q,v])=>({...q,a:gzipSync(Buffer.from(v),{level:9,mtime:0}).toString('base64')})).sort((a,b)=>b.start-a.start);let out=entry;for(const q of rows)out=out.slice(0,q.start)+q.a+out.slice(q.end);let inv=out;for(const q of rows.slice().reverse())inv=inv.slice(0,q.start)+q.before+inv.slice(q.start+q.a.length);if(inv!==entry)throw Error('packed inverse');return {entry:out,steering:st,city:ct,sha:sha(out),inverseExact:true};}
