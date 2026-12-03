import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveAthleteSkinWeights } from '../src/athlete-skinning.js';
const seg=(a,b,start,end,r=.12)=>({startBoneName:a,endBoneName:b,start,end,radius:r});
const segments=[
  seg('pelvis','spine_01',{x:0,y:0,z:0},{x:0,y:.25,z:0},.18),
  seg('spine_01','spine_02',{x:0,y:.25,z:0},{x:0,y:.52,z:0},.2),
  seg('upperarm_l','lowerarm_l',{x:.22,y:.55,z:0},{x:.52,y:.28,z:0},.14),
  seg('lowerarm_l','hand_l',{x:.52,y:.28,z:0},{x:.30,y:.05,z:0},.1),
  seg('thigh_l','calf_l',{x:.12,y:0,z:0},{x:.12,y:-.45,z:0},.14)
];
const get=(list,name)=>list.find(([bone])=>bone===name)?.[1]||0;
test('nearest rig segments assign torso, bent arm and leg weights',()=>{
  const arm=resolveAthleteSkinWeights({x:.4,y:.4,z:0},segments);
  const torso=resolveAthleteSkinWeights({x:0,y:.38,z:0},segments);
  const leg=resolveAthleteSkinWeights({x:.12,y:-.2,z:0},segments);
  assert.ok(get(arm,'upperarm_l')+get(arm,'lowerarm_l')+get(arm,'hand_l')>.75);
  assert.ok(get(torso,'spine_01')+get(torso,'spine_02')>.65);
  assert.ok(get(leg,'thigh_l')+get(leg,'calf_l')>.65);
});
test('skin weights are finite, positive, normalized and limited to four bones',()=>{
  for(let x=-.6;x<=.6;x+=.05)for(let y=-.5;y<=.7;y+=.05){
    const w=resolveAthleteSkinWeights({x,y,z:.03},segments);
    assert.ok(w.length>=1&&w.length<=4);
    assert.ok(w.every(([,value])=>Number.isFinite(value)&&value>0));
    assert.ok(Math.abs(w.reduce((sum,[,value])=>sum+value,0)-1)<1e-9);
  }
});
test('weights blend across the elbow joint',()=>{
  const w=resolveAthleteSkinWeights({x:.5,y:.28,z:0},segments);
  assert.ok(get(w,'upperarm_l')+get(w,'lowerarm_l')>0);
  assert.ok(get(w,'hand_l')>0);
});
test('invalid vertices and bone segments are rejected',()=>{
  assert.throws(()=>resolveAthleteSkinWeights({x:NaN,y:0,z:0},segments),TypeError);
  assert.throws(()=>resolveAthleteSkinWeights({x:0,y:0,z:0},[]),TypeError);
  assert.throws(()=>resolveAthleteSkinWeights({x:0,y:0,z:0},[seg('a','b',{x:0,y:0,z:0},{x:1,y:0,z:0},0)]),TypeError);
});
