// A local aggregate-only HTML export. No endpoint, credentials, fetch or
// writeable data source. Only use a trusted copy of an existing SQLite save.
import {DatabaseSync} from 'node:sqlite';
import {writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {randomUUID} from 'node:crypto';
import {statisticsPage} from '../development/society/world63-statistics-page.mjs';

process.env.CITY_NATIONAL='1';
const {statisticsHeadSQL,sameStatisticsHead}=await import('../development/society/world63-statistics-events.mjs');
const {readStatisticsCohortTree}=await import('../development/society/world63-statistics-cohort.mjs');
const {readOfflineStatisticsEconomy}=await import('../development/society/world63-statistics-economy-offline.mjs');
const {readOfflineEventMatrix}=await import('../development/society/world63-statistics-events-offline.mjs');
const {projectEventBreakdown,reportArea,statisticsStamp,reportSchema}=await import('../development/society/world63-statistics-report.mjs');

// Do not open nested transactions. Every read uses the same SQLite snapshot.
function connection(sqlite) {
  const cache=new Map();
  return {
    prepare(sql) {
      if (!/^\s*(?:WITH|SELECT)\b/i.test(sql)) throw Error('read-only');
      if(!cache.has(sql))cache.set(sql,sqlite.prepare(sql));
      const stmt=cache.get(sql);
      function bind(...args) {
        const all=()=>({success:true,results:stmt.all(...args)});
        return {bind,all,first:()=>stmt.get(...args)};
      }
      return bind();
    },
    batch:statements=>statements.map(s=>s.all())
  };
}

export async function statisticsArchive(sqlite,{synthetic=false,clock}={}) {
  const db=connection(sqlite);
  if (!sqlite.isTransaction || sqlite.prepare('PRAGMA query_only').get().query_only!==1)
    throw Error('需要一个已锁定的只读快照。');
  const head=db.prepare(statisticsHeadSQL).first();
  if (!sameStatisticsHead(head,head)) throw Error('未识别正式世界存档。');
  const {summaries,scope}=await readStatisticsCohortTree(db);
  if (scope && !sameStatisticsHead(scope,head)) throw Error('范围和存档时点不符。');
  const shared={ok:true,schema:reportSchema,readOnly:true,asOf:statisticsStamp(head,clock)};
  const reports={};
  for (const [area,summary] of summaries) {
    reports[area]={...shared,section:'population',...reportArea(summary),variants:{scheduled:{},index:{}}};
  }
  const matrix=await readOfflineEventMatrix(db,head,scope);
  for (const population of ['scheduled','index']) {
    for (const period of ['hour','day']) {
      const breakdown=projectEventBreakdown(head,scope,population,period,matrix[population][period]);
      for (const [area,summary] of summaries)
        reports[area].variants[population][period]=breakdown(summary);
    }
  }
  // The local file does not stand in for the separate historical identity
  // service. Income from wages is available independently of that service.
  const economy=await readOfflineStatisticsEconomy(sqlite,head);
  return {synthetic,reports,economy:economy.ok ? {...shared,section:'economy',economy} : null};
}

export async function exportStatistics(mode,input,output) {
  if (typeof output!=='string'||!output.endsWith('.html')) throw Error('请指定新的 .html 文件。');
  const synthetic=mode==='--example';
  if (!synthetic && mode!=='--snapshot') throw Error('请选择 --example 或 --snapshot。');
  let sqlite,clock;
  if (synthetic) {
    const {statisticsWebFixture}=await import('../development/society/world63-statistics-fixture.mjs');
    ({sqlite,clock}=await statisticsWebFixture({partitions:1322,initialized:1100,ticks:846}));
  } else {
    sqlite=new DatabaseSync(input,{readOnly:true,allowExtension:false});
  }
  let archive;
  try {
    sqlite.exec('PRAGMA query_only=ON; BEGIN');
    archive=await statisticsArchive(sqlite,{synthetic,clock});
  } finally {
    if(sqlite.isTransaction)sqlite.exec('ROLLBACK');
    sqlite.close();
  }
  const nonce=randomUUID().replaceAll('-','');
  const html=statisticsPage(nonce,!!archive.economy,archive);
  writeFileSync(output,html,{flag:'wx',mode:0o600});
  return {synthetic,areas:Object.keys(archive.reports).length,bytes:Buffer.byteLength(html),economy:!!archive.economy};
}

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const [mode,...args]=process.argv.slice(2);
  if (!(mode==='--example' && args.length===1 || mode==='--snapshot' && args.length===2)) {
    console.error('node tools/world63-statistics-snapshot.mjs --example output.html | --snapshot existing.sqlite output.html');
    process.exitCode=1;
  } else {
    console.log(await exportStatistics(mode,args[0],args.at(-1)));
  }
}
