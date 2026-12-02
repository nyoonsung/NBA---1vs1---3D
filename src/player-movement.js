const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

const SPECIAL_DRIBBLE_DISTANCE_SCALE = 2.0;

const DRIBBLE_MOVES = {
  cross:   { side: 1.72, forward: 0.96, duration: 0.58 },
  legs:    { side: -1.26, forward: 1.80, duration: 0.62 },
  behind:  { side: -1.78, forward: 0.90, duration: 0.60 },
  spin:    { side: 0.72, forward: 1.55, duration: 0.76 },
  inout:   { side: 0.64, forward: 1.68, duration: 0.58 },
  reverse: { side: -1.68, forward: -1.15, duration: 0.64 }
};

/**
 * Court-space burst distances are deliberately large enough to read clearly
 * from the broadcast camera. The game still clamps each player to court limits.
 */
export function calculateSpecialDribbleMove(name, hand, direction, yaw, handle) {
  const move = DRIBBLE_MOVES[name];
  if (!move) throw new RangeError('Unknown special dribble: ' + name);
  if (![hand, direction, yaw, handle].every(Number.isFinite)) {
    throw new TypeError('Dribble hand, direction, yaw and handle must be finite');
  }
  const sideSign = hand < 0 ? -1 : 1;
  const lateralSign = direction === 0 ? sideSign : Math.sign(direction);
  const sideX = Math.cos(yaw);
  const sideZ = -Math.sin(yaw);
  const forwardX = -Math.sin(yaw);
  const forwardZ = -Math.cos(yaw);
  const sideAmount = move.side * (name === 'cross' ? lateralSign : sideSign);
  const controlScale = 0.98 + clamp(handle, 0, 120) * 0.0032;
  const burstScale = 1.12 * SPECIAL_DRIBBLE_DISTANCE_SCALE;
  const dx = (sideX * sideAmount + forwardX * move.forward) * controlScale * burstScale;
  const dz = (sideZ * sideAmount + forwardZ * move.forward) * controlScale * burstScale;
  return { dx, dz, duration: move.duration, distance: Math.hypot(dx, dz) };
}


/** Resolve WASD, arrows and the mobile stick into one clamped movement vector. */
export function resolvePlayerMovementInput(keys, mobileMove = {}) {
  if (!keys || typeof keys.has !== 'function') {
    throw new TypeError('Movement keys must provide a Set-like has() method');
  }
  const pressed = (code) => keys.has(code);
  const shiftHeld = pressed('ShiftLeft') || pressed('ShiftRight');
  let x = 0;
  let z = 0;
  if (pressed('KeyA') || (!shiftHeld && pressed('ArrowLeft'))) x -= 1;
  if (pressed('KeyD') || (!shiftHeld && pressed('ArrowRight'))) x += 1;
  if (pressed('KeyW') || (!shiftHeld && pressed('ArrowUp'))) z -= 1;
  if (pressed('KeyS') || (!shiftHeld && pressed('ArrowDown'))) z += 1;
  x += Number.isFinite(mobileMove.x) ? clamp(mobileMove.x, -1, 1) : 0;
  z += Number.isFinite(mobileMove.y) ? clamp(mobileMove.y, -1, 1) : 0;
  const magnitude = Math.hypot(x, z);
  if (magnitude > 1) { x /= magnitude; z /= magnitude; }
  return { x, z, magnitude: Math.min(1, magnitude) };
}

/**
 * Move a planar velocity toward its target with bounded acceleration and braking.
 * Reversals and stops use the braking rate so direction changes remain readable.
 */
export function advanceMovementVelocity(currentX,currentZ,targetX,targetZ,dt,
  acceleration=22,deceleration=29) {
  const values=[currentX,currentZ,targetX,targetZ,dt,acceleration,deceleration];
  if(!values.every(Number.isFinite)||acceleration<=0||deceleration<=0) {
    throw new TypeError('Movement velocity values and rates must be finite and rates positive');
  }
  const step=clamp(dt,0,.05);
  const dx=targetX-currentX,dz=targetZ-currentZ;
  const difference=Math.hypot(dx,dz);
  if(difference<1e-9||step===0)return {x:currentX,z:currentZ};
  const currentSpeed=Math.hypot(currentX,currentZ);
  const targetSpeed=Math.hypot(targetX,targetZ);
  const reversing=currentSpeed>.05&&targetSpeed>.05&&(currentX*targetX+currentZ*targetZ)<0;
  const braking=targetSpeed<currentSpeed-1e-4||reversing;
  const maxChange=(braking?deceleration:acceleration)*step;
  if(difference<=maxChange)return {x:targetX,z:targetZ};
  const scale=maxChange/difference;
  return {x:currentX+dx*scale,z:currentZ+dz*scale};
}

/**
 * A cubic Hermite path that begins with the player's current velocity and
 * eases to a full stop at the end of a dribble burst.
 */
export function evaluateMovementArc(startX,startZ,deltaX,deltaZ,startVX,startVZ,t,duration) {
  const values=[startX,startZ,deltaX,deltaZ,startVX,startVZ,t,duration];
  if(!values.every(Number.isFinite)||duration<=0) {
    throw new TypeError('Movement arc values must be finite and duration positive');
  }
  const p=clamp(t,0,1),p2=p*p,p3=p2*p;
  const h00=2*p3-3*p2+1;
  const h10=p3-2*p2+p;
  const h01=-2*p3+3*p2;
  const h11=p3-p2;
  const x=startX*h00+(startVX*duration)*h10+(startX+deltaX)*h01;
  const z=startZ*h00+(startVZ*duration)*h10+(startZ+deltaZ)*h01;
  const dh00=6*p2-6*p;
  const dh10=3*p2-4*p+1;
  const dh01=-6*p2+6*p;
  const dh11=3*p2-2*p;
  const vx=(startX*dh00+(startVX*duration)*dh10+(startX+deltaX)*dh01)/duration;
  const vz=(startZ*dh00+(startVZ*duration)*dh10+(startZ+deltaZ)*dh01)/duration;
  return {x,z,vx,vz};
}
