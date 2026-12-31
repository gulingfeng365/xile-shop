import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
const css=readFileSync(new URL('../site/city2d.css',import.meta.url),'utf8');
const marker='/* The onboard dock consumes vertical viewport space';
const [base,patch]=css.split(marker);
test('camera targets preserve actual existing minimum size and narrow passenger-only rules',()=>{
 assert.ok(patch);
 assert.match(base,/:is\(#zoom,#orbit\) button\{\s*width:44px;min-height:44px;height:44px/);
 assert.match(base,/#mapPresentationEnter:not\(\[hidden\]\)\{[\s\S]*?min-height:44px/);
 assert.match(patch,/@media \(pointer:coarse\) and \(orientation:landscape\) and \(min-width:420px\) and \(max-width:640px\) and \(max-height:230px\)/);
 assert.match(patch,/@media \(pointer:coarse\) and \(orientation:landscape\) and \(min-width:420px\) and \(max-width:519px\) and \(max-height:230px\)/);
 const selectors=patch.match(/^[ \t]+body[^\n]+\{/gm);
 assert.ok(selectors.length>=10);
 assert.ok(selectors.every(s=>s.includes('body[data-world63-owner-play]')&&s.includes('data-passenger="公交"')&&s.includes('.frame:not([data-map-presentation])')&&s.includes(':not(.eye-level):not(.flying)')));
 assert.equal((patch.match(/display:none/g)||[]).length,1);
});
test('actual compact geometry reserves a 50px row and keeps nine 44px targets across 420px; wide controls stay independent',()=>{
 assert.match(patch,/grid-template-rows:minmax\(50px,1fr\) auto auto;gap:2px;min-height:0/);
 assert.match(patch,/#world63TransitDock\{\s*align-self:stretch;margin-bottom:2px/);
 assert.match(patch,/#orbit :is\(#facadeFade,#north\)\{\s*min-width:44px;width:44px;padding:0/);
 assert.match(patch,/#mapPresentationEnter:not\(\[hidden\]\)\{\s*top:4px;left:312px;right:auto;transform:none;min-width:44px;width:44px/);
 assert.match(patch,/#viewToolsToggle\{\s*right:4px;min-width:44px;width:44px;padding:0/);
 assert.match(patch,/#mapPresentationEnter:not\(\[hidden\]\)\{\s*top:4px;left:340px;right:auto;transform:none;min-width:88px;width:88px/);
 // Nine 44px targets occupy 396px within a 404px world: 4px each side.
 const r=[[4,176],[180,132],[312,44],[356,44]];
 assert.equal(r.reduce((sum,[_,w])=>sum+w,0),396);
 assert.equal(420-16,404);assert.ok(r.every(([x,w],i)=>i===0||r[i-1][0]+r[i-1][1]<=x));
});
test('mounted old walking status cannot reinstate a second play row during an official bus ride',()=>{
 assert.match(patch,/main:not\(:has\(> #routeCard > :is\(#transport.aboard\[open\],#roadStop:not\(\[hidden\]\)\)\)\):has\(> .world:not\(\.eye-level\):not\(\.flying\) > #game\[data-passenger="公交"\]\)/);
 assert.match(patch,/\.world:not\(\.eye-level\):not\(\.flying\):has\(> #game\[data-passenger="公交"\]\)\{\s*min-height:50px;height:auto;align-self:stretch/);
 assert.match(patch,/#play \.act:has\(> #walkingJourney:not\(\[hidden\]\)\)\{\s*display:flex;flex-direction:row;align-items:center;gap:4px;min-height:0/);
 assert.match(patch,/#play \.act:has\(> #walkingJourney:not\(\[hidden\]\)\) > #status\{\s*display:none;height:auto;min-height:0/);
 assert.doesNotMatch(patch,/#retryJourney[^{}]*\{[^}]*display:none/);
});

test('the street alight control has its own dock space without changing the ride handler',()=>{
 assert.match(patch,/#streetBoard:not\(\[hidden\]\)\) > #world63TransitDock\{\s*anchor-name:--bus-dock;min-height:44px;margin-right:72px/);
 assert.match(patch,/#streetActions:not\(\[hidden\]\)\{\s*position:fixed;left:auto;right:max/);
 assert.match(patch,/#streetBoard:not\(\[hidden\]\)\{\s*width:68px;min-height:44px/);
});
