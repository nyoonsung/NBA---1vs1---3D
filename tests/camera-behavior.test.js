import test from 'node:test';
import assert from 'node:assert/strict';
import { getStableThreeVThreeCameraTargets, dampCameraValue } from '../src/camera-behavior.js';

const horizontalFov=(vertical,aspect)=>
  2*Math.atan(Math.tan(vertical*Math.PI/360)*aspect)*180/Math.PI;

test('3v3 camera stays beside the full court instead of behind a baseline sign',()=>{
  const nearEnd=getStableThreeVThreeCameraTargets({focusX:1.2,focusZ:-8});
  const farEnd=getStableThreeVThreeCameraTargets({focusX:-1.2,focusZ:8});
  assert.ok(nearEnd.positionX>13);
  assert.ok(nearEnd.positionY>7);
  assert.ok(Math.abs(nearEnd.positionZ)<.1);
  assert.equal(nearEnd.positionX,farEnd.positionX);
  assert.equal(nearEnd.positionZ,farEnd.positionZ);
  assert.equal(nearEnd.fov,farEnd.fov);
  assert.equal(nearEnd.lookY,farEnd.lookY);
});

test('3v3 camera keeps the full court length inside the wide horizontal frame',()=>{
  const targets=getStableThreeVThreeCameraTargets({focusX:0,focusZ:0,aspect:16/9});
  assert.ok(Math.abs(horizontalFov(targets.fov,16/9)-84)<1e-8);
  const distance=Math.hypot(targets.positionX,targets.positionY-targets.lookY);
  const horizontalCoverage=2*distance*Math.tan(horizontalFov(targets.fov,16/9)*Math.PI/360);
  assert.ok(horizontalCoverage>28.4);
});

test('3v3 camera adapts vertical field of view to narrow and wide viewports',()=>{
  const desktop=getStableThreeVThreeCameraTargets({focusX:0,focusZ:0,aspect:16/9});
  const tablet=getStableThreeVThreeCameraTargets({focusX:0,focusZ:0,aspect:4/3});
  assert.ok(tablet.fov>desktop.fov);
  assert.ok(Math.abs(horizontalFov(tablet.fov,4/3)-84)<1e-8);
});

test('live ball only gently biases the 3v3 aim without pulling away from the full court',()=>{
  const normal=getStableThreeVThreeCameraTargets({focusX:0,focusZ:0});
  const pass=getStableThreeVThreeCameraTargets({focusX:0,focusZ:0,ballX:8,ballZ:12,ballInView:true});
  assert.ok(Math.abs(pass.lookX)<.3);
  assert.ok(Math.abs(pass.lookZ)<.5);
  assert.equal(normal.positionX,pass.positionX);
  assert.equal(normal.positionZ,pass.positionZ);
});

test('3v3 camera framing does not depend on attack direction or facing direction',()=>{
  const left=getStableThreeVThreeCameraTargets({focusX:-5,focusZ:-12});
  const right=getStableThreeVThreeCameraTargets({focusX:5,focusZ:12});
  assert.equal(left.positionX,right.positionX);
  assert.equal(left.positionY,right.positionY);
  assert.equal(left.positionZ,right.positionZ);
  assert.ok(Math.abs(left.lookX-right.lookX)<.4);
  assert.ok(Math.abs(left.lookZ-right.lookZ)<.9);
});

test('3v3 camera damping moves gradually and is frame-rate independent',()=>{
  const oneFrame=dampCameraValue(0,10,1/60,1.8);
  const manyFrames=Array.from({length:60},(_,i)=>i).reduce(v=>dampCameraValue(v,10,1/60,1.8),0);
  assert.ok(oneFrame>0&&oneFrame<.4);
  assert.ok(manyFrames>8&&manyFrames<10);
  assert.equal(dampCameraValue(0,10,0,1.8),0);
});

test('camera damping rejects invalid values and invalid camera aspect ratios',()=>{
  assert.throws(()=>dampCameraValue(0,1,-.1),TypeError);
  assert.throws(()=>dampCameraValue(NaN,1,.016),TypeError);
  assert.throws(()=>getStableThreeVThreeCameraTargets({focusX:0,focusZ:0,aspect:0}),TypeError);
});
