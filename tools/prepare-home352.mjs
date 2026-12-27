// Pass just the server code prefix of the R350 bundle through stdin.
// Reject other builds. Do not include credentials, QA permits or website assets.
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {installMarket352} from './home-release352.mjs';
const s=await installMarket352(readFileSync(0,'utf8')+'var fp=',readFileSync(new URL('../development/society/home-market.mjs',import.meta.url),'utf8'),v=>createHash('sha256').update(v).digest('hex'));
writeFileSync(process.env.CORE352,s.slice(0,-7)+'export {j7 as processWorld,Gh as read,jc as home,u2 as existing,dc as worker};',{flag:'wx',mode:0o600})
