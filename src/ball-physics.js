export const BALL_PHYSICS = Object.freeze({
  ballRadius: 0.12, rimRadius: 0.2286, rimTubeRadius: 0.018,
  gravity: 9.81, fixedStep: 1 / 120, airDrag: 0.012,
  floorRestitution: 0.58, secondaryFloorRestitution: 0.38,
  rimRestitution: 0.72, boardRestitution: 0.68,
  boardFrontZ: -6.575, boardHalfWidth: 0.925, boardBottom: 2.96, boardTop: 4.04,
  courtHalfWidth: 7.55, courtHalfLength: 7.1,
});
const finiteVector=(value,label)=>{
  if(!value||!Number.isFinite(value.x)||!Number.isFinite(value.y)||!Number.isFinite(value.z))
    throw new TypeError(label+' must be a finite {x, y, z} vector');
  return {x:value.x,y:value.y,z:value.z};
};
export function calculatePassFlight(start,target){
  const a=finiteVector(start,'pass start'),b=finiteVector(target,'pass target');
  const distance=Math.hypot(b.x-a.x,b.y-a.y,b.z-a.z);
  return {duration:Math.max(.36,Math.min(.72,.28+distance*.055)),arcHeight:Math.max(.48,Math.min(.9,.42+distance*.055))};
}
export function interpolatePassPosition(start,target,progress,arcHeight){
  const a=finiteVector(start,'pass start'),b=finiteVector(target,'pass target');
  if(!Number.isFinite(progress)||!Number.isFinite(arcHeight)||arcHeight<0)throw new RangeError('pass progress and arc height must be finite and non-negative');
  const t=Math.max(0,Math.min(1,progress));
  // Quintic easing starts and ends at rest for a clean hand-to-hand catch.
  const eased=t*t*t*(t*(t*6-15)+10);
  return {x:a.x+(b.x-a.x)*eased,y:a.y+(b.y-a.y)*eased+Math.sin(eased*Math.PI)*arcHeight,z:a.z+(b.z-a.z)*eased};
}
export function solveBallisticVelocity(start,target,flightTime,gravity=BALL_PHYSICS.gravity,airDrag=BALL_PHYSICS.airDrag){
  const a=finiteVector(start,'start'),b=finiteVector(target,'target');
  if(!Number.isFinite(flightTime)||flightTime<=0)throw new RangeError('flightTime must be positive and finite');
  if(!Number.isFinite(gravity)||gravity<0)throw new RangeError('gravity must be finite and non-negative');
  if(!Number.isFinite(airDrag)||airDrag<0)throw new RangeError('airDrag must be finite and non-negative');
  const t=Math.max(.12,flightTime);
  if(airDrag<1e-8)return {x:(b.x-a.x)/t,y:(b.y-a.y+.5*gravity*t*t)/t,z:(b.z-a.z)/t};
  const factor=airDrag/(1-Math.exp(-airDrag*t));
  return {
    x:(b.x-a.x)*factor,
    y:(b.y-a.y+gravity*t/airDrag)*factor-gravity/airDrag,
    z:(b.z-a.z)*factor
  };
}
/** The production solver and Node regression tests share this exact substep. */
export function stepBallPhysics(input,dt,options=BALL_PHYSICS){
  if(!Number.isFinite(dt)||dt<=0||dt>.05)throw new RangeError('dt must be > 0 and <= 0.05 seconds');
  const p=finiteVector(input?.position,'position'),v=finiteVector(input?.velocity,'velocity');
  const w=finiteVector(input?.angularVelocity??{x:0,y:0,z:0},'angularVelocity');
  const rim=finiteVector(input?.rim??{x:0,y:3.05,z:-6.35},'rim');
  const br=options.ballRadius??BALL_PHYSICS.ballRadius;
  const rr=options.rimRadius??BALL_PHYSICS.rimRadius;
  const rt=options.rimTubeRadius??BALL_PHYSICS.rimTubeRadius;
  const gravity=options.gravity??BALL_PHYSICS.gravity;
  const dragAmount=options.airDrag??BALL_PHYSICS.airDrag;
  const events={backboard:false,rim:false,floor:false,scored:false,outOfBounds:false};
  const previous={...p};
  let state=input.state??'flight',goalCrossed=Boolean(input.goalCrossed);
  let floorBounces=Math.max(0,Math.floor(input.floorBounces||0));

  // Trapezoidal position integration avoids the downward bias of semi-implicit Euler.
  const before={...v};
  v.y-=gravity*dt;
  const drag=Math.exp(-dragAmount*dt);
  v.x*=drag;v.y*=drag;v.z*=drag;
  p.x+=(before.x+v.x)*.5*dt;
  p.y+=(before.y+v.y)*.5*dt;
  p.z+=(before.z+v.z)*.5*dt;

  // Swept backboard front-face collision. Direction +1 mirrors the far basket.
  const boardZ=options.boardFrontZ??BALL_PHYSICS.boardFrontZ;
  const boardDirection=Math.sign(options.boardDirection??-1)||-1;
  const boardW=options.boardHalfWidth??BALL_PHYSICS.boardHalfWidth;
  const boardB=options.boardBottom??BALL_PHYSICS.boardBottom;
  const boardT=options.boardTop??BALL_PHYSICS.boardTop;
  const crossedBoard=previous.z*boardDirection<boardZ*boardDirection&&
    p.z*boardDirection>=boardZ*boardDirection&&v.z*boardDirection>0;
  if((state==='flight'||state==='loose')&&crossedBoard){
    const planeT=(boardZ-previous.z)/(p.z-previous.z);
    const impactX=previous.x+(p.x-previous.x)*planeT;
    const impactY=previous.y+(p.y-previous.y)*planeT;
    if(Math.abs(impactX)<=boardW+br&&impactY>=boardB-br&&impactY<=boardT+br){
      p.z=boardZ-boardDirection*(br+.001);
      p.x=impactX;
      p.y=impactY;
      const impactOffset=Math.max(-1,Math.min(1,impactX/boardW));
      v.z=-boardDirection*Math.abs(v.z)*(options.boardRestitution??BALL_PHYSICS.boardRestitution);
      v.x+=impactOffset*.24;
      v.y*=.96;
      w.x+=impactOffset*1.8;
      events.backboard=true;
    }
  }

  // Interpolate the exact downward crossing point at the rim plane.
  if(state==='flight'&&previous.y>rim.y&&p.y<=rim.y&&v.y<0){
    const t=(previous.y-rim.y)/(previous.y-p.y);
    const cx=previous.x+(p.x-previous.x)*t,cz=previous.z+(p.z-previous.z)*t;
    const clear=rr-rt-br-.004;
    if(clear>0&&Math.hypot(cx-rim.x,cz-rim.z)<clear)goalCrossed=true;
  }

  // Swept ball-vs-torus collision. Path sampling catches fast rim impacts between substeps.
  const contact=br+rt;
  const distanceToRim=(point)=>{
    const radialDistance=Math.hypot(point.x-rim.x,point.z-rim.z);
    return Math.hypot(radialDistance-rr,point.y-rim.y);
  };
  let collisionT=null;
  const rimReach=rr+contact;
  // Cheap swept AABB rejection avoids rim-distance sampling on ordinary ball-flight steps.
  const sweptNearRim=
    Math.min(previous.x,p.x)<=rim.x+rimReach&&Math.max(previous.x,p.x)>=rim.x-rimReach&&
    Math.min(previous.y,p.y)<=rim.y+contact&&Math.max(previous.y,p.y)>=rim.y-contact&&
    Math.min(previous.z,p.z)<=rim.z+rimReach&&Math.max(previous.z,p.z)>=rim.z-rimReach;
  if(sweptNearRim){
    let previousT=0;
    if(distanceToRim(previous)<=contact)collisionT=0;
    else{
      const pathLength=Math.hypot(p.x-previous.x,p.y-previous.y,p.z-previous.z);
      const samples=Math.max(16,Math.min(256,Math.ceil(pathLength/Math.max(.008,contact*.2))));
      for(let sample=1;sample<=samples;sample++){
        const t=sample/samples;
        const point={x:previous.x+(p.x-previous.x)*t,y:previous.y+(p.y-previous.y)*t,z:previous.z+(p.z-previous.z)*t};
        if(distanceToRim(point)<=contact){
          let low=previousT,high=t;
          for(let iteration=0;iteration<14;iteration++){
            const middle=(low+high)*.5;
            const midpoint={x:previous.x+(p.x-previous.x)*middle,y:previous.y+(p.y-previous.y)*middle,z:previous.z+(p.z-previous.z)*middle};
            if(distanceToRim(midpoint)<=contact)high=middle;else low=middle;
          }
          collisionT=high;break;
        }
        previousT=t;
      }
    }
  }
  if(collisionT!==null){
    const contactPoint={x:previous.x+(p.x-previous.x)*collisionT,y:previous.y+(p.y-previous.y)*collisionT,z:previous.z+(p.z-previous.z)*collisionT};
    const dx=contactPoint.x-rim.x,dz=contactPoint.z-rim.z,radial=Math.hypot(dx,dz);
    if(radial>1e-7){
      const rx=dx/radial,rz=dz/radial,radialOffset=radial-rr,verticalOffset=contactPoint.y-rim.y;
      const distance=Math.hypot(radialOffset,verticalOffset);
      let nx,ny,nz;
      if(distance>1e-7){const nr=radialOffset/distance;nx=rx*nr;ny=verticalOffset/distance;nz=rz*nr;}
      else{nx=rx;ny=0;nz=rz;}
      p.x=rim.x+rx*rr+nx*(contact+.001);
      p.y=rim.y+ny*(contact+.001);
      p.z=rim.z+rz*rr+nz*(contact+.001);
      const vn=v.x*nx+v.y*ny+v.z*nz;
      if(vn<0){
        const impulse=(1+(options.rimRestitution??BALL_PHYSICS.rimRestitution))*vn;
        v.x-=impulse*nx;v.y-=impulse*ny;v.z-=impulse*nz;
        const after=v.x*nx+v.y*ny+v.z*nz;
        const tx=v.x-after*nx,ty=v.y-after*ny,tz=v.z-after*nz;
        v.x=after*nx+tx*.985;v.y=after*ny+ty*.985;v.z=after*nz+tz*.985;
        w.x+=-nz*.8;w.y+=nx*.28;w.z+=nx*.8;
      }
      events.rim=true;
    }
  }

  // First floor bounce, lower secondary bounces, then rolling friction.
  if(p.y<br){
    p.y=br;events.floor=true;
    if(v.y<-.35){
      const restitution=floorBounces===0?(options.floorRestitution??BALL_PHYSICS.floorRestitution):
        (options.secondaryFloorRestitution??BALL_PHYSICS.secondaryFloorRestitution);
      v.y=-v.y*restitution;v.x*=.82;v.z*=.82;
      w.x*=.76;w.y*=.76;w.z*=.76;
      floorBounces++;if(Math.abs(v.y)<.9)v.y=0;
    }else{
      v.y=0;const damping=Math.exp(-2.8*dt);
      v.x*=damping;v.z*=damping;
      const spinDamping=Math.exp(-1.8*dt);
      w.x*=spinDamping;w.y*=spinDamping;w.z*=spinDamping;
    }
    if(Math.hypot(v.x,v.z)<.09&&Math.abs(v.y)<.05){
      v.x=0;v.y=0;v.z=0;w.x*=.2;w.y*=.2;w.z*=.2;
    }
    if(state==='flight'){state='loose';goalCrossed=false;}
  }

  if(state==='flight'&&goalCrossed&&p.y<rim.y-br*1.15)events.scored=true;

  // Clamp out-of-play motion once and reflect it inward, avoiding repeated damping.
  const halfW=options.courtHalfWidth??BALL_PHYSICS.courtHalfWidth;
  const halfL=options.courtHalfLength??BALL_PHYSICS.courtHalfLength;
  let crossed=false;
  if(p.x< -halfW){p.x= -halfW;if(v.x<0)v.x= -v.x*.38;crossed=true;}
  else if(p.x>halfW){p.x=halfW;if(v.x>0)v.x= -v.x*.38;crossed=true;}
  if(p.z< -halfL){p.z= -halfL;if(v.z<0)v.z= -v.z*.38;crossed=true;}
  else if(p.z>halfL){p.z=halfL;if(v.z>0)v.z= -v.z*.38;crossed=true;}
  if(crossed){events.outOfBounds=true;if(state==='flight')state='loose';goalCrossed=false;}
  return {position:p,velocity:v,angularVelocity:w,state,goalCrossed,floorBounces,rim,events};
}

