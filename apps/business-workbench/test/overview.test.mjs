import test from 'node:test';
import assert from 'node:assert/strict';
import { highlights, orderedSources, workProgress, reviewCases } from '../src/overview.mjs';

test('only claims with local references are eligible and newest evidence comes first', () => {
  const item = {evidence:[{id:'x',occurred_at:'2025-05-02'},{id:'y',occurred_at:'2025-05-01'}]};
  const old = {text:'Earlier', evidence_ids:['y']};
  const fresh = {text:'Later', evidence_ids:['x']};
  const result = highlights(item,{developments:[old,fresh], next_steps:[{...old,kind:'source_task'}]},
    {current:{text:'Other',evidence_ids:['z']},follow_up:{...fresh,person:'Example'}});
  assert.equal(result.summary,fresh);
  assert.equal(result.event,fresh);
  assert.equal(result.suggested,false);
  assert.equal(result.step.text,'Earlier');
  assert.equal(result.owner,undefined);
});

test('priority respects manual choices and does not promote a candidate', () => {
  const rows = [{id:1,tier:'candidate',lastActiveAt:'2025-06-01',evidenceRefs:['q']},
    {id:2,tier:'priority',manualOverride:true},{id:3,tier:'normal',evidenceRefs:['p'],lastActiveAt:'2025-05-05'}];
  const order = mode => orderedSources(rows,mode,row=>row.tier).map(row=>row.id);
  assert.deepEqual(order(true),[2,3,1]);
  assert.deepEqual(order(false),[1,3,2]);
  assert.equal(rows[1].manualOverride,true);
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
