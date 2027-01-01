// These are Canvas 2D methods with fixed minimum arities. A trace-only
// renderer can otherwise accept a call which aborts the browser's next frame.
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import {readdirSync,readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const {parse}=createRequire(resolve(process.env.WORKER_BUILD_TOOLS??import.meta.dirname,'package.json'))('acorn');
const dir=resolve(import.meta.dirname,'../../../../site');
const minimum={arc:5,arcTo:5,ellipse:7,bezierCurveTo:6,quadraticCurveTo:4,roundRect:4,fillRect:4,clearRect:4,
 strokeRect:4,createLinearGradient:4,createRadialGradient:6,fillText:3,strokeText:3,drawImage:3,moveTo:2,lineTo:2};
const count={};let files=0;
for(const file of readdirSync(dir).filter(s=>/^city2d-rebuild-.*\.js$/.test(s))){
 const tree=parse(readFileSync(resolve(dir,file),'utf8'),{ecmaVersion:'latest',sourceType:'module',locations:true});
 files++;
 function visit(n){
  if(!n||typeof n!=='object')return;
  const k=n.callee?.property?.name;
  // The aircraft motion integrator also calls its circular path arc.
  const flightPath=k==='arc'&&typeof n.arguments?.[0]?.value==='string';
  if(n.type==='CallExpression'&&Object.hasOwn(minimum,k)&&!flightPath&&!n.arguments.some(a=>a.type==='SpreadElement')){
   count[k]=(count[k]??0)+1;
   assert(n.arguments.length>=minimum[k],file+' line '+n.loc.start.line+' '+k+'/'+n.arguments.length);
  }
  for(const key of Object.keys(n))if(key!=='loc')visit(n[key]);
 }
 visit(tree);
}
assert(count.ellipse>0&&count.arc>0&&count.drawImage>0);
console.log(JSON.stringify({files,count}));
