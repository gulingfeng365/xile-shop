import {test} from 'node:test';
import assert from 'node:assert/strict';
import {figureMetrics} from '../site/city2d-art.js';
import {groundPitch,upright} from '../site/city2d-projection.js';

const doorHeight=50;
const person=height=>({avatar:{age:32,height,gender:'女',build:1,hair:0}});

test('Ginkgo figure brush stays proportional to the doorway reference',()=>{
  const samples=[124,160,195].map(height=>({height,...figureMetrics(person(height))}));
  for(const sample of samples){
    const expected=42*(sample.height/170*.76);
    assert.ok(Math.abs(sample.standingHeight-expected)<1e-9);
    assert.ok(Math.abs(sample.shadowRadiusX-14*(sample.height/170*.76)*1)<1e-9);
    assert.ok(Math.abs(sample.standingHeight/doorHeight-sample.height/170*.76*42/doorHeight)<1e-9);
  }
  assert.ok(samples[0].standingHeight<samples[1].standingHeight);
  assert.ok(samples[1].standingHeight<samples[2].standingHeight);
});

test('upright figure footprint remains upright at all sixteen camera bearings',()=>{
  const multiply=(a,b)=>[
    a[0]*b[0]+a[2]*b[1],a[1]*b[0]+a[3]*b[1],
    a[0]*b[2]+a[2]*b[3],a[1]*b[2]+a[3]*b[3]
  ];
  for(let bearing=0;bearing<16;bearing++){
    const angle=bearing*Math.PI/8;
    const pitch=angle?groundPitch:1;
    const context={orbit:angle,matrix:[1,0,0,1],
      rotate(a){this.matrix=multiply(this.matrix,[Math.cos(a),Math.sin(a),-Math.sin(a),Math.cos(a)])},
      scale(x,y){this.matrix=multiply(this.matrix,[x,0,0,y])}};
    context.scale(1,pitch);
    context.rotate(angle);
    upright(context);
    const [a,b,c,d]=context.matrix;
    assert.ok(Math.abs(a-1)<1e-9,`bearing ${bearing}: horizontal x scale ${a}`);
    assert.ok(Math.abs(b)<1e-9,`bearing ${bearing}: horizontal shear ${b}`);
    assert.ok(Math.abs(c)<1e-9,`bearing ${bearing}: vertical shear ${c}`);
    assert.ok(Math.abs(d-1)<1e-9,`bearing ${bearing}: vertical scale ${d}`);
  }
});
