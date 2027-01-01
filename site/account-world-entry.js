(function () {
  const destination = '/open-world';
  const fromWorld = () => location.pathname === '/account' && location.hash === '#world-entry';
  if (!fromWorld() || document.getElementById('world-entry')) return;

  const desk = document.querySelector('#desk .desk-intro');
  const wallet = document.getElementById('wallet-trigger');
  const dialog = document.getElementById('account-dialog');
  if (!desk || !wallet || !dialog) return;

  const entry = document.createElement('section');
  entry.id = 'world-entry';
  entry.className = 'desk-card';
  entry.setAttribute('aria-labelledby', 'world-entry-title');
  entry.innerHTML = `
    <div class="section-heading">
      <h2 id="world-entry-title" tabindex="-1">进入 63 城开放世界</h2>
      <p data-world-entry-message>注册或登录，继续进入游戏。</p>
    </div>
    <div class="wallet-actions">
      <button type="button" class="button button-dark" data-world-auth="register">注册后进入</button>
      <button type="button" class="button button-outline" data-world-auth="login">登录后进入</button>
      <a class="button button-dark" href="${destination}" data-world-start hidden>进入开放世界</a>
    </div>`;
  desk.prepend(entry);

  const message = entry.querySelector('[data-world-entry-message]');
  const authButtons = entry.querySelectorAll('[data-world-auth]');
  const start = entry.querySelector('[data-world-start]');
  let submitted = false;

  function showWorldAuthContext() {
    if (!fromWorld()) return;
    const authMessage = dialog.querySelector('#account-message');
    const activeTab = dialog.querySelector('[data-auth-tab][aria-selected="true"]');
    if (!authMessage || !activeTab) return;
    if (dialog.querySelector('#register-form button[type="submit"]:disabled') &&
        dialog.querySelector('#login-form button[type="submit"]:disabled')) return;
    const mode = activeTab.dataset.authTab === 'register' ? '注册' : '登录';
    authMessage.textContent = mode + '成功后将进入开放世界。';
  }

  function showCurrentSession() {
    if (!fromWorld()) {
      submitted = false;
      entry.hidden = true;
      return;
    }
    entry.hidden = false;
    const signedIn = !wallet.hidden;
    for (const button of authButtons) button.hidden = signedIn;
    start.hidden = !signedIn;
    message.textContent = signedIn ? '账户已连接，可以继续游戏。' : '注册或登录，继续进入游戏。';
    if (signedIn && submitted) {
      submitted = false;
      location.replace(destination);
    }
  }

  for (const button of authButtons) {
    button.addEventListener('click', () => {
      if (!fromWorld()) return;
      dialog.querySelector(`[data-auth-tab="${button.dataset.worldAuth}"]`)?.click();
    });
  }
  dialog.addEventListener('click', event => {
    if (event.target.closest('[data-auth-tab]')) showWorldAuthContext();
  });
  dialog.addEventListener('submit', event => {
    if (fromWorld() && event.target.matches('#register-form, #login-form')) submitted = true;
  });
  new MutationObserver(showCurrentSession).observe(wallet, {attributes: true, attributeFilter: ['hidden']});
  new MutationObserver(() => {
    if (dialog.open) showWorldAuthContext();
  }).observe(dialog, {attributes: true, attributeFilter: ['open']});
  window.addEventListener('hashchange', showCurrentSession);
  showCurrentSession();
  entry.querySelector('h2').focus();
})();
