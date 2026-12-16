// Synthetic storage benchmark. No server requests, production DB, or real identities.
import {DatabaseSync} from 'node:sqlite';
import {gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {mkdtempSync, readFileSync, rmSync, statSync} from 'node:fs';
import {tmpdir, cpus, totalmem} from 'node:os';
import assert from 'node:assert/strict';
import {generate, delta, restore, catalog} from '../site/city2d-build-model.js';

const start=performance.now();
const sizes=[100,1000,10000,100000].filter(n=>n<=Number(process.argv[2]??100000));
assert(sizes.length);
const file=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8');
const schema=file('database/migrations/city2d-society.sql');
const trial=file('development/society/build-preview.mjs');
const hash=s=>createHash('sha256').update(s).digest('hex');
const text=JSON.stringify;
const results=[];
const ddl=['trial_build','trial_assets'].map(name=>{
  const statement=trial.match(new RegExp('CREATE TABLE IF NOT EXISTS '+name+"[^']+"))?.[0];
  assert(statement);
  return statement;
}).join(';')+';'+schema.match(/CREATE TABLE IF NOT EXISTS society_receipts[^;]+;/)[0]
  +schema.match(/CREATE INDEX IF NOT EXISTS society_bank_history[^;]+;/)[0];

// Derive unique, reproducible UUID-shaped asset IDs. Keep sufficient entropy for gzip.
function id(key){
  const h=hash(key);
  return h.slice(0,8)+'-'+h.slice(8,12)+'-4'+h.slice(13,16)+'-8'+h.slice(17,20)+'-'+h.slice(20,32);
}
function sample(type,unit){
  const plan=generate(unit);
  assert.equal(plan.v,1);
  if(type==='default')return plan;
  plan.floor=2;
  if(type==='light')return plan;
  plan.paper=1;
  plan.ceiling=3;
  plan.items[0].x=380;
  plan.items[2].x=640;
  plan.walls[0].door=275;
  plan.labels={'30_90':type==='commercial'?'接待处':'书房'};
  if(type==='custom'){
    plan.walls=[{id:'partition',x:315,y:90,length:435,vertical:true,door:240}];
    plan.items.forEach(i=>i.stored=true);
  }
  const count={deep:1,commercial:2,custom:12,assets:48}[type];
  for(let i=0;i<count;i++)plan.items.push({
    id:id(unit+'/'+i),kind:'chair',x:345+i%8*50,y:340+Math.floor(i/8)*50,
    r:i%4,stored:type==='assets'&&i>=8
  });
  return plan;
}

// Independent gzip streams per 262144 UTF-16 code units. Flush also at each checkpoint.
function meter(){
  let bytes=0,gzip=0,buffer='';
  function flush(){
    if(buffer)gzip+=gzipSync(buffer,{level:1}).length;
    buffer='';
  }
  return {
    add(s){bytes+=Buffer.byteLength(s)-1;buffer+=s;if(buffer.length>=262144)flush()},
    read(){flush();return [bytes,gzip]}
  };
}
function run(type,path){
  const db=new DatabaseSync(path);
  try{
    db.exec('PRAGMA page_size=4096; PRAGMA journal_mode=DELETE; PRAGMA cache_size=-786432;'+ddl);
    const build=db.prepare('INSERT INTO trial_build VALUES(?,?,?)');
    const asset=db.prepare('INSERT INTO trial_assets VALUES(?,?,?)');
    const receipt=db.prepare('INSERT INTO society_receipts VALUES(?,?,?,?,?,?)');
    const full=meter(),diff=meter(),assets=meter(),audit=meter();
    const floors=type==='commercial'?3:1;
    let done=0,assetCount=0;
    for(const size of sizes){
      const since=performance.now();
      db.exec('BEGIN');
      for(let n=done;n<size;n++){
        const actor='user:'+id('actor'+n);
        for(let f=1;f<=floors;f++){
          const unit='home:'+f+':'+(100001+n);
          const plan=sample(type,unit);
          const change=delta(unit,plan);
          if(n<20)assert.deepEqual(restore(unit,change),plan);
          full.add(text(plan)+'\n');
          if(type==='default'){assert.equal(change,null);continue}
          const body=text(change);
          diff.add(body+'\n');
          build.run(unit,1,body);
          let cost=0;
          for(const {id:key,kind} of plan.items){
            if(key.length!==36)continue;
            cost+=catalog[kind].price;
            asset.run(key,actor,0);
            assets.add(text([key,actor,0])+'\n');
            assetCount++;
          }
          const eventId=id('event'+unit);
          const digest=hash(text({eventId,revision:0,plan}));
          const version=n*floors+f;
          const row=[actor,'build:'+eventId,digest,-cost,version,1700000000000+version];
          receipt.run(...row);
          audit.add(text(row)+'\n');
        }
      }
      db.exec('COMMIT');
      const pages=Object.fromEntries(db.prepare('SELECT name,sum(pgsize) AS bytes FROM dbstat GROUP BY name')
        .all().map(({name,bytes})=>[name,bytes]));
      const sqlite=statSync(path).size;
      // SQLite reserves the page containing the pending lock byte at offset 0x40000000.
      pages.lockBytePage=sqlite>0x40000000?4096:0;
      assert.equal(Object.values(pages).reduce((a,b)=>a+b,0),sqlite);
      assert.equal(db.prepare('SELECT count(*) AS n FROM trial_assets').get().n,assetCount);
      const raw=[full,diff,assets,audit].map(m=>m.read());
      const row={type,size,units:size*floors,assetCount,raw,sqlite,pages,
        elapsedMs:Math.round(performance.now()-since)};
      results.push(row);
      console.error(type,size,sqlite,row.elapsedMs);
      done=size;
    }
  }finally{db.close()}
}
const cgroup=key=>{try{return readFileSync('/sys/fs/cgroup/'+key,'utf8').trim()}catch{return null}};
const dir=mkdtempSync(tmpdir()+'/build-storage-');
try{
  for(const type of ['default','light','deep','custom','commercial','assets']){
    const path=dir+'/'+type+'.sqlite';
    run(type,path);
    rmSync(path);
  }
}finally{rmSync(dir,{recursive:true,force:true})}
console.log(text({node:process.version,cpu:cpus()[0].model,cpuLimit:cgroup('cpu.max'),
  memoryBytes:totalmem(),memoryLimit:cgroup('memory.max'),maxRSSKiB:process.resourceUsage().maxRSS,
  template:1,modelSHA256:hash(file('site/city2d-build-model.js')),ddl,
  elapsedMs:Math.round(performance.now()-start),results},null,2));
