import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('CPU tactical loop enforces pass cooldown and holds a lane briefly to avoid oscillation', async()=>{
  const source=await readFile(new URL('../src/main.js',import.meta.url),'utf8');
  assert.ok(source.includes("intent==='pass'&&bestPassPlayer&&game.clock>=game.cpuPassCooldown"));
  assert.ok(source.includes('let bestPassPlayer=null,bestPassScore=-Infinity'));
  assert.ok(source.includes('openPassScore:bestPassScore'));
  assert.ok(source.includes('cpu.aiLaneUntil=game.clock+1.05'));
  assert.ok(source.includes('cpu.aiLaneChoice.x'));
});

test('3v3 support defense assigns each available attacker once and check ball clears stale actions', async()=>{
  const source=await readFile(new URL('../src/main.js',import.meta.url),'utf8');
  assert.ok(source.includes('const unmarked=teamAiScratch.unmarked'));
  assert.ok(source.includes('unmarked.length=0'));
  assert.ok(source.includes('const markedIndex=unmarked.indexOf(mark)'));
  assert.ok(source.includes('if(markedIndex>=0)unmarked.splice(markedIndex,1)'));
  assert.ok(source.includes('player.defensiveMarkId=mark===handler?null:mark.data.id'));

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


test('3v3 misses and blocks create a live rebound while 1v1 keeps check-ball restarts',async()=>{
  const source=await readFile(new URL('../src/main.js',import.meta.url),'utf8');
  const missed=source.slice(source.indexOf('function finishMissedShot()'),source.indexOf('function stepBallPhysics(dt)'));
  const cpuStart=source.indexOf('function cpuThink(dt)');
  const cpuEnd=source.indexOf('const makeRotationTrack',cpuStart);
  const ai=source.slice(cpuStart,cpuEnd);
  const teamStart=source.indexOf('function updateTeamAI(dt)');
  const teamEnd=source.indexOf('function getEffectiveStat',teamStart);
  const teams=source.slice(teamStart,teamEnd);
  const update=source.slice(source.indexOf('function updateShot(dt)'),source.indexOf('function updateMovement(dt)'));
  assert.ok(missed.includes("if(selectedMode==='3v3')"));
  assert.ok(missed.includes("return beginReboundPlay('missed')"));
  assert.ok(source.includes("function beginReboundPlay(reason='missed',defendingTeam=null,blocker=null)"));
  assert.ok(ai.includes("game.ballState==='loose'&&game.reboundPending"));
  assert.ok(teams.includes("game.ballState==='loose'&&game.reboundPending"));
  assert.ok(update.includes("game.ballState==='loose'&&game.reboundPending"));
  assert.ok(source.includes("if(selectedMode==='3v3')beginReboundPlay('block',defendingTeam,blocker)"));
  assert.ok(source.includes("else resetForCheck(defendingTeam)"));
  assert.ok(missed.includes("resetForCheck(nextTeam)"));
});


test('ball-handling and finish poses are applied after the skeletal mixer for every shot type',async()=>{
  const source=await readFile(new URL('../src/main.js',import.meta.url),'utf8');
  assert.ok(source.includes('function applyPoseJoint(player,rigName,fallbackName,x=0,y=0,z=0)'));
  assert.ok(source.includes('function applyPlayerPose(player,pose)'));
  assert.ok(source.includes('function applyShotGatherPose(player,progress)'));
  assert.ok(source.includes("function applyIndividualShotPose(player,progress,form,type='jump')"));
  assert.ok(source.includes('evaluateDribblePose(phase,side,moving,false)'));
  assert.ok(source.includes('evaluateFinishPose(type,form,progress)'));
  assert.ok(source.includes("if(isBallHandler&&['run','idle','drive'].includes(desired))applyBallHandlingPose(player,time,moving)"));
  assert.ok(source.includes("if(desired==='block')applyPlayerPose(player"));
  assert.ok(source.includes('cpu.shotPose={elapsed:poseDuration*.3,duration:poseDuration,form,type}'));
  assert.ok(source.includes('user.shotPose={elapsed:poseDuration*releaseProgress,duration:poseDuration,form:user.shotForm,type}'));
  const mixer=source.indexOf('player.mixer.update(dt)');
  const dribble=source.indexOf('applyBallHandlingPose(player,time,moving)',mixer);
  const gather=source.indexOf('applyShotGatherPose(player,game.chargeValue)',mixer);
  const finish=source.indexOf('applyIndividualShotPose(player,player.shotPose.elapsed/player.shotPose.duration,player.shotPose.form,player.shotPose.type)',mixer);
  assert.ok(dribble>mixer&&gather>mixer&&finish>mixer);
});

test('user pass receiver selection scores openness against every defender in 3v3',async()=>{
  const source=await readFile(new URL('../src/main.js',import.meta.url),'utf8');
  const start=source.indexOf('function passBall()');
  const end=source.indexOf('function applyPassFlight(dt)',start);
  const pass=source.slice(start,end);
  assert.ok(pass.includes('const defenders=cpuTeam.length?cpuTeam:[cpu]'));
  assert.ok(pass.includes('score:scoreCpuPassTarget(player,defenders'));
  assert.ok(pass.includes('.sort((a,b)=>b.score-a.score)[0]?.player'));
  assert.ok(pass.includes("triggerActionBurst('pass',user)"));
});

test('3v3 passes can be intercepted once per pass and transfer the controlled handler',async()=>{
  const source=await readFile(new URL('../src/main.js',import.meta.url),'utf8');
  const passStart=source.indexOf('function beginTeamPass(');
  const applyStart=source.indexOf('function applyPassFlight(dt)',passStart);
  const spacingStart=source.indexOf('function resolvePlayerSpacing()');
  const pass=source.slice(passStart,spacingStart);
  assert.ok(pass.includes('game.passInterceptionAttempted=false'));
  assert.ok(pass.includes('findPassInterceptor(defenders,ball.position,target)'));
  assert.ok(pass.includes('function resolvePassInterception(interception)'));
  assert.ok(pass.includes("if(defendingTeam==='user')user=interceptor"));
  assert.ok(pass.includes('else cpu=interceptor'));
  assert.ok(pass.includes("game.ballState='held'"));
});
test('player spacing resolves body overlap after team AI and before skeletal animation',async()=>{
  const source=await readFile(new URL('../src/main.js',import.meta.url),'utf8');
  const start=source.indexOf('function updateFrame(now)');
  const end=source.indexOf('function pauseGame()',start);
  const frame=source.slice(start,end);
  assert.ok(source.includes('function resolvePlayerSpacing()'));
  assert.ok(!source.includes('calculatePlayerSeparation(a,b,minDistance)'));
  assert.ok(source.includes('const distanceSquared=dx*dx+dz*dz'));
  assert.ok(!source.includes('const separation=calculatePlayerSeparation(a,b,minDistance)'));
  assert.ok(frame.indexOf("runFrameStage('player-spacing',resolvePlayerSpacing)")<
            frame.indexOf("for(const player of matchPlayers)"));
});

test('3v3 help defenders can attempt one timed automatic block per shot while 1v1 stays manual',async()=>{
  const source=await readFile(new URL('../src/main.js',import.meta.url),'utf8');
  const start=source.indexOf('function cpuThink(dt)');
  const end=source.indexOf('const makeRotationTrack',start);
  const ai=source.slice(start,end);
  assert.ok(ai.includes("const defenders=defendingTeam==='cpu'"));
  assert.ok(ai.includes('userTeam.filter(player=>player!==user)'));
  assert.ok(ai.includes('(cpuTeam.length?cpuTeam:[cpu])'));
  assert.ok(ai.includes('!game.autoBlockAttempted'));
  assert.ok(ai.includes('registerSuccessfulBlock(defendingTeam,blocker)'));
  assert.ok(source.includes('autoBlockAttempted:false'));
  assert.ok(source.includes('game.autoBlockAttempted=false'));
});

test('CPU offensive dribble intent selects from a handle-tiered move pool instead of always crossing over',async()=>{
  const source=await readFile(new URL('../src/main.js',import.meta.url),'utf8');
  const start=source.indexOf('function cpuThink(dt)');
  const end=source.indexOf('const makeRotationTrack',start);
  const ai=source.slice(start,end);
  assert.ok(ai.includes('const moveName=chooseCpuDribbleMove(getEffectiveStat(cpu,\'handle\'),Math.random())'));
  assert.ok(ai.includes('startCpuDribble(moveName,direction)'));
  assert.ok(source.includes('chooseCpuDribbleMove'));
  assert.ok(source.includes("from './player-behavior.js'"));
});

test('3v3 offensive support uses position-aware screens, rolls and wing spacing',async()=>{
  const source=await readFile(new URL('../src/main.js',import.meta.url),'utf8');
  const behaviorSource=await readFile(new URL('../src/player-behavior.js',import.meta.url),'utf8');
  const start=source.indexOf('function updateOffensiveSupport(');
  const end=source.indexOf('function updateDefensiveSupport(',start);
  const teamAI=source.slice(start,end);
  assert.ok(teamAI.includes('calculateOffBallSupportTarget('));
  assert.ok(teamAI.includes('player.data.position,handler,attackDirection,game.clock,index,player.offBallTargetScratch'));
  assert.ok(behaviorSource.includes("target.role='screen'"));
  assert.ok(behaviorSource.includes("target.role='roll'"));
  assert.ok(behaviorSource.includes("target.role='short-roll'"));
  assert.ok(behaviorSource.includes("target.role='weak-corner'"));
  assert.ok(behaviorSource.includes("target.role='baseline-cut'"));
  assert.ok(behaviorSource.includes("target.role='strong-corner'"));
});

test('big teammates play an actual screening stance when they reach their off-ball screen spot',async()=>{
  const source=await readFile(new URL('../src/main.js',import.meta.url),'utf8');
  const rigPoses=source.slice(source.indexOf('const RIGGED_POSES'),source.indexOf('function buildRiggedAnimations'));
  const procedural=source.slice(source.indexOf('const PROCEDURAL_PLAYER_ANIMATIONS'),source.indexOf('const playerPoseEuler'));
  const animation=source.slice(source.indexOf('function animatePlayer(player,dt,time)'),source.indexOf('function finishMissedShot()'));
  assert.ok(rigPoses.includes('screen:{duration:1.1,poses:'));
  assert.ok(procedural.includes("screen:makePoseClip('screen',1.1"));
  assert.ok(animation.includes("player.offBallRole==='screen'"));
  assert.ok(animation.includes("atScreenSpot?'screen':'idle'"));
  assert.ok(animation.includes("['idle','run','dribble','screen'].includes(desired)"));
});

test('team help defense chooses an eligible ball-reaching defender instead of only the nearest player',async()=>{
  const source=await readFile(new URL('../src/main.js',import.meta.url),'utf8');
  const behaviorSource=await readFile(new URL('../src/player-behavior.js',import.meta.url),'utf8');
  const start=source.indexOf("if(game.ballState==='flight'&&game.clock-game.releaseAt<.28&&!game.autoBlockAttempted)");
  const end=source.indexOf('const defensePace',start);
  const block=source.slice(start,end);
  assert.ok(block.includes('findBestBlocker(defenders,shooter,ball.position,game.clock,1.65)'));
  assert.ok(block.includes('const blocker=candidate?.player'));
  assert.ok(block.includes('game.autoBlockAttempted=true'));
  assert.ok(behaviorSource.includes('export function findBestBlocker('));
  assert.ok(behaviorSource.includes('isBlockInRange(projected,ball)'));
});

test('player movement uses endurance for sprint drain and recovery and fatigue also scales drives',async()=>{
  const source=await readFile(new URL('../src/main.js',import.meta.url),'utf8');
  const start=source.indexOf('function updateMovement(dt)');
  const end=source.indexOf('const keys=new Set()',start);
  const movement=source.slice(start,end);
  assert.ok(movement.includes('advancePlayerStamina(user.stamina,endurance,dt,sprint)'));
  assert.ok(movement.includes('const tired=stamina.speedScale'));
  assert.ok(movement.includes('*tired;'));
});

test('CPU handler and 3v3 support runners spend and recover stamina through the shared stepper',async()=>{
  const source=await readFile(new URL('../src/main.js',import.meta.url),'utf8');
  const supportStart=source.indexOf('function moveSupportPlayer(');
  const supportEnd=source.indexOf('function updateTeamAI(dt)',supportStart);
  const support=source.slice(supportStart,supportEnd);
  const cpuStart=source.indexOf('function cpuThink(dt)');
  const cpuEnd=source.indexOf('const makeRotationTrack',cpuStart);
  const cpu=source.slice(cpuStart,cpuEnd);
  assert.ok(support.includes('advancePlayerStamina(player.stamina??100,endurance,dt,sprinting)'));
  assert.ok(support.includes('stamina.speedScale'));
  assert.ok(cpu.includes('advancePlayerStamina(cpu.stamina??100,cpu.data.stats.stamina??80,dt,sprinting)'));
  assert.ok(cpu.includes('cpuStamina.speedScale'));
});

test('3v3 defensive AI keeps each off-ball matchup until a clear switch advantage appears',async()=>{
  const source=await readFile(new URL('../src/main.js',import.meta.url),'utf8');
  const behavior=await readFile(new URL('../src/player-behavior.js',import.meta.url),'utf8');
  const start=source.indexOf('function updateDefensiveSupport(');
  const end=source.indexOf('function updateTeamAI(dt)',start);
  const defense=source.slice(start,end);
  assert.ok(defense.includes('player,unmarked,player.defensiveMarkId,2.2,matchupScratch'));
  assert.ok(defense.includes('teamAiScratch.unmarked'));
  assert.ok(defense.includes('player.defensiveMarkId=mark===handler?null:mark.data.id'));
  assert.ok(behavior.includes('export function chooseDefensiveMark('));
  assert.ok(source.includes('player.defensiveMarkId=null'));
});

test('CPU 3v3 pass selection scans teammates without per-frame filter/map/sort allocations',async()=>{
  const source=await readFile(new URL('../src/main.js',import.meta.url),'utf8');
  const start=source.indexOf("}else if(cpuHasBall){",source.indexOf('function cpuThink(dt)'));
  const end=source.indexOf("  }else if(game.ballState==='flight'",start);
  const offense=source.slice(start,end);
  assert.ok(offense.includes('let bestPassPlayer=null,bestPassScore=-Infinity'));
  assert.ok(offense.includes('for(const teammate of cpuTeam)'));
  assert.ok(offense.includes('scoreCpuPassTarget(teammate,defenders'));
  assert.ok(!offense.includes('.filter('));
  assert.ok(!offense.includes('.map('));
  assert.ok(!offense.includes('.sort('));
});
test('player spacing hot loop uses scalar contact math and no per-pair separation objects',async()=>{
  const source=await readFile(new URL('../src/main.js',import.meta.url),'utf8');
  const start=source.indexOf('function resolvePlayerSpacing()');
  const end=source.indexOf('function updateTeamAI(dt)',start);
  const spacing=source.slice(start,end);
  assert.ok(spacing.includes('const distanceSquared=dx*dx+dz*dz'));
  assert.ok(spacing.includes('const overlap=minDistance-distance'));
  assert.ok(!spacing.includes('calculatePlayerSeparation'));
});

test('CPU movement computes target distance before deriving sprint state and stamina speed',async()=>{
  const source=await readFile(new URL('../src/main.js',import.meta.url),'utf8');
  const start=source.indexOf('function cpuThink(dt)');
  const end=source.indexOf('const makeRotationTrack',start);
  const ai=source.slice(start,end);
  const distanceIndex=ai.indexOf('const dx=targetX-cpu.x,dz=targetZ-cpu.z,d=Math.hypot(dx,dz)');
  const sprintIndex=ai.indexOf('const sprinting=d>1.35');
  const staminaIndex=ai.indexOf('advancePlayerStamina(cpu.stamina');
  const targetVelocityIndex=ai.indexOf('const targetVX=d>.025?dx/d*max:0');
  assert.ok(distanceIndex>=0&&sprintIndex>distanceIndex);
  assert.ok(staminaIndex>sprintIndex);
  assert.ok(targetVelocityIndex>staminaIndex);
});
test('drive animation curve uses the player-specific burst duration instead of a fixed timer',async()=>{
  const source=await readFile(new URL('../src/main.js',import.meta.url),'utf8');
  const start=source.indexOf('function startDrive()');
  const end=source.indexOf('function performDribble',start);
  const drive=source.slice(start,end);
  const movementStart=source.indexOf('function updateMovement(dt)');
  const movementEnd=source.indexOf('const keys=new Set()',movementStart);
  const movement=source.slice(movementStart,movementEnd);
  assert.ok(drive.includes('user.driveDuration=burstProfile.duration'));
  assert.ok(movement.includes('const driveDuration=Math.max(.01,user.driveDuration||.32)'));
  assert.ok(movement.includes('user.driveTimer/driveDuration'));
  assert.ok(movement.includes('driveActive?29:22'));
});

test('3v3 team AI reuses support, matchup and off-ball target buffers instead of allocating per frame',async()=>{
  const source=await readFile(new URL('../src/main.js',import.meta.url),'utf8');
  const behavior=await readFile(new URL('../src/player-behavior.js',import.meta.url),'utf8');
  const start=source.indexOf('function updateTeamAI(dt)');
  const end=source.indexOf('function getEffectiveStat',start);
  const team=source.slice(source.indexOf('const teamAiScratch='),end);
  assert.ok(team.includes('teamAiScratch.blueSupport'));
  assert.ok(team.includes('teamAiScratch.redSupport'));
  assert.ok(team.includes('teamAiScratch.unmarked'));
  assert.ok(team.includes('teamAiScratch.defensiveMatchup'));
  assert.ok(team.includes('collectSupportPlayers(userTeam,user,teamAiScratch.blueSupport)'));
  assert.ok(team.includes('player.offBallTargetScratch'));
  assert.ok(!team.includes('.filter('));
  assert.ok(!team.includes('.forEach('));
  assert.ok(!team.includes('const setOffensiveSpots='));
  assert.ok(!team.includes('const setDefensiveSpots='));
  const markStart=behavior.indexOf('export function chooseDefensiveMark(');
  const markEnd=behavior.indexOf('\nexport function ',markStart+10);
  const mark=behavior.slice(markStart,markEnd);
  assert.ok(!mark.includes('.filter('));
  assert.ok(!mark.includes('.reduce('));
  assert.ok(!mark.includes('.find('));
});

test('starting a fresh match resets CPU shot and block cooldowns tied to the old game clock',async()=>{
  const source=await readFile(new URL('../src/main.js',import.meta.url),'utf8');
  const start=source.indexOf('async function startGame()');
  const end=source.indexOf('function disposePlayer',start);
  const init=source.slice(start,end);
  assert.ok(init.includes('game.aiShotCooldown=0'));
  assert.ok(init.includes('game.blockWindow=0'));
  assert.ok(init.includes('game.cameraZoom=0;game.cameraShake=0'));
  assert.ok(init.includes('game.passInterceptionAttempted=false;game.autoBlockAttempted=false'));
  assert.ok(init.includes('game.cpuPassCooldown=2.8'));
});

test('CPU tactical update reuses nearest-player, defense-target and intent option buffers',async()=>{
  const source=await readFile(new URL('../src/main.js',import.meta.url),'utf8');
  const cpuStart=source.indexOf('function cpuThink(dt)');
  const cpuEnd=source.indexOf('const makeRotationTrack',cpuStart);
  const cpu=source.slice(cpuStart,cpuEnd);
  assert.ok(source.includes('const nearestPlayerScratch={player:null,distance:Infinity}'));
  assert.ok(source.includes('const cpuDefenseTargetScratch={x:0,z:0}'));
  assert.ok(source.includes('const cpuOffenseIntentScratch={'));
  assert.ok(cpu.includes('findNearestPlayer(defenders,cpu,nearestPlayerScratch)'));
  assert.ok(cpu.includes('calculateCpuDefenseTarget(user,hoopTarget,.1,cpuDefenseTargetScratch)'));
  assert.ok(cpu.includes('const intentOptions=cpuOffenseIntentScratch'));
  assert.ok(cpu.includes('scoreCpuPassTarget(teammate,defenders,hoopTarget)'));
  assert.ok(!cpu.includes('chooseCpuOffenseIntent({'));
  assert.ok(!cpu.includes('scoreCpuPassTarget(teammate,defenders,{'));
});
