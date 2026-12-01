import test from 'node:test';
import assert from 'node:assert/strict';
import { BALL_PHYSICS, calculatePassFlight, interpolatePassPosition, solveBallisticVelocity, stepBallPhysics } from '../src/ball-physics.js';
const rim={x:0,y:3.05,z:-6.35};
const vec=(x=0,y=0,z=0)=>({x,y,z});
const state=(position,velocity,extra={})=>({position,velocity,angularVelocity:vec(),state:'flight',goalCrossed:false,floorBounces:0,rim,...extra});

test('ballistic launch reaches its target under gravity without air drag',()=>{
  const start=vec(-2,1.4,1),target=vec(.6,4.2,-5.5),t=1.25;
  const velocity=solveBallisticVelocity(start,target,t);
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
