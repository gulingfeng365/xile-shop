// This is an explicit, single-file packaging target. It never accepts a
// caller-provided path or script. The normal build stays outside site/.
import {readFileSync,lstatSync,realpathSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
export function labOutput(){
 const root=realpathSync(fileURLToPath(new URL('../',import.meta.url)));
 const site=join(root,'site'),labs=join(site,'_labs');
 if(realpathSync(process.cwd())!==root||realpathSync(labs)!==labs)throw Error('请从仓库根目录构建管理员实验室');
 const worker=readFileSync(join(site,'_worker.js'),'utf8');
 const list=worker.match(/const xileLabAssets = new Set\(\[([^\]]*)\]\)/)?.[1];
 if(!list?.includes("'national-life.html'")||!worker.includes('await xileLabGate(originalRequest,env)')||
    !worker.includes('if(user?.id!==env.XILE_OWNER_UID)return missing()'))
   throw Error('未找到全国民生的超级管理员访问门禁');
 const target=join(labs,'national-life.html'),old=lstatSync(target,{throwIfNoEntry:false});
 if(old&&(!old.isFile()||old.nlink!==1))throw Error('开发页输出须为独立文件');
 return target;
}
