import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { calculateSpecialDribbleMove, advanceMovementVelocity, evaluateMovementArc, calculateDriveBurstProfile, calculateAgilityMovementProfile, calculatePlayerSeparation, calculateStaminaProfile, advancePlayerStamina } from '../src/player-movement.js';

const moves = ['cross','legs','behind','spin','inout','reverse'];

test('all special dribbles use a controlled burst at roughly half the previous distance', () => {
  for (const name of moves) {
    const move = calculateSpecialDribbleMove(name, 1, 0, 0, 82);
    assert.ok(move.distance >= 2.5 && move.distance <= 3.8, name + ' should stay within the reduced burst range');
    assert.ok(move.duration >= .45 && move.duration <= .63);
  }
});

test('crossover direction flips the lateral escape side', () => {
  const left = calculateSpecialDribbleMove('cross', 1, -1, 0, 82);
  const right = calculateSpecialDribbleMove('cross', 1, 1, 0, 82);
  assert.ok(left.dx < 0);
  assert.ok(right.dx > 0);
  assert.ok(Math.abs(left.dz - right.dz) < 1e-9);
});

test('special dribbles rotate correctly with player facing direction', () => {
  const front = calculateSpecialDribbleMove('legs', 1, 0, 0, 82);
  const quarterTurn = calculateSpecialDribbleMove('legs', 1, 0, Math.PI / 2, 82);
  assert.ok(Math.abs(front.dx + quarterTurn.dz) < 1e-9);
  assert.ok(Math.abs(front.dz - quarterTurn.dx) < 1e-9);
});

test('dribble movement rejects unknown moves and invalid numeric input', () => {
  assert.throws(() => calculateSpecialDribbleMove('teleport', 1, 0, 0, 82), RangeError);
  assert.throws(() => calculateSpecialDribbleMove('cross', 1, 0, NaN, 82), TypeError);
});

test('signature dribble clips keep their own full-body poses and exchange the ball mid-move', async () => {
  const source = await readFile(new URL('../src/main.js', import.meta.url), 'utf8');
  const animation=source.slice(source.indexOf('function animatePlayer(player,dt,time)'),source.indexOf('function finishMissedShot()'));
  assert.ok(animation.includes("if(isBallHandler&&['run','idle','drive'].includes(desired))applyBallHandlingPose(player,time,moving)"));
  assert.ok(!animation.includes('applyBallHandlingPose(player,time,moving,isSpecialDribble)'));
  assert.ok(animation.includes('next.fadeIn(transitionTime).play()'));
  assert.ok(source.includes('user.dribbleHand=-(move.startHand||user.dribbleHand||1)'));
  assert.ok(source.includes('evaluateSpecialDribbleBall(move.name,progress,move.startHand??side)'));
  assert.ok(source.includes("name,startHand:hand,handSwapped:false"));
});

test('rigged uniforms keep clean team-number artwork, yoke, sleeves, side panels and layered shoes', async () => {
  const source = await readFile(new URL('../src/main.js', import.meta.url), 'utf8');
  for (const marker of ['ctx.arc(x,y,1.1','shoulderYoke','ctx.strokeText(number,256,314,360)','createCurvedJerseyMarkGeometry','geometry.computeVertexNormals()','compressionSleeve','shortSidePanel','toeOverlay','midsoleBand']) {
    assert.ok(source.includes(marker), marker + ' should be part of the player design');
  }
  assert.ok(!source.includes('chestChevronCurve'),'the front chest should not be overloaded with decorative rings');
});


import { resolvePlayerMovementInput } from '../src/player-movement.js';

test('movement resolver supports WASD and arrow keys', () => {
  const diagonal=resolvePlayerMovementInput(new Set(['KeyW','KeyA']));
  assert.ok(Math.abs(diagonal.x+Math.SQRT1_2)<1e-12);
  assert.ok(Math.abs(diagonal.z+Math.SQRT1_2)<1e-12);
  assert.equal(diagonal.magnitude,1);
  assert.deepEqual(resolvePlayerMovementInput(new Set(['ArrowRight'])),{x:1,z:0,magnitude:1});
});

