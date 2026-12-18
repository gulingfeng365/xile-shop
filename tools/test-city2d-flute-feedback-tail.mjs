import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';

const pocket=readFileSync(new URL('../site/city2d-pocket.js',import.meta.url),'utf8');
function part(start,end){
 const i=pocket.indexOf(start),j=pocket.indexOf(end,i+start.length);
 assert.ok(i>=0&&j>i,'missing source section '+start);return pocket.slice(i,j);
}
const drawing=part(' function use(){',' function drag(')+part(' function paint(',' return {paint,release,syncOwnerEquipment');
const dancing=pocket.match(/dancing:\(\)=>key==='flute'&&celebrate>elapsed/)?.[0];
assert.ok(dancing);
const map=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const danceRow=map.split('\n').find(line=>line.includes("const dance=!p.gesture&&(p.hobby===3||gear?.dancing()"));
assert.ok(danceRow);
const followsMusic=Function('p','gear','x','y',danceRow+';return dance;');
const init="const notebookKey='owned-notebook',sparks=[];let key='flute',held=false,pointer=null,aim,last=0,elapsed=0,emitted=0,celebrate=0,sequence=0,audio,shown=false;\n";
function fixture(){
 const effects=[];
 const row={tool:'flute',packed:false};
 const state={me:{carried:row}};
 const pad={firstElementChild:{style:{}}};
 const ctx={save(){},restore(){},fillText(text){effects.push(text)}};
 const bindings={official:true,state:()=>state,free:()=>true,allowed:()=>true,window:{},
  pad,score:{},segment:()=>{},tone:()=>effects.push('new-note')};
 const {use,release,paint,dancing:hasCue}=Function(...Object.keys(bindings),
  init+drawing+';return {use,release,paint,'+dancing+'};')(...Object.values(bindings));
 const frame=(time,active=true)=>paint(ctx,time,43,81,active);
 use();frame(16);
 assert.deepEqual(effects.splice(0),['new-note','♪']);
 const npc=(hobby=0,x=45)=>followsMusic({hobby,x,y:81}, {dancing:hasCue},43,81);
 return {use,release,frame,cue:hasCue,effects,pad,row,npc};
}

test('an unavailable drawing stops the visible cue and it cannot reappear without replay',()=>{
 const f=fixture();
 assert.equal(f.npc(),true,'nearby NPC still reacts to a real new note');
 assert.equal(f.npc(0,800),false,'no reaction from distant NPCs');
 f.frame(1000,false);
 f.frame(60_000,false);
 assert.equal(f.cue(),false);
 assert.equal(f.npc(),false);
 assert.equal(f.npc(3),true,'unrelated NPC hobby dancing is unchanged');
 assert.deepEqual(f.row,{tool:'flute',packed:false});
 assert.equal(f.pad.hidden,true);
 f.frame(60_016);
 assert.deepEqual(f.effects,[]);
 assert.equal(f.pad.hidden,false,'the same loan still exists and remains usable');
 f.use();f.frame(60_032);
 assert.deepEqual(f.effects,['new-note','♪']);
 assert.equal(f.npc(),true,'nearby NPC reacts again, without forcing any idle dance');
});

test('a packed official loan also withholds its old cue rather than showing it on a later read',()=>{
 const f=fixture();
 f.row.packed=true;f.frame(31);
 assert.equal(f.cue(),false);
 assert.deepEqual(f.row,{tool:'flute',packed:true});
 f.row.packed=false;f.frame(47);
 assert.deepEqual(f.effects,[]);
});

test('ordinary release in the same visible scene preserves and naturally ends the normal brief tail',()=>{
 const f=fixture();
 f.release();f.frame(32);
 assert.equal(f.cue(),true);
 assert.deepEqual(f.effects.splice(0),['♪']);
 for(let t=92;t<=752;t+=60)f.frame(t);
 assert.equal(f.cue(),false);
 assert.ok(f.effects.every(effect=>effect==='♪'),'release never starts a fresh note');
});
