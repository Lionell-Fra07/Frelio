import assert from 'node:assert/strict';
import { test } from 'node:test';
import { betaDraft, topics } from '../src/services/beta-feedback.ts';
test('feedback only carries explicit category and feature until diagnostics are opted in', () => {
  for (const topic of topics) {
    const draft = betaDraft(topic, 'Finances', false, '1.2.3', 'android', 'qa@example.invalid');
    const url = new URL(draft.mailto);
    assert.equal(url.protocol, 'mailto:');
    assert.ok(url.searchParams.get('subject').includes(topic));
    assert.doesNotMatch(draft.body, /android|1\.2\.3/);
    const enabled = betaDraft(topic, 'Finances', true, '1.2.3', 'android');
    assert.match(enabled.body, /1\.2\.3 on android/);
    assert.equal(enabled.mailto, null);
  }
  assert.equal(
    betaDraft('Bug', 'Home', false, '1', 'ios', 'x@example.test?cc=other@example.test').mailto,
    null,
  );
  assert.throws(() => betaDraft('Crash', 'private text', false, '1', 'ios'));
});
