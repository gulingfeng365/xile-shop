// Keep the offline developer page and its generated indexes out of the site's
// static asset root, including when the output directory is a symlink.
import {existsSync,realpathSync} from 'node:fs';
import {basename,dirname,join,resolve,sep} from 'node:path';
import {fileURLToPath} from 'node:url';

const publicRoot=realpathSync(fileURLToPath(new URL('../site/',import.meta.url)));
export function developmentOutput(path){
 let parent=resolve(path);
 const rest=[];
 while(!existsSync(parent)){
   rest.unshift(basename(parent));
   parent=dirname(parent);
 }
 const target=join(realpathSync(parent),...rest);
 if(target===publicRoot||target.startsWith(publicRoot+sep))
   throw new Error('离线开发工具及索引不可写入玩家站点 site/。');
 return target;
}
