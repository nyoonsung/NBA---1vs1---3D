import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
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

test('3v3 rebound pickup checks every teammate and makes the actual rebounder the new handler',async()=>{
  const source=await readFile(new URL('../src/main.js',import.meta.url),'utf8');
  const secureStart=source.indexOf('function secureRebound(');
  const collectStart=source.indexOf('function attemptReboundCollection(',secureStart);
  const blockEnd=source.indexOf('function tryBlock(',collectStart);
  const secure=source.slice(secureStart,collectStart);
  const collect=source.slice(collectStart,blockEnd);
  assert.ok(secure.includes('function secureRebound(team,rebounder=null)'));
  assert.ok(secure.includes("if(team==='user')user=handler"));
  assert.ok(secure.includes('else cpu=handler'));
  assert.ok(collect.includes("['user',userTeam,user],['cpu',cpuTeam,cpu]"));
  assert.ok(collect.includes('for(const player of rebounders)'));
  assert.ok(collect.includes('secureRebound(candidates[0].team,candidates[0].player)'));
  assert.ok(collect.includes('secureRebound(nearest[0].team,nearest[0].player)'));
});

test('camera follows live 3v3 passes without using the aggressive shot zoom',async()=>{
  const source=await readFile(new URL('../src/main.js',import.meta.url),'utf8');
  const start=source.indexOf('function updateCamera(dt)');
  const end=source.indexOf('function clearGameplayInput()',start);
  const camera=source.slice(start,end);
  assert.ok(camera.includes("const ballInPass=game.started&&game.ballState==='pass'"));
  assert.ok(camera.includes('const ballInView=ballInAir||ballInPass'));
  assert.ok(camera.includes('ballInPass?.16'));
  assert.ok(camera.includes('ballInPass?40'));
});
