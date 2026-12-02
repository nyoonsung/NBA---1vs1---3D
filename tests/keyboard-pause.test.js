import test from 'node:test';
import assert from 'node:assert/strict';
import { isPauseShortcut } from '../src/key-bindings.js';

function keyboardEvent(overrides = {}) {
  return {
    code: 'KeyL',
    repeat: false,
    ctrlKey: false,
    altKey: false,
    metaKey: false,
    target: { isContentEditable: false, closest: () => null },
    ...overrides
  };
}

test('only the dedicated L key can request pause', () => {
  for (const code of ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'KeyE', 'KeyF', 'KeyG', 'KeyQ', 'KeyP']) {
    assert.equal(isPauseShortcut(keyboardEvent({ code })), false, code);
  }
  assert.equal(isPauseShortcut(keyboardEvent()), true);
});

test('L does not pause while a button or other control is focused', () => {
  const buttonTarget = { isContentEditable: false, closest: selector => selector.includes('button') ? {} : null };
  const inputTarget = { isContentEditable: false, closest: selector => selector.includes('input') ? {} : null };
  assert.equal(isPauseShortcut(keyboardEvent({ target: buttonTarget })), false);
  assert.equal(isPauseShortcut(keyboardEvent({ target: inputTarget })), false);
  assert.equal(isPauseShortcut(keyboardEvent({ target: { isContentEditable: true, closest: () => null } })), false);
});

test('repeated or modified L key events cannot toggle pause', () => {
  assert.equal(isPauseShortcut(keyboardEvent({ repeat: true })), false);
  assert.equal(isPauseShortcut(keyboardEvent({ ctrlKey: true })), false);
  assert.equal(isPauseShortcut(keyboardEvent({ altKey: true })), false);
  assert.equal(isPauseShortcut(keyboardEvent({ metaKey: true })), false);
});
