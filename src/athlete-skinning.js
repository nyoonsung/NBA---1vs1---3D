const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));
const smoothstep=(edge0,edge1,value)=>{
  const t=clamp((value-edge0)/Math.max(1e-6,edge1-edge0),0,1);
  return t*t*(3-2*t);
};
function closestPointOnSegment(point,start,end){
  const dx=end[0]-start[0],dy=end[1]-start[1],dz=end[2]-start[2];
  const lengthSquared=dx*dx+dy*dy+dz*dz;
  const t=lengthSquared>1e-10
    ?clamp(((point[0]-start[0])*dx+(point[1]-start[1])*dy+(point[2]-start[2])*dz)/lengthSquared,0,1)
    :0;
  const ex=point[0]-(start[0]+dx*t);
  const ey=point[1]-(start[1]+dy*t);
  const ez=point[2]-(start[2]+dz*t);
  return {t,distanceSquared:ex*ex+ey*ey+ez*ez};
}
const SEGMENTS=[
  {a:'pelvis',b:'spine_01',from:[0,.48,0],to:[0,.56,0],sigma:.115,region:'torso'},
  {a:'spine_01',b:'spine_02',from:[0,.56,0],to:[0,.63,0],sigma:.115,region:'torso'},
  {a:'spine_02',b:'spine_03',from:[0,.63,0],to:[0,.72,0],sigma:.105,region:'torso'},
  {a:'spine_03',b:'neck_01',from:[0,.72,0],to:[0,.84,0],sigma:.075,region:'torso'},
  {a:'neck_01',b:'Head',from:[0,.84,0],to:[0,.985,0],sigma:.06,region:'head'},
  {a:'clavicle_l',b:'upperarm_l',from:[.045,.72,0],to:[.102,.73,0],sigma:.07,region:'arm',side:1},
  {a:'upperarm_l',b:'lowerarm_l',from:[.102,.73,0],to:[.25,.63,0],sigma:.07,region:'arm',side:1},
  {a:'lowerarm_l',b:'hand_l',from:[.25,.63,0],to:[.123,.48,0],sigma:.075,region:'arm',side:1},
  {a:'clavicle_r',b:'upperarm_r',from:[-.045,.72,0],to:[-.102,.73,0],sigma:.07,region:'arm',side:-1},
  {a:'upperarm_r',b:'lowerarm_r',from:[-.102,.73,0],to:[-.25,.63,0],sigma:.07,region:'arm',side:-1},
  {a:'lowerarm_r',b:'hand_r',from:[-.25,.63,0],to:[-.123,.48,0],sigma:.075,region:'arm',side:-1},
  {a:'pelvis',b:'thigh_l',from:[0,.48,0],to:[.078,.44,0],sigma:.085,region:'leg',side:1},
  {a:'thigh_l',b:'calf_l',from:[.078,.44,0],to:[.085,.22,0],sigma:.085,region:'leg',side:1},
  {a:'calf_l',b:'foot_l',from:[.085,.22,0],to:[.085,.05,0],sigma:.065,region:'leg',side:1},
  {a:'pelvis',b:'thigh_r',from:[0,.48,0],to:[-.078,.44,0],sigma:.085,region:'leg',side:-1},
  {a:'thigh_r',b:'calf_r',from:[-.078,.44,0],to:[-.085,.22,0],sigma:.085,region:'leg',side:-1},
  {a:'calf_r',b:'foot_r',from:[-.085,.22,0],to:[-.085,.05,0],sigma:.065,region:'leg',side:-1}
];

/**
 * Build skin weights along the supplied model's bent-arm resting silhouette.
 * The source is one static watertight mesh; these weights attach it to the
 * existing gameplay skeleton without changing the original animation clips.
 */
export function resolveAthleteSkinWeights(position,minY,height){
  if(!position||!Number.isFinite(position.x)||!Number.isFinite(position.y)||
     !Number.isFinite(position.z??0)||!Number.isFinite(minY)||
     !Number.isFinite(height)||height<=0){
    throw new TypeError('Athlete skinning requires finite coordinates and a positive height');
  }
  const point=[position.x/height,(position.y-minY)/height,(position.z??0)/height];
  const absX=Math.abs(point[0]);
  const accumulated=new Map();
  for(const segment of SEGMENTS){
    const {t,distanceSquared}=closestPointOnSegment(point,segment.from,segment.to);
    let influence=Math.exp(-distanceSquared/(2*segment.sigma*segment.sigma));
    if(segment.region==='arm'){
      const sameSide=point[0]*segment.side>=0;
      const armHeight=smoothstep(.40,.49,point[1])*(1-smoothstep(.78,.85,point[1]));
      influence*=armHeight*(sameSide?smoothstep(.045,.13,absX):.025);
    }else if(segment.region==='leg'){
      const sameSide=point[0]*segment.side>=0;
      const legHeight=1-smoothstep(.39,.50,point[1]);
      influence*=legHeight*(sameSide?smoothstep(.025,.095,absX):.025);
    }else if(segment.region==='torso'){
      const outerWaist=point[1]<.57?smoothstep(.055,.14,absX):0;
      const outerChest=absX>.20?.35:1;
      influence*=outerChest*(1-outerWaist*.88);
    }
    if(influence<1e-5)continue;
    accumulated.set(segment.a,(accumulated.get(segment.a)||0)+influence*(1-t));
    accumulated.set(segment.b,(accumulated.get(segment.b)||0)+influence*t);
  }
  const weights=[...accumulated.entries()]
    .filter(([,value])=>Number.isFinite(value)&&value>1e-5)
    .sort((a,b)=>b[1]-a[1])
    .slice(0,4);
  const total=weights.reduce((sum,[,value])=>sum+value,0);
  if(total<=1e-8)return [['pelvis',1]];
  return weights.map(([bone,value])=>[bone,value/total]);
}
