// Apply to already decoded, named PUBLIC assets of a single retained release.
// Raw sources already share the same unversioned import in fresh builds.
// Do not force an obsolete cache tag into an unrelated/full map build.
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
const meta=JSON.parse(readFileSync(new URL('./nation-data-single-load-r1069.json',import.meta.url)));
const sha=x=>createHash('sha256').update(x).digest('hex');
export function nationDataSingleLoad(files,{reverse=false}={}) {
  const read=p=>{const s=files.get(p);if(typeof s!=='string')throw Error('missing public asset: '+p);return s};
  const data=read(meta.table.path),control=read(meta.control.path);
  if(Buffer.byteLength(data)!==meta.table.bytes||sha(data)!==meta.table.sha256||
     sha(control)!==meta.control.sha256||!control.includes(meta.control.anchor))
    throw Error('canonical national data or original grid owner changed');
  const patches=new Map();
  for(const row of meta.entries){
    const s=read(row.path),before=reverse?row.new:row.old,after=reverse?row.old:row.new;
    if(sha(s)!==(reverse?row.toSha256:row.fromSha256)||s.split(before).length!==2||s.includes(after))
      throw Error('unexpected map consumer: '+row.path);
    const next=s.replace(before,after);
    if(sha(next)!==(reverse?row.fromSha256:row.toSha256)||next.replace(after,before)!==s)
      throw Error('non-reversible map consumer: '+row.path);
    patches.set(row.path,next)
  }
  return patches; // immutable input; caller receives both complete texts or no change.
}
