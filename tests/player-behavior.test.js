import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getPlayerShotForm,evaluateShotPose,evaluateShotGatherPose,evaluateDribblePose,evaluateFinishPose,
  getDribbleCyclePhase,evaluateSpecialDribbleBall,
  getPlayerMotionProfile,evaluateRunPose,advanceJumpMotion,isInPaintArea,isGoodShotTiming,getShotTimingScore,
  calculateCpuDefenseTarget,isBlockInRange,chooseAttackLane,scoreCpuPassTarget,chooseCpuOffenseIntent,findPassInterceptor,chooseCpuDribbleMove,calculateOffBallSupportTarget,findBestBlocker,chooseDefensiveMark
} from '../src/player-behavior.js';

test('named players have meaningfully distinct shot-form profiles',()=>{
  const curry=getPlayerShotForm('Stephen Curry','PG',{shooting:100});
  const klay=getPlayerShotForm('Klay Thompson','SG',{shooting:98});
  const luka=getPlayerShotForm('Luka Dončić','PG',{shooting:94});
  const durant=getPlayerShotForm('Kevin Durant','SF',{shooting:99});
  assert.notEqual(curry.style,klay.style);
  assert.notEqual(curry.style,luka.style);
  assert.notEqual(luka.style,durant.style);
  assert.ok(new Set([curry.armLift,klay.armLift,luka.armLift,durant.armLift]).size>=3);
});

test('shot pose moves from gather into an extended follow-through',()=>{
  const form=getPlayerShotForm('Stephen Curry','PG',{shooting:100});
  const start=evaluateShotPose(form,0);
  const release=evaluateShotPose(form,.72);
  const end=evaluateShotPose(form,1);
  assert.ok(release.upperarmR>start.upperarmR+45);
  assert.ok(end.handR<start.handR);
  assert.ok(end.upperarmL<start.upperarmL);
});

test('shot gather changes the hands and lowers the base before release',()=>{
  const form=getPlayerShotForm('Luka Dončić','PG',{shooting:94});
  const ready=evaluateShotGatherPose(form,0);
  const loaded=evaluateShotGatherPose(form,1);
  assert.ok(loaded.upperarmR>ready.upperarmR);
  assert.ok(loaded.pelvis>ready.pelvis);
});

test('player locomotion rhythm differs by athlete, swings forward, and sprint exaggerates stride',()=>{
  const curry=getPlayerMotionProfile('Stephen Curry','PG',{speed:91});
  const jokic=getPlayerMotionProfile('Nikola Jokić','C',{speed:64});
  const normal=evaluateRunPose(curry,Math.PI/2,false);
  const sprint=evaluateRunPose(curry,Math.PI/2,true);
  assert.notEqual(curry.cadence,jokic.cadence);
  assert.ok(normal.thighL<0&&normal.thighR>0,'the lead leg swings forward');
  assert.ok(Math.abs(sprint.thighL)>Math.abs(normal.thighL));
  assert.ok(curry.armSwing!==jokic.armSwing);
});

test('CPU defender leaves a readable attack gap while staying hoop-side',()=>{
  const handler={x:1,z:1,vx:2,vz:-1,dribbleHand:1};
  const target=calculateCpuDefenseTarget(handler);
  assert.ok(target.x<1.5);
  assert.ok(target.z<1.0);
  assert.ok(Math.hypot(target.x-handler.x,target.z-handler.z)>1.4);
  assert.ok(target.x>=-6.65&&target.x<=6.65);
});

test('CPU lane selection favors the side with more defender space',()=>{
  const lane=chooseAttackLane({x:0,z:0},[{x:-2.6,z:-2.0},{x:-2.1,z:-3.0}]);
  assert.ok(lane.x>0);
  assert.ok(lane.score>0);
});

test('CPU pass scoring rewards a receiver separated from defenders',()=>{
  const open=scoreCpuPassTarget({x:4,z:-2},[{x:0,z:-2}]);
  const covered=scoreCpuPassTarget({x:.2,z:-2},[{x:0,z:-2}]);
  assert.ok(open>covered);
});

test('CPU chooses between pass, shot, finish, dribble and attack by game context',()=>{
  assert.equal(chooseCpuOffenseIntent({distanceToHoop:4.5,defenderDistance:1.0,shooting:90,handle:90,openPassScore:2.2,threeVThree:true}),'pass');
  assert.equal(chooseCpuOffenseIntent({distanceToHoop:4,defenderDistance:2.2,shooting:95}),'shoot');
  assert.equal(chooseCpuOffenseIntent({distanceToHoop:1.5,defenderDistance:1,dunk:95}),'dunk');
  assert.equal(chooseCpuOffenseIntent({distanceToHoop:4.4,defenderDistance:.8,handle:95,dribbleReady:true}),'dribble');
  assert.equal(chooseCpuOffenseIntent({distanceToHoop:5.8,defenderDistance:1.5,drive:80}),'attack');
});

