// Source-only exact packed Worker optimization. This never executes a
// Worker/game, writes a formal record, or deploys. Retains all original
// legacy generated data and API. A release composer must independently
// supply/verify the exact current input source and normal publication gate.
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
export const ORIGINAL_R1260_MAIN_SHA='d44dccdb13a77e8f47fb080a5bd90cb1a19df4393688ff5ca225027bf1d1ba7b';
const TABLE_SHA='1dcb5b577493a9428d7886c7d104ca8d1455ed0b6bff3c301d098ab84ddd2446';
const TABLE_CANON_SHA='916732936a2d1b3f6fd28f7730e0bea697e8fd34be9bcc4c2602f35d83821b4d';
const TABLE_ROWS=16074;
const NATIVE_ENV='C={env:{CITY_NATIONAL:"1"}}';
const NATIVE_MODE='k=typeof document>"u"?C?.env?.CITY_NATIONAL==="1":document.documentElement.dataset.nation==="63"';
const LEGACY_GUARD='if(!k)for(let[e,t,n]of qr)V9.set(e,[t,n>>1]),V9.set(t,[e,n&1]);';
const sha=value=>createHash('sha256').update(value).digest('hex');
function need(ok,message){if(!ok)throw Error(message)}
let parser;
function parse(source){
 // Node's bundled Acorn is a static syntax parser. We never eval input
 // Worker source. The tool fails closed if the required parser is absent.
 if(!parser){
  const trusted=process.binding('natives')['internal/deps/acorn/acorn/dist/acorn'];
  need(typeof trusted==='string','static Node parser unavailable');
  const exp={},module={exports:exp};
  Function('exports','module',trusted)(exp,module);
  parser=module.exports;
 }
 return parser.parse(source,{ecmaVersion:'latest',sourceType:'module'});
}
function visit(node,parents,fn){
 if(!node||typeof node!=='object'||!node.type)return;
 fn(node,parents);
 const next=[...parents,node];
 for(const [key,value]of Object.entries(node)){
  if(key==='start'||key==='end'||key==='type')continue;
  if(Array.isArray(value)){for(const child of value)visit(child,next,fn)}
  else if(value&&typeof value==='object'&&value.type)visit(value,next,fn);
 }
}
const decls=(ast,name)=>ast.body.flatMap(n=>n.type==='VariableDeclaration'?n.declarations:[]).filter(d=>d.id.type==='Identifier'&&d.id.name===name);
function lexicalLoopK(node,parents){
 // An update to a for-loop's own block-scoped k is not the Worker-wide
 // mode. Fail closed on every other assignment/update to that name.
 const loop=[...parents].reverse().find(n=>n.type==='ForStatement'&&
  n.init?.type==='VariableDeclaration'&&['let','const'].includes(n.init.kind)&&
  n.init.declarations.some(d=>d.id.type==='Identifier'&&d.id.name==='k'));
 return !!loop&&node.start>=loop.start&&node.end<=loop.end;
}
function containsBinding(node,name){
 if(!node)return false;
 if(node.type==='Identifier')return node.name===name;
 if(node.type==='RestElement')return containsBinding(node.argument,name);
 if(node.type==='AssignmentPattern')return containsBinding(node.left,name);
 if(node.type==='ArrayPattern')return node.elements.some(x=>containsBinding(x,name));
 if(node.type==='ObjectPattern')return node.properties.some(x=>containsBinding(x.type==='RestElement'?x.argument:x.value,name));
 return false;
}
function rootName(node){
 while(node?.type==='MemberExpression'||node?.type==='ChainExpression')
  node=node.type==='ChainExpression'?node.expression:node.object;
 return node?.type==='Identifier'?node.name:null;
}
function analyze(source,patched){
 const ast=parse(source);
 const q=decls(ast,'qr'),k=decls(ast,'k'),C=decls(ast,'C'),v=decls(ast,'V9');
 need(q.length===1&&k.length===1&&C.length===1&&v.length===1,'original owner declarations changed');
 const qr=q[0],mode=k[0],env=C[0],map=v[0];
 need(source.slice(env.start,env.end)===NATIVE_ENV&&source.slice(mode.start,mode.end)===NATIVE_MODE&&
   env.end<mode.start&&mode.end<qr.start,'original national condition changed');
 need(source.slice(map.start,map.end)==='V9=new Map','original relocation owner changed');
 const guards=ast.body.filter(n=>n.type==='IfStatement'&&source.slice(n.start,n.end)===LEGACY_GUARD);
 need(guards.length===1&&qr.end<map.start&&map.end<guards[0].start,'original legacy guarded consumption changed');
 const guard=guards[0],refs=[],modeWrites=[],envWrites=[];
 visit(ast,[],(node,parents)=>{
  if(node.type==='Identifier'&&node.name==='qr'){
   const parent=parents.at(-1);
   if(parent?.type==='Property'&&parent.key===node&&!parent.computed||
      parent?.type==='MemberExpression'&&parent.property===node&&!parent.computed)return;
   refs.push(node);
  }
  let target=null;
  if(node.type==='AssignmentExpression')target=node.left;
  if(node.type==='UpdateExpression')target=node.argument;
  if((node.type==='ForOfStatement'||node.type==='ForInStatement')&&node.left?.type!=='VariableDeclaration')target=node.left;
  if(target&&containsBinding(target,'k')&&!lexicalLoopK(node,parents))modeWrites.push(node.start);
  if(node.type==='VariableDeclarator'&&node!==mode&&containsBinding(node.id,'k')&&
     parents.at(-1)?.kind==='var'&&!parents.some(n=>/Function/.test(n.type)))modeWrites.push(node.start);
  if(target&&rootName(target)==='C'&&node.start>=env.end&&node.end<=mode.start)envWrites.push(node.start);
 });
 need(refs.length===2&&refs.some(n=>n===qr.id)&&refs.some(n=>n.start>=guard.start&&n.end<=guard.end),
   'legacy relocation has other actual source references');
 need(!modeWrites.length&&!envWrites.length,'original national mode or environment write changed');
 let table=qr.init;
 if(patched){
  need(table.type==='ConditionalExpression'&&table.test.type==='Identifier'&&table.test.name==='k'&&
   table.consequent.type==='ArrayExpression'&&!table.consequent.elements.length,'national allocation guard changed');
  table=table.alternate;
 }
 need(table.type==='ArrayExpression','original legacy table changed');
 const literal=source.slice(table.start,table.end);
 need(sha(literal)===TABLE_SHA&&Buffer.byteLength(literal)===367671,'original legacy table bytes changed');
 const rows=JSON.parse(literal);
 need(rows.length===TABLE_ROWS&&sha(JSON.stringify(rows))===TABLE_CANON_SHA,'original legacy row identity changed');
 return {ast,qr,table,literal,rows,topStatements:ast.body.length,refs:refs.map(n=>n.start),modeWrites,envWrites};
}
export function guardR1260LegacyRailAllocation(source,{expectedSourceSHA=ORIGINAL_R1260_MAIN_SHA}={}){
 need(typeof source==='string'&&/^[a-f0-9]{64}$/.test(expectedSourceSHA)&&sha(source)===expectedSourceSHA,'exact Worker input source changed');
 const before=analyze(source,false);
 const next=source.slice(0,before.table.start)+'k?[]:'+source.slice(before.table.start);
 const after=analyze(next,true);
 need(after.literal===before.literal&&after.topStatements===before.topStatements,'original table or source statements changed');
 need(next.slice(0,before.table.start)+next.slice(before.table.start+5)===source,'exact inverse failed');
 return {source:next,proof:{beforeSHA:sha(source),afterSHA:sha(next),beforeBytes:Buffer.byteLength(source),afterBytes:Buffer.byteLength(next),tableSHA:TABLE_SHA,canonicalRowsSHA:TABLE_CANON_SHA,legacyRows:TABLE_ROWS,nationalAllocatedRowsBefore:TABLE_ROWS,nationalAllocatedRowsAfter:0,originalReferenceCount:before.refs.length,guardedReferenceCount:after.refs.length,originalModeWrites:before.modeWrites.length,originalEnvironmentWrites:before.envWrites.length,topStatements:before.topStatements,inverse:true,sourceOnly:true}};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const [input,expected]=process.argv.slice(2);need(input,'provide exact original Worker source file');
 // CLI emits only a proof; the release composer can consume the exported
 // returned source in its existing independently authorized pipeline.
 const result=guardR1260LegacyRailAllocation(readFileSync(input,'utf8'),expected?{expectedSourceSHA:expected}:undefined);
 console.log(JSON.stringify(result.proof,null,2));
}
