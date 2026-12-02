import test from 'node:test';
import assert from 'node:assert/strict';
import { BALL_PHYSICS, advanceBallFrame, calculatePassFlight, getOutOfBoundsRestartTeam, interpolatePassPosition, isTwoPointShot, solveBallisticVelocity, stepBallPhysics } from '../src/ball-physics.js';
const rim={x:0,y:3.05,z:-6.35};
const vec=(x=0,y=0,z=0)=>({x,y,z});
const state=(position,velocity,extra={})=>({position,velocity,angularVelocity:vec(),state:'flight',goalCrossed:false,floorBounces:0,rim,...extra});

test('ballistic launch reaches its target under gravity without air drag',()=>{
  const start=vec(-2,1.4,1),target=vec(.6,4.2,-5.5),t=1.25;
  const velocity=solveBallisticVelocity(start,target,t,BALL_PHYSICS.gravity,0);
  let current=state({...start},{...velocity});
  for(let i=0;i<Math.round(t/BALL_PHYSICS.fixedStep);i++)
    current=stepBallPhysics(current,BALL_PHYSICS.fixedStep,{...BALL_PHYSICS,airDrag:0});
  assert.ok(Math.abs(current.position.x-target.x)<1e-8);
  assert.ok(Math.abs(current.position.y-target.y)<.025);
  assert.ok(Math.abs(current.position.z-target.z)<1e-8);
});
test('clean downward center shot is scored only after the ball clears the rim',()=>{
  let current=state(vec(0,3.11,rim.z),vec(0,-3,0)),scored=false;
  for(let i=0;i<40;i++){current=stepBallPhysics(current,BALL_PHYSICS.fixedStep);if(current.events.scored){scored=true;break;}}
  assert.equal(scored,true);
});
test('side impact on the rim rebounds outward and is not counted as a basket',()=>{
  const current=stepBallPhysics(state(vec(-.38,rim.y,rim.z),vec(10,0,0)),.01);
  assert.equal(current.events.rim,true);assert.ok(current.velocity.x<0);assert.equal(current.events.scored,false);
});
test('swept backboard contact catches a fast ball and reflects it toward the court',()=>{
  const current=stepBallPhysics(state(vec(0,3.5,-6.5),vec(0,0,-22)),.01);
  assert.equal(current.events.backboard,true);assert.ok(current.velocity.z>0);
  assert.ok(current.position.z>BALL_PHYSICS.boardFrontZ);
});
test('first floor impact bounces and changes a missed shot to a loose ball',()=>{
  const current=stepBallPhysics(state(vec(1,.14,0),vec(0,-5,0)),.01);
  assert.equal(current.events.floor,true);assert.equal(current.state,'loose');
  assert.equal(current.floorBounces,1);assert.ok(current.position.y>=BALL_PHYSICS.ballRadius);
  assert.ok(current.velocity.y>0);
});
test('rolling friction reduces horizontal speed without vertical drift',()=>{
  const current=stepBallPhysics(state(vec(1,BALL_PHYSICS.ballRadius,0),vec(0,0,3),{state:'loose'}),.02);
  assert.ok(current.velocity.z<3);assert.equal(current.position.y,BALL_PHYSICS.ballRadius);
  assert.equal(current.velocity.y,0);
});
test('court boundary clamps the ball and redirects it inward without NaN values',()=>{
  const current=stepBallPhysics(state(vec(7.54,1,0),vec(5,0,0)),.01);
  assert.equal(current.events.outOfBounds,true);assert.equal(current.state,'loose');
  assert.ok(Math.abs(current.position.x)<=BALL_PHYSICS.courtHalfWidth);assert.ok(current.velocity.x<0);
  for(const value of [...Object.values(current.position),...Object.values(current.velocity),...Object.values(current.angularVelocity)])
    assert.ok(Number.isFinite(value));
});
test('pass arc starts and ends at hand positions and peaks halfway through flight',()=>{
  const start=vec(-3,1.1,1.5),end=vec(4,1.4,-3.2),flight=calculatePassFlight(start,end);
  const first=interpolatePassPosition(start,end,0,flight.arcHeight);
  const middle=interpolatePassPosition(start,end,.5,flight.arcHeight);
  const last=interpolatePassPosition(start,end,1,flight.arcHeight);
  assert.deepEqual(first,start);assert.deepEqual(last,end);
  assert.ok(middle.y>Math.max(start.y,end.y));assert.ok(flight.duration>=.36&&flight.duration<=.72);
});
test('invalid physics time steps and invalid ballistic launch arguments are rejected',()=>{
  assert.throws(()=>stepBallPhysics(state(vec(),vec()),0),RangeError);
  assert.throws(()=>stepBallPhysics(state(vec(),vec()),.051),RangeError);
  assert.throws(()=>solveBallisticVelocity(vec(),vec(),0),RangeError);
  assert.throws(()=>solveBallisticVelocity({x:NaN,y:0,z:0},vec(),1),TypeError);
});


