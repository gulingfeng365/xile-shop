# Independent local multi-host session acceptance

Run the synthetic HTTPS contract with `node --test tools/qa-host-cookie-isolation.test.mjs` (Node 24, OpenSSL).

This uses one manually modeled cookie jar over real TLS sockets. It tests the synthetic handler and cookie attributes, not Chromium cookie enforcement, application sessions, or production. A different local port is not a separate cookie host.

## Follow-up in a real browser

- Use exactly one disposable browser context. Open three page targets within that same context: the existing main host, and two child hosts. Verify all three targets expose the same context ID and have different actual hostnames. Do not use distinct incognito windows or profiles to manufacture a pass.
- In a loopback-only analogue use `qa-login.test`, `a.qa-login.test`, and `b.qa-login.test` mapped to 127.0.0.1, and trust only the fixture TLS certificate. Use generated synthetic accounts and the normal login/exit interactions; never inject session cookies through DevTools.
- Sign in on root, then A, then B. Before signing in to B, verify A's cookie does not authenticate B. Reload each tab and verify its own account identity and host; the root still works. Observe cookie names/flags and host-only scope without recording values.
- Exit A through the normal same-origin action. Reload all three: A unauthorized, B independent, root unaffected. Ensure a separate port on a single host is never treated as a parallel account channel.
- On real application integration, recheck routing for login/exit and the allowed origins for mutable endpoints. Same-site is not same-origin: sibling subdomains can still be same-site, so the real action must check its exact origin rather than relying on SameSite or replacing existing CSRF checks. Do not broaden credentialed CORS to enable this.
- The synthetic test is not release verification for any official domain, and performs no cloud or account operations.
