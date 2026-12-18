import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';

const source=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const handleStart=source.indexOf("addEventListener('keydown',e=>{\n  if(e.target===document.activeElement");
const handleEnd=source.indexOf("\naddEventListener('keyup'",handleStart);
assert.ok(handleStart>=0&&handleEnd>handleStart);
const dispatch=Function('box',[
 "const document={activeElement:null},perspective=null,canOrbit=()=>false;",
 "const paused=()=>box.open;",
 "const $=id=>{assertInventory(id);return {open:box.open}};",
 "const assertInventory=id=>{if(id!=='inventory')throw Error('unexpected element')};",
 "const openDestinationFinder=()=>box.finder++;const transitGuide={cancel:()=>box.canceled++},passage=null;const stop=()=>box.stopped++;",
 "const addEventListener=(type,fn)=>{if(type==='keydown')box.keydown=fn};let pickingDestination=box.pick;",
 source.slice(handleStart,handleEnd),
 "box.keydown({target:{tagName:'BUTTON'},code:'Escape',preventDefault(){box.prevented=true}});",
 // Model the browser's native close only if the page didn't consume Esc.
 "const nativeClose=box.open&&!box.prevented;if(nativeClose)box.open=false;",
 "return {finder:box.finder,stopped:box.stopped,canceled:box.canceled,prevented:box.prevented??false,pick:pickingDestination,nativeClose};"
].join('\n'));
const escape=(open,pick)=>dispatch({open,pick,finder:0,stopped:0,canceled:0});

test('Esc leaves a modal backpack to close natively even while map selection is armed',()=>{
 for(const mode of ['places','ground']){
  assert.deepEqual(escape(true,mode),{finder:0,stopped:0,canceled:0,prevented:false,pick:mode,nativeClose:true});
 }
});
test('outside the backpack Esc still cancels map selection and returns to Finder',()=>{
 assert.deepEqual(escape(false,'places'),{finder:1,stopped:0,canceled:0,prevented:true,pick:false,nativeClose:false});
});
test('ordinary modal backpack Esc does not stop or open navigation',()=>{
 assert.deepEqual(escape(true,false),{finder:0,stopped:0,canceled:0,prevented:false,pick:false,nativeClose:true});
});
