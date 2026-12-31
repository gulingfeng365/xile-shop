// The caller uses two dedicated ordinary QA accounts on the official site.
// No cookie inspection, request/response bodies, login, logout or game writes.
// This observer reloads /account tabs and checks the UI, not token validity.
const origin = 'https://xn--fjqs1p.shop';
const account = origin + '/account';
const timeout = 25000;

function check(ok) {
  if (!ok) throw new Error('Account check failed');
}

async function refresh(page, expected) {
  check(page.url() === account);
  let documentRequest, session;
  const capture = request => {
    if (request.serviceWorker() || request.frame() !== page.mainFrame()) return;
    if (request.isNavigationRequest()) {
      documentRequest = request;
      session = undefined;
    } else if (documentRequest && request.method() === 'GET' && request.url() === origin + '/api/session') {
      session ??= request;
    }
  };
  page.on('request', capture);
  try {
    const [response, document] = await Promise.all([
      page.waitForResponse(r => r.request() === session, {timeout}),
      page.reload({waitUntil: 'domcontentloaded', timeout})
    ]);
    check(document?.ok() && document.request() === documentRequest && !documentRequest.redirectedFrom());
    check(page.url() === account && response.status() === 200 && !response.request().redirectedFrom());
    check(/^application\/json(?:;|$)/i.test(await response.headerValue('content-type')));
    const signedIn = expected !== null;
    await page.locator('#wallet-state').filter({
      hasText: signedIn ? /^账户已连接/ : /^注册或登录后/
    }).waitFor({state: 'visible', timeout});
    await page.locator(signedIn ? '#account-role' : '#mail-state').filter({
      hasText: signedIn ? /^普通成员$/ : /^请使用你原有的账户登录查看站内信。$/
    }).waitFor({state: 'visible', timeout});
    check(page.url() === account && !(await response.finished()));
    check(await page.evaluate(({name, url}) => {
      if (location.href !== url) return false;
      const controls = [...document.querySelectorAll('.account-trigger')].filter(e => e.getClientRects().length);
      const logout = document.querySelector('#logout-button'), wallet = document.querySelector('#wallet-trigger');
      const role = document.querySelector('#account-role');
      return !!logout && !!wallet && !!role && role.hidden === (name === null) &&
        (name === null || role.textContent === '普通成员') &&
        logout.hidden === (name === null) && wallet.hidden === (name === null) &&
        controls.length > 0 && controls.every(e => e.textContent.trim() === (name === null ? '注册 / 登录' : '账户 · ' + name));
    }, {name: expected, url: account}));
    check(page.url() === account && document.request() === documentRequest);
  } finally {
    page.off('request', capture);
  }
}

// Start after normal login/registration on each side. Only A may sign out
// and log back in between snapshots. No login interaction runs on import.
export function observeLoginContexts(left, sibling, right, nameA, nameB) {
  const a = typeof nameA === 'string' && nameA.trim().toLowerCase();
  const b = typeof nameB === 'string' && nameB.trim().toLowerCase();
  check(a && b && a !== b && [a, b].every(n => /^[a-z0-9_]{3,20}$/.test(n)));
  check(left !== sibling && left.context() === sibling.context() && left.context() !== right.context());
  check([left, sibling, right].every(page => page.url() === account));
  let step = 0, reading = false, closed = false;
  const mutations = [];
  function record(response) {
    const url = response.url();
    if (!url.startsWith(origin + '/api/auth/') || response.request().method() !== 'POST') return;
    mutations.push(!reading && !response.request().serviceWorker() && response.frame() === left.mainFrame() && response.status() === 200
      ? url.slice((origin + '/api/auth/').length) : 'unexpected');
  }
  const contexts = [left.context(), right.context()];
  for (const context of contexts) context.on('response', record);
  function close() {
    closed = true;
    for (const context of contexts) context.off('response', record);
  }
  async function snapshot(state) {
    try {
      check(!reading && !closed && ['both', 'left-out', 'restored'][step] === state);
      reading = true;
      const expected = step === 1 ? null : a;
      await refresh(left, expected);
      await refresh(sibling, expected);
      await refresh(right, b);
      check(!closed && mutations.join(',') === ['', 'logout', 'logout,login'][step]);
      if (++step === 3) close();
      return {state, tabs: 3, complete: step === 3};
    } catch {
      close();
      throw new Error('Official login context check failed at step ' + (step + 1));
    } finally {
      reading = false;
    }
  }
  return Object.assign(snapshot, {close});
}
