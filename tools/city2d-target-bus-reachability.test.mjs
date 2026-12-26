import {registerTestLine} from '../tests/xl32-catalog.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {lines,officialTransitPresentation,targetBusReachability} from '../site/city2d-transit.js';
test('the verified Apricot direction drives direct lookup; unverified or temporarily inaccessible route never does',t=>{
 const line=lines.find(l=>l.name==='杏花北苑 6 路')??registerTestLine(t,'杏花北苑 6 路'),[from,to]=line.path;
 const reference={from,to,line};
 const registered=[reference,{from:to,to:from,line}];
 // Only the published direction passes the actual presentation filter.
 const verified=officialTransitPresentation([],leg=>leg===reference,registered).operating;
 const here={x:40,y:40},gates=n=>n===from?{x:100,y:100}:null;
 const query=(target,{direct=verified,state='operating',walk=()=>160}={})=>targetBusReachability(target,direct,here,gates,walk,state);
 assert.deepEqual(query(to).direct,[reference]);
 assert.equal(query(to).state,'walk-to-running');
 assert.equal(query(to,{walk:()=>null}).state,'no-verified-walk');
 assert.equal(query(to,{walk:()=>null}).direct.length,0);
 assert.equal(query(from).state,'not-listed','opposite direction was not published');
 assert.equal(query(to,{direct:[],state:'validating'}).state,'validating');
 assert.equal(query(to,{direct:[],state:'unavailable'}).state,'not-open');
 assert.equal(query(to,{direct:[]}).state,'not-listed');
});
