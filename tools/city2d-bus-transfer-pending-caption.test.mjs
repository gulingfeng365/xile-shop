import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import test from 'node:test';

const read=name=>process.env.XILE_TEST_REF?execFileSync('git',['show',process.env.XILE_TEST_REF+':site/'+name],{encoding:'utf8'}):readFileSync(new URL('../site/'+name,import.meta.url),'utf8');
const source=read('city2d.js'),guide=read('city2d-journey-guide.js');
const render=source.slice(source.indexOf(' publish:update=>{',source.indexOf('const transitGuide='))+9,source.indexOf('\n}):null;',source.indexOf('const transitGuide=')));
const journey=guide.slice(guide.indexOf('export function journeyGuide('),guide.indexOf('// Long travel')).replace('export function','function');
function run(autoTrip,mode='步行',sameStation=true){
 const notices=[],ctx={autoTrip,journeyHud:{},retryJourney:{},journeyStatus:{},tell:v=>notices.push(v)};
 const make=runInNewContext(journey+'\n()=>journeyGuide({atPlatform:()=>true,canWalk:()=>true,clearMarker:()=>{},publish:'+render+'})',ctx);
 make().start({name:sameStation?'杏花北苑':'另一地',point:{x:0,y:0}},mode,{x:0,y:0});
 return notices.at(-1);
}
test('physical approach completed at an actual transfer still awaiting boarding shows checking, not completed trip',()=>{
 assert.equal(run({state:'approach',leg:{from:'杏花北苑',to:'杏花北苑东站'}}),'杏花北苑 · 已走到候车点附近，正在核对本次候车；尚未上车。');
});
test('not-current stop, final walking and other travel notices remain unchanged',()=>{
 assert.equal(run({state:'approach',leg:{from:'杏花北苑'}},'步行',false),'另一地 · 已到目的地。');
 assert.equal(run({state:'last',leg:{from:'杏花北苑'}}),'杏花北苑 · 已到目的地。');
 assert.equal(run(null),'杏花北苑 · 已到目的地。');
 assert.equal(run(null,'公交'),'杏花北苑 · 已到上车点，请打开交通查看班次。');
});
