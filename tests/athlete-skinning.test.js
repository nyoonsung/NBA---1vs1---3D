import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveAthleteSkinWeights } from '../src/athlete-skinning.js';

const weight=(weights,bone)=>weights.find(([name])=>name===bone)?.[1]||0;
const total=weights=>weights.reduce((sum,[,value])=>sum+value,0);

test('head and neck vertices follow the head chain',()=>{
  const head=resolveAthleteSkinWeights({x:0,y:.93,z:0},0,1);
  const neck=resolveAthleteSkinWeights({x:0,y:.86,z:0},0,1);
  assert.ok(weight(head,'Head')>.5);
  assert.ok(weight(neck,'neck_01')>0);
});
test('left and right upper arms follow the correct bent-arm chain',()=>{
  const left=resolveAthleteSkinWeights({x:.18,y:.68,z:0},0,1);
  const right=resolveAthleteSkinWeights({x:-.18,y:.68,z:0},0,1);
  assert.ok(weight(left,'upperarm_l')+weight(left,'lowerarm_l')>.55);
  assert.equal(weight(left,'upperarm_r')+weight(left,'lowerarm_r'),0);
  assert.ok(weight(right,'upperarm_r')+weight(right,'lowerarm_r')>.55);
  assert.equal(weight(right,'upperarm_l')+weight(right,'lowerarm_l'),0);
});
test('forearms and hands follow the return path toward the hips',()=>{
  const wrist=resolveAthleteSkinWeights({x:.13,y:.49,z:0},0,1);
  assert.ok(weight(wrist,'lowerarm_l')+weight(wrist,'hand_l')>.70);
  assert.ok(weight(wrist,'hand_l')>.45);
  assert.ok(weight(wrist,'thigh_l')+weight(wrist,'calf_l')<.15);
  assert.equal(weight(wrist,'lowerarm_r')+weight(wrist,'hand_r'),0);
});
test('legs blend from hips through thighs, calves and feet',()=>{
  const hip=resolveAthleteSkinWeights({x:.075,y:.44,z:0},0,1);
  const knee=resolveAthleteSkinWeights({x:.085,y:.22,z:0},0,1);
  const ankle=resolveAthleteSkinWeights({x:.085,y:.05,z:0},0,1);
  assert.ok(weight(hip,'pelvis')+weight(hip,'thigh_l')>.5);
  assert.ok(weight(knee,'thigh_l')+weight(knee,'calf_l')>.5);
  assert.ok(weight(ankle,'calf_l')+weight(ankle,'foot_l')>.5);
});
test('all sampled vertices receive normalized weights for no more than four bones',()=>{
  for(let y=0;y<=1;y+=.025)for(const x of [-.28,-.18,-.08,0,.08,.18,.28]){
    const weights=resolveAthleteSkinWeights({x,y,z:.07},0,1);
    assert.ok(weights.length>0&&weights.length<=4);
    assert.ok(weights.every(([,value])=>Number.isFinite(value)&&value>0));
    assert.ok(Math.abs(total(weights)-1)<1e-9);
  }
});
test('invalid coordinates and dimensions are rejected',()=>{
  assert.throws(()=>resolveAthleteSkinWeights({x:NaN,y:0,z:0},0,1),TypeError);
  assert.throws(()=>resolveAthleteSkinWeights({x:0,y:0,z:0},0,0),TypeError);
});
