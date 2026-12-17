import test from 'node:test';
import assert from 'node:assert/strict';
import { projectMoumouGrowth } from './moumou-growth.mjs';

test('unset year leaves all absolute dates unknown', () => {
  const result = projectMoumouGrowth();
  assert.equal(result.canonSchoolYearH, null);
  assert.equal(result.prototypeSchoolId, null);
  assert.ok(result.canonAnchors.every(x => x.projectedGameDate === null && x.canonAbsoluteDate === null));
});

test('reanchoring only changes projected game dates', () => {
  const first = projectMoumouGrowth({ schoolYearH: 1995 });
  const second = projectMoumouGrowth({ schoolYearH: 2000 });
  for (const [i, expected] of [[first, '1996-01-27'], [second, '2001-01-27']]) {
    assert.equal(i.canonAnchors.find(x => x.id === 'jiang-turns-18').projectedGameDate, expected);
    assert.equal(i.canonAnchors.find(x => x.id === 'adult-reunion').projectedGameDate, null);
    assert.equal(i.canonAnchors.find(x => x.id === 'jiang-transfers').projectedGameDate, null);
    assert.ok(i.templates.every(x => x.canonBirthYear === null));
  }
  const canonical = x => x.canonAnchors.map(({ projectedGameDate, ...rest }) => rest);
  assert.deepEqual(canonical(first), canonical(second));
  assert.equal(projectMoumouGrowth().canonSchoolYearH, null);
});

test('templates are separate from NPC identities and game proposals are not canon anchors', () => {
  const result = projectMoumouGrowth();
  assert.equal(new Set(result.templates.map(x => x.id)).size, 2);
  assert.ok(result.templates.every(x => x.id.startsWith('story:') && !('npcId' in x)));
  assert.ok(result.canonAnchors.every(x => x.kind === 'canon-relative' && x.source.url.includes('jjwxc.net')));
  assert.ok(result.gameOnlyScenarios.every(x => x.kind === 'simulation-only' && x.date === null));
});

test('bad anchors fail explicitly, and projected results do not mutate fixtures', () => {
  for (const schoolYearH of [0, 9999, 1995.5, '1995', Infinity]) {
    assert.throws(() => projectMoumouGrowth({ schoolYearH }), RangeError);
  }
  const projected = projectMoumouGrowth();
  projected.canonAnchors[0].actors.pop();
  projected.templates[0].name = 'changed';
  assert.equal(projectMoumouGrowth().canonAnchors[0].actors.length, 1);
  assert.equal(projectMoumouGrowth().templates[0].name, '江添');
});
