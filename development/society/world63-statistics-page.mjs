import {createStatisticsCounter} from './world63-statistics-counter.mjs';
import {installStatistics} from './world63-statistics-client.mjs';
import {statisticsStyles} from './world63-statistics-styles.mjs';

// Only the offline exporter supplies an archive. Normal navigation loads
// aggregates from the authenticated, same-origin JSON handler.
export function statisticsPage(nonce,owner,archive=null) {
  if (!/^[a-zA-Z0-9_-]{16,64}$/.test(nonce)) throw Error('invalid nonce');
  const source=JSON.stringify(archive).replaceAll('<','\\u003c');
  const offline=archive!==null;
  const title=offline ? (archive.synthetic ? '隔离演示 · 合成数据' : '离线快照') : '原耽国 · 游戏模拟';
  return `<!doctype html>
<html lang="zh-CN"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#122f40">
${offline ? `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'nonce-${nonce}'; script-src 'nonce-${nonce}'; base-uri 'none'; form-action 'none'">` : ''}
<title>全国统计局 · ${title}</title>
<style nonce="${nonce}">${statisticsStyles}</style></head>
<body><header><div class="wrap mast">
  <div class="brand">
    <svg width="39" height="39" viewBox="0 0 44 44" fill="none" aria-hidden="true">
      <path d="M3 15 22 4l19 11M3 38h38" stroke="#e5c07a" stroke-width="3" stroke-linejoin="round"/>
      <path d="M8 34v-8h5v8zm8 0V21h5v13zm8 0V17h5v17zm8 0V12h5v22z" fill="#faf6eb"/>
    </svg>
    <div><strong>全国统计局</strong><small${offline?' class="sample"':''}>${title}</small></div>
  </div>
  <nav aria-label="统计专题">
    <button data-section="population" aria-current="page">人口与活动</button>
    ${owner?'<button data-section="economy">民生与经济</button>':''}
  </nav>
  ${offline?'<span class="offline">离线浏览</span>':'<a class="back" href="/open-world">返回地图 <span aria-hidden="true">↗</span></a>'}
</div></header>
<main class="wrap">
  <div class="headline">
    <div><div id="trail" aria-label="地区路径"></div><h1 id="heading" tabindex="-1">全国概览</h1></div>
    <div class="tools">
      <div id="stamp"></div>
      <button id="refresh" ${offline?'hidden':''} aria-label="刷新统计" title="刷新统计">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11a8 8 0 1 0-2 6m2-13v7h-7"/></svg>
      </button>
      <button id="export" disabled>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/></svg>导出<span>数据</span>
      </button>
    </div>
  </div>
  <div id="notice" role="status" aria-live="polite">正在核对统计来源…</div>
  <div id="content" aria-busy="true"></div>
  <noscript>请启用 JavaScript 读取统计报表。</noscript>
</main>
<footer class="wrap"><span>喜乐.shop　·　原耽国全国统计局</span>
  ${offline ? '<span>本报告不连接游戏服务器</span>' : '<label><input id="auto" type="checkbox" checked>页面可见时每分钟刷新</label>'}
</footer>
<script nonce="${nonce}">(${installStatistics.toString()})(${source},${owner && !offline?createStatisticsCounter.toString():'null'})</script>
</body></html>`;
}
