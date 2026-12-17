import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {journeyGuide} from '../site/city2d-journey-guide.js';
const source=name=>readFileSync(new URL('../site/'+name,import.meta.url),'utf8');
const css=source('city2d.css'),map=source('city2d.js'),html=source('open-world.html');
const official='body[data-world63-owner-play] ';
const active=':is(#transport.aboard[open],#roadStop:not([hidden]))';
const portal='#routeCard:not(:has(> '+active+'))';

test('unblocks walking from the actual feet after temporary obstruction without touching the retired top card',()=>{
 let clock=0,position=[10,60],walking=null,clear=false,shown=[];
 const engine=journeyGuide({
  atPlatform:()=>false,canWalk:()=>true,currentPosition:()=>position,
  startWalk:point=>walking=[[...position],[point.x,point.y]],
  continueWalk:point=>clear?(walking=[[...position],[point.x,point.y]]):null,
  walkActive:token=>token===walking,stopWalk:()=>{walking=null},
  setMarker:()=>{},clearMarker:()=>{},publish:update=>shown.push(update?.state??null),now:()=>clock
 });
 engine.start({name:'真实街口'},'步行',{x:260,y:60},{retryObstructions:true});
 position=[70,60];
 assert.equal(engine.obstruct(walking),true);
 assert.equal(shown.at(-1),'waiting');
 clock+=250;engine.tick();
 assert.equal(shown.at(-1),'waiting');
 clock+=250;clear=true;assert.equal(engine.retry(),true);
 assert.deepEqual(walking[0],position);
 engine.tick({manual:true});engine.cancel();
 assert.deepEqual(shown,['walking','waiting','walking','directions',null]);
 // Those states used to alternate route-card visibility. The old trigger
 // paths are now absent, and retry/status has only the normal action surface.
 assert.doesNotMatch(map+css,/data-active-guide|data-mirrored-walk/);
 assert.match(map,/journeyStatus\.hidden=true;\s*\$\('status'\)\.after\(journeyHud\);/);
 assert.match(map,/retryJourney\.hidden=mode!=='步行'\|\|!\['blocked','waiting'\]\.includes\(state\)/);
 assert.match(map,/tell\(journeyStatus\.textContent\)/);
 assert.ok(css.includes(official+portal+'{display:none}'));
 assert.ok(css.includes(official+'main:not(:has(> #routeCard > '+active+'))'));
});

test('real boarding and emergency controls keep their own visibility; the legacy recommendation cannot render between them',()=>{
 assert.ok(css.includes(official+'#routeCard > :is(#routeMode,.instruction,#routeIntro){display:none}'));
 assert.ok(css.includes(official+'#play #walkingJourney:not(:has(#retryJourney:not([hidden]))){display:none}'));
 // All active journey states reserve the same two existing action rows.
 // The retry replaces a column, never a map row or status line height.
 assert.match(css,/#play \.act:has\(> #walkingJourney:not\(\[hidden\]\)\)\{\s*display:grid;grid-template-columns:minmax\(0,1fr\) auto;grid-template-rows:auto minmax\(50px,auto\)/);
 assert.match(css,/> #status\{\s*grid-area:1\/1\/2\/-1;[\s\S]{1,140}height:2\.7em;min-height:2\.7em/);
 assert.match(css,/#walkingJourney:not\(\[hidden\]\):has\(#retryJourney:not\(\[hidden\]\)\)\{\s*grid-area:2\/2/);
 const transit=source('city2d-transit.js');
 assert.match(transit,/dock\.append\(dialog\);dialog\.classList\.add\('aboard'\);dialog\.show\(\)/);
 assert.match(transit,/railHud\.show\(panel,\{name:line\.name,to:leg\.to,remaining:trip\.length\}\)/);
 assert.match(css,/main:has\(> \.world > #trainHud:not\(\[hidden\]\)\) > #routeCard\{display:none\}/);
 assert.match(source('city2d-highway.js'),/strip\.hidden=!mode;strip\.replaceChildren\(\)/);
 assert.match(map,/transitDock\.id='world63TransitDock'/);
 assert.match(html,/id="bearing"/);
 assert.match(html,/id="assist"/);
 assert.match(html,/角色状态/);
});
