import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const sha = x => typeof x === 'string' && /^[0-9a-f]{40}$/.test(x);
const digest = x => typeof x === 'string' && /^[0-9a-f]{64}$/.test(x);
const uuid = x => typeof x === 'string' && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(x);
const actor = x => typeof x === 'string' && /^[a-z0-9][a-z0-9-]{0,38}$/i.test(x);
const lowFiles = new Set(['site/city2d.css', 'site/style.css']);
const mediumFiles = new Set(['site/city2d.js','site/city2d-orbit.js','site/city2d-projection.js',
  'site/city2d-streets.js','site/city2d-roam.js','site/city2d-visual-return.js']);
const highPaths = /(^|\/)(auth|identity|session|permissions?|payments?|ledger|wallet|orders?|migrations?|secrets?|tokens?|security)([./_-]|$)|(^|\/)(_worker|wrangler|world63-owner-entry|world63-auth-entry|worker)\.|^\.github\/|^tools\/(?:build|deploy|release)/i;

export function reviewRelease(m, paths) {
  if (!m || typeof m !== 'object' || Array.isArray(m)) return { disposition: 'blocked', errors: ['expected manifest object'] };
  const errors = [];
  const note = (ok, why) => { if (!ok) errors.push(why); };
  note(sha(m.base) && sha(m.candidate) && m.base !== m.candidate, 'exact and different Git commits required');
  note(digest(m.artifact) && digest(m.liveArtifact) && m.artifact !== m.liveArtifact, 'exact and different artifact hashes required');
  note(uuid(m.liveVersion) && uuid(m.rollbackVersion) && m.liveVersion === m.rollbackVersion, 'rollback must target the exact currently live version');
  note(Number.isSafeInteger(m.issue) && m.issue > 0, 'issue required');
  note(actor(m.developer) && actor(m.reviewer) &&
       m.developer.toLowerCase() !== m.reviewer.toLowerCase(), 'independent reviewer required');
  note(Array.isArray(paths) && paths.length > 0, 'empty changes cannot enter production queue');
  note(['irreversible', 'productionData', 'sharedInterface', 'requiresPhysicalDevice'].every(k => typeof m[k] === 'boolean'), 'explicit risk and device disclosures required');
  note(['low','medium','high','critical'].includes(m.risk), 'explicit recognized risk required');
  if (Array.isArray(paths) && paths.length && paths.every(p => typeof p === 'string' && /\.md$/i.test(p))) {
    // A document handoff cannot silently report success on malformed
    // metadata or stand in for an actual data/irreversible operation.
    note(m.productionData === false && m.irreversible === false, 'document-only handoff cannot authorize a production data operation');
    return { disposition: errors.length ? 'blocked' : 'no-production-release', errors };
  }
  const risk = m.irreversible === true || m.productionData === true ? 'critical'
    : m.sharedInterface === true || !Array.isArray(paths) || paths.some(p => typeof p !== 'string' || highPaths.test(p))
      ? 'high' : paths.length && paths.every(p => lowFiles.has(p)) ? 'low'
        : paths.length && paths.every(p => lowFiles.has(p) || mediumFiles.has(p)) ? 'medium' : 'high';
  note(['low','medium','high','critical'].indexOf(m.risk) >= ['low','medium','high','critical'].indexOf(risk),
       'risk cannot be lower than code/data floor');
  const effective = ['low','medium','high','critical'].includes(m.risk) ? m.risk : risk;
  const qa = m.qa;
  note(qa?.result === 'pass' && qa.artifact === m.artifact && qa.commit === m.candidate &&
       actor(qa.actor) && actor(m.reviewer) && qa.actor.toLowerCase() === m.reviewer.toLowerCase() &&
       qa.environment === 'isolated' && qa.usedProductionData === false &&
       typeof qa.evidence === 'string' &&
       /^https:\/\/github\.com\/gulingfeng365\/xile-shop\/(?:actions\/runs\/[1-9]\d*|(?:issues|pull)\/[1-9]\d*#(?:issuecomment|discussion_r|pullrequestreview)-[1-9]\d*)$/.test(qa.evidence),
       'isolated independent evidence for exact candidate is required');
  if (effective !== 'low') note(qa?.browser === 'pass', 'independent browser QA required');
  if (m.requiresPhysicalDevice !== false) note(qa?.device === 'physical', 'specified physical device not verified');
  if (errors.length) return { disposition: 'blocked', risk, errors };
  if (effective === 'critical' || effective === 'high')
    return { disposition: 'manual-owner-gate', risk: effective, errors };
  return { disposition: 'queue-candidate', risk: effective, errors };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const raw = readFileSync(process.argv[2], 'utf8');
    if (raw.length > 100_000) throw new Error('manifest too large');
    const m = JSON.parse(raw);
    if (!sha(m?.base) || !sha(m?.candidate)) throw new Error('exact Git SHAs required');
    const paths = execFileSync('git', ['diff', '--name-only', '-z', '--no-renames', m.base, m.candidate, '--'],
      { encoding: 'utf8', maxBuffer: 4 * 1024 * 1024 }).split('\0').filter(Boolean);
    const result = reviewRelease(m, paths);
    console.log(JSON.stringify(result, null, 2));
    if (result.disposition === 'blocked') process.exitCode = 1;
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