test('shift plus arrows stays reserved for dribble commands while WASD remains responsive', () => {
  assert.deepEqual(resolvePlayerMovementInput(new Set(['ShiftLeft','ArrowLeft'])), {
    x: 0, z: 0, magnitude: 0
  });
  assert.deepEqual(resolvePlayerMovementInput(new Set(['ShiftLeft','KeyA'])), {
    x: -1, z: 0, magnitude: 1
  });
});

test('mobile stick input is clamped and normalized', () => {
  const stick=resolvePlayerMovementInput(new Set(),{x:2,y:2});
  assert.ok(Math.abs(stick.x-Math.SQRT1_2)<1e-12);
  assert.ok(Math.abs(stick.z-Math.SQRT1_2)<1e-12);
  assert.equal(stick.magnitude,1);
});

test('check-ball movement can proceed without requiring E first', async () => {
  const source=await readFile(new URL('../src/main.js',import.meta.url),'utf8');
  const start=source.indexOf('function updateMovement(dt)');
  const end=source.indexOf('\nconst keys=new Set();',start);
  const block=source.slice(start,end);
  assert.ok(block.includes("game.carrier==='user'&&game.ballState==='held'&&input.magnitude>.04)checkBall()"));
});


test('shoot input can start the check-ball and show the charge meter immediately', async () => {
  const source=await readFile(new URL('../src/main.js',import.meta.url),'utf8');
  const start=source.indexOf('function beginCharge()');
  const end=source.indexOf('function releaseShot',start);
  const block=source.slice(start,end);
  assert.ok(block.indexOf('if(game.pendingCheck&&!checkBall())return;') < block.indexOf('game.charging=true;'));
  assert.ok(block.includes("$('shot-meter').classList.remove('hidden')"));
});

test('movement keys are captured in the capture phase and cleared on key release', async () => {
  const source=await readFile(new URL('../src/main.js',import.meta.url),'utf8');
  assert.ok(source.includes("window.addEventListener('keydown',(event)=>trackMovementKey(event,true),true)"));
  assert.ok(source.includes("window.addEventListener('keyup',(event)=>trackMovementKey(event,false),true)"));
  assert.ok(source.includes("movementKeyAliases[String(event.key||'').toLowerCase()]"));
});

test('optional player model loading cannot block starting a match', async () => {
  const source=await readFile(new URL('../src/main.js',import.meta.url),'utf8');
  const start=source.indexOf('async function startGame()');
  const end=source.indexOf('function disposePlayer',start);
  assert.ok(start>=0&&end>start);
  assert.ok(!source.slice(start,end).includes('await playerBasePromise'));
});


import { normalizeKeyBindings } from '../src/key-bindings.js';

test('legacy pause bindings cannot hijack WASD or other gameplay inputs',()=>{
  const restored=normalizeKeyBindings({pause:'KeyW',shoot:'KeyA',drive:'KeyL'});
  assert.equal(restored.pause,'KeyL');
  assert.equal(restored.shoot,'Space');
  assert.equal(restored.drive,'KeyE');
});


test('movement velocity accelerates smoothly and brakes without overshooting',()=>{
  let velocity={x:0,z:0};
  velocity=advanceMovementVelocity(velocity.x,velocity.z,6,0,1/60,18,28);
  assert.ok(velocity.x>0&&velocity.x<.4);
  assert.equal(velocity.z,0);
  for(let i=0;i<30;i++){
    velocity=advanceMovementVelocity(velocity.x,velocity.z,6,0,1/60,18,28);
  }
  assert.ok(velocity.x>5.5&&velocity.x<=6);
  const beforeStop=velocity.x;
  velocity=advanceMovementVelocity(velocity.x,velocity.z,0,0,1/60,18,28);
  assert.ok(velocity.x<beforeStop&&velocity.x>=0);
  for(let i=0;i<30;i++){
    velocity=advanceMovementVelocity(velocity.x,velocity.z,0,0,1/60,18,28);
  }
  assert.ok(velocity.x<1e-9);
});

test('velocity reversals are bounded by braking instead of snapping direction',()=>{
  const velocity=advanceMovementVelocity(5,0,-5,0,1/60,20,30);
  assert.ok(velocity.x>4.4&&velocity.x<5);
  assert.equal(velocity.z,0);
});

