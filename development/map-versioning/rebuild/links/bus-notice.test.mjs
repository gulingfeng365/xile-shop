import test from 'node:test';
import assert from 'node:assert/strict';
import {serviceTitle} from '../../../../site/city2d-rebuild-link-view.js';

test('passengers can tell a timetable-only change from a diverted service and a short turn',()=>{
  const service={mode:'bus',name:'公交 17 路'};
  const title=fields=>serviceTitle({...service,...fields});
  assert.equal(title({}),'公交 17 路');
  assert.equal(title({retiming:{tramPriority:'clock'}}),'公交 17 路 · 错峰');
  assert.equal(title({retiming:{tramPriority:'road'}}),'公交 17 路 · 绕行错峰');
  assert.equal(title({retiming:{formerMs:360000,periodMs:370000}}),'公交 17 路 · 绕行');
  assert.equal(title({shortTurn:{}}),'公交 17 路 · 区间');
});
