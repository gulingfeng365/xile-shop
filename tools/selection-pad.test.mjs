import test from 'node:test';
import assert from 'node:assert/strict';
import {bindSelectionPad} from '../site/selection-pad.mjs';

const setup = (repeat = true) => {
  const pad = new EventTarget(), win = new EventTarget(), doc = new EventTarget();
  doc.defaultView = win; doc.hidden = false; pad.ownerDocument = doc;
  const emitted = [], pending = new Map();
  let now = 0, handle = 0, ctx = 'shelf-a', enabled = repeat, available = true;
  const clock = {setTimeout(fn, delay) { pending.set(++handle, [now + delay, fn]); return handle; },
    clearTimeout(id) {pending.delete(id);} };
  function advance(ms) {
    const stop = now + ms;
    while (pending.size) {
      const [id, [t, fn]] = [...pending].sort((a, b) => a[1][0] - b[1][0])[0];
      if (t > stop) break;
      now = t; pending.delete(id); fn();
    }
    now = stop;
  }
  const session = bindSelectionPad(pad, {clock, context: () => ctx,
    hit: e => !available ? null : e.clientX >= 0 && e.clientX < 80 ? 'pear' : e.clientX >= 80 ? 'tea' : null,
    onSelect: (id, point) => emitted.push(['select', id, point?.x]),
    onConfirm: (id, kind) => emitted.push([kind, id]), canRepeat: () => enabled});
  function event(type, x = 10, p = {}, node = pad) {
    const e = Object.assign(new Event(type, {cancelable: true}), {isPrimary: true, button: 0,
      clientX: x, clientY: 10, pointerId: 1}, p);
    node.dispatchEvent(e);
    assert.equal(e.defaultPrevented, false, 'does not claim movement or browser defaults');
  }
  const tap = x => {event('pointerdown', x); event('pointerup', x);};
  return {tap, event, advance, emitted, session, doc, win, pending, ctx: value => {ctx = value;},
    pad, available: value => {available = value;}, enabled: value => {enabled = value;}};
};

test('first completed contact selects only, even if held; compatibility click cannot confirm', () => {
  const g = setup(); g.event('pointerdown'); g.advance(1700); assert.deepEqual(g.emitted, []);
  g.event('pointerup'); g.event('click'); g.event('lostpointercapture');
  assert.deepEqual(g.emitted, [['select','pear',10]]); g.tap(12);
  assert.deepEqual(g.emitted.at(-1), ['tap','pear']);
});
test('touching another object selects instead of confirming, empty touch clears selection', () => {
  const g = setup(); g.tap(10); g.tap(100); g.tap(-20); g.tap(100);
  assert.deepEqual(g.emitted.map(x=>x.slice(0,2)), [['select','pear'],['select','tea'],['select','tea']]);
});
test('repeatable preview repeats only during second hold; release adds no extra action', () => {
  const g = setup(); g.tap(10); g.event('pointerdown'); g.advance(399);
  assert.equal(g.emitted.length,1); g.advance(361); g.event('pointerup'); g.advance(1000);
  assert.deepEqual(g.emitted.slice(1), [['hold','pear'],['hold','pear'],['hold','pear']]);
  assert.equal(g.pending.size,0);
});
test('single action does not repeat and disabled-repeat switch suppresses queued ticks', () => {
  const g = setup(false); g.tap(10); g.event('pointerdown'); g.advance(1000);
  g.event('pointerup'); assert.deepEqual(g.emitted.slice(1), [['tap','pear']]);
  g.tap(10); assert.deepEqual(g.emitted.at(-1), ['select','pear',10]);
  g.enabled(true); g.event('pointerdown'); g.enabled(false); g.advance(1000); g.event('pointerup');
  assert.equal(g.emitted.length,3);
});
test('drag with identical hit ID cannot act; second pointer invalidates both taps', () => {
  const g = setup(); g.tap(10); g.event('pointerdown'); g.event('pointermove',25);
  g.advance(1000); g.event('pointerup',10); g.event('pointerdown'); g.event('pointerdown',12,{pointerId:2,isPrimary:false});
  g.event('pointerup'); g.event('pointerup',12,{pointerId:2}); assert.equal(g.emitted.length,1);
});
for (const type of ['pointerleave','lostpointercapture','pointercancel','contextmenu','blur','pagehide','visibilitychange','outside','reset','context','dispose']) {
  test(type+' stops a held preview; no stale release or timer', () => {
    const g = setup(); g.tap(10); g.event('pointerdown'); g.advance(400);
    if (type === 'context') g.ctx('new-shelf');
    else if (type === 'reset' || type === 'dispose') g.session[type]();
    else if (type === 'outside') g.event('pointerdown',10,{},g.doc);
    else if (type === 'visibilitychange') { g.doc.hidden=true; g.event(type,10,{},g.doc); }
    else g.event(type,10,{},['blur','pagehide'].includes(type)?g.win:undefined);
    g.advance(2000); g.event('pointerup'); assert.equal(g.emitted.length,2);
    assert.equal(g.pending.size,0);
    if(type==='dispose') {g.tap(10);g.tap(10);assert.equal(g.emitted.length,2);}
  });
}
test('an overlay or removal cancels a hold without a pointer move',()=>{
  for (const remove of [false,true]) {
    const g=setup(); g.tap(10); g.event('pointerdown');
    if(remove)g.pad.isConnected=false; else g.available(false);
    g.advance(500);g.event('pointerup');
    assert.equal(g.emitted.length,1);assert.equal(g.pending.size,0);
  }
});
test('keyboard and pointer share the same selection and one-shot consumption',()=>{
  const g=setup(false); g.session.activate('pear');g.tap(12);
  g.session.activate('pear');g.session.activate('tea');g.session.activate('tea');
  g.session.dispose();g.session.activate('pear');
  assert.deepEqual(g.emitted.map(row=>row.slice(0,2)),[
    ['select','pear'],['tap','pear'],['select','pear'],['select','tea'],['tap','tea']]);
});
test('repeat revoked before pointer release does not fall back to a tap',()=>{
  const g=setup();g.tap(10);g.event('pointerdown');g.enabled(false);g.event('pointerup');
  assert.equal(g.emitted.length,1);assert.equal(g.pending.size,0);
});

test('a stale or non-boolean repeat grant cannot dispatch',()=>{
  for(const value of [1, 'yes', Promise.resolve(true)]) {
    const g=setup();g.tap(10);g.event('pointerdown');g.enabled(value);
    g.advance(440);g.event('pointerup');
    assert.equal(g.emitted.length,1);assert.equal(g.pending.size,0);
  }
});
test('a held keyboard button does not synthesize confirmation; escape resets the selection',()=>{
  const g=setup(false);
  for(const key of ['Enter',' ', 'Tab']){
    for(const repeat of [false,true]){
      const event=Object.assign(new Event('keydown',{cancelable:true}),{key,repeat});
      g.pad.dispatchEvent(event);assert.equal(event.defaultPrevented,repeat&&key!=='Tab');
    }
  }
  g.session.activate('pear');g.event('keydown',10,{key:'Escape'});g.session.activate('pear');
  assert.deepEqual(g.emitted.map(x=>x[0]),['select','select']);
});
