import test from 'node:test';
import assert from 'node:assert/strict';
import { Thread } from '../src/thread.js';

test('a new queue snapshot and consumed messages survive replay', () => {
  const log = new Thread(),
    message = { id: '1', status: 'pending', position: '2' };
  log.floors.messages = '5';
  log.merge({ messages: [message] }, '4');
  assert.deepEqual(log.queue(), []);
  log.merge({ messages: [message] }, '6');
  assert.equal(log.queue().length, 1);
  log.merge({ messages: [{ id: '1', status: 'consumed' }] }, '8');
  log.merge({ messages: [message] }, '7');
  assert.equal(log.queue().length, 0);
});
test('the preview ends at its committed response and stays out of history', () => {
  const log = new Thread();
  log.receive('preview', JSON.stringify({ status: 'streaming', output: [], input_cursor: '1' }));
  log.receive('preview_block', JSON.stringify({ index: 0, type: 'text' }));
  log.receive('preview_text', 'Hi');
  assert.equal(log.preview.output[0].text, 'Hi');
  assert.equal(log.events.size, 0);
  const response = { cursor: '2', payload: { type: 'model_response', output: [] } };
  log.merge({ events: [response] }, '6');
  assert.equal(log.preview, null);
  log.merge({ events: [{ status: 'deleted', cursor: '2' }] }, '7');
  log.merge({ events: [response] }, '6');
  assert.equal(log.events.size, 0);
});
