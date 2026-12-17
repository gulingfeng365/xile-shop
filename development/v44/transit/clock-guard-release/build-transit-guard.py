"""Build an exact-path-only Worker from the production Pages deployment's GitHub source."""
from pathlib import Path
import hashlib
import sys

baseline = Path(sys.argv[1]).read_bytes()
expected = 'bd81ce9b5dcea3ff937cd528f3ea66a9cc1b6002'
actual = hashlib.sha1(f'blob {len(baseline)}\0'.encode()+baseline).hexdigest()
if actual!=expected:
    raise SystemExit('Source differs from the deployment-referenced Pages Git blob')
source = baseline.decode('utf-8')

def block(a,b):
    start=source.index(a)
    return source[start:source.index(b,start)]

prefix = (
    '// Isolated transit guard candidate; one route, existing authority and reservations.\n'
    '// Canonical Pages deployment references 6a330b5bf440bdd70d7443188c9382c767ac4c55.\n'
    '// Frozen world is readable. Only a new reserve/cancel may mutate, when the same DB is running.\n'
)
common = (
    block('var __defProp', '// _lib.js')+
    block('var COOKIE_NAME', 'var PBKDF2_ITERATIONS')+
    block('function json(', 'function randomToken(')+
    block('async function sha256(', 'function toBase64(')+
    block('async function currentUser(', 'async function readJson(')
)
clock = block('// Authoritative game time lives in D1.', 'const worldClockEndpoint=')
transit = block('// M44. Requires currentUser, sameOrigin, json and worldNowMs','// M45 • public curriculum')

def patch(text, old, new):
    if text.count(old)!=1:
        raise SystemExit(f'Patch locator appeared {text.count(old)} times: {old}')
    return text.replace(old,new,1)

clock = patch(clock,
    'if (row.floor_day_index === snap.dayIndex',
    'if (row.paused !== 0) return snap; // A paused or unknown clock is read-only.\n    if (row.floor_day_index === snap.dayIndex')
clock = patch(clock,
    'AND server_ms<?1 AND ?3=(SELECT MAX(revision) FROM xile_world_segments)',
    'AND server_ms<?1 AND ?3=(SELECT MAX(revision) FROM xile_world_segments)\n      AND EXISTS(SELECT 1 FROM xile_world_now WHERE paused=0)')

transit = patch(transit, "const requests=[capacity,db.prepare('SELECT rate FROM xile_world_now')];",
                         "const requests=[capacity,db.prepare('SELECT * FROM xile_world_now')];")
transit = patch(transit, 'return {ok:true,worldMs:now,rate:clock.results[0].rate,signedIn:Boolean(owner),station,active,choices,history,stops:transitStops};', '''const clockRow=clock.results[0];
  const clockVerified=clockRow?.paused===0||clockRow?.paused===1;
  return {ok:true,worldMs:now,rate:clockRow?.paused===0?clockRow.rate:0,clockVerified,
    signedIn:Boolean(owner),station,active,choices,history,stops:transitStops};''')
transit = patch(transit, 'WHERE w.world_ms>=?9 AND w.world_ms<?7',
                         'WHERE w.paused=0 AND w.rate>0 AND w.world_ms>=?9 AND w.world_ms<?7')
transit = patch(transit, 'AND (SELECT world_ms FROM xile_world_now)>=MAX(created_ms,?4)',
                         'AND EXISTS(SELECT 1 FROM xile_world_now WHERE paused=0 AND rate>0)\n      AND (SELECT world_ms FROM xile_world_now)>=MAX(created_ms,?4)')
transit = patch(transit, "return await transitReplay(db,owner,c)||json({error:'预留未成功。",
                         "return await transitReplay(db,owner,c)||await transitClockPause(db)||json({error:'预留未成功。")
transit = patch(transit, "return await transitReplay(db,owner,c)||json({error:'未找到可取消的预留",
                         "return await transitReplay(db,owner,c)||await transitClockPause(db)||json({error:'未找到可取消的预留")
transit = patch(transit, 'async function worldTransit(request,env){', '''async function transitClockPause(db){
  const clock=await db.prepare('SELECT * FROM xile_world_now').first();
  if(clock?.paused===1)return json({error:'世界时间已暂停，仍可查看班表和行程，暂不能预留或取消。'},423);
  return clock?.paused===0&&clock.rate>0?null:json({error:'无法确认世界时钟状态，暂不能预留或取消。'},503);
}
async function worldTransit(request,env){''')
transit = patch(transit, '    const now=await worldNowMs(db);', '''    if(write){
      const paused=await transitClockPause(db);
      if(paused)return paused;
    }
    const now=await worldNowMs(db);''')
out = prefix+common+clock+transit+'''export default {fetch(request,env){
  if(new URL(request.url).pathname!=='/api/world/transit')return json({error:'未开放。'},404);
  return worldTransit(request,env);
}};
'''
Path(sys.argv[2]).write_text(out,encoding='utf-8')
