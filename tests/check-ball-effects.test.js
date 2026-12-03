import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { isPauseShortcut } from '../src/key-bindings.js';

const source = await readFile(new URL('../src/main.js', import.meta.url), 'utf8');
const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const css = await readFile(new URL('../src/style.css', import.meta.url), 'utf8');
const behaviorSource = await readFile(new URL('../src/player-behavior.js', import.meta.url), 'utf8');

test('check-ball explicitly restores a held user possession and clears stale ball state', () => {
  const start=source.indexOf('function checkBall()');
  const end=source.indexOf('\nfunction findNearestPlayer',start);
  const check=source.slice(start,end);
  assert.ok(check.includes("game.carrier='user'"));
  assert.ok(check.includes("game.ballState='held'"));
  assert.ok(check.includes('game.pendingCheck=false'));
  assert.ok(check.includes('game.checkTimer=0'));
  assert.ok(check.includes('game.shotClock=getShotClockLimit()'));
  assert.ok(check.includes('game.ballVelocity.set(0,0,0)'));
  assert.ok(check.includes('ball.position.copy(ballAtHand(user,game.clock))'));
});

test('keyboard and visible drive/check controls route to the same check-ball action', () => {
  assert.ok(source.includes("if(name==='drive'){if(game.pendingCheck)checkBall();else startDrive();}"));
  assert.ok(source.includes("if(e.code===keyBindings.drive)action('drive')"));
});

test('animation loop schedules its next frame before simulation and has a recovery branch', () => {
  const start=source.indexOf('function updateFrame(now) {');
  const end=source.indexOf('\nfunction pauseGame()',start);
  const frame=source.slice(start,end);
  assert.ok(frame.indexOf('requestAnimationFrame(updateFrame);') < frame.indexOf('try{'));
  assert.ok(frame.includes('catch(error)'));
  assert.ok(frame.includes('Frame recovered after gameplay error; continuing match'));
  assert.ok(!frame.includes('game.paused=true'));
  assert.ok(!frame.includes("$('pause-screen').classList.remove('hidden')"));
  assert.ok(frame.includes("runFrameStage('user-movement'"));
  assert.ok(frame.includes("runFrameStage('cpu-ai'"));
  assert.ok(frame.includes("runFrameStage('ball-and-score-physics'"));
  assert.ok(frame.includes("runFrameStage('post-processing'"));
  assert.ok(frame.includes('renderer.render(scene,camera)'));
});

test('1v1 camera retains shot zoom while 3v3 uses a separate steady full-court camera', () => {
  const start=source.indexOf('function updateCamera(dt)');
  const end=source.indexOf('\nfunction clearGameplayInput()',start);
  const camera=source.slice(start,end);
  assert.ok(camera.includes('const zoomTarget=ballInAir?1.12:closeFinish?1.28:activeDribble?.42:activeDrive?.58:ballInPass?.16:0'));
  assert.ok(camera.includes('const activeDribble=game.started&&user.dribbleMove'));
  assert.ok(camera.includes('game.cameraZoom=lerp'));
  assert.ok(camera.includes('if(wideMode){'));
  assert.ok(camera.includes('getStableThreeVThreeCameraTargets'));
  assert.ok(camera.includes('camera.lookAt(game.cameraAimX,targets.lookY,game.cameraAimZ)'));
  assert.ok(camera.indexOf('if(wideMode){')<camera.indexOf('const activeDribble=game.started&&user.dribbleMove'));
});

test('score awards trigger score overlay, scoreboard pulse and reusable particles', () => {
  const start=source.indexOf('function scored(by,points)');
  const end=source.indexOf('\nfunction ballAtHand',start);
  const scored=source.slice(start,end);
  assert.ok(scored.includes('triggerScoreEffects(by,points)'));
  assert.ok(source.includes("effect.classList.add('play')"));
  assert.ok(source.includes('scoreParticles.visible=true'));
  assert.ok(html.includes('id="score-effect"'));
  assert.ok(css.includes('@keyframes scorePop'));
});

