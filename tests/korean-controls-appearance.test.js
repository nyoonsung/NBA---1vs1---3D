import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const html=await readFile(new URL('../index.html',import.meta.url),'utf8');
const main=await readFile(new URL('../src/main.js',import.meta.url),'utf8');

test('menus, HUD and controls are Korean-first',()=>{
  assert.ok(html.includes('<html lang="ko-KR">'));
  assert.ok(html.includes('코트 입장'));
  assert.ok(html.includes('경기 시작'));
  assert.ok(html.includes('슛 타이밍'));
  assert.ok(html.includes('수비 보조'));
  assert.ok(html.includes('WASD / 방향키'));
  assert.ok(main.includes('function localizeUiText(value)'));
  assert.ok(main.includes('localizeUiText(message)'));
});

test('check-ball movement starts automatically and the player can move during shots, passes or 3v3 rebounds',()=>{
  assert.ok(main.includes("game.carrier==='user'&&game.ballState==='held'&&input.magnitude>.04)checkBall()"));
  assert.ok(main.includes("game.ballState==='flight'||game.ballState==='pass'||game.ballState==='loose'"));
  assert.ok(main.includes("game.ballState==='loose'&&game.reboundPending"));
  assert.ok(html.includes('id="check-hint"'));
});

test('render quality is bounded and uses lower-cost shadow and bloom settings',()=>{
  assert.ok(main.includes('innerWidth < 760 ? 1.0 : 1.2'));
  assert.ok(main.includes('THREE.PCFShadowMap'));
  assert.ok(main.includes('innerWidth >= 1000'));
  assert.ok(main.includes('innerWidth < 760 ? 512 : 768'));
});

test('net animation updates typed arrays without per-frame temporary position arrays',()=>{
  const start=main.indexOf('function updateCourtEffects(dt)');
  const end=main.indexOf('\nfunction updateScoreboard()',start);
  const block=main.slice(start,end);
  assert.ok(block.includes('const attr=strand.geometry.attributes.position,p=attr.array'));
  assert.ok(!block.includes('attr.array.set([...p1,...p2,...p3])'));
});
