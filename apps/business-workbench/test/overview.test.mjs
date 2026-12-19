import test from 'node:test';
import assert from 'node:assert/strict';
import { overviewMode, overviewLink, workProgress, reviewCases } from '../src/overview.mjs';

test('opening an overview defaults to follow-up, and a saved layout survives reload', () => {
  assert.equal(overviewMode(''), 'focus');
  assert.equal(overviewMode('?layout=focus'), 'focus');
  assert.equal(overviewMode('?layout=unknown'), 'focus');
  const original = new URL('https://example.test/?view=overview#list');
  for (const mode of ['classic', 'focus']) {
    const next = overviewLink(original.href, mode);
    assert.equal(overviewMode(next.search), mode);
    assert.equal(next.searchParams.get('view'), 'overview');
    assert.equal(next.hash, '#list');
  }
});

test('a single lifecycle caption never comes from suggestions, diagnostics or tags', () => {
  const work = { tags: ['紧急','有卡点'], priority: 'urgent', reason: '资料待核验' };
  for (const [state, caption] of Object.entries({active:'进行中',candidate:'待确认',archived:'已归档',background:'后续关注'})) {
    assert.equal(workProgress({...work, state}), caption);
  }
  for (const state of [null, undefined, 'VERIFIED', 'constructor', '__proto__', ['active'], '资料待核验']) {
    assert.equal(workProgress({...work, state}), '—');
  }
  assert.equal(workProgress(), '—');
});

test('diagnostics stay with the affected item after sorting', () => {
  const cases = [{id:'later'}, {id:'first'}];
  const issues = ['$.cases[0].runs[0]', '$.cases[0]', '$.cases[5]', '$.other'].map(path => ({path}));
  assert.deepEqual([...reviewCases(cases, issues)], ['later']);
});
