const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

/**
 * Convert agility into acceleration and braking responsiveness.
 * 80 is the neutral baseline; elite 120 agility is 20% more responsive.
 */
export function calculateAgilityMovementProfile(agilityStat=80) {
  if(!Number.isFinite(agilityStat)) {
    throw new TypeError('Agility stat must be a finite number');
  }
  const agility=clamp(agilityStat,40,120);
  const responsivenessScale=clamp(1+(agility-80)*.005,.8,1.2);
  return { agility, responsivenessScale };
}

const SPECIAL_DRIBBLE_DISTANCE_SCALE = 1.05;
const SPECIAL_DRIBBLE_LATERAL_POWER = 1.2;
const SPECIAL_DRIBBLE_DURATION_SCALE = .82;

const DRIBBLE_MOVES = {
  cross:   { side: 1.72, forward: 0.96, duration: 0.58 },
  legs:    { side: -1.26, forward: 1.80, duration: 0.62 },
  behind:  { side: -1.78, forward: 0.90, duration: 0.60 },
  spin:    { side: 0.72, forward: 1.55, duration: 0.76 },
  inout:   { side: 0.64, forward: 1.68, duration: 0.58 },
  reverse: { side: -1.68, forward: -1.15, duration: 0.64 }
};

/**
 * Special-move burst distance is intentionally restrained for tighter ball control.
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
  const sideAmount = move.side * (name === 'cross' ? lateralSign : sideSign) * SPECIAL_DRIBBLE_LATERAL_POWER;
  const forwardAmount = move.forward * 1.04;
  const controlScale = 0.98 + clamp(handle, 0, 120) * 0.0032;
  const burstScale = 1.12 * SPECIAL_DRIBBLE_DISTANCE_SCALE;
  const dx = (sideX * sideAmount + forwardX * forwardAmount) * controlScale * burstScale;
  const dz = (sideZ * sideAmount + forwardZ * forwardAmount) * controlScale * burstScale;
  return { dx, dz, duration: move.duration * SPECIAL_DRIBBLE_DURATION_SCALE, distance: Math.hypot(dx, dz) };
}

/** Convert a player's drive attribute into a readable, balanced first-step burst. */
export function calculateDriveBurstProfile(driveStat) {
  if (!Number.isFinite(driveStat)) {
    throw new TypeError('Drive stat must be a finite number');
  }
  const drive = clamp(driveStat, 35, 120);
  const normalized = (drive - 35) / 85;
  return {
    speedScale: 0.92 + normalized * 0.20,
    duration: 0.25 + normalized * 0.10
  };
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
 * Explosive dribble path: a fast ease-out lunge with a small lateral snap.
 * It preserves a trace of entry momentum and reaches zero speed at the endpoint.
 */
export function evaluateMovementArc(startX,startZ,deltaX,deltaZ,startVX,startVZ,t,duration) {
  const values=[startX,startZ,deltaX,deltaZ,startVX,startVZ,t,duration];
  if(!values.every(Number.isFinite)||duration<=0) {
    throw new TypeError('Movement arc values must be finite and duration positive');
  }
  const p=clamp(t,0,1),remaining=1-p;
  const travel=1-remaining*remaining;
  const travelRate=2*remaining;
  const momentum=p*remaining*remaining;
  const momentumRate=remaining*(1-3*p);
  const distance=Math.hypot(deltaX,deltaZ)||1;
  const snapAmplitude=Math.min(.28,distance*.07);
  const snapWave=Math.sin(Math.PI*p);
  const snap=snapWave*snapWave*snapAmplitude;
  const snapRate=2*Math.PI*snapWave*Math.cos(Math.PI*p)*snapAmplitude;
  const sideX=deltaZ/distance,sideZ=-deltaX/distance;
  const x=startX+deltaX*travel+startVX*duration*momentum+sideX*snap;
  const z=startZ+deltaZ*travel+startVZ*duration*momentum+sideZ*snap;
  const vx=deltaX*travelRate/duration+startVX*momentumRate+sideX*snapRate/duration;
  const vz=deltaZ*travelRate/duration+startVZ*momentumRate+sideZ*snapRate/duration;
  return {x,z,vx,vz};
}


/**
 * Return a small symmetric correction for two players whose body volumes overlap.
 * The normal is deterministic for coincident points so identical positions are safe.
 */
export function calculatePlayerSeparation(a,b,minDistance=.72) {
  const values=[a?.x,a?.z,b?.x,b?.z,minDistance];
  if(!values.every(Number.isFinite)||minDistance<=0) {
    throw new TypeError('Player positions and minimum separation must be finite; distance must be positive');
  }
  const dx=a.x-b.x,dz=a.z-b.z;
  const distance=Math.hypot(dx,dz);
  if(distance>=minDistance) {
    return {
      a:{x:0,z:0},b:{x:0,z:0},
      normal:{x:0,z:0},overlap:0
    };
  }
  const normalX=distance>1e-8?dx/distance:1;
  const normalZ=distance>1e-8?dz/distance:0;
  const overlap=minDistance-distance;
  return {
    a:{x:normalX*overlap*.5,z:normalZ*overlap*.5},
    b:{x:-normalX*overlap*.5,z:-normalZ*overlap*.5},
    normal:{x:normalX,z:normalZ},
    overlap
  };
}


/**
 * Endurance profile for sprint drain, recovery and continuous fatigue.
 * The speed multiplier changes smoothly over the entire stamina range.
 */
export function calculateStaminaProfile(staminaStat=80,currentStamina=100) {
  if(!Number.isFinite(staminaStat)||!Number.isFinite(currentStamina)) {
    throw new TypeError('Stamina stat and current stamina must be finite numbers');
  }
  const endurance=clamp(staminaStat,40,120);
  const stamina=clamp(currentStamina,0,100);
  return {
    sprintDrainPerSecond:21*(80/endurance),
    recoveryPerSecond:10*(endurance/80),
    speedScale:.72+.28*clamp(stamina/35,0,1)
  };
}


/** Advance one player's stamina reservoir and return its current fatigue scale. */
export function advancePlayerStamina(currentStamina,staminaStat,dt,sprinting) {
  if(![currentStamina,staminaStat,dt].every(Number.isFinite)||dt<0||dt>.05||
     typeof sprinting!=='boolean') {
    throw new TypeError('Stamina, endurance, frame time and sprint state must be valid');
  }
  const current=clamp(currentStamina,0,100);
  const profile=calculateStaminaProfile(staminaStat,current);
  const next=clamp(
    current+(sprinting?-profile.sprintDrainPerSecond:profile.recoveryPerSecond)*dt,
    0,100
  );
  return {
    stamina:next,
    speedScale:calculateStaminaProfile(staminaStat,next).speedScale,
    sprintDrainPerSecond:profile.sprintDrainPerSecond,
    recoveryPerSecond:profile.recoveryPerSecond
  };
}