test('all named roster players have dedicated shot and locomotion style mappings', async () => {
  const { playerTeamAssignments } = await import('../src/player-style.js');
  const { playerShotStyleAssignments,playerMotionStyleAssignments } = await import('../src/player-behavior.js');
  const names=Object.keys(playerTeamAssignments);
  assert.deepEqual(names.filter(name=>!playerShotStyleAssignments[name]),[]);
  assert.deepEqual(names.filter(name=>!playerMotionStyleAssignments[name]),[]);
});

test('per-player shot forms stay finite throughout the entire release animation', () => {
  const names=['Stephen Curry','Klay Thompson','Luka Dončić','Kevin Durant','Hakeem Olajuwon','Nikola Jokić'];
  for(const name of names){
    const form=getPlayerShotForm(name,'PG',{shooting:88});
    for(const t of [0,.15,.35,.55,.78,1]){
      const pose=evaluateShotPose(form,t);
      assert.ok(Object.values(pose).every(Number.isFinite),name+' at '+t);
    }
  }
});


test('jump takeoff, apex and landing are integrated smoothly with no position pop',()=>{
  let jump=advanceJumpMotion(0,5.8,1/60);
  assert.ok(jump.height>0&&jump.height<.11);
  assert.equal(jump.onGround,false);
  let peak=jump.height,frames=0;
  while(!jump.onGround&&frames<120){
    jump=advanceJumpMotion(jump.height,jump.velocity,1/60);
    peak=Math.max(peak,jump.height);frames++;
  }
  assert.ok(peak>.8&&peak<1.2);
  assert.ok(frames>35&&frames<90);
  assert.deepEqual(jump,{height:0,velocity:0,onGround:true});
});

test('jump integration rejects invalid state and frame deltas',()=>{
  assert.throws(()=>advanceJumpMotion(-1,5,.016),RangeError);
  assert.throws(()=>advanceJumpMotion(0,5,.08),RangeError);
  assert.deepEqual(advanceJumpMotion(0,0,1/60),{height:0,velocity:0,onGround:true});
});


test('live ball and dribble arm share the same normal and sprint cadence',()=>{
  const normalStart=getDribbleCyclePhase(0,false);
  const normalNext=getDribbleCyclePhase(.48,false);
  const sprintNext=getDribbleCyclePhase(.42,true);
  assert.equal(normalStart,0);
  assert.ok(Math.abs(normalNext)<1e-9);
  assert.ok(Math.abs(sprintNext)<1e-9);
  assert.ok(getDribbleCyclePhase(.24,false)>3);
});

test('special dribble ball crosses hands at the low point with move-specific path depth',()=>{
  const start=evaluateSpecialDribbleBall('cross',.18,1);
  const middle=evaluateSpecialDribbleBall('cross',.5,1);
  const end=evaluateSpecialDribbleBall('cross',.82,1);
  assert.equal(start.handBlend,0);
  assert.ok(Math.abs(middle.handBlend-.5)<1e-9);
  assert.equal(end.handBlend,1);
  assert.ok(middle.ballHeight<start.ballHeight&&middle.ballHeight<end.ballHeight);
  assert.ok(evaluateSpecialDribbleBall('behind',.5,1).depthOffset>0);
  assert.ok(evaluateSpecialDribbleBall('legs',.5,1).depthOffset<0);
  assert.equal(evaluateSpecialDribbleBall('inout',.5,1).toHand,1);
  assert.throws(()=>evaluateSpecialDribbleBall('teleport',.5,1),RangeError);
});

test('dribble keeps a low athletic base and moves the active hand with the ball side',()=>{
  const right=evaluateDribblePose(0,1,true,false);
  const left=evaluateDribblePose(0,-1,true,false);
  const special=evaluateDribblePose(Math.PI,-1,true,true);
  assert.ok(right.lowerarmR>right.lowerarmL,'right hand is the active dribble hand');
  assert.ok(left.lowerarmL>left.lowerarmR,'left hand is the active dribble hand');
  assert.ok(right.spine<=-19,'the regular dribble keeps the torso low');
  assert.ok(right.pelvis>=17,'the hips stay lowered while moving');
  assert.ok(right.thighL>=18&&right.thighR>=17,'hip flex stays athletic without over-folding the legs');
  assert.ok(right.calfL<=-21&&right.calfR<=-20,'knees flex toward the rear recovery path');
  assert.ok(right.spineZ!==0,'the torso shifts with the active hand');
  assert.ok(special.spine<right.spine,'special dribbles lower the torso further');
  assert.ok(special.thighL>right.thighL&&Math.abs(special.calfL)>Math.abs(right.calfL));
});

