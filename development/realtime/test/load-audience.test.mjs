import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {auditAudience} from '../fixtures/load/audience.mjs';
import {summary} from '../fixtures/load/summary.mjs';

// Derive expected group sizes directly from the specified arrival wave,
// independently of the area key function used by the stress server.
function crowd(active){
 return Array.from({length:1000},(_,i)=>{
  const alias='p'+i,contact='p'+(i^1);
  const size=!active?20:i<650?650:i<660?10:20;
  const mark=active&&i<500?{flag:'procession',placard:'assembly'}:{};
  const mate={alias:contact,tier:0,...mark},tile={alias:'rt-density.20m.1.1',tier:3,count:size-2};
  return {ch:{state:'live',self:{alias},views:new Map([[contact,mate],[tile.alias,tile]])}};
 });
}
function trial(change=()=>{}){
 const audit=auditAudience('gathering',1000);
 const outside=crowd(false),meeting=crowd(true);
 audit.sample(outside,0,300000,'before');
 audit.sample(outside,30000,300000,'during');
 change(meeting);
 audit.sample(meeting,48000,300000,'during');
 audit.sample(meeting,240100,300000,'dispersion');
 audit.sample(outside,260000,300000,'dispersion');
 audit.sample(outside,280000,300000,'after');
 audit.sample(outside,300000,300000,'final');
 const q=JSON.parse(gunzipSync(readFileSync(new URL('../evidence/load/mixed-initial.json.gz',import.meta.url))))[1];
 q.client.audience=audit.report();
 return q;
}
test('steady and post-release probes include every viewer, even with zero additional WS frames',()=>{
 const q=trial(),s=summary(q);
 assert.equal(s.audience.rounds,5);
 assert.equal(s.audience.transitions,2);
 const {during,final}=s.audience.phase;
 assert.deepEqual([during.maxVisible,during.markers,during.checks,final.checks,final.maxVisible],[650,500,1000,1000,20]);
 for(const key of ['privacy','markers','audience','audience-sample'])assert.ok(!s.flags.includes(key));
 q.client.audience.phase.final.checks=0;
 assert.throws(()=>summary(q),/final audience/);
});
test('reject foreign viewers, private markers, incorrect anonymous totals, duplicate bodies and missing companions',()=>{
 const q=trial(c=>{
  c[998].ch.views.set('p2',{alias:'p2',tier:1});
  c[1].ch.views.get('p0').flag='wrong';
  c[501].ch.views.get('p500').flag='private';
  c[5].ch.views.get('rt-density.20m.1.1').count-=3;
  c[7].ch.views.set('bad',{alias:'p7',tier:0});
  c[9].ch.views.delete('p8');
  c[10].ch.state='retry';
  c[11].ch.self.alias='p10';
 });
 const s=summary(q);
 assert.ok(s.flags.includes('privacy')&&s.flags.includes('audience'));
 const r=s.audience.phase.during;
 for(const key of ['over','under','markedOutside','missingMarker','outOfScope','overlaps','missingPartner','offline','wrongIdentity'])
  assert.ok(r[key]>0,key);
 assert.equal(s.audience.phase.final.maxGap,0);
});
