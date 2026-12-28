// Private disposable test of the original authenticated application and
// account triggers. Only aggregate classifications can leave this process.
import {useSample} from '../src/current-use.mjs';
import {check} from '../src/calibration.mjs';

export async function currentUse(visit){
  check(process.env.CITY_NATIONAL==='1','isolated national fixture only');
  const {guest,sandbox}=await import('../../../society/preview.mjs');
  const {world63OwnerEntry}=await import('../../../society/world63-owner-entry.mjs');
  const {readState}=await import('../../../society/storage.mjs');
  const {create,act}=await import('../../../society/model.mjs');
  const {districtSites,developmentEntrance}=await import('../../../../site/city2d-development.js');
  const {shiftMs}=await import('../../../../site/city2d-jobs.js');
  const env=sandbox(),{db}=env;
  try{
    const owner=await guest(db,2000),app=world63OwnerEntry({});
    const clock={worldMs:shiftMs,rate:50,paused:false,revision:1};
    Object.assign(env,{SOCIETY:'enabled',WORLD63_OWNER_ROLLOUT:'owner-approved-v1',
      WORLD_CLOCK:{fetch:()=>Response.json(clock)}});
    const state=create(clock.worldMs);
    act(state,owner.id,{type:'avatar',age:28,height:170,gender:'女',build:0,hair:0,outfit:0});
    for(const f of state.firms)f.stock=64;
    const [door,build]=districtSites.filter(s=>s.slot===2&&s.city>=2).slice(0,2).map(s=>s.id);
    state.development??={};state.development[door]={kind:1,phase:'open'};
    db.prepare('INSERT INTO society_world VALUES(1,1,?)').run(JSON.stringify(state));
    const at=spot=>db.prepare('INSERT OR REPLACE INTO society_presence VALUES(?,?,?,?,?,?,?)')
      .run(owner.id,'local-test',spot.room,Math.round(spot.x),Math.round(spot.y),0,Date.now());
    const read=async()=>({...await readState(env.XILE_DB),account:owner.id,
      balance:db.prepare('SELECT deposit FROM bank_accounts WHERE user_id=?').get(owner.id).deposit});
    const origin='https://fixture-use.invalid';
    let index=0;
    const send=async command=>{
      const res=await app.fetch(new Request(origin+'/api/world/world63/society',{method:'POST',
        headers:{Origin:origin,Cookie:'__Host-xile_session='+owner.token,'X-Xile-Map-Mode':'national-63',
          'Content-Type':'application/json'},body:JSON.stringify(command)}),env);
      const data=await res.json();
      check(res.ok,'upstream '+command.type+' '+command.op+' '+res.status+' '+(data.code??data.error));
      return data;
    };
    const shop=op=>({type:'enterprise',id:door,op});
    const group=(op,extra={})=>({type:'association',op,group:1,...extra});
    const commands=[shop('register'),shop('deposit'),shop('withdraw'),shop('open'),shop('order'),
      {type:'association',op:'create',city:2,name:'隔离测试社',circle:9},
      group('register',{name:'试算商号',industry:6,form:0}),group('fund'),group('dividend'),group('claim'),
      {type:'develop',id:build,kind:1}];
    for(const command of commands){
      at(command.type==='develop'?{...developmentEntrance(build),room:'street'}:{room:door+':1',x:420,y:250});
      command.request='xl5-macro-use-'+(++index);
      const before=await read();
      await send(command);
      const after=await read();
      const receipt=db.prepare('SELECT actor,request_id,command,delta,version,world_ms FROM society_receipts WHERE actor=? AND request_id=?')
        .get(owner.id,command.request);
      await send(command);
      const again=await read();
      check(again.version===after.version&&again.balance===after.balance&&receipt,'repeated use payment');
      await visit({before,after,receipt});
    }
  }finally{db.close()}
}

export async function sample(){
  const data=useSample();
  await currentUse(pair=>{
    check(data.read(pair)==='observed'&&data.read(pair)==='replay','sample replay');
  });
  return data.totals();
}
if(import.meta.main)console.log(JSON.stringify(await sample(),null,2));
