// Defensive unit check of the existing market reader, with synthetic game
// projections only. No live user, session, action, browser or outbound request.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';

const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const society=read('../../site/city2d-society.js'),server=read('./item-loans.mjs'),scope=read('./world63-visual-return.mjs');
function part(s,a,b){const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert.ok(i>=0&&j>i,a);return s.slice(i,j)}
const makeProjection=new Function('isMarketStock',part(server,'const live=','// Quantity-based inventories')
 .replace(/export\s+(?=const|function)/g,'')+'\nreturn itemLoanView;');
const projectLoan=makeProjection(()=>true);
const validity=scope.split('\n').find(l=>l.startsWith('const valid='));
assert.ok(validity);
const makeScope=new Function('readWorld63Epoch',validity+'\n'+part(scope,'export async function world63VisualReturnScope(','// Exact-SKU gear checks')
 .replace('export async function','async function')+
 '\nreturn world63VisualReturnScope;');
const roleScope=makeScope(()=>null);
const epoch={request_id:'synthetic-old-epoch',world_ms:1700000000000};
const borrowing=(peer,item)=>({generation:1,bag:{},loanCustody:{key:'fictional-game-loan',peer,alias:'ordinary-cabinet',item}});
async function authorities(){
 const first=borrowing('fixture-lender-a',0),second=borrowing('fixture-lender-b',1);
 // Ordinary generation-1 legacy view remains legal without fabricating a CID.
 const firstScope=await roleScope(null,'synthetic-legacy-reader',first,epoch);
 const secondScope=await roleScope(null,'synthetic-other-reader',second,epoch);
 assert.match(firstScope,/^[a-f0-9]{64}$/);assert.notEqual(firstScope,secondScope);
 const view=(person,visualReturnScope)=>({readOnly:true,me:person,visualReturnScope,itemLoans:projectLoan(person,epoch.world_ms)});
 return {a:view(first,firstScope),b:view(second,secondScope)};
}

const declarations=part(society," let sessionRejected=false,boardingIssue=",' const ambientRoadClock=');
const begin=society.includes('   const borrowed=currentMarketBorrow();')?'   const borrowed=currentMarketBorrow();':'   if(data.itemLoans?.borrowed){';
const borrowedCard=part(society,begin,'   if(data.itemLoans?.lent)');
const invalid=society.split('\n').find(l=>l.startsWith('    visualReturnScope=null;npcAgeOrigin=null;'));
const denied=society.split('\n').find(l=>l.startsWith('    sessionRejected=true;visualReturnScope=null;'));
const h=part(society,"  document.addEventListener('visibilitychange',()=>{\n   ownerLease.suspend();ownerEquipmentLastRead=-Infinity;",'   if(data?.me?.lease)void refreshOwnerEquipment');
const hidden=h.split('\n').find(l=>l.startsWith('   if(document.hidden)'));
const pagehide=society.split('\n').find(l=>l.includes("window.addEventListener('pagehide',()=>{ownerLease.suspend();"));
for(const s of [invalid,denied,hidden,pagehide])assert.ok(s);

function mount(initial,world63OwnerPlay=true){
 let root;
 function node(tag,text=''){
  const o={tag,text,attrs:{},children:[],parent:null,
   append(x){x.parent=this;this.children.push(x)},remove(){if(this.parent)this.parent.children=this.parent.children.filter(n=>n!==this);this.parent=null},
   setAttribute(k,v){this.attrs[k]=v},
   querySelector(k){return walk(this).find(n=>k==='[data-market-current-borrow]'&&Object.hasOwn(n.attrs,'data-market-current-borrow'))??null}};
  return o
 }
 function walk(n){return [n,...n.children.flatMap(walk)]}
 root=node('div'); const browser={hidden:false},events={};
 const el=(player,tag,label)=>{const o=node(tag,label);player.append(o);return o};
 const card=(title,status)=>{const x=el(root,'section',title);el(x,'p',status);return x};
 const env={initial:{...initial},body:root,document:browser,world63OwnerPlay,card,el,industries:[{product:'游戏物件甲'},{product:'游戏物件乙'}],
  ownerLease:{suspend(){}},showCommunications(){},window:{addEventListener:(k,cb)=>{events[k]=cb}}};
 const source='with(f){let data=initial,visualReturnScope=initial.visualReturnScope,npcAgeOrigin=null,ownerEquipmentLastRead;'+declarations+
  '\nfunction render(){body.children=[];el(body,"strong","市集公共货架");'+borrowedCard+'}\n'+pagehide+
  '\nreturn {render,failed(){'+invalid+'},denied(){'+denied+'},visibility(){'+hidden+'},'+
  'accept(s){data=s;visualReturnScope=s.visualReturnScope;sessionRejected=false;render()},'+
  'withoutPrivateProof(s){data=s;render()},current(){return visualReturnScope}}}';
 const ui=new Function('f',source)(env);ui.render();
 return {ui,browser,get labels(){return walk(root).map(x=>x.text).join(' | ')},pagehide:()=>events.pagehide()};
}

test('the legitimate legacy reader sees the original borrowed item; failed read cannot keep or repaint it as current',async()=>{
 const {a}=await authorities(),u=mount(a);
 assert.match(u.labels,/当前保管：游戏物件甲/);
 u.ui.failed();
 assert.equal(u.ui.current(),null);
 assert.doesNotMatch(u.labels,/当前保管|游戏物件甲|查看借物/);
 assert.match(u.labels,/市集公共货架/);
 u.ui.render();assert.doesNotMatch(u.labels,/当前保管|游戏物件甲/);
 u.ui.accept({...a});
 assert.match(u.labels,/当前保管：游戏物件甲/);
});

test('a different verified market reader shows only their read-only projection; an unconfirmed snapshot is not ownership',async()=>{
 const {a,b}=await authorities(),u=mount(a);
 u.ui.accept(b);
 assert.match(u.labels,/当前保管：游戏物件乙/);
 assert.doesNotMatch(u.labels,/游戏物件甲/);
 u.ui.withoutPrivateProof(a);
 assert.doesNotMatch(u.labels,/当前保管|游戏物件甲/);
 u.ui.withoutPrivateProof({...b,readOnly:false});
 assert.doesNotMatch(u.labels,/当前保管|游戏物件甲|游戏物件乙/);
 assert.match(u.labels,/市集公共货架/);
});

test('passed legacy proof behind a hidden or rejected page cannot restore the private card; a fresh same-reader frame can',async()=>{
 const {a}=await authorities(),u=mount(a);
 u.browser.hidden=true;u.ui.visibility();
 assert.doesNotMatch(u.labels,/当前保管/);
 u.browser.hidden=false;u.ui.render();assert.doesNotMatch(u.labels,/当前保管/);
 u.ui.accept({...a});assert.match(u.labels,/当前保管：游戏物件甲/);
 u.ui.denied();assert.doesNotMatch(u.labels,/当前保管/);
 u.ui.accept({...a});u.pagehide();u.ui.render();assert.doesNotMatch(u.labels,/当前保管/);
});

test('the non-official preview keeps its existing read presentation',async()=>{
 const {a}=await authorities(),u=mount({...a,readOnly:false,visualReturnScope:null},false);
 assert.match(u.labels,/当前保管：游戏物件甲/);
});
