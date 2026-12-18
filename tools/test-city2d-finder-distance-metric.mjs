import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';

process.env.CITY_NATIONAL='1';
const {capitals}=await import('../site/city2d-cities.js');
const {streetStops}=await import('../site/city2d-geometry.js');
const {streetTop,pixelsPerKm}=await import('../site/city2d-grid.js');
const {nearestSeat,travelKm}=await import('../site/city2d-nation.js');
const client=readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8');
const metricCode=client.match(/function travelDistanceMetric\([\s\S]*?^\}/m)?.[0];
assert.ok(metricCode);
const travelDistanceMetric=Function('width','originY','nearestSeat',metricCode+';return travelDistanceMetric')(840,streetTop,nearestSeat);
const [x,y]=streetStops.bank;

test('national Yunbu city card identifies its existing road estimate',()=>{
 const q=capitals[1]; // 云埠市
 const straight=Math.hypot(x-(q.i*840+300),y-(streetTop(q.j)+360))/pixelsPerKm;
 assert.equal(travelDistanceMetric(x,y,q),'公路估算 ');
 assert.equal(travelKm(x,y,q).toFixed(1),'57.0');
 assert.equal(straight.toFixed(1),'52.8');
});

test('same-seat and explicit overrides retain their actual existing metric type',()=>{
 assert.equal(travelDistanceMetric(x,y,capitals[0]),'直线 ');
 assert.equal(travelDistanceMetric(x,y,{...capitals[1],x,y}),'直线 ');
 assert.equal(travelDistanceMetric(x,y,{}),'');
 assert.ok(client.includes('world63OwnerPlay&&national&&!indoor()'));
 assert.ok(client.includes('const km=national?travelKm(x,y,q):kilometres(dist);'));
});
