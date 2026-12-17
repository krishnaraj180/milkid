import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import test from 'node:test';
import { promptForHiddenInput } from '../scripts/secure-prompt.ts';

class MockInput extends EventEmitter {
  isTTY = true;
  isRaw = false;
  rawModeChanges = [];

  setRawMode(enabled) {
    this.isRaw = enabled;
    this.rawModeChanges.push(enabled);
  }

  setEncoding() {}
  resume() {}
  pause() {}
}

class MockOutput {
  writes = [];

  write(value) {
    this.writes.push(String(value));
    return true;
  }
}

test('hidden input restores terminal mode and never echoes the value', async () => {
  const input = new MockInput();
  const output = new MockOutput();
  const pending = promptForHiddenInput('Password: ', input, output);

  input.emit('data', 'Sup');
  input.emit('data', 'erSecret123\n');

  assert.equal(await pending, 'SuperSecret123');
  assert.deepEqual(input.rawModeChanges, [true, false]);
  assert.equal(output.writes.join(''), 'Password: \n');
});

test('hidden input cancellation restores terminal mode', async () => {
  const input = new MockInput();
  const output = new MockOutput();
  const pending = promptForHiddenInput('Password: ', input, output);

  input.emit('data', '\u0003');

  await assert.rejects(pending, /Password entry cancelled/);
  assert.deepEqual(input.rawModeChanges, [true, false]);
});
