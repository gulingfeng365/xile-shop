import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('./assembly.mjs',import.meta.url),'utf8');
const exposed=new Function(source.replace(/^export default /m,'const __default = ').replace(/^export /gm,'')+
'\nreturn {PARTY_QUESTIONS,PARTY_SPECTRUM,SEED_PARTY_POSITIONS,compassBasis,attachConstitutionalEvidence};')();
const {PARTY_QUESTIONS:Q,PARTY_SPECTRUM:S,SEED_PARTY_POSITIONS:P,compassBasis,attachConstitutionalEvidence}=exposed;
const q=id=>Q.find(x=>x[0]===id);
const c=(id,choice)=>({id,choice});
test('38 topics, 341 identifiable choices and exact legacy seed answers remain representable',()=>{
 assert.equal(Q.length,38);
 assert.equal(Q.reduce((n,x)=>n+x[2].length,0),341);
 for(const [id,,rows] of Q){
  assert.ok(rows.length>=5&&rows.length<=20);
  assert.equal(new Set(rows.map(x=>x[0])).size,rows.length);
  assert.ok(rows.every(([choice])=>S.axes[id].positions.some(x=>x[0]===choice&&Number.isFinite(x[1]))));
 }
 for(const p of P)for(const [id,choice] of Object.entries(p.answers))assert.ok(q(id)[2].some(row=>row[0]===choice));
});
test('three key topics have 20 choices and explicit categorical scopes',()=>{
 for(const id of ['gender-recognition','gender-care','culture'])assert.equal(q(id)[2].length,20);
 assert.match(q('gender-recognition')[2].find(x=>x[0]==='birth-only-all-ages')[1],/无论成年或未成年/);
 assert.match(q('gender-care')[2].find(x=>x[0]==='transition-care-ban-all')[1],/包括成年人自费/);
 assert.match(q('culture')[2].find(x=>x[0]==='school-ban-adult-speech')[1],/成年人可以公开/);
 assert.match(q('culture')[2].find(x=>x[0]==='private-speech-ban')[1],/私人交流/);
});
test('single civil restriction affects social axis without labelling the entire party extreme-right',()=>{
 const answers=[c('gender-care','transition-care-ban-all')];
 assert.equal(compassBasis(answers).social,-100);
 assert.equal(attachConstitutionalEvidence({},answers).institutions.length,0);
 assert.deepEqual(attachConstitutionalEvidence({},answers),{institutions:[]});
});
test('explicit exclusion and repression stay on constitutional evidence; economic stance is not conflated',()=>{
 const answers=[c('equal-citizenship','citizenship-revocation-ancestry'),c('opposition-rights','ban-all-opposition'),c('court-limits','purge-and-nullify')];
 const r=attachConstitutionalEvidence({},answers);
 assert.equal(compassBasis(answers).economy,null);
 assert.equal(r.institutions.length,3);
 assert.ok(r.institutions.some(x=>x.id==='opposition-rights'&&x.choice.includes('全面禁')));
});
