import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {SourceTextModule} from 'node:vm';
const m=JSON.parse(readFileSync(new URL('./manifest.json',import.meta.url),'utf8')),p=JSON.parse(readFileSync(new URL('../r1270-verified-dry-deck-underlay-v1/manifest.json',import.meta.url),'utf8')),entry=readFileSync(process.argv[2],'utf8'),H=s=>createHash('sha256').update(s).digest('hex');
assert.equal(H(entry),m.base.entry);const slots=new Map([...entry.matchAll(/"\/([^"]+?\.js)":"(H4sI[A-Za-z0-9+/=]+)"/g)].map(x=>[x[1],x[2]]));assert.equal(slots.size,183);
const next=new Map();for(const leaf of m.candidate.leaves){const packed=slots.get(leaf.name),old=gunzipSync(Buffer.from(packed,'base64')).toString('utf8');assert.equal(H(packed),leaf.oldPackedSHA);assert.equal(H(old),leaf.oldSHA);let candidate=old;for(const [a,b]of m.spans[leaf.name]){assert.equal(candidate.split(a).length,2);candidate=candidate.replace(a,b)}assert.equal(H(candidate),leaf.sha);let reverse=candidate;for(const [a,b]of [...m.spans[leaf.name]].reverse()){assert.equal(reverse.split(b).length,2);reverse=reverse.replace(b,a)}assert.equal(reverse,old);new SourceTextModule(old);new SourceTextModule(candidate);next.set(leaf.name,candidate)}
for(const name of ['city2d-rebuild-ground.js','city2d-rebuild-world.js','city2d-rebuild-exterior.js']){assert.deepEqual(m.spans[name],p.spans[name]);assert.deepEqual(m.candidate.leaves.find(x=>x.name===name),p.candidate.leaves.find(x=>x.name===name))}
for(const name of ['city2d-rebuild-session.js','city2d-rebuild-game.js','city2d.js'])for(const [a,b]of m.spans[name]){const suffix="-r1270-verified-dry-deck-underlay-v1";assert.equal(b,a.replace(/(&retry=1)?'$/,(_m,a)=>suffix+(a??"")+"'"))}
assert(m.spans['city2d-rebuild-game.js'][0][0].includes('-r1270-local-cancel-v2'));
assert(m.spans['city2d.js'].every(([a,b])=>a.includes('-r1270-local-cancel-v2-r1270-gate-arrival-caption-v1')&&b.includes('-r1270-local-cancel-v2-r1270-gate-arrival-caption-v1-r1270-verified-dry-deck-underlay-v1')));
console.log(JSON.stringify({sourceOnly:true,threeReviewedBridgeLeavesIdentical:true,currentThreeAliasLeavesOnly:true,wholeESMSyntax:12,exactRawInverse:true}));
