const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
export function getStableThreeVThreeCameraTargets({focusX,focusZ,ballX=focusX,ballZ=focusZ,ballInView=false}){
  for(const [name,value] of Object.entries({focusX,focusZ,ballX,ballZ}))if(!Number.isFinite(value))throw new TypeError(name+' must be finite');
  const actionZ=ballInView?focusZ+(ballZ-focusZ)*.24:focusZ;
  const centerZ=clamp(actionZ*.76,-7,7);
  return {positionX:16,positionY:8.5,positionZ:centerZ,lookX:0,lookY:1.25,lookZ:centerZ,fov:50,shakeScale:.012,smoothing:1.45};
}
export function dampCameraValue(current,target,dt,rate=1.8){
  if(!Number.isFinite(current)||!Number.isFinite(target)||!Number.isFinite(dt)||!Number.isFinite(rate)||dt<0||rate<0)
    throw new TypeError('Camera damping inputs must be finite and non-negative');
  const alpha=1-Math.exp(-Math.min(dt,.05)*rate);
  return current+(target-current)*alpha;
}
