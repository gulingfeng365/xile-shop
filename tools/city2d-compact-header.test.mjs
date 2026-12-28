import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';
import {gunzipSync} from 'node:zlib';
import {readFileSync} from 'node:fs';

test('official phone, roster, chat and home keep one real accessible action apiece in the final map header',()=>{
 const cwd=fileURLToPath(new URL('..',import.meta.url));
 const source=execFileSync('python',['tools/build-city2d-worker.py','--world63-owner-rollout'],{cwd,encoding:'utf8',maxBuffer:10*1024*1024});
 const first=source.split('\n')[0];
 const files=JSON.parse(first.slice('const files = '.length,-1));
 const read=path=>gunzipSync(Buffer.from(files[path],'base64')).toString();
 if(process.env.WORLD63_BUILT_WORKER)assert.ok(readFileSync(process.env.WORLD63_BUILT_WORKER,'utf8').includes(files['/open-world.html']));
 const page=read('/open-world.html'),style=read('/city2d.css');
 const header=page.split('<header>')[1].split('</header>')[0];
 for(const id of ['world63PhoneLink','npcOpen','world63HomeLink','world63NpcLink'])
  assert.equal((header.match(new RegExp('id="'+id+'"','g'))??[]).length,1);
 assert.match(header,/<h1>开放世界<\/h1>/);
 assert.match(header,/<a id="world63PhoneLink" href="\/phone"[^>]*aria-label="手机（新标签页）"/);
 assert.match(header,/<a id="world63NpcLink" href="\/neighbors"[^>]*aria-label="官方街坊名册（新标签页）"/);
 assert.match(header,/<a href="\/" id="world63HomeLink" aria-label="回首页"/);
 assert.match(header,/<button id="npcOpen" hidden [^>]*aria-label="找街坊聊天"/);
 assert.match(style,/\.mapHeaderShort\{display:none\}/);
 assert.match(style,/@media\s*\(max-width:680px\),\s*\(orientation:landscape\) and \(max-height:500px\)\{\s*body\[data-world63-owner-play\] \.frame>header/);
 assert.match(style,/align-items:center;flex-wrap:nowrap;height:44px;min-height:44px/);
 assert.match(style,/flex:0 0 44px;\s*min-width:44px;min-height:44px/);
 // Budget for all four actions, longest heading and widest horizontal
 // frame padding. This is a static width guard, not a browser snapshot.
 for(const width of [320,360,390,740])
  assert.ok(width-24>=4*44+4*4+22+5+4*17,width);
 const legacy=readFileSync(new URL('../site/city2d.html',import.meta.url),'utf8');
 assert.doesNotMatch(legacy,/mapHeaderShort|world63HomeLink/);
});