test('dribble arc bursts quickly then eases to a clean stop',()=>{
  const start=evaluateMovementArc(1,2,2,-3,3,.5,0,.6);
  const middle=evaluateMovementArc(1,2,2,-3,3,.5,.5,.6);
  const end=evaluateMovementArc(1,2,2,-3,3,.5,1,.6);
  assert.equal(start.x,1);
  assert.equal(start.z,2);
  assert.ok(Math.hypot(start.vx,start.vz)>Math.hypot(3,.5),'the first step snaps into the move');
  assert.ok(middle.x>1&&middle.z<2);
  assert.ok(Math.hypot(end.x-3,end.z+1)<1e-9);
  assert.ok(Math.hypot(end.vx,end.vz)<1e-9);
});

test('movement arc rejects invalid timing and velocity parameters',()=>{
  assert.throws(()=>evaluateMovementArc(0,0,1,1,0,0,.5,0),TypeError);
  assert.throws(()=>advanceMovementVelocity(0,0,1,0,NaN),TypeError);
});


test('run animation helper exists, uses athlete-specific motion and layers with the dribble pose',async()=>{
  const source=await readFile(new URL('../src/main.js',import.meta.url),'utf8');
  assert.ok(source.includes('function applyPlayerRunStyle(player,time,isBallHandler=false)'));
  assert.ok(source.includes('evaluateRunPose(profile,time*profile.cadence,player.isSprinting)'));
  const animation=source.slice(source.indexOf('function animatePlayer(player,dt,time)'),source.indexOf('function stepBallPhysics(dt)'));
  assert.ok(animation.indexOf('applyPlayerRunStyle(player,time,isBallHandler)')<animation.indexOf('applyBallHandlingPose(player,time,moving)'));
  assert.ok(animation.includes('player.runAnimationRate=lerp'));
  assert.ok(source.includes('const phase=getDribbleCyclePhase(time,player.isSprinting)'));
});


test('special dribble keeps its short, explosive duration with a controlled half-length burst',()=>{
  const move=calculateSpecialDribbleMove('cross',1,1,0,90);
  assert.ok(move.distance>=2.5&&move.distance<=3.8);
  assert.ok(move.duration<.5);
  const start=evaluateMovementArc(0,0,move.dx,move.dz,0,0,0,move.duration);
  assert.ok(Math.hypot(start.vx,start.vz)>move.distance/move.duration*1.7);
});


test('user and CPU shots release from a prepared hand pose, not the low dribble bounce',async()=>{
  const source=await readFile(new URL('../src/main.js',import.meta.url),'utf8');
  const userShot=source.slice(source.indexOf('function releaseShot(type='),source.indexOf('function startDrive()',source.indexOf('function releaseShot(type=')));
  const cpuShot=source.slice(source.indexOf('function launchCpuShot('),source.indexOf('function cpuThink(',source.indexOf('function launchCpuShot(')));
  assert.ok(userShot.includes('const releaseProgress=.3'));
  assert.ok(cpuShot.includes('applyShotGatherPose(cpu,.9)'));
  assert.ok(cpuShot.includes('const start=ballReleasePoint(cpu)'));
  assert.ok(cpuShot.includes('elapsed:poseDuration*.3'));
});

test('run animation caps excessive rear leg swing and reverses knee flex away from the toe-forward pose',async()=>{
  const source=await readFile(new URL('../src/main.js',import.meta.url),'utf8');
  assert.ok(source.includes('const stride=.78*intensity,arms=1.22*intensity'));
  assert.ok(source.includes('const kneeL=clamp(Math.abs(pose.calfL)*stride*.48,0,22)'));
  assert.ok(source.includes("setRigBone('calf_l',-kneeL)"));
  assert.ok(source.includes("player.kneeL.rotation.x=rad(-kneeL)"));
});

test('drive stat increases first-step burst speed and gives a slightly longer controlled window', () => {
  const low=calculateDriveBurstProfile(45);
  const average=calculateDriveBurstProfile(80);
  const elite=calculateDriveBurstProfile(110);
  assert.ok(low.speedScale<average.speedScale&&average.speedScale<elite.speedScale);
  assert.ok(low.duration<average.duration&&average.duration<elite.duration);
  assert.ok(low.speedScale>=.92&&elite.speedScale<=1.12);
  assert.ok(low.duration>=.25&&elite.duration<=.35);
  assert.throws(()=>calculateDriveBurstProfile(NaN),TypeError);
});

