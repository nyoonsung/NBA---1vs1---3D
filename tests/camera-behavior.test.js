import test from 'node:test';
import assert from 'node:assert/strict';
import {getStableThreeVThreeCameraTargets,dampCameraValue} from '../src/camera-behavior.js';
test('3v3 camera sits on a close sideline instead of behind either basket',()=>{
  const a=getStableThreeVThreeCameraTargets({focusX:1,focusZ:-8}),b=getStableThreeVThreeCameraTargets({focusX:-1,focusZ:8});
  assert.equal(a.positionX,16);assert.equal(b.positionX,16);
  assert.ok(a.positionY>8&&b.positionY>8);
  assert.equal(a.fov,50);assert.equal(b.fov,50);
  assert.ok(Math.abs(a.positionZ-a.lookZ)<1e-9&&Math.abs(b.positionZ-b.lookZ)<1e-9);
});
test('possession and flight keep the sideline and lens stable',()=>{
  const a=getStableThreeVThreeCameraTargets({focusX:2,focusZ:4});
  const b=getStableThreeVThreeCameraTargets({focusX:2,focusZ:4,ballX:5,ballZ:10,ballInView:true});
  assert.equal(a.positionX,b.positionX);assert.equal(a.positionY,b.positionY);assert.equal(a.fov,b.fov);
  assert.equal(a.smoothing,1.45);assert.equal(a.shakeScale,.012);
});
test('ball motion only moves framing gradually down the court',()=>{
  const p=getStableThreeVThreeCameraTargets({focusX:0,focusZ:0,ballX:10,ballZ:12,ballInView:true});
  assert.equal(p.positionX,16);assert.ok(Math.abs(p.positionZ)<3);assert.equal(p.positionZ,p.lookZ);
});
test('camera damping stays smooth and frame-rate independent',()=>{
  const one=dampCameraValue(0,10,1/60,1.8),many=Array.from({length:60},()=>0).reduce(v=>dampCameraValue(v,10,1/60,1.8),0);
  assert.ok(one>0&&one<.4);assert.ok(many>8&&many<10);assert.equal(dampCameraValue(0,10,0,1.8),0);
});
test('invalid damping values are rejected',()=>{
  assert.throws(()=>dampCameraValue(0,1,-.1),TypeError);assert.throws(()=>dampCameraValue(NaN,1,.016),TypeError);
});
