import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';import {fileURLToPath} from 'node:url';import {resolve} from 'node:path';
import {writeState} from './storage.mjs';
const esbuild=await import(process.env.XILE_SCHOOL_ESBUILD_MODULE??'esbuild');
const {Miniflare}=await import(process.env.XILE_POP_NATIVE_D1_MODULE??'miniflare');
const root=fileURLToPath(new URL('../../',import.meta.url)),read=p=>readFileSync(root+p,'utf8');
const bundle=await esbuild.build({absWorkingDir:root,stdin:{contents:"export {default} from './tools/world63-g07-school-authority-fixture.mjs';",resolveDir:root,sourcefile:'fixture-worker.mjs'},bundle:true,write:false,plugins:[{name:'fixture-cache-suffix',setup(build){build.onResolve({filter:/^\..*\?v=/},args=>({path:resolve(args.resolveDir,args.path.split('?')[0])}))}}],platform:'browser',format:'esm',target:'es2022',define:{'globalThis.process':'{"env":{"CITY_NATIONAL":"1"}}'}});
const mf=new Miniflare({host:'127.0.0.1',port:0,telemetry:{enabled:false},workers:[{config:{name:'school-authority-isolated-test',compatibilityDate:'2025-04-01',manifest:{mainModule:'entry.mjs',modules:{'entry.mjs':{type:'esm',contents:bundle.outputFiles[0].text}}},env:{XILE_DB:{type:'d1',id:crypto.randomUUID(),dev:{remote:false}}}}}]});
try{
 await mf.ready;const db=await mf.getD1Database('XILE_DB');
 const ddl=(file,name)=>{const s=read(file),m=s.match(new RegExp('CREATE TABLE IF NOT EXISTS '+name+'(?:\\s|\\()','m'));assert(m,name);return s.slice(m.index,s.indexOf(';',m.index)+1)};
 await db.batch([ddl('database/schema.sql','users'),...['society_world','society_entities'].map(n=>ddl('database/migrations/city2d-society.sql',n))].map(s=>db.prepare(s)));
 const state={format:2,now:Date.UTC(2026,11,21,0),people:{'test-parent':{cid:'parent',generation:1,avatar:{age:8}}},firms:[{sector:5,city:0,worksite:{plotId:'road-964043736'}},{sector:5,city:0,worksite:{plotId:'wrong'}}],npcs:[],cases:[],projects:[]};
 await db.batch([db.prepare("INSERT INTO users VALUES('test-parent','test-parent','','',0,'')"),...writeState(db,state,1)]);
 const run=async mode=>(await mf.dispatchFetch('https://fixture.invalid/'+mode)).json();
 assert.deepEqual(await run('good'),{verified:true,formal:true,teacher:true,registrar:true});
 const negatives=['no-install','no-owner','stale','wrong-generation','wrong-time','self-avatar','young','wrong-firm','household','no-consent','street','choice','assignment-stale','registrar-not-authorized'];
 for(const mode of negatives)assert.equal((await run(mode)).verified,false,mode);
 const actor=state.people['test-parent'];actor.students={child:{school:0,mastery:99}};
 await db.prepare("UPDATE society_entities SET body=? WHERE kind='people' AND entity_id='test-parent'").bind(JSON.stringify(actor)).run();
 assert.equal((await run('good')).verified,false,'unbound legacy book');
 delete actor.students;actor.deceased=true;
 await db.prepare("UPDATE society_entities SET body=? WHERE kind='people' AND entity_id='test-parent'").bind(JSON.stringify(actor)).run();
 assert.equal((await run('good')).verified,false,'deceased');
 assert.equal((await db.prepare('SELECT version FROM society_world').first()).version,1);
 console.log(JSON.stringify({native:true,syntheticOwnerFixture:true,positive:1,denials:negatives.length+2,readOnly:true}));
}finally{await mf.dispose()}