test('rim net strands deform over time using reusable typed arrays and the rim kicks on scores', () => {
  assert.ok(source.includes('net.userData.strands=netStrands'));
  const start=source.indexOf('function updateCourtEffects(dt)');
  const end=source.indexOf('\\nfunction updateScoreboard()',start);
  const courtEffects=source.slice(start,end);
  assert.ok(courtEffects.includes('const attr=strand.geometry.attributes.position,p=attr.array'));
  assert.ok(courtEffects.includes('p[0]='));
  assert.ok(courtEffects.includes('p[8]='));
  assert.ok(!courtEffects.includes('attr.array.set([...p1,...p2,...p3])'));
  assert.ok(source.includes('activeRim.rotation.z=Math.sin(game.netAge*20)*game.rimPulse*.035'));
  assert.ok(source.includes('game.netPulse=Math.max(game.netPulse,posterFinish?3.25:greenRelease?3.0:2.75)'));
});

test('court effects continue updating even when game simulation is paused', () => {
  const start=source.indexOf('function updateFrame(now) {');
  const end=source.indexOf('\nfunction pauseGame()',start);
  const frame=source.slice(start,end);
  assert.ok(frame.indexOf('updateCourtEffects(dt)') > frame.indexOf('if(game.started&&!game.paused&&!game.finished)'));
  assert.ok(frame.includes('updateScoreParticles(dt)'));
});


test('shot framing uses a stronger zoom, tighter ball tracking and impact shake', () => {
  const start=source.indexOf('function updateCamera(dt)');
  const end=source.indexOf('\nfunction updateFrame',start);
  const camera=source.slice(start,end);
  assert.ok(camera.includes('const shotPunch=ballInAir?1.06:closeFinish?0.5:game.charging?0.22:activeDribble?.19:activeDrive?.22:ballInPass?.08:0'));
  assert.ok(camera.includes('camera.updateProjectionMatrix()'));
  assert.ok(camera.includes('camera.position.x+=Math.sin(game.elapsed*48)*shake'));
  assert.ok(source.includes('updateBallTrail(dt)'));
});

test('score impacts create a reusable expanding hoop shockwave and stronger net response', () => {
  assert.ok(source.includes('const scoreRing = new THREE.Mesh'));
  assert.ok(source.includes('scoreRing.scale.setScalar(.28+eased*2.7)'));
  assert.ok(source.includes('game.netPulse=Math.max(game.netPulse,posterFinish?3.25:greenRelease?3.0:2.75)'));
  assert.ok(source.includes('game.cameraShake=Math.max(game.cameraShake'));
  assert.ok(source.includes('const SCORE_PARTICLE_COUNT=48'));
  assert.ok(css.includes('@keyframes scoreHalo'));
});


test('render and simulation loop is bootstrapped once after scene and input setup', () => {
  const start=source.indexOf('function updateFrame(now) {');
  const end=source.indexOf('\nfunction pauseGame()',start);
  const bootstrap=source.lastIndexOf('requestAnimationFrame(updateFrame);');
  assert.ok(start>=0&&end>start);
  assert.ok(source.includes('let lastFrame=performance.now();'));
  assert.ok(bootstrap>end,'initial RAF call must be outside updateFrame, after its declaration');
  assert.ok(source.slice(start,end).includes('requestAnimationFrame(updateFrame);'),
    'each frame must schedule the next frame');
});

test('shot charge resets its visible meter before the frame loop fills it', () => {
  const start=source.indexOf('function beginCharge()');
  const end=source.indexOf('\nfunction releaseShot',start);
  const charge=source.slice(start,end);
  assert.ok(charge.includes("$('meter-fill').style.width='0%'"));
  assert.ok(charge.includes("$('shot-meter').classList.remove('hidden')"));
  const frameStart=source.indexOf('function updateFrame(now) {');
  const frameEnd=source.indexOf('\nfunction pauseGame()',frameStart);
  const frame=source.slice(frameStart,frameEnd);
  assert.ok(frame.includes("$('meter-fill').style.width=(game.chargeValue*100)+'%'"));
});