test('shot gathering visibly loads the knees and the release extends both arms',()=>{
  const form=getPlayerShotForm('Stephen Curry','PG',{shooting:97});
  const ready=evaluateShotGatherPose(form,0);
  const loaded=evaluateShotGatherPose(form,1);
  const release=evaluateShotPose(form,.72);
  assert.ok(loaded.upperarmR>ready.upperarmR+25);
  assert.ok(loaded.pelvis>ready.pelvis);
  assert.ok(loaded.thighL>ready.thighL&&loaded.calfL>ready.calfL);
  assert.ok(release.upperarmR>ready.upperarmR+45);
  assert.ok(release.spine<0,'the shot leans into the release');
});

test('layup and dunk have distinct elevated finish poses and remain finite',()=>{
  const form=getPlayerShotForm('LeBron James','SF',{shooting:90});
  const layupStart=evaluateFinishPose('layup',form,0);
  const layupEnd=evaluateFinishPose('layup',form,.92);
  const dunkStart=evaluateFinishPose('dunk',form,0);
  const dunkEnd=evaluateFinishPose('dunk',form,.92);
  assert.ok(layupEnd.upperarmR>layupStart.upperarmR+55);
  assert.ok(layupEnd.upperarmL>layupStart.upperarmL+25);
  assert.ok(dunkEnd.upperarmR>110&&dunkEnd.upperarmL>100);
  assert.ok(dunkEnd.lowerarmR<dunkStart.lowerarmR);
  for(const type of ['jump','layup','dunk'])for(const t of [0,.1,.35,.6,.85,1]){
    const pose=evaluateFinishPose(type,form,t);
    assert.ok(Object.values(pose).every(Number.isFinite),type+' pose at '+t);
  }
});


test('paint area follows the visible key and excludes the perimeter',()=>{
  assert.equal(isInPaintArea(0,-3.4),true);
  assert.equal(isInPaintArea(2.35,-5.6),true);
  assert.equal(isInPaintArea(2.5,-3.4),false);
  assert.equal(isInPaintArea(0,-.8),false);
  assert.equal(isInPaintArea(0,-6.0),false);
});

test('paint shots have a much wider perfect timing band without changing perimeter timing',()=>{
  for(const power of [.66,.72,.82,.93,.98]){
    assert.equal(isGoodShotTiming(power,true),true,'paint timing at '+power);
    assert.equal(getShotTimingScore(power,true),1,'paint timing score at '+power);
  }
  assert.equal(isGoodShotTiming(.7,false),false);
  assert.equal(isGoodShotTiming(.82,false),true);
  assert.equal(getShotTimingScore(.82,false),1);
  assert.ok(getShotTimingScore(.94,true)>getShotTimingScore(.94,false));
});


test('block only succeeds when the ball is within a defender reach and height window',()=>{
  const defender={x:0,z:0,jumpHeight:0,vy:5.8};
  assert.equal(isBlockInRange(defender,{x:1.1,y:2.6,z:.1}),true);
  assert.equal(isBlockInRange(defender,{x:1.5,y:2.6,z:0}),false);
  assert.equal(isBlockInRange(defender,{x:.7,y:4.2,z:0}),false);
  assert.equal(isBlockInRange(defender,{x:0,y:1.2,z:1.34}),false);
});


test('dribble stance keeps hip flex moderate and bends knees in the natural recovery direction',()=>{
  for(const special of [false,true]){
    const pose=evaluateDribblePose(0,1,true,special);
    assert.ok(pose.thighL<=24&&pose.thighR<=24);
    assert.ok(pose.calfL<0&&pose.calfR<0);
    assert.ok(Math.abs(pose.calfL)<=29&&Math.abs(pose.calfR)<=28);
  }
});

