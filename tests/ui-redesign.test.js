import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const css = await readFile(new URL('../src/style.css', import.meta.url), 'utf8');
const main = await readFile(new URL('../src/main.js', import.meta.url), 'utf8');

test('landing screen presents a distinct branded entry experience', () => {
  for (const token of ['splash-season-tag','splash-hero-stamp','YOUR COURT. YOUR MOMENT.','id="enter-game-btn"']) {
    assert.ok(html.includes(token), token);
  }
  assert.ok(css.includes('.splash-title'));
  assert.ok(css.includes('.splash-hero-stamp'));
});

test('main lobby preserves all existing match and management actions', () => {
  for (const id of ['start-screen','menu-mode-tag','start-btn','player-select','opponent-select','player-meta','opponent-meta','open-team-btn','open-collection-btn','prestart-settings-btn']) {
    assert.ok(html.includes('id="'+id+'"'), id);
  }
  assert.ok(html.includes('data-mode="1v1"'));
  assert.ok(html.includes('data-mode="3v3"'));
  assert.ok(main.includes("$('start-btn').addEventListener('click',startGame)"));
  assert.ok(main.includes("$('enter-game-btn').addEventListener('click'"));
});

test('mode selectors expose clear active state and keyboard focus treatment', () => {
  assert.ok(html.includes('aria-pressed="true"'));
  assert.ok(css.includes('.mode-option.active'));
  assert.ok(css.includes(':focus-visible'));
});

test('lobby layout has mobile and reduced-motion fallbacks', () => {
  assert.ok(css.includes('@media(max-width:760px)'));
  assert.ok(css.includes('@media(max-width:420px)'));
  assert.ok(css.includes('@media(prefers-reduced-motion:reduce)'));
});

test('mode selection synchronizes accessible pressed state and match CTA copy', () => {
  assert.ok(main.includes("item.setAttribute('aria-pressed',String(active))"));
  assert.ok(main.includes("TIP-OFF READY · 3V3"));
  assert.ok(main.includes("TIP-OFF READY</small>경기 시작"));
});

test('mobile HUD and shot meter no longer overlap the virtual joystick hit area',async()=>{
  const css=await readFile(new URL('../src/style.css',import.meta.url),'utf8');
  assert.ok(css.includes('.left-hud{left:10px;bottom:110px;width:128px;padding:9px}'));
  assert.ok(css.includes('.shot-meter{bottom:220px;width:min(250px,calc(100% - 34px))}'));
  assert.ok(css.includes('.mobile-stick{width:96px;height:96px;flex:0 0 96px}'));
});