test('blank-page fallback and arena atmosphere are no longer bright cyan', () => {
  assert.ok(css.includes('background:#101c32'));
  assert.ok(source.includes('new THREE.Color(0x39525b)'));
  assert.ok(source.includes('new THREE.Fog(0x39525b, 44, 96)'));
});


test('pause hotkey is fixed to L and ignores keys sent while UI controls are focused',()=>{
  assert.ok(source.includes('isPauseShortcut(e)'));
  assert.ok(!source.includes("if(e.code==='KeyL'){pauseGame();return;}"));
  assert.ok(!source.includes('if(e.code===keyBindings.pause)pauseGame()'));
  assert.ok(source.includes("pause:'KeyL'" )===false,'pause binding is sourced from validated key module');
  assert.ok(source.includes('normalizeKeyBindings(saved)'));
  const base={code:'KeyL',repeat:false,ctrlKey:false,altKey:false,metaKey:false};
  assert.equal(isPauseShortcut({...base,target:{isContentEditable:false,closest:()=>null}}),true);
  assert.equal(isPauseShortcut({...base,target:{isContentEditable:false,closest:()=>({})}}),false);
  assert.equal(isPauseShortcut({...base,target:{isContentEditable:true,closest:()=>null}}),false);
  assert.equal(isPauseShortcut({...base,code:'KeyW',target:{isContentEditable:false,closest:()=>null}}),false);
});

test('pausing clears held keyboard, touch and shoot-charge state',()=>{
  const start=source.indexOf('function clearGameplayInput()');
  const end=source.indexOf("$('enter-game-btn').addEventListener",start);
  const block=source.slice(start,end);
  assert.ok(block.includes('keys.clear()'));
  assert.ok(block.includes('mobileMove.x=0;mobileMove.y=0'));
  assert.ok(block.includes("$('shot-meter').classList.add('hidden')"));
  assert.ok(block.includes("$('pause-screen').classList.toggle('hidden',!game.paused)"));
});

test('restart always clears pause state and start-game lock is released in finally',()=>{
  assert.ok(source.includes("$('restart-btn').addEventListener('click',()=>{\n  clearGameplayInput();\n  game.paused=false;"));
  const start=source.indexOf('async function startGame()');
  const end=source.indexOf('function disposePlayer',start);
  assert.ok(source.slice(start,end).includes('finally{'));
  assert.ok(source.slice(start,end).includes('gameStartLoading=false;'));
});


test('frame loop isolates individual failures and uses bounded delta time',()=>{
  assert.ok(source.includes('function runFrameStage(name,task)'));
  assert.ok(source.includes('frameStageFailures.set(name,failures)'));
  assert.ok(source.includes('const dt=clamp(Number.isFinite(rawDt)?rawDt:0,0,.035)'));
  assert.ok(source.includes("runFrameStage('fallback-render'"));
});

test('movement uses velocity-based animation, longer cross-fades and body banking',()=>{
  assert.ok(source.includes('advanceMovementVelocity(user.vx||0,user.vz||0,targetVX,targetVZ,dt'));
  assert.ok(source.includes('evaluateMovementArc(move.startX,move.startZ,move.dx,move.dz'));
  assert.ok(source.includes('next.fadeIn(transitionTime).play()'));
  assert.ok(source.includes('const transitionTime=isSpecialDribble?.09'));
  assert.ok(source.includes('player.currentAnimationAction.fadeOut(transitionTime)'));
  assert.ok(source.includes('player.group.rotation.z=lerp'));
  assert.ok(source.includes('const PLAYER_MOVE_SPEED=4.85'));
  assert.ok(source.includes('const PLAYER_SPRINT_SPEED=8.35'));
  assert.ok(source.includes('const CPU_MOVE_SPEED=4.95'));
  assert.ok(source.includes('const TEAMMATE_MOVE_SPEED=4.65'));
  assert.ok(source.includes('const DRIVE_BURST_SPEED=6.35'));
});


