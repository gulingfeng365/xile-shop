import {join} from 'node:path';
import {readFileSync,writeFileSync} from 'node:fs';
import {adaptEngine,replaceExact} from '../src/overlay.mjs';

// Change the copy sites in an exact ephemeral dependency only. Validators,
// clock, ledger appends, reporting, checkpoint and hash functions stay intact.
export async function withArchiveCopies(dir){
  await adaptEngine(dir);
  const path=new URL('../src/archive-clone.mjs',import.meta.url).href;
  for(const [file,scope,anchor,n] of [
    ['national','national','state = clone(previous);',3],
    ['fiscal','fiscal','const state = clone(previousState);',1],
    ['households','households','...clone(previous),',1],
    ['housing-market','housing','const next = clone(previous);',1],
    ['fiscal-risk','fiscalRisk','const next = clone(previous);',1]
  ]){
    const name=join(dir,file+'.mjs'),text=readFileSync(name,'utf8');
    const newLine=anchor.replace(/clone\((previous(?:State)?)\)/,'cloneAdvance($1,"'+scope+'",clone)');
    const source=replaceExact(text,anchor,newLine,n);
    writeFileSync(name,'import {cloneAdvance} from '+JSON.stringify(path)+';\n'+source);
  }
}
