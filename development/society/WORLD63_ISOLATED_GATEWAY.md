# Scoped isolated gateway candidate

Do not mount the optional gateway in the ordinary website without separate
approval and actual dedicated credential issuance. Both client and gateway
default closed. Neither gateway nor owner creates accounts, assigns roles,
copies formal credentials, or uses production player database data.

## External same-origin API
- GET/POST /api/world/world63/isolated-motion-v1/motion
- GET/POST /api/world/world63/isolated-motion-v1/lake
- X-Xile-Map-Mode: national-63
- Unique dedicated session cookie: __Host-xile_isolated_session (Secure,
  HttpOnly, SameSite, Path=/). The actual owner-issued provisioning/login
  process must establish it using only isolated credentials; ordinary
  __Host-xile_session confers no authority. This candidate does not issue it.
- Exact configured HTTPS origin; POST requires same origin and JSON.
- Optional X-Xile-Pilot-Scope is only a stale-life guard; never auth itself.
- Success and authenticated 409 position-not-established include
  worldDomain=isolated-motion-v1 and pilotScope (64 hex), stable across
  same-life session renewal. Other failure states have neither field.
- No coordinates, seats, UID, CID, generation, time or outcome accepted
  from browser as action input. All requests and responses bounded.
- Only exact fixed paths are routed. Unknown paths under this prefix
  fail closed; unrelated routes pass back to the ordinary base.

## Internal binding boundary
Outer middleware may run beside the ordinary site but is explicitly
configured with WORLD63_GATEWAY_ISOLATED_DB, a separately approved binding
to the isolated simulation DB (not XILE_DB), WORLD63_ISOLATED_SCENE_DOMAIN,
WORLD63_ISOLATED_GATEWAY_ORIGIN, WORLD63_ISOLATED_GATEWAY_ROLLOUT=owner-approved-v1,
WORLD63_ISOLATED_MOTION (binding-only), and independently provisioned
WORLD63_ISOLATED_SCOPE_KEY (secret >=32 characters).
The inner binding uses world63-scoped-isolated-entry.mjs and the existing
#359 isolated-only simulation/registry databases and same scoped secret.
It must not have public routes or workers.dev. Only the already verified
isolated token crosses the binding, transformed to the owner's internal
cookie name; no public cookie (even if both cookies are present) is sent.
The owner verifies the same identity and expected scope against its own DB.
A per-request random nonce and signed response receipt bind path, method,
HTTP status, data and scope, so an incorrectly connected service cannot
pass by simply echoing the expected scope. This receipt is stripped
before responding to the client. Authentication is rechecked after both
calls, including token expiry, generation, exact one ordinary role and
zero administrators.

The outer gateway and inner proof are independent candidate entry modules.
No runtime wiring, production database migration, login setup, credential
storage or deployment has been authorized or performed. Test cookies
identify independent SQLite fixtures only. #359 still requires true
Cloudflare DO/binding and dedicated login/isolated domain provisioning and
real browser acceptance. Rollback leaves the gateway unmounted or rollout
off, uses the existing ordinary routes unchanged, and does not alter
player saves or assets.