test('idle court effects skip geometry updates and scoreboard DOM refresh is throttled',()=>{
  const start=source.indexOf('function updateCourtEffects(dt)');
  const end=source.indexOf('function updateScoreboard()',start);
  const effects=source.slice(start,end);
  assert.ok(effects.includes('if(pulse<.005&&game.rimPulse<.005)return;'));
  assert.ok(effects.includes('activeRim.rotation.x=Math.PI/2+'));
  assert.ok(source.includes('const SCOREBOARD_REFRESH_INTERVAL=.08'));
  assert.ok(source.includes('scoreboardRefreshElapsed+=dt'));
});


test('3v3 missed shots remain live for rebounds while 1v1 still awards check-ball',()=>{
  const finishStart=source.indexOf('function finishMissedShot()');
  const finishEnd=source.indexOf('function stepBallPhysics(dt)',finishStart);
  const finish=source.slice(finishStart,finishEnd);
  assert.ok(finish.includes("if(selectedMode==='3v3')"));
  assert.ok(finish.includes("return beginReboundPlay('missed')"));
  assert.ok(finish.includes("resetForCheck(nextTeam)"));
  assert.ok(source.includes("game.ballState='loose'"));
  const shotStart=source.indexOf('function updateShot(dt)');
  const shotEnd=source.indexOf('function updateMovement(dt)',shotStart);
  const shot=source.slice(shotStart,shotEnd);
  assert.ok(shot.includes("game.ballState==='flight'||game.ballState==='loose'"));
  assert.ok(shot.includes('attemptReboundCollection(dt)'));
});

test('blocks use a narrow ball reach and produce a rebound only in 3v3',()=>{
  const reboundStart=source.indexOf('function registerSuccessfulBlock(');
  const reboundEnd=source.indexOf('function jumpForRebound',reboundStart);
  const block=source.slice(reboundStart,reboundEnd);
  assert.ok(block.includes("if(selectedMode==='3v3')beginReboundPlay('block',defendingTeam,blocker)"));
  assert.ok(block.includes('else resetForCheck(defendingTeam)'));
  const userStart=source.indexOf('function tryBlock()');
  const userEnd=source.indexOf('function checkBall()',userStart);
  const userBlock=source.slice(userStart,userEnd);
  assert.ok(userBlock.includes('isBlockInRange(user,ball.position)'));
  assert.ok(userBlock.includes('defenderDistance<1.7'));
  const cpuStart=source.indexOf("if(game.ballState==='flight'&&game.clock-game.releaseAt<.28&&!game.autoBlockAttempted)");
  const cpuEnd=source.indexOf('\n  const defensePace',cpuStart);
  const cpuBlock=source.slice(cpuStart,cpuEnd);
  assert.ok(cpuBlock.includes('findBestBlocker(defenders,shooter,ball.position,game.clock,1.65)'));
  assert.ok(cpuBlock.includes('const blocker=candidate?.player'));
  assert.ok(cpuBlock.includes("const defenders=defendingTeam==='cpu'"));
  assert.ok(cpuBlock.includes('userTeam.filter(player=>player!==user)'));
  assert.ok(cpuBlock.includes('game.autoBlockAttempted=true'));
});

