const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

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
  const dx = (sideX * sideAmount + forwardX * move.forward) * controlScale;
  const dz = (sideZ * sideAmount + forwardZ * move.forward) * controlScale;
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
