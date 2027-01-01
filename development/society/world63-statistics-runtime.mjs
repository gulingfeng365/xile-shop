import {withStatisticsHistory} from './world63-statistics-history.mjs';
// Only reached by the official world63 dispatcher. The map and the
// statistics document share an origin and the existing session authority.
import {readStatisticsReport,validStatisticsSelection} from './world63-statistics-report.mjs';
import {maxBatches,readStatisticsBatch} from './world63-statistics-batches.mjs';
import {statisticsPage} from './world63-statistics-page.mjs';

export const statisticsFeed='national-statistics';
const headers={'Cache-Control':'private, no-store','Vary':'Cookie, Accept, X-Xile-Map-Mode',
  'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Cross-Origin-Resource-Policy':'same-origin'};
const fail=(status,error,extra)=>Response.json({ok:false,error},{status,headers:{...headers,...extra}});

export async function fetchNationalStatistics(request,env,{authorize,readClock,readIncome}={}) {
  const {origin,pathname,searchParams:params}=new URL(request.url);
  if (pathname!=='/api/world/world63/society' || env?.WORLD63_OWNER_ROLLOUT!=='owner-approved-v1'
      || env.SOCIETY!=='enabled' || !params.getAll('feed').includes(statisticsFeed)) return fail(404,'未开放。');
  if (request.method!=='GET') return fail(405,'统计局只提供查询。',{Allow:'GET'});
  if (request.headers.has('Origin') && request.headers.get('Origin')!==origin) return fail(403,'请在本站查询。');
  const html=request.headers.get('Accept')?.includes('text/html');
  const keys=[...params.keys()];
  const allowed=html ? ['feed'] : ['feed','section','area','population','period','batch'];
  if (keys.some(k=>!allowed.includes(k) || params.getAll(k).length!==1)
    || params.get('section')==='economy' && keys.length!==2) return fail(400,'无效的统计参数。');
  if (!html && request.headers.get('X-Xile-Map-Mode')!=='national-63') return fail(403,'地图运行模式不匹配。');
  const selection=Object.fromEntries(params);
  if ('batch' in selection && (!/^[1-9][0-9]{0,2}$/.test(selection.batch) ||
      Number(selection.batch)>maxBatches || selection.section==='economy')) return fail(400,'无效的统计批次。');
  if (!validStatisticsSelection(selection)) return fail(400,'无效的统计范围。');
  try {
    const user=await authorize(request,env);
    if (user instanceof Response) return user;
    if (typeof user!=='string' || !user) return fail(401,'请先登录官网账号。');
    // The economy includes potentially small player and business samples.
    const owner=user===env.XILE_OWNER_UID;
    if (html) {
      const nonce=crypto.randomUUID().replaceAll('-','');
      const csp="default-src 'none'; script-src 'nonce-"+nonce+"'; style-src 'nonce-"+nonce+
        "'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'";
      return new Response(statisticsPage(nonce,owner),{headers:{...headers,'Content-Type':'text/html; charset=utf-8',
        'Content-Security-Policy':csp,'X-Frame-Options':'DENY'}});
    }
    if (selection.section==='economy' && !owner) return fail(403,'经济样本仅限站长查看。');
    if (selection.batch) {
      if (!owner) return fail(403,'仅站长可发起分批核算。');
      const clock=await readClock(env);
      if (!clock || typeof clock.paused!=='boolean') return fail(503,'无法核对时钟。');
      const result=await readStatisticsBatch(env.XILE_DB,selection,{
        clock,match:request.headers.get('If-Match'),signal:request.signal});
      if (result.ok) {
        const {body}=result;
        if(body.basis){
          const {history}=await withStatisticsHistory(env,{...body.basis,section:'population',population:body.population});
          if(history!==undefined)body.basis.history=history;
        }
        return Response.json(body,{headers:{...headers,ETag:result.tag}});
      }
      if (result.code==='selection') return fail(400,'批次超出当前统计范围。');
      if (result.code==='precondition') return fail(428,'需要同一轮核算的凭证。');
      if (result.code==='world-changed') return fail(412,'统计来源已变更，请重新核算。');
      if (result.code==='too-dense') return fail(422,'单批记录过多，无法完成本次核算。');
      return fail(503,'分批统计暂不可用。');
    }
    // Retry once if another world commit lands between independent reads.
    for (let attempt=0;attempt<2;attempt++) {
      const clock=await readClock(env);
      if (!clock || typeof clock.paused!=='boolean') break;
      const report=await readStatisticsReport(env.XILE_DB,selection,{clock,readIncome:()=>readIncome?.(env)});
      if (report.ok) return Response.json(await withStatisticsHistory(env,report),{headers});
      if (!['world-changed','clock'].includes(report.code)) break;
    }
  } catch {}
  return fail(503,'本次统计未能核验，请稍后刷新。');
}