test('swept rim collision catches a very fast ball crossing the ring in one substep',()=>{
  const current=stepBallPhysics(state(vec(-.5,rim.y,rim.z),vec(50,0,0)),BALL_PHYSICS.fixedStep);
  assert.equal(current.events.rim,true);
  assert.ok(current.velocity.x<0,'fast ball should rebound from the rim instead of tunnelling through');
  assert.ok(current.position.x<0);
});
test('fixed-step frame advance is stable at 30 and 60 rendered FPS',()=>{
  const start=state(vec(-1.5,2.1,1.2),vec(2.4,4.8,-3.2));
  let at30=start,at60=start;
  for(let i=0;i<30;i++)at30=advanceBallFrame(at30,1/30);
  for(let i=0;i<60;i++)at60=advanceBallFrame(at60,1/60);
  for(const axis of ['x','y','z']){
    assert.ok(Math.abs(at30.position[axis]-at60.position[axis])<1e-8);
    assert.ok(Math.abs(at30.velocity[axis]-at60.velocity[axis])<1e-8);
  }
});
test('two-point classification matches the visible semicircle drawn on the court',()=>{
  assert.equal(isTwoPointShot({x:0,z:.5}),false);
  assert.equal(isTwoPointShot({x:0,z:1}),true);
  assert.equal(isTwoPointShot({x:6.8,z:-5.7}),true);
  assert.equal(isTwoPointShot({x:0,z:.85}),false);
});

