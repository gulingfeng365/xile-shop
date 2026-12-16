// Run one browser test against its own ephemeral world. No shell or shared ports.
import {fork, spawn} from 'node:child_process';

const [command,...args]=process.argv.slice(2);
if(!command)throw Error('Expected a test command, e.g. python tools/test-traffic-desk.py');
const preview=fork(new URL('../development/society/preview.mjs',import.meta.url),[],{
 env:{...process.env,PORT:'0',TRIAL_DB:':memory:',TRIAL_MANAGED:'1'}
});
let test,finished=false;
function finish(code){
 if(finished)return;
 finished=true;
 process.exitCode=code;
 if(test?.exitCode===null)test.kill();
 if(preview.connected)preview.disconnect();
}
process.once('SIGINT',()=>finish(130));
process.once('SIGTERM',()=>finish(143));
function failed(error){
 console.error(error.message);
 finish(1);
}
preview.once('error',failed);
preview.once('exit',()=>{if(!finished)failed(Error('Preview exited before test completion'))});
preview.once('message',({port})=>{
 if(finished)return;
 const CITY_URL='http://127.0.0.1:'+port;
 console.error('Isolated preview',preview.pid,CITY_URL);
 test=spawn(command,args,{stdio:'inherit',env:{...process.env,CITY_URL}});
 test.once('error',failed);
 test.once('exit',code=>finish(code??1));
});
