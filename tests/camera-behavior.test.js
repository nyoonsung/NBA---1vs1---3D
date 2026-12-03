import test from 'node:test';
import assert from 'node:assert/strict';
import { getStableThreeVThreeCameraTargets, dampCameraValue } from '../src/camera-behavior.js';

test('3v3 camera stays on one side of the court during both attack directions',()=>{
  const nearEnd=getStableThreeVThreeCameraTargets({focusX:1.2,focusZ:-8});
  const farEnd=getStableThreeVThreeCameraTargets({focusX:-1.2,focusZ:8});
  assert.ok(Math.abs((nearEnd.positionZ-nearEnd.lookZ)-15.2)<1e-9);
  assert.ok(Math.abs((farEnd.positionZ-farEnd.lookZ)-15.2)<1e-9);
  assert.equal(nearEnd.fov,farEnd.fov);
  assert.equal(nearEnd.positionY,farEnd.positionY);
});

test('3v3 camera framing does not change for shot, dribble, or facing animation states',()=>{
  const normal=getStableThreeVThreeCameraTargets({focusX:2,focusZ:4});
  const airborne=getStableThreeVThreeCameraTargets({focusX:2,focusZ:4,ballX:5,ballZ:10,ballInView:true});
  assert.equal(normal.fov,45);
  assert.equal(airborne.fov,45);
  assert.equal(normal.smoothing,1.8);
  assert.equal(normal.shakeScale,.025);
  assert.ok(Math.abs((normal.positionZ-normal.lookZ)-15.2)<1e-9);
});

test('live ball only gently biases the 3v3 framing instead of pulling the camera across court',()=>{
  const handler={focusX:0,focusZ:0};
  const pass=getStableThreeVThreeCameraTargets({...handler,ballX:10,ballZ:12,ballInView:true});
  assert.ok(Math.abs(pass.positionX)<.5);
  assert.ok(Math.abs(pass.positionZ-15.2)<2);
});

test('3v3 camera damping moves gradually and is frame-rate independent',()=>{
  const oneFrame=dampCameraValue(0,10,1/60,1.8);
  const manyFrames=Array.from({length:60},(_,i)=>i).reduce(v=>dampCameraValue(v,10,1/60,1.8),0);
  assert.ok(oneFrame>0&&oneFrame<.4);
  assert.ok(manyFrames>8&&manyFrames<10);
  assert.equal(dampCameraValue(0,10,0,1.8),0);
});

test('camera damping rejects invalid values',()=>{
  assert.throws(()=>dampCameraValue(0,1,-.1),TypeError);
  assert.throws(()=>dampCameraValue(NaN,1,.016),TypeError);
});
