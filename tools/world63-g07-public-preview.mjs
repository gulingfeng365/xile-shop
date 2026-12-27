// Runs the existing national map with a memory-only public-service pilot.
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {sandbox, guest} from '../development/society/preview.mjs';
import worker, {hash} from '../development/society/worker.mjs';
import {walkingPresenceSince} from '../development/society/presence.mjs';
import {
  clinicPilotPlot, clinicPilotScope, createClinicPilot
} from '../development/society/world63-g07-public-clinic.mjs';
import {
  createSchoolPilot, schoolPilotPlot, schoolPilotScope
} from '../development/society/world63-g07-public-school.mjs';
import {attachPublicInfillPreview} from './world63-g07-public-infill-preview.mjs';

if (process.env.CITY_NATIONAL !== '1') throw new Error('启动试点前设置 CITY_NATIONAL=1');
const env = sandbox();
const start = Date.now();
const clockRate = 50;
const worldStart = Date.UTC(2026, 11, 21, 1);
const now = () => worldStart + Math.max(0, Date.now() - start) * clockRate;
env.WORLD_CLOCK = {fetch: () => Response.json({worldMs: now(), rate: clockRate})};
const worldPaths = new Set(['/api/world/society', '/api/world/society/presence']);
const clinic = createClinicPilot({
  readDuty: at => ({
    scope: clinicPilotScope, plotId: clinicPilotPlot, at,
    onDuty: {receptionist: 1, doctor: 1, nurse: 1}
  })
});
const school = createSchoolPilot({
  readDuty: at => ({scope: schoolPilotScope, plotId: schoolPilotPlot, at, teacher: 1, registrar: 1}),
  readStudent: actor => ({scope: schoolPilotScope, id: 'isolated-child:' + actor, city: 0, age: 8})
});
const servicePaths = new Map([
  ['/api/world/society/g07-clinic', clinic],
  ['/api/world/society/g07-school', school]
]);
const contentTypes = {html: 'text/html', css: 'text/css', js: 'text/javascript', mjs: 'text/javascript'};
const session = env.db.prepare('SELECT user_id FROM sessions WHERE token_hash=? AND expires_at>?');
const presence = env.db.prepare('SELECT room,x,y FROM society_presence WHERE actor=? AND vehicle=0 AND seen>?');

function send(res, status, data, contentType = 'application/json; charset=utf-8') {
  const headers = {'Content-Type': contentType, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff'};
  res.writeHead(status, headers);
  res.end(contentType.startsWith('application/json') ? JSON.stringify(data) : data);
}

async function readBody(req) {
  let body = '';
  for await (const chunk of req) {
    body += chunk;
    if (body.length > 8192) return null;
  }
  return body;
}

function getOrigin(req) {
  const forwarded = req.headers['x-forwarded-proto'] === 'https';
  return (forwarded ? 'https://' : 'http://') + (req.headers['x-forwarded-host'] || req.headers.host);
}

function tokenFrom(req) {
  return req.headers.cookie?.split(/; */).find(part => part.startsWith('trial_id='))?.slice(9);
}

async function signedIn(token) {
  return token && session.get(await hash(token), new Date().toISOString())?.user_id;
}

async function publicService(req, res, origin, service) {
  const actor = await signedIn(tokenFrom(req));
  if (!actor) return send(res, 401, {error: '请先进入隔离地图。'});
  if (req.method === 'GET') return send(res, 200, {ok: true, view: service.view(actor, now())});
  if (req.method !== 'POST') return send(res, 405, {error: '操作方式无效。'});
  if (req.headers.origin !== origin || req.headers['content-type'] !== 'application/json') {
    return send(res, 403, {error: '请从同一试点页面操作。'});
  }
  const body = await readBody(req);
  if (body === null) return send(res, 413, {error: '操作超出长度限制。'});
  const command = JSON.parse(body);
  if (!command || Object.keys(command).sort().join(',') !== 'action,requestId') {
    return send(res, 400, {error: '操作参数无效。'});
  }
  const result = service.act(actor, command, {now: now(), spot: presence.get(actor, walkingPresenceSince())});
  return send(res, result.ok ? 200 : 409, result);
}

const server = createServer(async (req, res) => {
  try {
    const origin = getOrigin(req);
    const url = new URL(req.url, origin);
    const service = servicePaths.get(url.pathname);
    if (service) return await publicService(req, res, origin, service);
    if (worldPaths.has(url.pathname)) {
      const body = req.method === 'POST' ? await readBody(req) : undefined;
      if (body === null) return send(res, 413, {error: '操作超出长度限制。'});
      const response = await worker.fetch(new Request(origin + url.pathname + url.search, {
        method: req.method, headers: req.headers, body
      }), env);
      if (response.ok && url.pathname === '/api/world/society' && req.method === 'GET') {
        const snapshot = await response.json();
        const actor = await signedIn(tokenFrom(req));
        // The unchanged map requires a position scope and a clock before it
        // will reveal the street. Both are bound to this memory-only session.
        if (snapshot.me && actor) {
          snapshot.visualReturnScope = await hash('g07-preview:' + actor);
          snapshot.trafficClock = {worldMs: snapshot.now, paused: false, rate: clockRate};
        }
        return send(res, 200, snapshot);
      }
      res.writeHead(response.status, Object.fromEntries(response.headers));
      return res.end(await response.text());
    }
    if (req.method !== 'GET') return send(res, 405, {error: '操作方式无效。'});
    const file = ['/', '/open-world', '/open-world/'].includes(url.pathname) ?
      'open-world.html' : url.pathname.replace(/^\/(?:world63-assets\/)?/, '');
    if (!/^(open-world|site-nav|assembly-notice|cart-badge|city-hall|street-return|city2d(-[a-z0-9]+)*|city-lab-engine|phone(-embed)?|immersion-overlay|neighbors)\.(html|css|js|mjs)$/.test(file)) {
      return send(res, 404, {error: '页面不存在。'});
    }
    let data;
    try {
      data = await readFile(new URL('../site/' + file, import.meta.url), 'utf8');
    } catch (error) {
      if (error.code === 'ENOENT') return send(res, 404, {error: '页面不存在。'});
      throw error;
    }
    if (file === 'open-world.html') {
      if (!await signedIn(tokenFrom(req))) {
        const {token} = await guest(env.db);
        const secure = origin.startsWith('https:') ? '; Secure' : '';
        res.setHeader('Set-Cookie', 'trial_id=' + token + '; HttpOnly; SameSite=Lax; Path=/' + secure);
      }
      data = data.replace('63 城 · 正式世界', '63 城 · 隔离预检')
        .replace('</head>', '<link rel="stylesheet" href="/city2d-g07-public-pilot.css"></head>')
        .replace('</body>', '<script type="module" src="/city2d-g07-public-preview.js"></script></body>');
    }
    if (file === 'city2d.js') data = attachPublicInfillPreview(data);
    return send(res, 200, data, contentTypes[file.split('.').pop()] + '; charset=utf-8');
  } catch (error) {
    if (error instanceof SyntaxError) return send(res, 400, {error: '操作参数无效。'});
    console.error(error);
    return send(res, 500, {error: '试点暂时不可用。'});
  }
});

if (process.send) process.once('disconnect', () => server.close());
server.once('close', () => env.db.close());
server.listen(Number(process.env.PORT ?? 0), process.env.BIND_HOST || '127.0.0.1', () => {
  const {port} = server.address();
  console.log('第 07 组隔离预检端口 ' + port);
  process.send?.({port});
});
