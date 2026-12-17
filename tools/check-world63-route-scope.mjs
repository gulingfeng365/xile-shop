// Offline preflight only: consume exported route metadata, never call Cloudflare.
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

const host='xn--fjqs1p.shop';
const world='xile-world63-official';
const classicHome='xile-home-classic63';
const home='https://'+host+'/';
const retired='xile-transit-clock-guard';
const exact=['/map','/map/','/city2d','/city2d/'];
const prefixes=['/open-world*','/world63-assets/*','/api/world/world63/society*'];
const required=[...exact,...prefixes].map(s=>'https://'+host+s);
const four='https://'+host+'/api/world/transit*';
const keep=['/account','/api/auth/register','/phone','/telecom','/services','/elections','/api/elections/referendum','/bank','/api/world/clock'];
function hit(pattern,path){
 const mask=pattern.replace(/^https?:\/\//,'');
 if(!mask.startsWith(host+'/'))return false;
 const value=mask.slice(host.length);
 return value.endsWith('*')?path.startsWith(value.slice(0,-1)):path===value
}
export function checkScope(routes){
 if(!Array.isArray(routes)||routes.some(r=>typeof r?.pattern!=='string'||!(r.script==null||typeof r.script==='string')))
  return ['Expected a JSON array of Cloudflare route records.'];
 const errors=[];
 for(const pattern of required){
  const found=routes.filter(r=>r.pattern===pattern);
  if(found.length!==1||found[0].script!==world)errors.push('Missing or misdirected map route: '+pattern);
 }
 for(const r of routes)if(r.script===world&&!required.includes(r.pattern))errors.push('Extra map route: '+r.pattern);
 const fronts=routes.filter(r=>r.pattern===home);
 if(fronts.length!==1||fronts[0].script!==classicHome)errors.push('Original homepage route is missing or misdirected.');
 for(const r of routes)if(r.script===classicHome&&r.pattern!==home)errors.push('Extra original homepage route: '+r.pattern);
 const old=routes.filter(r=>r.pattern===four);
 if(old.length!==1||old[0].script!==retired)errors.push('Four-stop retirement route is missing or misdirected.');
 for(const r of routes)if(r.script===retired&&r.pattern!==four)errors.push('Extra retirement route: '+r.pattern);
 for(const path of keep)
  if(routes.some(r=>[world,retired,classicHome].includes(r.script)&&hit(r.pattern,path)))errors.push('Protected service in cutover scope: '+path);
 return errors;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const parsed=JSON.parse(readFileSync(process.argv[2]||0,'utf8'));
 const errors=checkScope(parsed.result??parsed);
 if(errors.length){for(const error of errors)console.error(error);process.exitCode=1;}
 else console.log('63-city routes are scoped; official services are not captured by this release.');
}
