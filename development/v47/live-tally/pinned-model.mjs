// Reproduce the immutable model from the exact committed Pages build.
import {readFileSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
const url=p=>new URL(p,import.meta.url);
const SHA=b=>createHash('sha256').update(b).digest('hex');
const read=p=>readFileSync(url(p),'utf8');
const PREFIX='// Build integrity only. No official roll, eligibility, ballot, database or signing capability.\n';
const END='  return [read,status];\n})();\n';
export function extractPinnedRegistry(worker,pin){
 const start=worker.indexOf(PREFIX), end=worker.indexOf(END,start);
 if(start<0||end<start||worker.indexOf(PREFIX,start+PREFIX.length)>=0)throw new Error('pinned NPC registry source not found');
 const block=worker.slice(start,end+END.length);
 if(SHA(block)!==pin)throw new Error('NPC registry source mismatch');
 return block;
}
export function loadPinnedModel() {
 const pins=JSON.parse(read('../voting-model/model-pins.json'));
 const getRegistry=existsSync(url('../registry/world-political-registry.js'))?read('../registry/world-political-registry.js'):
  extractPinnedRegistry(read('../../../site/_worker.js'),pins.registry);
 const model=read('../voting-model/world-voting-model.js');
 if(SHA(getRegistry)!==pins.registry||SHA(model)!==pins.code)throw new Error('NPC model source mismatch');
 // Both sources are pinned by project SHA-256, never user-supplied.
 return new Function(getRegistry+'\n'+model+'\nreturn xileVotingModel;')();
}
