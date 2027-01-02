// Static source-only. No Worker evaluation, browser, game, network, account or data requests.
// node --expose-internals test-source.mjs EXACT_IMMUTABLE_WORKER
import {readFileSync} from 'node:fs';import {createHash} from 'node:crypto';import {spawnSync} from 'node:child_process';import assert from 'node:assert/strict';import {createRequire} from 'node:module';
import {stageLegacyRouteCatalogue,exactCatalogueParts,proof} from './stage-worker.mjs';
const req=createRequire(import.meta.url),acorn=req('internal/deps/acorn/acorn/dist/acorn'),walk=req('internal/deps/acorn/acorn-walk/dist/walk'),raw=readFileSync(process.argv[2],'utf8'),sha=s=>createHash('sha256').update(s).digest('hex');
const ast=acorn.parse(raw,{ecmaVersion:'latest',sourceType:'module'}),candidate=stageLegacyRouteCatalogue(raw),parts=exactCatalogueParts(raw);
const node=ast.body.find(n=>n.type==='VariableDeclaration'&&n.declarations.some(d=>d.id.name==='qr'));
assert.ok(node&&node.declarations.length===1);const d=node.declarations[0];assert.deepEqual([node.start,node.end,d.init.start,d.init.end],[proof.start,proof.end,proof.literalStart,proof.literalEnd]);
assert.equal(d.init.type,'ArrayExpression');assert.equal(d.init.elements.length,proof.rows);assert(d.init.elements.every(r=>r.type==='ArrayExpression'&&r.elements.length===3&&r.elements.every(x=>x.type==='Literal'&&typeof x.value==='number')));
const uses=[];walk.ancestor(ast,{Identifier(x,p,parents){if(x.name!=='qr')return;const q=parents.at(-2);if(q.type==='MemberExpression'&&q.property===x&&!q.computed||q.type==='Property'&&q.key===x&&!q.computed)return;uses.push({at:x.start,parent:q.type})}});assert.deepEqual(uses,proof.uses);
const directEval=[];walk.simple(ast,{CallExpression(x){if(x.callee.type==='Identifier'&&x.callee.name==='eval')directEval.push(x.start)}});assert.deepEqual(directEval,[]);
const topBindings=ast.body.filter(n=>n.type==='VariableDeclaration').flatMap(n=>n.declarations);const C=topBindings.find(x=>x.id.name==='C'),k=topBindings.find(x=>x.id.name==='k');assert.equal(raw.slice(C.start,C.end),'C={env:{CITY_NATIONAL:"1"}}');assert.equal(raw.slice(k.start,k.end),'k=typeof document>"u"?C?.env?.CITY_NATIONAL==="1":document.documentElement.dataset.nation==="63"');assert(C.start<k.start&&k.start<node.start);
// Only pure numeric table and exact original Map loop are evaluated here.
const old=new Function('k',parts.old+parts.oldAnchor+'return [...V9]'),next=new Function('k',parts.factory+parts.newAnchor+'return [...V9]');
assert.deepEqual(next(true),old(true));assert.deepEqual(next(false),old(false));assert.equal(old(false).length,proof.mapKeys);assert.equal(sha(JSON.stringify(old(false))),proof.mapSHA);
const isolated=new Function('k','XileLegacyRoutePairCatalogue',parts.newAnchor+'return [...V9]');let calls=0;assert.deepEqual(isolated(true,()=>{calls++;throw Error('should never evaluate table')}),[]);assert.equal(calls,0);const rows=new Function('return '+parts.literal)();assert.deepEqual(isolated(false,()=>{calls++;return rows}),old(false));assert.equal(calls,1);
for(const s of [raw,candidate])assert.equal(spawnSync(process.execPath,['--input-type=module','--check'],{input:s}).status,0);assert.throws(()=>stageLegacyRouteCatalogue(raw+' '));assert.throws(()=>stageLegacyRouteCatalogue(candidate));
console.log(JSON.stringify({sourceOnly:true,numericRows:rows.length,oldMapKeys:old(false).length,oldMapSHA:proof.mapSHA,nationalFactoryCalls:0,legacyFactoryCalls:calls,actualReadCount:uses.length,directEvalCalls:directEval.length,syntax:2,inverse:true,raw:proof.rawSHA,candidate:proof.candidateSHA}));