test('pass interception finds a defender only inside a reachable airborne catch window',()=>{
  const nearest={x:.2,z:.1,data:{stats:{steal:90}},jumpHeight:0};
  const farther={x:.5,z:0,data:{stats:{steal:110}},jumpHeight:0};
  const receiver={x:0,z:0};
  const found=findPassInterceptor([receiver,farther,nearest],{x:0,y:1.55,z:0},receiver);
  assert.equal(found.player,nearest);
  assert.ok(found.distance<.3);
  assert.equal(findPassInterceptor([nearest],{x:0,y:3.6,z:0}),null);
  assert.equal(findPassInterceptor([nearest],{x:3,y:1.4,z:0}),null);
  assert.equal(findPassInterceptor([nearest],{x:0,y:.2,z:0}),null);
});
test('pass interception accepts a reachable jump while respecting the horizontal catch radius',()=>{
  const jumper={x:0,z:0,jumpHeight:1.2,data:{stats:{steal:72}}};
  assert.equal(findPassInterceptor([jumper],{x:0,y:3.0,z:.1})?.player,jumper);
  assert.equal(findPassInterceptor([jumper],{x:.9,y:2.0,z:0}),null);
});

test('CPU handle rating unlocks a wider dribble repertoire with deterministic move selection',()=>{
  assert.equal(chooseCpuDribbleMove(65,0),'cross');
  assert.equal(chooseCpuDribbleMove(65,1),'inout');
  assert.equal(chooseCpuDribbleMove(80,0),'cross');
  assert.equal(chooseCpuDribbleMove(80,.25),'legs');
  assert.equal(chooseCpuDribbleMove(80,.99),'inout');
  assert.equal(chooseCpuDribbleMove(100,.99),'reverse');
  assert.throws(()=>chooseCpuDribbleMove(80,1.2),RangeError);
});

test('3v3 bigs move through screen, roll and short-roll positions toward either basket',()=>{
  const handler={x:2,z:0};
  const screen=calculateOffBallSupportTarget('C',handler,-1,.5,0);
  const roll=calculateOffBallSupportTarget('PF',handler,-1,2.8,0);
  const shortRoll=calculateOffBallSupportTarget('C',handler,-1,5.2,0);
  assert.equal(screen.role,'screen');
  assert.equal(roll.role,'roll');
  assert.equal(shortRoll.role,'short-roll');
  assert.ok(screen.x<handler.x&&screen.z<handler.z);
  assert.ok(roll.z<screen.z);
  const farScreen=calculateOffBallSupportTarget('PF',handler,1,.5,0);
  assert.ok(farScreen.z>handler.z);
});
test('3v3 guards space opposite corners while wings can cut to the rim',()=>{
  const handler={x:2,z:0};
  const weak=calculateOffBallSupportTarget('SG',handler,-1,.5,0);
  const cut=calculateOffBallSupportTarget('SF',handler,-1,3.8,1);
  const strong=calculateOffBallSupportTarget('SF',handler,-1,3,1);
  const outlet=calculateOffBallSupportTarget('PG',handler,-1,1,2);
  assert.equal(weak.role,'weak-corner');
  assert.equal(cut.role,'baseline-cut');
  assert.equal(strong.role,'strong-corner');
  assert.equal(outlet.role,'top-outlet');
  assert.ok(weak.x<0&&strong.x>0);
  assert.ok(cut.z<handler.z);
  assert.ok(Math.abs(outlet.x)<3.2);
});
test('off-ball target rejects invalid player roles and attack directions',()=>{
  assert.throws(()=>calculateOffBallSupportTarget('G',{x:0,z:0},-1,0),TypeError);
  assert.throws(()=>calculateOffBallSupportTarget('C',{x:0,z:0},0,0),TypeError);
});

test('help-block selection chooses the closest defender who can actually reach the current ball',()=>{
  const shooter={x:0,z:0};
  const ball={x:1.2,y:2.1,z:0};
  const closestToShooter={x:.1,z:0,aiBlockCooldown:0};
  const closerToBall={x:1.1,z:0,aiBlockCooldown:0};
  const selected=findBestBlocker([closestToShooter,closerToBall],shooter,ball,1);
  assert.equal(selected.player,closerToBall);
  assert.ok(selected.ballDistance<.11);
  assert.ok(selected.shooterDistance<1.2);
});
test('help-block selection ignores defenders outside shooter reach, ball reach, or cooldown',()=>{
  const shooter={x:0,z:0};
  const ball={x:.9,y:2.1,z:0};
  const cooled={x:.8,z:0,aiBlockCooldown:4};
  const tooFarFromBall={x:-1.5,z:0,aiBlockCooldown:0};
  const tooFarFromShooter={x:2,z:0,aiBlockCooldown:0};
  assert.equal(findBestBlocker([cooled,tooFarFromBall,tooFarFromShooter],shooter,ball,2),null);
  assert.equal(findBestBlocker([{x:.2,z:0}],shooter,{x:0,y:3.7,z:0},1),null);
});
test('help-block selector rejects invalid clocks and distances',()=>{
  assert.throws(()=>findBestBlocker([],{x:0,z:0},{x:0,y:2,z:0},NaN),TypeError);
  assert.throws(()=>findBestBlocker([],{x:0,z:0},{x:0,y:2,z:0},1,0),TypeError);
});

