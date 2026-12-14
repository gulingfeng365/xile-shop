import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {parseInput,route} from './worker.mjs';
import {spawnSync} from 'node:child_process';
const history=[];
const PY=`import sys,sqlite3,json
raw=json.load(sys.stdin)
db=sqlite3.connect(':memory:')
db.row_factory=sqlite3.Row
db.execute('pragma foreign_keys=on')
try:
 for h in raw['history']:
  if h.get('script'): db.executescript(h['sql'])
  else: db.execute(h['sql'],h['params']).fetchone()
  db.commit()
 x=raw['current']
 if x.get('script'):
  db.executescript(x['sql']);res=None
 else:
  res=db.execute(x['sql'],x['params']).fetchone()
 db.commit()
 print(json.dumps({'result':dict(res) if isinstance(res,sqlite3.Row) else res}))
except sqlite3.Error as exc:
 db.rollback(); print(json.dumps({'error':str(exc)}))
`;
function use(sql,params=[],script=false){
 const r=spawnSync('python3',['-c',PY],{encoding:'utf8',input:JSON.stringify({history,current:{sql,params,script}})});
 if(r.status!==0)throw Error(r.stderr);
 const o=JSON.parse(r.stdout);if(o.error)throw Error(o.error);history.push({sql,params,script});return o.result;
}
const db={prepare(sql){return {bind(...p){return {async first(){return use(sql,p)}};}};}};
const env={XILE_DB:db,XILE_OWNER_UID:'owner'};
const fixture=`CREATE TABLE users(id TEXT PRIMARY KEY,username TEXT NOT NULL COLLATE NOCASE UNIQUE,password_salt TEXT NOT NULL,password_hash TEXT NOT NULL,balance INTEGER NOT NULL DEFAULT 0,created_at TEXT NOT NULL);
CREATE TABLE player_uids(public_uid INTEGER PRIMARY KEY AUTOINCREMENT,user_id TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE);
CREATE TABLE sessions(token_hash TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,expires_at TEXT NOT NULL,created_at TEXT NOT NULL);
CREATE TABLE mail_fixture(id TEXT PRIMARY KEY,recipient TEXT REFERENCES users(id),body TEXT NOT NULL);
INSERT INTO users VALUES('owner','admin_name','salt0','hash0',1,'2026-01-01T00:00:00.000Z'),('target','target_login','salt1','hash1',21,'2026-01-01T00:00:00.000Z'),('other','existing','salt2','hash2',11,'2026-01-01T00:00:00.000Z');
INSERT INTO player_uids(user_id) VALUES('owner'),('target'),('other');
INSERT INTO mail_fixture VALUES('id1','target','a historical row');`;
const origin='https://xn--fjqs1p.shop',path='/api/admin/player-nickname';
const cookie='__Host-xile_session=';
const body={uid:'100002',nickname:' Nick_New ',reason:'站务测试',requestId:'b96d5f92-d5f7-4f9a-8e11-8ca988057a5b'};
const tokenOwner='a'.repeat(43),tokenOther='b'.repeat(43),tokenTarget='c'.repeat(43),tokenExpired='d'.repeat(43);
const digest=x=>createHash('sha256').update(x).digest('hex');
function req({method='POST',token=tokenOwner,payload=body,from=origin,query='',site='same-origin'}={}){
 const headers={'Sec-Fetch-Site':site};if(token)headers.Cookie=cookie+token;if(from)headers.Origin=from;
 if(method==='POST')headers['Content-Type']='application/json';
 const init={method,headers};if(method==='POST')init.body=JSON.stringify(payload);
 return route(new Request(origin+path+query,init),env);
}
try{
 use(fixture,[],true);use(readFileSync(new URL('./migration.sql',import.meta.url),'utf8'),[],true);
 for(const [t,u,e] of [[tokenOwner,'owner','2099'],[tokenOther,'other','2099'],[tokenTarget,'target','2099'],[tokenExpired,'owner','2000']])use('INSERT INTO sessions VALUES(?,?,?,?)',[digest(t),u,e+'-01-01T00:00:00.000Z','1999-01-01T00:00:00.000Z']);
 assert.deepEqual(parseInput(body),{...body,nickname:'nick_new'});
 assert.equal(parseInput({...body,uid:100002}),null);
 assert.equal(parseInput({...body,nickname:'a$!'}),null);
 assert.equal(parseInput({...body,reason:'evil\u202E'}),null);
 assert.equal((await req({token:''})).status,401);
 assert.equal((await req({token:tokenExpired})).status,401);
 assert.equal((await req({token:tokenOther})).status,403);
 assert.equal((await req({from:'https://example.com'})).status,403);
 assert.equal((await req({site:'cross-site'})).status,403);
 assert.equal((await req({from:''})).status,403);
 assert.equal((await req({payload:{...body,uid:'100001'}})).status,409);
 assert.equal((await req({payload:{...body,uid:'100005'}})).status,404);
 assert.equal((await req({payload:{...body,nickname:'existing'}})).status,409);
 assert.deepEqual(await (await req()).json(),{ok:true,nickname:'nick_new'});
 assert.deepEqual(await (await req()).json(),{ok:true,nickname:'nick_new'});
 assert.equal((await req({payload:{...body,nickname:'other_new'}})).status,409);
 assert.deepEqual(use('SELECT username,password_salt,password_hash,balance FROM users WHERE id=?',['target']),{username:'target_login',password_salt:'salt1',password_hash:'hash1',balance:21});
 assert.deepEqual(use('SELECT recipient,body FROM mail_fixture WHERE id=?',['id1']),{recipient:'target',body:'a historical row'});
 assert.deepEqual(use('SELECT COUNT(*) n FROM xile_player_display_name_audit'),{n:1});
 assert.deepEqual(use('SELECT old_nickname,new_nickname FROM xile_player_display_name_audit'),{old_nickname:'target_login',new_nickname:'nick_new'});
 assert.equal((await req({payload:{...body,nickname:'Nick_New',uid:'100003',requestId:'b96d5f92-d5f7-4f9a-8e11-8ca988057a5c'}})).status,409);
 assert.equal((await req({method:'GET',token:tokenOther,query:'?uid=100002'})).status,403);
 assert.deepEqual(await (await req({method:'GET',token:tokenTarget})).json(),{ok:true,uid:'100002',nickname:'nick_new'});
 assert.deepEqual(await (await req({method:'GET',query:'?uid=100002'})).json(),{ok:true,uid:'100002',nickname:'nick_new'});
 assert.throws(()=>use('INSERT INTO users VALUES(?,?,?,?,?,?)',['new','NICK_NEW','s','p',0,'d']),/nickname_name_unavailable/);
 assert.throws(()=>use("UPDATE xile_player_display_name_audit SET reason='changed'"),/nickname_audit_immutable/);
 assert.throws(()=>use("DELETE FROM xile_player_display_name_audit"),/nickname_audit_immutable/);
 assert.equal((await req({payload:{...body,nickname:'target_login',requestId:'b96d5f92-d5f7-4f9a-8e11-8ca988057a5d'}})).status,200);
 assert.deepEqual(use('SELECT COUNT(*) n FROM xile_player_display_name_audit'),{n:2});
 console.log('PASS: nine migration statements, owner-only rename, CSRF and session expiry, independent credential identity, audit/replay, both uniqueness directions and scoped reads.');
}finally{}
