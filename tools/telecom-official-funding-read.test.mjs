import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const root=new URL('../development/telecom/official-funding-read-v1/',import.meta.url);
const read=name=>readFileSync(new URL(name,root),'utf8'),m=JSON.parse(read('manifest.json'));
const current=read('client.js'),worker=read('index.mjs'),sha=v=>createHash('sha256').update(v).digest('hex');
const p=m.production;
function section(source,start,end){const a=source.indexOf(start),b=source.indexOf(end,a);assert.ok(a>=0&&b>a,start);return source.slice(a,b);}
function originalClient(){let old=current;
 for(const h of p.clientHunks.slice().reverse()){assert.equal(old.split(h.to).length,2);old=old.replace(h.to,h.from);}
 return old;
}
test('exact independent serving client and public Worker candidate reverse to published hashes',()=>{
 const old=originalClient();assert.equal(sha(old),p.beforeClientSHA256);assert.equal(sha(current),p.afterClientSHA256);assert.equal(sha(worker),p.afterWorkerSHA256);
 const literal=worker.match(/\bconst source\s*=\s*("(?:\\.|[^"\\])*")/)[1];
 assert.equal(JSON.parse(literal),current);assert.equal(worker.split(p.tag.next).length-1,p.tagOccurrences);
 const original=worker.replaceAll(p.tag.next,p.tag.old).replace(literal,JSON.stringify(old));
 assert.equal(sha(original),p.beforeWorkerSHA256);
});
test('only read-only funding recovery differs; existing POST and money interactions unchanged',()=>{
 const old=originalClient();
 for(const [start,end]of [['  async function cardApi(', '  function refreshCardSms('],['  fundingButton.addEventListener(', "  document.addEventListener('xile-telecom-usage-changed'"],['  function sms(event){','  function dial(event){']])assert.equal(section(current,start,end),section(old,start,end),start);
 assert.equal(read('fixture.html').includes('multisim-meter-14'),true);
 assert.equal(sha(read('fixture.html')),m.fixture.htmlBeforeSHA256);
});
