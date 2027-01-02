// Static Git-inventory checker only; no import/load of an old game owner, no DB or permission.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
export const sourceInventorySHA256='e35b440c66a6da03ee7c2816df0aa81fe6bfc4ba8fdbd20b73ebd4dc867b6ccb';
export function readExactFamilyReuseInventory(path){
 const bytes=readFileSync(path);if(createHash('sha256').update(bytes).digest('hex')!==sourceInventorySHA256)throw Error('inventory raw SHA mismatch');
 const report=JSON.parse(bytes.toString('utf8'));if(report.files.length!==53||new Set(report.files.map(f=>f.path)).size!==53)throw Error('incomplete family source inventory');
 const known=new Set(report.files.map(f=>f.path));for(const f of report.files){if(!/^[a-f0-9]{40}$/.test(f.originalGitBlob)||f.integrationGitBlob!==null&&!/^[a-f0-9]{40}$/.test(f.integrationGitBlob)||f.familyImports.some(p=>!known.has(p)))throw Error('invalid dependency pin')}
 return Object.freeze({originalSourceCommit:report.originalSourceCommit,observedIntegrationCommit:report.observedIntegrationCommit,missing:Object.freeze(report.files.filter(f=>f.integrationGitBlob===null).map(f=>f.path)),changed:Object.freeze(report.files.filter(f=>f.integrationGitBlob!==null&&f.integrationGitBlob!==f.originalGitBlob).map(f=>f.path)),unchanged:Object.freeze(report.files.filter(f=>f.integrationGitBlob===f.originalGitBlob).map(f=>f.path)),sourceOnly:true,mountAuthorized:false});
}