test('defensive assignments stay stable when another attacker is only slightly closer',()=>{
  const defender={x:0,z:0};
  const first={x:-1.5,z:0,data:{id:'wing-a'}};
  const second={x:.6,z:0,data:{id:'wing-b'}};
  const initial=chooseDefensiveMark(defender,[first,second],null,2.2);
  assert.equal(initial.player,second);
  assert.equal(initial.switched,false);
  const crossed=chooseDefensiveMark(defender,[{...first,x:-.2}, {...second,x:1.4}], 'wing-b',2.2);
  assert.equal(crossed.player.data.id,'wing-b');
  assert.equal(crossed.switched,false);
});
test('defensive assignments switch only when a new attacker is clearly closer',()=>{
  const defender={x:0,z:0};
  const current={x:-1.6,z:0,data:{id:'current'}};
  const challenger={x:.4,z:0,data:{id:'challenger'}};
  const stay=chooseDefensiveMark(defender,[current,challenger],'current',2.2);
  assert.equal(stay.player,current);
  const distantCurrent={...current,x:-3};
  const switchNow=chooseDefensiveMark(defender,[distantCurrent,{...challenger,x:.3}],'current',2.2);
  assert.equal(switchNow.player.data.id,'challenger');
  assert.equal(switchNow.switched,true);
});
test('defensive matchup selection reassigns missing marks and handles empty attackers',()=>{
  const defender={x:0,z:0};
  const candidates=[{x:1,z:0,data:{id:'new-mark'}}];
  const reassigned=chooseDefensiveMark(defender,candidates,'removed',2.2);
  assert.equal(reassigned.player,candidates[0]);
  assert.equal(reassigned.switched,true);
  assert.equal(chooseDefensiveMark(defender,[],'removed',2.2),null);
  assert.throws(()=>chooseDefensiveMark(defender,candidates,'new-mark',-1),TypeError);
});

test('CPU pass scoring picks nearest-defender spacing and ignores invalid defenders without mapped arrays',()=>{
  const open=scoreCpuPassTarget({x:0,z:-4},[{x:3,z:-4},{x:-4,z:-4}],{x:0,z:-12.7});
  const crowded=scoreCpuPassTarget({x:0,z:-4},[{x:.4,z:-4},{x:-1,z:-4}],{x:0,z:-12.7});
  assert.ok(open>crowded);
  const noValidDefenders=scoreCpuPassTarget({x:0,z:-4},[null,{x:NaN,z:0}],{x:0,z:-12.7});
  const emptyDefense=scoreCpuPassTarget({x:0,z:-4},[],{x:0,z:-12.7});
  assert.equal(noValidDefenders,emptyDefense);
});

test('off-ball targets can be written into a caller-owned scratch object',()=>{
  const scratch={x:0,z:0,role:''};
  const first=calculateOffBallSupportTarget('C',{x:0,z:0},-1,0,0,scratch);
  assert.equal(first,scratch);
  assert.equal(first.role,'screen');
  const second=calculateOffBallSupportTarget('C',{x:0,z:0},-1,5,0,scratch);
  assert.equal(second,scratch);
  assert.equal(second.role,'short-roll');
});
test('defensive matchups can reuse a caller-owned result object',()=>{
  const scratch={player:null,distance:0,switched:false};
  const first={x:-1,z:0,data:{id:'a'}};
  const second={x:.5,z:0,data:{id:'b'}};
  const result=chooseDefensiveMark({x:0,z:0},[first,second],null,2.2,scratch);
  assert.equal(result,scratch);
  assert.equal(result.player,second);
  const updated=chooseDefensiveMark({x:0,z:0},[first,second],'b',2.2,scratch);
  assert.equal(updated,scratch);
  assert.equal(updated.player,second);
});

test('CPU defense targets can update a caller-owned vector without replacing it',()=>{
  const handler={x:2,z:3,vx:.5,vz:-.2,dribbleHand:1};
  const scratch={x:0,z:0};
  const target=calculateCpuDefenseTarget(handler,{x:0,z:-6.35},.1,scratch);
  assert.equal(target,scratch);
  assert.ok(Number.isFinite(target.x)&&Number.isFinite(target.z));
  handler.x=-2;
  const second=calculateCpuDefenseTarget(handler,{x:0,z:-6.35},.1,scratch);
  assert.equal(second,scratch);
  assert.notEqual(second.x,2);
});
