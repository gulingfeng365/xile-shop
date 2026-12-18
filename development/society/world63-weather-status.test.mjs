import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {bindSceneCondition,bindSceneWeatherStatus} from '../../site/city2d-scene-condition.js';

const source=name=>readFileSync(new URL('../../site/'+name,import.meta.url),'utf8');
function textNode(initial=''){
 let text=initial;
 const writes=[];
 return {writes,get textContent(){return text},set textContent(value){text=value;writes.push(value)}};
}

test('weather has a permanent polite live region, separate from injury and action feedback',()=>{
 const html=source('open-world.html'),css=source('city2d.css');
 const tags=html.match(/<p\b[^>]*\bid="world63WeatherStatus"[^>]*>/g);
 assert.equal(tags?.length,1);
 assert.match(tags[0],/\brole="status"/);
 assert.match(tags[0],/\baria-live="polite"/);
 assert.match(tags[0],/\baria-atomic="true"/);
 assert.doesNotMatch(tags[0],/\b(?:hidden|inert|aria-hidden)\b/);
 // The map loading overlay hides children of .world, not this mounted region.
 assert.match(html,/<\/section>\s*<p id="world63WeatherStatus"[^>]*><\/p>\s*<dialog id="streetPhoneDialog"/);
 const rule=css.match(/#world63WeatherStatus\{([^}]+)\}/)?.[1];
 assert.match(rule,/clip-path:inset\(50%\)/);
 assert.doesNotMatch(rule,/(?:display:none|visibility:hidden)/);
 assert.match(html,/data-scene-injury role="status"/);
 assert.match(html,/role="status" id="status"/);
});

test('the formal map only announces each newly drawn weather once; injury text stays independent',()=>{
 const weatherNode=textNode(),injury=Object.assign(textNode(),{hidden:true});
 const action=textNode('请确认周围情况后再继续。');
 const condition={hidden:false,querySelectorAll:()=>[],querySelector:()=>injury};
 const paintInjury=bindSceneCondition(condition);
 paintInjury({health:{value:75,max:100},injury:'minor'});
 const map=source('city2d.js');
 const binding=map.match(/const announceSceneWeather=bindSceneWeatherStatus\(\$\('world63WeatherStatus'\)\);/)?.[0];
 assert.ok(binding);
 const start=map.indexOf('  if(!cab&&!indoor()){\n   const tile=world.at(x,y),city=');
 const end=map.indexOf('\n  if(bridgeRide||sports.active())drawPlayer();',start);
 assert.ok(start>=0&&end>start);
 const draw=Function('bindSceneWeatherStatus','$',
  binding+'\nreturn ({sky,hidden=false,drawingLandscape=false,world63OwnerPlay=true,inside=false,cab=null})=>{\n'+
  ' const world={at:()=>({place:{city:0}})},weather=[{sky}],document={hidden};\n'+
  ' const ctx=null,t=0,w=1,h=1,d=1,x=0,y=0,indoor=()=>inside; const paint=[];\n'+
  ' const weatherLayer=(_ctx,value)=>paint.push(value);\n'+map.slice(start,end)+'\nreturn paint;\n}'
 )(bindSceneWeatherStatus,id=>{assert.equal(id,'world63WeatherStatus');return weatherNode});
 assert.deepEqual(draw({sky:undefined}),[undefined]);
 assert.deepEqual(draw({sky:'  晴 '}).concat(draw({sky:'晴'})),['  晴 ','晴']);
 assert.deepEqual(weatherNode.writes,[],'unknown/first value/repaint are silent');
 draw({sky:'暴雨',hidden:true});
 draw({sky:'雾',drawingLandscape:true});
 draw({sky:'阴',world63OwnerPlay:false});
 draw({sky:'阵雨',inside:true});
 draw({sky:'阵雨',cab:{}});
 assert.deepEqual(weatherNode.writes,[],'non-observed conditions do not seed or announce');
 assert.deepEqual(draw({sky:'小雨'}),['小雨']);
 assert.deepEqual(weatherNode.writes,['天气变化：小雨。']);
 for(let i=0;i<30;i++)draw({sky:'小雨'});
 draw({sky:undefined});draw({sky:' 小雨 '});
 assert.deepEqual(weatherNode.writes,['天气变化：小雨。'],'repeat frames and a missing sample do not replay');
 draw({sky:'阴'});
 draw({sky:'小雨'});
 assert.deepEqual(weatherNode.writes,['天气变化：小雨。','天气变化：阴。','天气变化：小雨。']);
 assert.deepEqual(injury.writes,['轻伤']);
 assert.equal(action.textContent,'请确认周围情况后再继续。');
 assert.deepEqual(action.writes,[]);
 assert.doesNotThrow(()=>bindSceneWeatherStatus(null)('晴'));
});