test('CPU dunks retain their finish type so poster score feedback is shown for either team',async()=>{
  const source=await readFile(new URL('../src/main.js',import.meta.url),'utf8');
  const cpuShot=source.slice(source.indexOf('function launchCpuShot('),source.indexOf('function cpuThink(',source.indexOf('function launchCpuShot(')));
  assert.ok(cpuShot.includes('game.shotType=type'));
  assert.ok(!cpuShot.includes("game.shotType='cpu'"));
  assert.ok(source.includes("const posterFinish=game.shotType==='dunk'"));
});
test('action feedback uses pooled particles and a reusable footwork shock ring',async()=>{
  const source=await readFile(new URL('../src/main.js',import.meta.url),'utf8');
  assert.ok(source.includes('const ACTION_PARTICLE_COUNT=22'));
  assert.ok(source.includes('function triggerActionBurst(kind,player)'));
  assert.ok(source.includes('function updateActionBurst(dt)'));
  assert.ok(source.includes("triggerActionBurst('drive',user)"));
  assert.ok(source.includes("triggerActionBurst('ankle',cpu)"));
  assert.ok(source.includes("triggerActionBurst('block',blocker)"));
  assert.ok(source.includes("runFrameStage('action-burst',()=>updateActionBurst(dt))"));
});
test('green releases receive distinct ball-trail and cinematic feedback',async()=>{
  const source=await readFile(new URL('../src/main.js',import.meta.url),'utf8');
  assert.ok(source.includes("showToast('PERFECT RELEASE','#9cf0c6')"));
  assert.ok(source.includes("const trailColor=game.ballState==='pass'?0x83dfff:game.shotType==='dunk'?0xffa261:greenRelease?0x9cf0c6"));
  assert.ok(source.includes("const headline=posterFinish?'POSTER!':greenRelease?'GREEN!'"));
});
test('3v3 camera is a close sideline shot and hides obstructing baseline signs',async()=>{
  const source=await readFile(new URL('../src/main.js',import.meta.url),'utf8');
  const start=source.indexOf('function updateCamera(dt)');
  const end=source.indexOf('function clearGameplayInput()',start);
  const camera=source.slice(start,end);
  assert.ok(camera.includes('getStableThreeVThreeCameraTargets'));
  assert.ok(camera.includes('targets.positionX'));
  const courtStart=source.indexOf('function applyCourtMode()');
  const courtEnd=source.indexOf('function setStatus',courtStart);
  const court=source.slice(courtStart,courtEnd);
  assert.ok(court.includes('arenaSign.visible=!isFullCourt'));
  assert.ok(court.includes('oppositeArenaSign.visible=false'));
});
test('1v1 drive camera behavior is still available outside the 3v3 branch',async()=>{
  const source=await readFile(new URL('../src/main.js',import.meta.url),'utf8');
  const start=source.indexOf('function updateCamera(dt)');
  const end=source.indexOf('function clearGameplayInput()',start);
  const camera=source.slice(start,end);
  assert.ok(camera.includes("const activeDrive=game.started&&user.action==='drive'"));
  assert.ok(camera.includes('activeDrive?'));
});

test('passing ball uses a separate lightweight cyan trail instead of disabling the flight trail',async()=>{
  const source=await readFile(new URL('../src/main.js',import.meta.url),'utf8');
  const start=source.indexOf('function updateBallTrail(dt)');
  const end=source.indexOf('function triggerActionBurst',start);
  const trail=source.slice(start,end);
  assert.ok(trail.includes("game.ballState!=='flight'&&game.ballState!=='pass'"));
  assert.ok(trail.includes("game.ballState==='pass'?0x83dfff"));
  assert.ok(trail.includes("game.ballState==='pass'?.48"));
});

test('3v3 user shots measure contest distance against every opposing defender',async()=>{
  const source=await readFile(new URL('../src/main.js',import.meta.url),'utf8');
  const start=source.indexOf('function releaseShot(type=');
  const end=source.indexOf('function startDrive()',start);
  const shot=source.slice(start,end);
  assert.ok(shot.includes("selectedMode==='3v3'&&cpuTeam.length?cpuTeam:[cpu]"));
  assert.ok(shot.includes('findNearestPlayer(defendingPlayers,user).distance'));
  assert.ok(shot.includes('const contest=clamp((1.75-defenderDist)/1.75,0,1)'));
});
