import test from 'node:test';
import assert from 'node:assert/strict';
import { isPauseShortcut } from '../src/key-bindings.js';
import { readFile } from 'node:fs/promises';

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

test('window blur cancels an in-progress shot instead of releasing an unintended shot',async()=>{
  const source=await readFile(new URL('../src/main.js',import.meta.url),'utf8');
  const start=source.indexOf("window.addEventListener('blur',()=>{");
  const end=source.indexOf("\n});",start);
  const blur=source.slice(start,end);
  assert.ok(blur.includes('cancelShotCharge()'));
  assert.ok(!blur.includes("releaseShot()"));
  assert.ok(source.includes('function cancelShotCharge()'));
  assert.ok(source.includes("game.chargeValue=0"));
});
test('touch shooting uses pointer capture and releases only on actual end or cancellation',async()=>{
  const source=await readFile(new URL('../src/main.js',import.meta.url),'utf8');
  const start=source.indexOf("if(name==='shoot'){",source.indexOf("document.querySelectorAll('[data-action]')"));
  const end=source.indexOf("}else btn.addEventListener('click'",start);
  const shoot=source.slice(start,end);
  assert.ok(shoot.includes("btn.setPointerCapture(e.pointerId)"));
  assert.ok(shoot.includes("btn.addEventListener('pointerup'"));
  assert.ok(shoot.includes("['pointercancel','lostpointercapture']"));
  assert.ok(shoot.includes('cancelShotCharge()'));
  assert.ok(!shoot.includes('pointerleave'));
});
