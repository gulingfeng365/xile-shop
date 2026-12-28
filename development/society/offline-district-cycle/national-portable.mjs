// Offline export of one fully receipted model day. Keep outputs outside the
// repo. CLI publishes index.html last, after every district passed audit.
import {mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import settlements from '../../../design/world/settlements.json' with {type:'json'};
import {markets} from '../../../site/city2d-employment.js';
import {industries} from '../../../site/city2d-jobs.js';
import {nationalLayout} from './national-layout.mjs';
import {censusStore} from './national-store.mjs';
import {openingRoster,check} from './national-roster.mjs';
import {planWorksites} from './national-worksites.mjs';
import {auditDistrict,summarizeAudits} from './national-household-audit.mjs';
import {encodeDistrict} from './national-portable-codec.mjs';
import {streetHtml} from './national-street.mjs';
import {withFamilyPanel} from './national-family-panel.mjs';

async function readerBundle(){
 const {build}=process.env.ESBUILD_MODULE?await import(pathToFileURL(process.env.ESBUILD_MODULE)):await import('esbuild');
 const localSources={name:'local-sources',setup(builder){
  builder.onResolve({filter:/^\.{1,2}\/.*\.m?js\?v=/},({path,resolveDir})=>({path:join(resolveDir,path.split('?')[0])}));
  // The bus reader needs only the 63 main stops. All other settlement
  // records are supplied lazily with the correct district, never invented.
  builder.onResolve({filter:/\/settlements\.json$/},({importer,path})=>{
   if(importer.endsWith('national-ridership.mjs'))return {path,namespace:'main-stops'};
  });
  builder.onLoad({filter:/.*/,namespace:'main-stops'},()=>({
   contents:JSON.stringify(settlements.filter(p=>p.kind==='main')),loader:'json'
  }));
 }};
 const bundle=await build({plugins:[localSources],entryPoints:[fileURLToPath(new URL('national-portable-reader.mjs',import.meta.url))],
  bundle:true,platform:'browser',format:'iife',globalName:'nationalView',target:'es2022',minify:true,
  metafile:true,write:false});
 check(bundle.outputFiles.length===1&&Object.values(bundle.metafile.outputs).every(o=>!o.imports.length),'portable-dependencies');
 return bundle.outputFiles[0].contents;
}
export async function exportNationalPackage(file,day,out){
 check(file&&Number.isSafeInteger(day)&&day>0&&out,'node national-portable.mjs <isolated.db> <day> <new folder>');
 const layout=await nationalLayout();
 check(markets.length===3552&&layout.length===296,'CITY_NATIONAL=1 required');
 const store=censusStore(file,layout,markets,industries,{readOnly:true});
 try{
  const revision=store.revision();
  const {reports}=store.reports(day);
  check(reports.length===296,'complete-day-required');
  const places=reports.flatMap(r=>r.places);
  check(places.length===18138,'missing-settlements');
  const reader=await readerBundle();
  mkdirSync(out);
  mkdirSync(join(out,'data'));
  const save=(name,content)=>writeFileSync(join(out,name),content,{flag:'wx'});
  const files=[],audits=[];
  for(const [i,d] of layout.entries()){
   const b=openingRoster(d,{legacyRoles:store.legacyRoles});
   Object.assign(b,planWorksites(d,b));
   const state=store.read(d,b);
   check(state?.day===day&&state.receipts,'complete-receipted-day-required');
   audits.push(auditDistrict(d,b,state));
   const raw=encodeDistrict(d,b,state,store.legacyRoles),gzip=gzipSync(raw,{level:4});
   const digest=createHash('sha256').update(gzip).digest('hex');
   files.push({district:d.district,digest,length:raw.byteLength});
   save('data/'+i+'.js','document.currentScript.payload="'+gzip.toString('base64')+'";\n');
  }
  const summary=summarizeAudits(audits);
  check(summary.counts.people===25000000&&summary.counts.households===13227834&&
   store.revision()===revision,'changed-export-snapshot');
  const manifest=JSON.stringify({day,files}).replaceAll('<','\\u003c');
  const security=`<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'self' file:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">`;
  const page=streetHtml(places).replace('<html ','<html data-nation="63" ')
   .replace('<title>',security+'<title>').replace('</body>','<script type="application/json" id="nationalFiles">'+manifest+'</script></body>');
  save('reader.js',reader);
  save('audit.json',JSON.stringify({formal:false,day,...summary},null,2));
  save('README.txt',`全国居民工作日 · 第 ${day} 天\n\n解压全部文件，用近期版本的 Chrome、Edge 或 Firefox 打开 index.html。\n将 reader.js 和 data 文件夹保留在 index.html 旁边。无须联网、登录或安装 Node。\n\n可搜索聚居点，再点“查家庭”。输入 1 至 25000000 可查任意模拟居民。\n可按开局编号核对原有岗位，未分类的编号不能反查居民。两套编号不代表同一人。\n点击家庭成员查看工作、交接、采购和收支，或跟随这一天的行程。\n\n这是独立模拟的只读快照。数据均为虚构，未写入正式世界。\n街面按人数分组展示。通勤使用测绘走廊及推算道路，缺失的坐标不补画。\n本包只含第 ${day} 天的逐户快照，收支和岗位为当天记录。\n`);
  save('index.html',withFamilyPanel(page,{portable:true}));
  return {formal:false,day,files:files.length,readerBytes:reader.length,people:summary.counts.people,households:summary.counts.households};
 }finally{store.close()}
}
if(import.meta.main){
 const [file,day,out]=process.argv.slice(2);
 console.log(JSON.stringify(await exportNationalPackage(file,+day,out)));
}