test('player body separation returns equal safe corrections and never moves players already apart',()=>{
  const overlapping=calculatePlayerSeparation({x:0,z:0},{x:.4,z:0},.8);
  assert.ok(overlapping.overlap>.39&&overlapping.overlap<.41);
  assert.ok(Math.abs(overlapping.a.x+overlapping.b.x)<1e-12);
  assert.ok(Math.abs(overlapping.a.z+overlapping.b.z)<1e-12);
  assert.ok(overlapping.a.x<0&&overlapping.b.x>0);
  const separated=calculatePlayerSeparation({x:0,z:0},{x:2,z:0},.8);
  assert.equal(separated.overlap,0);
  assert.deepEqual(separated.a,{x:0,z:0});
  assert.throws(()=>calculatePlayerSeparation({x:0,z:0},{x:1,z:1},0),TypeError);
});
test('coincident player positions receive a deterministic non-zero separation normal',()=>{
  const result=calculatePlayerSeparation({x:1,z:1},{x:1,z:1},.72);
  assert.equal(result.overlap,.72);
  assert.equal(result.normal.x,1);
  assert.equal(result.normal.z,0);
});

test('stamina fatigue slows continuously without a sudden threshold jump',()=>{
  const full=calculateStaminaProfile(80,100);
  const justAbove=calculateStaminaProfile(80,12.01);
  const justBelow=calculateStaminaProfile(80,11.99);
  const empty=calculateStaminaProfile(80,0);
  assert.equal(full.speedScale,1);
  assert.ok(justAbove.speedScale>justBelow.speedScale);
  assert.ok(Math.abs(justAbove.speedScale-justBelow.speedScale)<.001);
  assert.equal(empty.speedScale,.72);
});
test('players with higher stamina stats sprint longer and recover faster',()=>{
  const low=calculateStaminaProfile(50,60);
  const high=calculateStaminaProfile(110,60);
  assert.ok(low.sprintDrainPerSecond>high.sprintDrainPerSecond);
  assert.ok(low.recoveryPerSecond<high.recoveryPerSecond);
  assert.equal(low.speedScale,high.speedScale);
});
test('stamina profile clamps normal values and rejects non-finite inputs',()=>{
  const weak=calculateStaminaProfile(0,-20);
  const elite=calculateStaminaProfile(200,150);
  assert.equal(weak.sprintDrainPerSecond,42);
  assert.equal(weak.recoveryPerSecond,5);
  assert.equal(weak.speedScale,.72);
  assert.equal(elite.sprintDrainPerSecond,14);
  assert.equal(elite.recoveryPerSecond,15);
  assert.equal(elite.speedScale,1);
  assert.throws(()=>calculateStaminaProfile(NaN,100),TypeError);
  assert.throws(()=>calculateStaminaProfile(80,Infinity),TypeError);
});

test('stamina advance drains on sprint and recovers when not sprinting',()=>{
  const sprint=advancePlayerStamina(100,80,.05,true);
  const recovery=advancePlayerStamina(50,80,.05,false);
  assert.ok(sprint.stamina<100);
  assert.ok(recovery.stamina>50);
  assert.equal(sprint.sprintDrainPerSecond,21);
  assert.equal(recovery.recoveryPerSecond,10);
});
test('CPU and teammates use the same endurance model as the player',()=>{
  const lowEndurance=advancePlayerStamina(60,50,.05,true);
  const highEndurance=advancePlayerStamina(60,110,.05,true);
  assert.ok(highEndurance.stamina>lowEndurance.stamina);
  assert.ok(highEndurance.speedScale>=lowEndurance.speedScale);
  assert.throws(()=>advancePlayerStamina(50,80,.1,true),TypeError);
});


test('agility improves acceleration and direction-change responsiveness without changing baseline players', () => {
  assert.deepEqual(calculateAgilityMovementProfile(80), {
    agility: 80,
    responsivenessScale: 1
  });
  assert.deepEqual(calculateAgilityMovementProfile(120), {
    agility: 120,
    responsivenessScale: 1.2
  });
  assert.deepEqual(calculateAgilityMovementProfile(40), {
    agility: 40,
    responsivenessScale: .8
  });
  assert.throws(() => calculateAgilityMovementProfile(NaN), TypeError);
});