test('3v3 passing initializes passEnd and uses the tested pass helpers',async()=>{
  const fsModule=await import('node:fs');
  const mainSource=fsModule.readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
  const gameState=mainSource.match(/const game=\{[\s\S]*?\n\};/)?.[0]||'';
  assert.match(gameState,/passEnd:new THREE\.Vector3\(\)/);
  assert.match(mainSource,/calculatePassFlight\(game\.passStart,game\.passEnd\)/);
  assert.match(mainSource,/interpolatePassPosition\(game\.passStart/);
});


test('drag-compensated jump shot reaches the rim opening instead of arriving short',()=>{
  const start=vec(0,1.5,.4),target=vec(0,3.05,-6.35),flight=1.2;
  const velocity=solveBallisticVelocity(start,target,flight);
  let current=state({...start},{...velocity}),basket=false;
  for(let i=0;i<160;i++){
    current=advanceBallFrame(current,BALL_PHYSICS.fixedStep);
    if(current.events.scored){basket=true;break;}
  }
  assert.equal(basket,true,'drag-compensated trajectory should pass through the clear rim');
});


test('three typical shot lanes from different court positions clear the rim under drag',()=>{
  const target=vec(0,3.05,-6.35);
  const starts=[vec(0,1.5,.8),vec(2.5,1.5,.8),vec(4.5,1.5,0)];
  for(const start of starts){
    const distance=Math.hypot(target.x-start.x,target.z-start.z);
    const flight=Math.max(1,Math.min(1.66,.72+distance*.07));
    const velocity=solveBallisticVelocity(start,target,flight);
    let current=state({...start},{...velocity}),basket=false,rimContact=false;
    for(let i=0;i<240;i++){
      current=advanceBallFrame(current,1/120);
      rimContact ||= current.events.rim;
      if(current.events.scored){basket=true;break;}
    }
    assert.equal(basket,true,'centered shot from a representative court position should score');
    assert.equal(rimContact,false,'a mathematically centered shot should not clip the rim');
  }
});
test('backboard collision uses the interpolated contact point during a diagonal shot',()=>{
  const current=stepBallPhysics(state(vec(.6,3.8,-6.5),vec(0,0,-18)),.01);
  assert.equal(current.events.backboard,true);
  assert.ok(Math.abs(current.position.x-.6)<.02);
  assert.ok(current.velocity.z>0);
});
test('extreme rim crossing remains detectable with adaptive sweep sampling',()=>{
  const current=stepBallPhysics(state(vec(-1,rim.y,rim.z),vec(180,0,0)),1/120);
  assert.equal(current.events.rim,true);
  assert.ok(current.velocity.x<0);
});


test('out-of-bounds event stops the frame and leaves the ball ready for a restart',()=>{
  const start=state(vec(7.54,1.2,0),vec(9,0,0));
  const current=advanceBallFrame(start,1/30);
  assert.equal(current.events.outOfBounds,true);
  assert.equal(current.state,'loose');
  assert.equal(current.position.x,BALL_PHYSICS.courtHalfWidth);
});
test('out-of-bounds restart awards the opposite team from the last touch',()=>{
  assert.equal(getOutOfBoundsRestartTeam('user'),'cpu');
  assert.equal(getOutOfBoundsRestartTeam('cpu'),'user');
  assert.throws(()=>getOutOfBoundsRestartTeam('none'),TypeError);
});
test('game uses faster shared movement values for user, CPU and support players',async()=>{
  const fs=await import('node:fs');
  const source=fs.readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
  assert.ok(source.includes('PLAYER_MOVE_SPEED=4.85'));
  assert.ok(source.includes('PLAYER_SPRINT_SPEED=8.35'));
  assert.ok(source.includes('CPU_MOVE_SPEED=4.95'));
  assert.ok(source.includes('TEAMMATE_MOVE_SPEED=4.65'));
  assert.ok(source.includes('DRIVE_BURST_SPEED=6.35'));
});
test('ball visuals use visible tube seams and stronger spin during shots',async()=>{
  const fs=await import('node:fs');
  const source=fs.readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
  assert.ok(source.includes('new THREE.TubeGeometry(path,128,.0046,7,true)'));
  assert.ok(source.includes('ballAngularVelocity.set(-18'));
  assert.ok(source.includes('ballAngularVelocity.set(-17.5'));
});
test('player restart uses last-touch possession after the ball leaves court',async()=>{
  const fs=await import('node:fs');
  const source=fs.readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
  assert.ok(source.includes('getOutOfBoundsRestartTeam(game.lastTouchTeam)'));
  assert.ok(source.includes('resetForCheck(restartTeam)'));
  assert.ok(source.includes("lastTouchTeam:'user'"));
});
test('rigged player uniform has fabric, trim, split shorts and detailed sneakers',async()=>{
  const fs=await import('node:fs');
  const source=fs.readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
  assert.ok(source.includes('createUniformFabricTexture'));
  assert.ok(source.includes('ctx.fillText(team.abbr,256,112,440)'));
  assert.ok(source.includes('ctx.strokeText(number,256,314,360)'));
  assert.ok(source.includes('hemRing'));
  assert.ok(source.includes('laceBar'));
  assert.ok(source.includes('wristBand'));
});


test('pass trajectory eases in and out to avoid abrupt handoff',()=>{
  const start=vec(0,1,0),end=vec(4,1,-4);
  const quarter=interpolatePassPosition(start,end,.25,.6);
  const middle=interpolatePassPosition(start,end,.5,.6);
  const threeQuarter=interpolatePassPosition(start,end,.75,.6);
  assert.ok(quarter.x<1);
  assert.ok(Math.abs(middle.x-2)<1e-9);
  assert.ok(threeQuarter.x>3);
});

test('rim collision uses a swept broad phase before expensive contact sampling',async()=>{
  const fs=await import('node:fs');
  const source=fs.readFileSync(new URL('../src/ball-physics.js',import.meta.url),'utf8');
  assert.ok(source.includes('const sweptNearRim='));
  assert.ok(source.includes('if(sweptNearRim){'));
});


test('loose rebound ball keeps bouncing and rolling instead of freezing after first impact',()=>{
  let current=state(vec(1,.14,0),vec(1,2,0),{state:'loose'});
  current=advanceBallFrame(current,.04);
  assert.equal(current.state,'loose');
  assert.ok(current.position.x>1);
  assert.ok(current.position.y>.12);
});

test('far-end full-court basket detects a clean score',()=>{
  const farRim=vec(0,3.05,12.7);
  let current=state(vec(0,3.11,12.7),vec(0,-3,0),{rim:farRim}),scored=false;
  for(let i=0;i<40;i++){
    current=stepBallPhysics(current,BALL_PHYSICS.fixedStep,{...BALL_PHYSICS,courtHalfLength:14.15});
    if(current.events.scored){scored=true;break;}
  }
  assert.equal(scored,true);
});

test('mirrored far-end backboard catches and reflects a ball entering from the court',()=>{
  const farRim=vec(0,3.05,12.7);
  const current=stepBallPhysics(
    state(vec(0,3.5,12.90),vec(0,0,12),{rim:farRim}),
    .01,
    {...BALL_PHYSICS,boardFrontZ:12.925,boardDirection:1,courtHalfLength:14.15}
  );
  assert.equal(current.events.backboard,true);
  assert.ok(current.position.z<12.925);
  assert.ok(current.velocity.z<0);
});

test('full-court end line bounds extend to both baskets without changing the default half-court limit',()=>{
  const atFarEnd=stepBallPhysics(
    state(vec(0,1,14.12),vec(0,0,5)),
    .01,
    {...BALL_PHYSICS,courtHalfLength:14.15}
  );
  assert.equal(atFarEnd.events.outOfBounds,true);
  const defaultHalfCourt=stepBallPhysics(state(vec(0,1,7.05),vec(0,0,5)),.01);
  assert.equal(defaultHalfCourt.events.outOfBounds,true);
});
