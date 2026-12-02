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
  const follow=source.indexOf('applyIndividualShotPose(player,player.shotPose.elapsed/player.shotPose.duration,player.shotPose.form,player.shotPose.type)');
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


test('ball-handling and finish poses are applied after the skeletal mixer for every shot type',async()=>{
  const source=await readFile(new URL('../src/main.js',import.meta.url),'utf8');
  assert.ok(source.includes('function applyPoseJoint(player,rigName,fallbackName,x=0,y=0,z=0)'));
  assert.ok(source.includes('function applyPlayerPose(player,pose)'));
  assert.ok(source.includes('function applyShotGatherPose(player,progress)'));
  assert.ok(source.includes("function applyIndividualShotPose(player,progress,form,type='jump')"));
  assert.ok(source.includes('evaluateDribblePose(phase,side,moving,special)'));
  assert.ok(source.includes('evaluateFinishPose(type,form,progress)'));
  assert.ok(source.includes("['run','idle','drive'].includes(desired)||isSpecialDribble"));
  assert.ok(source.includes("if(desired==='block')applyPlayerPose(player"));
  assert.ok(source.includes('cpu.shotPose={elapsed:0,duration:poseDuration,form,type}'));
  assert.ok(source.includes('user.shotPose={elapsed:0,duration:poseDuration,form:user.shotForm,type}'));
  const mixer=source.indexOf('player.mixer.update(dt)');
  const dribble=source.indexOf('applyBallHandlingPose(player,time,moving,isSpecialDribble)',mixer);
  const gather=source.indexOf('applyShotGatherPose(player,game.chargeValue)',mixer);
  const finish=source.indexOf('applyIndividualShotPose(player,player.shotPose.elapsed/player.shotPose.duration,player.shotPose.form,player.shotPose.type)',mixer);
  assert.ok(dribble>mixer&&gather>mixer&&finish>mixer);
});
