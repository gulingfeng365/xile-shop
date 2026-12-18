import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {create,advance,view} from './model.mjs';
import {second} from '../../site/city2d-routine.js';

const text=readFileSync(new URL('../../site/city2d-society.js',import.meta.url),'utf8');
const [line]=text.split('\n').filter(s=>s.includes("'最近到店 · '"));
const draw=new Function('f','world63OwnerPlay','world63ReadOnly','r','el',line);
function receiptText(f,ownerPlay,readOnly){
 const rows=[];draw(f,ownerPlay,readOnly,rows,(r,_tag,s)=>r.push(s));return rows;
}
test('The latest paid visit keeps its historical settled amount on the live store card',()=>{
 const state=create(0),firm=state.firms[6],cash=firm.cash,stock=firm.stock;
 advance(state,210*second);
 const shown=view(state,'receipt-guest').firms[6],paid=shown.lastReceipt;
 assert.ok(paid&&firm.open&&!firm.sealed&&firm.stock===stock-1);
 assert.ok(paid.price>0&&firm.cash===cash+paid.price);
 const newQuote={...shown,price:paid.price+100};
 const prefix='最近到店 · '+paid.name+' 支付 '+paid.price;
 for(const mode of [[true,false],[false,true]])assert.deepEqual(receiptText(newQuote,...mode),[prefix+' 联邦币']);
 assert.deepEqual(receiptText(newQuote,false,false),[prefix+' 元']);
 assert.deepEqual(receiptText({...newQuote,lastReceipt:undefined},true,false),[]);
});
