import test from 'node:test';
import assert from 'node:assert/strict';
import {assess, topics, checks} from '../assets/broker-checks.js';

test('Seven topics have unique questions, guidance and labels in both languages', () => {
  assert.equal(topics.length,7);
  assert.equal(checks.length,14);
  assert.equal(new Set(checks.map(([id])=>id)).size,checks.length);
  for (const row of checks) {
    assert.equal(row.length,5);
    assert.ok(row.every(text => text.trim().length));
  }
});
test('Missing answers, unsure and no never count as confirmed', () => {
  const score = assess({limit:'yes',cover:'no',market:'unsure',extra:'yes'});
  assert.equal(score.answered,3);
  assert.equal(score.confirmed,1);
  assert.equal(score.gaps.length,13);
  assert.equal(score.important.length,5);
});
test('An actual concern appears before unknowns and is still flagged at 13/14', () => {
  const flagged = assess({licence:'unsure',withdrawal:'no'});
  assert.equal(flagged.important[0][0],'withdrawal');
  assert.equal(flagged.important[1][0],'licence');
  const all=Object.fromEntries(checks.map(([id])=>[id,'yes']));
  assert.equal(assess(all).important.length,0);
  assert.equal(assess(all).gaps.length,0);
  const risky = assess({...all,custody:'no'});
  assert.equal(risky.confirmed,13);
  assert.equal(risky.important[0][0],'custody');
});
