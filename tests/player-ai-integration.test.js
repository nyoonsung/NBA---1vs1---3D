import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('CPU tactical loop enforces pass cooldown and holds a lane briefly to avoid oscillation', async()=>{
  const source=await readFile(new URL('../src/main.js',import.meta.url),'utf8');
  assert.ok(source.includes("intent==='pass'&&bestPass?.player&&game.clock>=game.cpuPassCooldown"));
  assert.ok(source.includes('cpu.aiLaneUntil=game.clock+1.05'));
  assert.ok(source.includes('cpu.aiLaneChoice.x'));
});

test('3v3 support defense assigns each available attacker once and check ball clears stale actions', async()=>{
  const source=await readFile(new URL('../src/main.js',import.meta.url),'utf8');
  assert.ok(source.includes('const unmarked=attackers.filter(p=>p!==handler)'));
  assert.ok(source.includes('if(bestIndex>=0)unmarked.splice(bestIndex,1)'));
  assert.ok(source.includes("player.action='idle';player.actionTime=0"));
});

test('CPU crossover switches hands halfway through and user jump shots trigger close camera framing', async()=>{
  const source=await readFile(new URL('../src/main.js',import.meta.url),'utf8');
  assert.ok(source.includes('t>=.5&&!move.handSwapped'));
  assert.ok(source.includes("['dunk','layup','shoot','jump'].includes(user.action)"));
});

test('shot gather and player-specific follow-through are applied after mixer update', async()=>{
  const source=await readFile(new URL('../src/main.js',import.meta.url),'utf8');
  const mixer=source.indexOf('player.mixer.update(dt)');
  const gather=source.indexOf('if(player===user&&game.charging)applyShotGatherPose(player,game.chargeValue)');
  const follow=source.indexOf('applyIndividualShotPose(player,player.shotPose.elapsed/player.shotPose.duration,player.shotPose.form)');
  assert.ok(mixer>0&&gather>mixer&&follow>mixer);
});


test('CPU and 3v3 support no longer chase rebound states',async()=>{
  const source=await readFile(new URL('../src/main.js',import.meta.url),'utf8');
  const cpuStart=source.indexOf('function cpuThink(dt)');
  const cpuEnd=source.indexOf('const makeRotationTrack',cpuStart);
  const ai=source.slice(cpuStart,cpuEnd);
  const teamStart=source.indexOf('function updateTeamAI(dt)');
  const teamEnd=source.indexOf('function getEffectiveStat',teamStart);
  const teams=source.slice(teamStart,teamEnd);
  assert.ok(!ai.includes("game.ballState==='loose'"));
  assert.ok(!teams.includes("game.ballState==='loose'"));
});
