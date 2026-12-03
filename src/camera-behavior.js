const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));

/**
 * Full-court 3v3 sideline broadcast camera.
 * It stays outside the right sideline rather than behind a baseline sign/hoop.
 * A small, damped aim bias follows the play without losing the six-player frame.
 */
export function getStableThreeVThreeCameraTargets({
  focusX,focusZ,ballX=focusX,ballZ=focusZ,ballInView=false,aspect=16/9
}) {
  for(const [name,value] of Object.entries({focusX,focusZ,ballX,ballZ,aspect})){
    if(!Number.isFinite(value))throw new TypeError(name+' must be finite');
  }
  if(aspect<=0)throw new TypeError('Camera aspect ratio must be positive');

  const horizontalFov=84*Math.PI/180;
  const safeAspect=clamp(aspect,.85,2.4);
  const fov=2*Math.atan(Math.tan(horizontalFov/2)/safeAspect)*180/Math.PI;
  const aimX=ballInView?ballX:focusX;
  const aimZ=ballInView?ballZ:focusZ;
  return {
    positionX:14.6,
    positionY:8.5,
    positionZ:0,
    lookX:clamp(aimX*.03,-.42,.42),
    lookY:1.28,
    lookZ:clamp(aimZ*.035,-.55,.55),
    fov,
    shakeScale:.004,
    smoothing:1.7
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
