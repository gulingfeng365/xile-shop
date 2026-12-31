import {createHash} from 'node:crypto';
export const R829_MAIN='cdff8c7fca2911eb3649af20a6c34879955958f945dee2f53181a18c3489eff0';
export const sha=s=>createHash('sha256').update(s,'utf8').digest('hex');
export const before="if(m&&(!Number.isSafeInteger(m.world_ms)||m.world_ms>c.now))throw new Error(\"clock behind persisted world\");let p=await cc(";
export const after="if(t[u2]===!0&&m&&Number.isSafeInteger(m.world_ms)&&m.world_ms>c.now&&!f){c=await wh(t);if(c.paused)return G0({nearby:[],paused:!0,...u});m=await t.XILE_DB.prepare(\"SELECT json_extract(body,'$.now') AS world_ms FROM society_world WHERE singleton=1\").first();if(!m)throw new d0(\"全国世界尚未建立，未写入位置\")}if(m&&(!Number.isSafeInteger(m.world_ms)||m.world_ms>c.now))throw new Error(\"clock behind persisted world\");let p=await cc(";
export function patchPresenceWriter(source,{requireMain=true}={}){
 if(requireMain&&sha(source)!==R829_MAIN)throw Error('not the verified R829 parent');
 if(source.split(before).length!==2)throw Error('presence writer anchor missing or ambiguous');
 const output=source.replace(before,()=>after);
 if(output.split(after).length!==2||output.replace(after,()=>before)!==source)throw Error('nonreversible edit');
 return output;
}
