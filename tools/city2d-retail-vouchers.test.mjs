import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const slice=(code,a,b)=>{const i=code.indexOf(a),j=code.indexOf(b,i+a.length);if(i<0||j<0)throw Error('missing desk branch');return code.slice(i,j);};
function verify(code,check){
 const fragment=slice(code,"  if(floor===1&&society.live()&&development","  if(lot.use==='residential'){");
 const retailStart=fragment.indexOf("  // Only the trial owns");
 const counters=slice(fragment,"  if(floor===1&&society.live()&&development","  if(lot.sector===1");
 const run=new Function("lot","floor","world63OwnerPlay","society","development","add",counters+fragment.slice(retailStart));
 const expected=[
  [true,'retail',true,['营业执照与柜台']],
  [true,'retail',false,[]],
  [false,'retail',false,['买花 · 5 券','出售渔获']],
  [false,'education',false,[]],
 ];
 for(const [official,use,licensed,want] of expected){const got=[];const lot={plotId:'fixture',use};run(lot,1,official,{live:()=>true},licensed?{fixture:{phase:'open'}}:{},name=>got.push(name));check(JSON.stringify(got)===JSON.stringify(want));}
}
test('formal retail keeps registered counters but not trial vouchers',()=>verify(readFileSync(new URL('../site/city2d.js',import.meta.url),'utf8'),x=>assert.ok(x)));
