import test from 'node:test';
import assert from 'node:assert/strict';
import {chooseAttackLane,calculateCpuDefenseTarget,isInPaintArea} from '../src/player-behavior.js';

test('paint detection works on both ends of a full-length court',()=>{
  assert.equal(isInPaintArea(0,-9,{x:0,z:-12.7}),true);
  assert.equal(isInPaintArea(0,9,{x:0,z:12.7}),true);
  assert.equal(isInPaintArea(0,0,{x:0,z:12.7}),false);
});

test('attack lanes move toward whichever basket is being attacked',()=>{
  const userLane=chooseAttackLane({x:0,z:0},[],{x:0,z:-12.7});
  const cpuLane=chooseAttackLane({x:0,z:0},[],{x:0,z:12.7});
  assert.ok(userLane.z<0);
  assert.ok(cpuLane.z>0);
});

test('CPU defender positions itself between the ballhandler and either basket',()=>{
  const guardsUser=calculateCpuDefenseTarget({x:0,z:-9},{x:0,z:-12.7});
  const guardsCpu=calculateCpuDefenseTarget({x:0,z:9},{x:0,z:12.7});
  assert.ok(guardsUser.z<-9);
  assert.ok(guardsCpu.z>9);
});