export function getOutOfBoundsRestartTeam(lastTouchTeam){
  if(lastTouchTeam==='user')return 'cpu';
  if(lastTouchTeam==='cpu')return 'user';
  throw new TypeError("lastTouchTeam must be 'user' or 'cpu'");
}

export function isTwoPointShot(position,arcCenterZ=-5.7,arcRadius=6.55){
  if(!position||!Number.isFinite(position.x)||!Number.isFinite(position.z)||
    !Number.isFinite(arcCenterZ)||!Number.isFinite(arcRadius)||arcRadius<=0)
    throw new TypeError('A finite player position and positive arc radius are required');
  return Math.hypot(position.x,position.z-arcCenterZ)>arcRadius;
}

/** Advance one rendered frame with the same fixed substeps used by the production game. */
export function advanceBallFrame(input,deltaTime,options=BALL_PHYSICS){
  if(!Number.isFinite(deltaTime)||deltaTime<=0||deltaTime>.05)
    throw new RangeError('deltaTime must be > 0 and <= 0.05 seconds');
  let remaining=deltaTime,current=input,looseDelta=0;
  const events={backboard:false,rim:false,floor:false,scored:false,outOfBounds:false};
  while(remaining>1e-8){
    const step=Math.min(options.fixedStep??BALL_PHYSICS.fixedStep,remaining);
    current=stepBallPhysics(current,step,options);
    if(current.state==='loose')looseDelta+=step;
    for(const key of Object.keys(events))events[key] ||= current.events[key];
    remaining-=step;
    if(events.scored||events.outOfBounds)break;
  }
  return {...current,events,looseDelta};
}

