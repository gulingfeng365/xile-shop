const assert=require('node:assert/strict'),zlib=require('node:zlib'),crypto=require('node:crypto'),vm=require('node:vm');
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
async function run(data){
 const sources={};for(const [n,a] of Object.entries(data.assets)){const s=zlib.gunzipSync(Buffer.from(a.chunks.join(''),'base64')).toString();assert.equal(sha(s),a.sha,n);sources[n]=s}
 const one=(s,a,b)=>{assert.equal(s.split(a).length,2,a.slice(0,70));return s.replace(a,()=>b)};
 const st=sources['/city2d-steering.js']+data.helper,city=data.changes.city.reduce((s,[a,b])=>one(s,a,b),sources['/city2d.js']),css=data.changes.css.reduce((s,[a,b])=>one(s,a,b),sources['/city2d.css']);
 let shell=data.changes.shell.reduce((s,[a,b])=>one(s,a,b),sources['/open-world.html']);
 for(const [pat,asset] of [[/(?:\.\/|\/)city2d\.js\?v=[^"']+/g,city],[/(?:\.\/|\/)city2d\.css\?v=[^"']+/g,css]]){
  const found=shell.match(pat);assert.equal(found.length,1);shell=one(shell,found[0],found[0]+'-auto-transmission-'+sha(asset).slice(0,12));
 }
 for(const [name,s] of [['/city2d-steering.js',st],['/city2d.js',city],['/city2d.css',css],['/open-world.html',shell]])assert.equal(sha(s),data.proof.assets.find(x=>x.name===name).newSha,name);
 new vm.SourceTextModule(city);new vm.SourceTextModule(st);
 const highway=sources['/city2d-highway.js'];const i=highway.indexOf('export function roadMotion('),end=highway.indexOf('export function roadGates(',i);assert.ok(i>=0&&end>i);const motion=highway.slice(i,end);

 const source=st.replace(/^import .*?;\n/m,'').replaceAll('export function ','function ')+'\n'+motion.replace('export function ','function ')+'\n;globalThis.f={streetInput,steerStreet,streetMotion,createStreetTransmission,transmissionPreference,saveTransmissionPreference};';
 const c=vm.createContext({});vm.runInContext(source,c);const fixture=c.f;
 const runTest=()=>{   const {streetInput,steerStreet,streetMotion,createStreetTransmission}=fixture;const check=(v,m)=>{if(!v)throw Error(m)};const tx=createStreetTransmission();
   let reverse=false,speed=0,heading=0,yawRate=0,wheelTurn=0,x=0,shifts=[];
   function frame(keys,a=0,b=0,opts={}){
    const input=new Set(keys),old=speed,request=tx.frame({mode:opts.mode??'auto',enabled:opts.enabled??true,keys:input,a,b,heading,reverse,speed,dt:.025,brake:!!opts.brake});
    if(request.shiftTo!==null){check(old===0,'shift while moving');reverse=request.shiftTo;shifts.push(reverse?'R':'D')}
    const pose=steerStreet(request.input,.025,heading,speed,4,reverse,yawRate,wheelTurn);heading=pose.heading;yawRate=pose.yawRate;wheelTurn=pose.wheelTurn;
    const step=streetMotion(speed,.025,request.input,request.input.brake||opts.brake,reverse?156:500,200,heading);speed=step.speed;x+=(reverse?-1:1)*step.distance;return request;
   }
   for(let i=0;i<80;i++)frame(['KeyW']);check(speed>0&&x>0&&!reverse,'W forward');
   const stopX=x;for(let i=0;i<120;i++)frame(['KeyS']);check(reverse&&speed>0&&x<stopX,'S brakes then reverses');
   for(let i=0;i<120;i++)frame(['KeyW']);check(!reverse&&speed>0,'W brakes reverse then forward');
   check(shifts.join()=='R,D','exact two direction shifts');
   for(let i=0;i<100;i++)frame(['KeyS'],0,0,{brake:true});check(!reverse&&speed===0,'dedicated brake does not reverse');
   for(let i=0;i<30;i++)frame([]);check(!reverse,'neutral never shifts');
   for(let i=0;i<80;i++)frame(['KeyS'],0,0,{mode:'manual'});check(!reverse&&speed===0,'manual S remains brake');
   for(let i=0;i<80;i++)frame(['KeyS'],0,0,{enabled:false});check(!reverse,'special owner disabled automatic reversal');
   for(let i=0;i<20;i++)frame([],-1,0);check(reverse,'screen backward input automatically selects R');
   const before=x;for(let i=0;i<20;i++)frame([],-1,0);check(x<before&&Math.abs(heading)<.01,'touch reverses toward selected screen direction, without flipping chassis');
   const noStorage=fixture.transmissionPreference({getItem(){throw Error('denied')}});check(noStorage==='auto','storage denial retains default auto');
   return {normalDirectionShifts:shifts,finalSpeed:speed,manualPreserved:true,dedicatedBrake:true,protectedOwnerDisabled:true,screenReverse:true,storageFailureDefault:true};};
 return {drive:runTest(),candidateSourceHashes:data.proof.assets,isolated:true,formalWrites:0};
}
let input='';process.stdin.setEncoding('utf8');process.stdin.on('data',d=>{input+=d;let i=input.indexOf('\n__XILE_OWNER_DONE__\n');if(i>=0){process.stdin.pause();run(JSON.parse(input.slice(0,i))).then(x=>{console.log(JSON.stringify(x));process.exit(0)},e=>{console.error(e);process.exit(1)})}});
