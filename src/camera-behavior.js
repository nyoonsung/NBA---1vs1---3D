const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));

/**
 * Stable full-court camera targets for 3v3.
 * The view is locked to one side of the court and never depends on player yaw,
 * attack direction, dribble phase, or shot phase.
 */
export function getStableThreeVThreeCameraTargets({
  focusX,focusZ,ballX=focusX,ballZ=focusZ,ballInView=false
}) {
  for(const [name,value] of Object.entries({focusX,focusZ,ballX,ballZ})){
    if(!Number.isFinite(value))throw new TypeError(name+' must be finite');
  }
  const viewedX=ballInView?focusX+(ballX-focusX)*.18:focusX;
  const viewedZ=ballInView?focusZ+(ballZ-focusZ)*.18:focusZ;
  const centerX=clamp(viewedX*.82,-5.2,5.2);
  const centerZ=clamp(viewedZ*.82,-9.2,9.2);
  return {
    positionX:centerX*.30,
    positionY:6.55,
    positionZ:centerZ+15.2,
    lookX:centerX*.16,
    lookY:1.34,
    lookZ:centerZ,
    fov:45,
    shakeScale:.025,
    smoothing:1.8
  };
}

/** Frame-rate independent damping with a bounded delta to avoid camera jumps. */
export function dampCameraValue(current,target,dt,rate=1.8) {
  if(!Number.isFinite(current)||!Number.isFinite(target)||!Number.isFinite(dt)||!Number.isFinite(rate)||dt<0||rate<0){
    throw new TypeError('Camera damping inputs must be finite and non-negative');
  }
  const alpha=1-Math.exp(-Math.min(dt,.05)*rate);
  return current+(target-current)*alpha;
}
