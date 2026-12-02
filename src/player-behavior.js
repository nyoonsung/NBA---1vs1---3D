const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const smooth=(t)=>{const x=clamp(t,0,1);return x*x*(3-2*x);};

const SHOT_ARCHETYPES={
  quick:{style:'quick-release',setArm:12,armLift:94,elbowStart:34,elbowEnd:61,wristSnap:42,guideStart:34,guideEnd:8,guideElbow:30,torsoLean:-3,followLean:-2,kneeDip:15,baseWidth:7,duration:.88,recovery:8},
  catchShoot:{style:'catch-and-shoot',setArm:18,armLift:102,elbowStart:42,elbowEnd:58,wristSnap:32,guideStart:42,guideEnd:14,guideElbow:34,torsoLean:-1,followLean:-1,kneeDip:12,baseWidth:5,duration:.96,recovery:5},
  highArc:{style:'high-arc',setArm:16,armLift:112,elbowStart:38,elbowEnd:67,wristSnap:39,guideStart:39,guideEnd:12,guideElbow:31,torsoLean:-5,followLean:-2,kneeDip:17,baseWidth:6,duration:1.02,recovery:7},
  fluid:{style:'fluid-one-motion',setArm:14,armLift:98,elbowStart:35,elbowEnd:60,wristSnap:34,guideStart:32,guideEnd:10,guideElbow:28,torsoLean:-4,followLean:-1,kneeDip:13,baseWidth:8,duration:.94,recovery:5},
  stepback:{style:'stepback-fade',setArm:20,armLift:103,elbowStart:45,elbowEnd:66,wristSnap:36,guideStart:43,guideEnd:18,guideElbow:32,torsoLean:-12,followLean:-8,kneeDip:19,baseWidth:14,duration:1.04,recovery:4},
  setShot:{style:'balanced-set-shot',setArm:21,armLift:91,elbowStart:40,elbowEnd:55,wristSnap:27,guideStart:35,guideEnd:10,guideElbow:30,torsoLean:-1,followLean:0,kneeDip:9,baseWidth:9,duration:1.02,recovery:4},
  power:{style:'power-jumper',setArm:18,armLift:100,elbowStart:48,elbowEnd:62,wristSnap:30,guideStart:39,guideEnd:12,guideElbow:36,torsoLean:-8,followLean:-5,kneeDip:25,baseWidth:15,duration:1.02,recovery:7},
  powerPush:{style:'power-push',setArm:24,armLift:86,elbowStart:43,elbowEnd:53,wristSnap:23,guideStart:31,guideEnd:5,guideElbow:26,torsoLean:-7,followLean:-5,kneeDip:21,baseWidth:17,duration:1.08,recovery:5},
  ultraHigh:{style:'ultra-high-release',setArm:19,armLift:123,elbowStart:45,elbowEnd:72,wristSnap:38,guideStart:43,guideEnd:12,guideElbow:35,torsoLean:-9,followLean:-4,kneeDip:15,baseWidth:8,duration:1.06,recovery:6},
  bigSet:{style:'big-man-set',setArm:26,armLift:94,elbowStart:49,elbowEnd:59,wristSnap:22,guideStart:38,guideEnd:7,guideElbow:28,torsoLean:-3,followLean:-2,kneeDip:11,baseWidth:17,duration:1.12,recovery:4},
  hook:{style:'soft-hook',setArm:23,armLift:116,elbowStart:61,elbowEnd:84,wristSnap:18,guideStart:15,guideEnd:4,guideElbow:18,torsoLean:-10,followLean:-6,kneeDip:18,baseWidth:18,duration:1.16,recovery:5},
  pushBig:{style:'two-hand-push',setArm:27,armLift:89,elbowStart:57,elbowEnd:62,wristSnap:15,guideStart:43,guideEnd:16,guideElbow:31,torsoLean:-5,followLean:-2,kneeDip:10,baseWidth:19,duration:1.14,recovery:3}
};

const PLAYER_SHOT_STYLES={
  'Stephen Curry':'quick','Shai Gilgeous-Alexander':'highArc','Luka Dončić':'stepback',
  'Kyrie Irving':'fluid','James Harden':'stepback','Chris Paul':'setShot',
  'Derrick Rose':'power','Russell Westbrook':'power','Jamal Murray':'fluid',
  'Lonzo Ball':'setShot','Dwyane Wade':'power','Manu Ginóbili':'fluid',
  'Klay Thompson':'catchShoot','Devin Booker':'highArc','Anthony Edwards':'power',
  'Zach LaVine':'highArc','DeMar DeRozan':'setShot','Ray Allen':'quick',
  'Dennis Schröder':'quick','Seth Curry':'quick','Jordan Clarkson':'fluid',
  'LeBron James':'power','Kevin Durant':'ultraHigh','Kawhi Leonard':'setShot',
  'Jayson Tatum':'highArc','Paul George':'highArc','Jaylen Brown':'power',
  'Jimmy Butler':'setShot','Paul Pierce':'stepback','Andrew Wiggins':'highArc',
  'Mikal Bridges':'catchShoot','Dillon Brooks':'setShot','Gordon Hayward':'fluid',
  'Giannis Antetokounmpo':'powerPush','Karl Malone':'bigSet','Dirk Nowitzki':'ultraHigh',
  'Jaren Jackson Jr.':'highArc','Zion Williamson':'powerPush','Blake Griffin':'power',
  'Dennis Rodman':'pushBig','Lauri Markkanen':'highArc','Draymond Green':'bigSet',
  'Kyle Anderson':'pushBig','Jonathan Kuminga':'power','Victor Wembanyama':'ultraHigh',
  'Nikola Jokić':'bigSet','Joel Embiid':'highArc','Anthony Davis':'highArc',
  'Hakeem Olajuwon':'hook','Pau Gasol':'bigSet','Bam Adebayo':'power',
  'Ben Wallace':'pushBig','Clint Capela':'pushBig','Jusuf Nurkić':'bigSet',
  'Steven Adams':'pushBig'
};

const PLAYER_MOTION_STYLES={
  'Stephen Curry':'shifty','Shai Gilgeous-Alexander':'glide','Luka Dončić':'power-glide',
  'Kyrie Irving':'shifty','James Harden':'power-glide','Chris Paul':'compact',
  'Derrick Rose':'explosive','Russell Westbrook':'explosive','Jamal Murray':'glide',
  'Lonzo Ball':'long-stride','Dwyane Wade':'explosive','Manu Ginóbili':'glide',
  'Klay Thompson':'upright','Devin Booker':'smooth','Anthony Edwards':'explosive',
  'Zach LaVine':'long-stride','DeMar DeRozan':'smooth','Ray Allen':'upright',
  'Dennis Schröder':'shifty','Seth Curry':'shifty','Jordan Clarkson':'glide',
  'LeBron James':'power','Kevin Durant':'long-stride','Kawhi Leonard':'power-glide',
  'Jayson Tatum':'smooth','Paul George':'long-stride','Jaylen Brown':'explosive',
  'Jimmy Butler':'power','Paul Pierce':'power-glide','Andrew Wiggins':'long-stride',
  'Mikal Bridges':'long-stride','Dillon Brooks':'power','Gordon Hayward':'smooth',
  'Giannis Antetokounmpo':'power','Karl Malone':'power','Dirk Nowitzki':'long-stride',
  'Jaren Jackson Jr.':'long-stride','Zion Williamson':'power','Blake Griffin':'power',
  'Dennis Rodman':'relentless','Lauri Markkanen':'long-stride','Draymond Green':'power',
  'Kyle Anderson':'slow-glide','Jonathan Kuminga':'explosive','Victor Wembanyama':'long-stride',
  'Nikola Jokić':'heavy','Joel Embiid':'power','Anthony Davis':'long-stride',
  'Hakeem Olajuwon':'glide','Pau Gasol':'heavy','Bam Adebayo':'power',
  'Ben Wallace':'power','Clint Capela':'long-stride','Jusuf Nurkić':'heavy',
  'Steven Adams':'heavy'
};

const MOTION_ARCHETYPES={
  shifty:{cadence:11.9,stride:29,armSwing:25,hipTwist:7,torsoLean:5,bounce:.036},
  glide:{cadence:10.8,stride:26,armSwing:20,hipTwist:5,torsoLean:3,bounce:.028},
  'power-glide':{cadence:10.2,stride:29,armSwing:22,hipTwist:4,torsoLean:7,bounce:.031},
  compact:{cadence:10.9,stride:24,armSwing:18,hipTwist:4,torsoLean:2,bounce:.025},
  explosive:{cadence:12.7,stride:36,armSwing:31,hipTwist:8,torsoLean:10,bounce:.052},
  'long-stride':{cadence:9.8,stride:37,armSwing:25,hipTwist:5,torsoLean:5,bounce:.035},
  upright:{cadence:10.4,stride:27,armSwing:19,hipTwist:3,torsoLean:1,bounce:.024},
  smooth:{cadence:10.6,stride:29,armSwing:21,hipTwist:5,torsoLean:3,bounce:.03},
  power:{cadence:10.3,stride:33,armSwing:27,hipTwist:5,torsoLean:9,bounce:.041},
  relentless:{cadence:11.1,stride:32,armSwing:28,hipTwist:7,torsoLean:7,bounce:.045},
  'slow-glide':{cadence:8.9,stride:23,armSwing:16,hipTwist:3,torsoLean:2,bounce:.021},
  heavy:{cadence:9.2,stride:26,armSwing:18,hipTwist:3,torsoLean:7,bounce:.024}
};

const FALLBACK_SHOT_BY_POSITION={PG:'fluid',SG:'quick',SF:'highArc',PF:'power',C:'bigSet'};
const FALLBACK_MOTION_BY_POSITION={PG:'shifty',SG:'smooth',SF:'long-stride',PF:'power',C:'heavy'};
const hashName=(name)=>[...String(name||'player')].reduce((sum,char)=>(sum*31+char.charCodeAt(0))>>>0,7);

export function getPlayerShotForm(name,position='PG',stats={}) {
  const style=PLAYER_SHOT_STYLES[name]||FALLBACK_SHOT_BY_POSITION[position]||'fluid';
  const base=SHOT_ARCHETYPES[style];
  const hash=hashName(name);
  const variation=((hash%9)-4)*.72;
  const shooting=clamp(stats.shooting??75,40,100);
  const abilityBias=(shooting-75)*.035;
  return {
    ...base,
    style:base.style,
    armLift:clamp(base.armLift+variation+abilityBias,78,128),
    elbowStart:base.elbowStart+variation*.35,
    elbowEnd:base.elbowEnd+variation*.55,
    wristSnap:base.wristSnap+variation*.4,
    torsoLean:base.torsoLean+variation*.12,
    duration:clamp(base.duration+((hash%5)-2)*.012,.78,1.2),
    releaseWindow:.78
  };
}
export const playerShotStyleAssignments=PLAYER_SHOT_STYLES;
export const playerMotionStyleAssignments=PLAYER_MOTION_STYLES;

const SPECIAL_DRIBBLE_NAMES=new Set(['cross','legs','behind','spin','inout','reverse']);

/** One shared clock keeps the live ball bounce and the ball-hand animation in phase. */
export function getDribbleCyclePhase(time,sprinting=false) {
  if(!Number.isFinite(time))throw new TypeError('Dribble time must be finite');
  const interval=sprinting?.42:.48;
  const raw=(time*Math.PI*2)/interval;
  const phase=raw%(Math.PI*2);
  return phase<0?phase+Math.PI*2:phase;
}

/** Ball exchange path for a signature dribble; low point is timed to the handoff. */
export function evaluateSpecialDribbleBall(name,progress,startHand=1) {
  if(!SPECIAL_DRIBBLE_NAMES.has(name))throw new RangeError('Unknown special dribble: '+name);
  if(!Number.isFinite(progress)||!Number.isFinite(startHand))throw new TypeError('Dribble progress and hand must be finite');
  const t=clamp(progress,0,1);
  const hand=startHand>=0?1:-1;
  const arc=Math.pow(Math.max(0,Math.sin(Math.PI*t)),.85);
  const handBlend=name==='inout'?0:smooth((t-.18)/.64);
  const depthOffset=name==='behind'?.24*arc:name==='legs'?-.14*arc:name==='reverse'?.12*arc:name==='inout'?-.11*arc:0;
  return {
    fromHand:hand,
    toHand:name==='inout'?hand:-hand,
    handBlend,
    ballHeight:.14+(1-arc)*.44,
    depthOffset
  };
}

/** The painted key on this court is 4.8m wide and 4.65m long, centered at z=-3.4. */
export function isInPaintArea(x,z,hoop={x:0,z:-6.35}) {
  if(![x,z,hoop?.x,hoop?.z].every(Number.isFinite))return false;
  const lateral=Math.abs(x-hoop.x);
  const attackDirection=Math.sign(hoop.z)||-1;
  const hoopDepth=(hoop.z-z)*attackDirection;
  return lateral<=2.4&&hoopDepth>=.62&&hoopDepth<=5.28;
}

export function isGoodShotTiming(power,inPaint=false) {
  if(!Number.isFinite(power))return false;
  return inPaint?power>=.66&&power<=.98:power>.78&&power<.89;
}

export function getShotTimingScore(power,inPaint=false) {
  if(!Number.isFinite(power))return 0;
  const deviation=Math.abs(power-.82);
  if(!inPaint)return 1-Math.min(1,deviation/.82);
  if(deviation<=.16)return 1;
  return 1-clamp((deviation-.16)/.26,0,1)*.5;
}

export function evaluateShotPose(form,progress) {
  const t=clamp(progress,0,1);
  const lift=smooth((t-.12)/.5);
  const snap=smooth((t-.4)/.2);
  const guide=smooth((t-.48)/.22);
  const recovery=smooth((t-.88)/.12);
  const knee=smooth(t/.5);
  const extension=smooth((t-.08)/.58);
  return {
    upperarmR:form.setArm+(form.armLift-form.setArm)*lift-form.recovery*.35*recovery,
    lowerarmR:form.elbowStart+(form.elbowEnd-form.elbowStart)*lift-form.recovery*.18*recovery,
    handR:-form.wristSnap*snap+4*recovery,
    upperarmL:form.guideStart+(form.guideEnd-form.guideStart)*guide,
    lowerarmL:form.guideElbow*(1-guide*.72),
    spine:form.torsoLean*lift+form.followLean*guide,
    spineZ:Math.sin(t*Math.PI)*2.5,
    pelvis:form.kneeDip*(1-knee),
    thighL:form.kneeDip*.5*(1-knee)+5*extension,
    thighR:form.kneeDip*.42*(1-knee)+3*extension,
    calfL:form.kneeDip*.32*(1-knee),
    calfR:form.kneeDip*.28*(1-knee)
  };
}

export function evaluateShotGatherPose(form,progress) {
  const p=smooth(clamp(progress,0,1));
  const dip=form.kneeDip*(.28+.82*p);
  return {
    upperarmR:14+(form.setArm+18)*p,
    lowerarmR:40+(form.elbowStart-40)*p,
    handR:-7-form.wristSnap*.16*p,
    upperarmL:13+form.guideStart*.62*p,
    lowerarmL:23+form.guideElbow*.42*p,
    spine:form.torsoLean*.52*p-5*p,
    spineZ:-2.5*p,
    pelvis:dip,
    thighL:dip*.52,
    thighR:dip*.46,
    calfL:dip*.34,
    calfR:dip*.3
  };
}

/** A low, balanced base and a live ball-side hand for continuous dribbling. */
export function evaluateDribblePose(phase,hand=1,moving=true,special=false) {
  const side=hand>=0?1:-1;
  const high=.5+.5*Math.cos(phase);
  const down=1-high;
  const dominant={
    upperarm:34+down*16,
    lowerarm:22+high*52,
    hand:-9+high*20
  };
  const support={
    upperarm:moving?25:20,
    lowerarm:50,
    hand:-8
  };
  return {
    upperarmR:side>0?dominant.upperarm:support.upperarm,
    lowerarmR:side>0?dominant.lowerarm:support.lowerarm,
    handR:side>0?dominant.hand:support.hand,
    upperarmL:side<0?dominant.upperarm:support.upperarm,
    lowerarmL:side<0?dominant.lowerarm:support.lowerarm,
    handL:side<0?dominant.hand:support.hand,
    spine:special?-23:moving?-19:-16,
    spineZ:side*(special?7:5)+Math.sin(phase*.5)*2.5,
    pelvis:(special?20:moving?17:14)+down*6,
    thighL:(special?22:moving?18:15)+down*4,
    thighR:(special?21:moving?17:14)+down*4,
    calfL:-(special?25:moving?21:16)-down*4,
    calfR:-(special?24:moving?20:15)-down*4
  };
}

/** Type-specific rise and follow-through for jump shots, layups and dunks. */
export function evaluateFinishPose(type,form,progress) {
  const t=clamp(progress,0,1);
  if(type!=='layup'&&type!=='dunk')return evaluateShotPose(form,t);
  const base=evaluateShotPose(form,t);
  if(type==='layup'){
    const rise=smooth((t-.06)/.58);
    const gather=1-smooth(t/.38);
    return {
      ...base,
      upperarmR:form.setArm+18+(form.armLift+16-form.setArm-18)*rise,
      lowerarmR:form.elbowStart+10+(form.elbowEnd+8-form.elbowStart-10)*rise,
      handR:-form.wristSnap*.9*smooth((t-.5)/.28),
      upperarmL:18+(form.guideEnd+34)*rise,
      lowerarmL:form.guideElbow*(.7+rise*.22),
      spine:-9+form.followLean*.5*rise,
      pelvis:form.kneeDip*.95*gather,
      thighL:32*gather+10*rise,
      thighR:-15*gather+4*rise,
      calfL:38*gather,
      calfR:14*gather
    };
  }
  const extension=smooth((t-.18)/.55);
  const gather=1-smooth(t/.4);
  return {
    ...base,
    upperarmR:34+(128-34)*extension,
    lowerarmR:56-34*extension,
    handR:-18-18*extension,
    upperarmL:28+(116-28)*extension,
    lowerarmL:54-30*extension,
    spine:-11+form.followLean*.55*extension,
    pelvis:form.kneeDip*gather*.92,
    thighL:29*gather+15*extension,
    thighR:-21*gather+15*extension,
    calfL:36*gather+10*extension,
    calfR:30*gather+10*extension
  };
}

export function getPlayerMotionProfile(name,position='PG',stats={}) {
  const style=PLAYER_MOTION_STYLES[name]||FALLBACK_MOTION_BY_POSITION[position]||'smooth';
  const base=MOTION_ARCHETYPES[style];
  const hash=hashName(name);
  const variation=((hash%7)-3)*.018;
  const speed=clamp(stats.speed??75,40,100);
  return {
    ...base,style,
    cadence:base.cadence*(1+variation),
    stride:base.stride+(speed-75)*.045,
    armSwing:base.armSwing+(speed-75)*.035
  };
}

export function evaluateRunPose(profile,phase,sprinting=false) {
  const power=sprinting?1.16:1;
  const wave=Math.sin(phase);
  const opposite=-wave;
  return {
    thighL:-wave*profile.stride*power,
    thighR:-opposite*profile.stride*power,
    calfL:Math.max(0,-wave)*profile.stride*.72*power,
    calfR:Math.max(0,wave)*profile.stride*.72*power,
    upperarmL:-wave*profile.armSwing*power,
    upperarmR:wave*profile.armSwing*power,
    spineZ:Math.sin(phase*.5)*profile.hipTwist,
    spineX:-profile.torsoLean*(sprinting?1.35:1),
    pelvisZ:-Math.sin(phase*.5)*profile.hipTwist*.55
  };
}

export function isBlockInRange(player,ball) {
  if(!player||!ball||![player.x,player.z,ball.x,ball.y,ball.z].every(Number.isFinite))return false;
  const horizontal=Math.hypot(ball.x-player.x,ball.z-player.z);
  const anticipatedLift=clamp(Number.isFinite(player.jumpHeight)?player.jumpHeight:0,0,1.25)+
    ((Number.isFinite(player.vy)&&player.vy>0)?.3:0);
  const handHeight=1.78+anticipatedLift;
  return horizontal<=1.32&&Math.abs(ball.y-handHeight)<=1.25;
}

export function calculateCpuDefenseTarget(ballhandler,hoop={x:0,z:-6.35},lookAhead=.1,result=null) {
  if(!ballhandler||![ballhandler.x,ballhandler.z].every(Number.isFinite)||
     !Number.isFinite(hoop?.x)||!Number.isFinite(hoop?.z)||!Number.isFinite(lookAhead)) {
    throw new TypeError('A valid ballhandler, hoop and look-ahead value are required');
  }
  const x=ballhandler.x+(Number.isFinite(ballhandler.vx)?ballhandler.vx:0)*lookAhead;
  const z=ballhandler.z+(Number.isFinite(ballhandler.vz)?ballhandler.vz:0)*lookAhead;
  let dx=x-hoop.x,dz=z-hoop.z;
  const length=Math.hypot(dx,dz)||1;
  dx/=length;dz/=length;
  const sideX=dz,sideZ=-dx;
  const dominant=ballhandler.dribbleHand===-1?-1:1;
  const approachSpace=1.5;
  const lateralOffset=.22;
  const target=result&&typeof result==='object'?result:{};
  target.x=clamp(x-dx*approachSpace+sideX*lateralOffset*dominant,-6.65,6.65);
  target.z=clamp(z-dz*approachSpace+sideZ*lateralOffset*dominant,-13.1,13.1);
  return target;
}

export function chooseAttackLane(ball,defenders=[],hoop={x:0,z:-6.35}) {
  if(!ball||![ball.x,ball.z].every(Number.isFinite))throw new TypeError('A valid ball position is required');
  const attackDirection=Math.sign(hoop.z-ball.z)||-1;
  const targetZ=clamp(ball.z+attackDirection*2.05,-12.25,12.25);
  const candidates=[-2.65,-1.25,0,1.25,2.65].map(x=>{
    const nearest=defenders.length?Math.min(...defenders.map(d=>Math.hypot(x-d.x,targetZ-d.z))):3.2;
    const hoopDistance=Math.hypot(x-hoop.x,targetZ-hoop.z);
    const wallPenalty=Math.max(0,Math.abs(x)-5.8)*.7;
    return {x,z:targetZ,score:nearest*1.25-hoopDistance*.16-wallPenalty};
  });
  return candidates.sort((a,b)=>b.score-a.score)[0];
}

export function scoreCpuPassTarget(target,defenders=[],hoop={x:0,z:-6.35}) {
  if(!target||![target.x,target.z,hoop?.x,hoop?.z].every(Number.isFinite))return -Infinity;
  // This helper runs during the CPU decision loop; avoid map/spread allocations.
  let nearest=3;
  if(defenders.length){
    nearest=Infinity;
    for(const defender of defenders){
      if(!defender||![defender.x,defender.z].every(Number.isFinite))continue;
      const distance=Math.hypot(target.x-defender.x,target.z-defender.z);
      if(distance<nearest)nearest=distance;
    }
    if(!Number.isFinite(nearest))nearest=3;
  }
  const hoopDistance=Math.hypot(target.x-hoop.x,target.z-hoop.z);
  return nearest*1.25-hoopDistance*.08;
}

export function chooseCpuOffenseIntent({
  distanceToHoop=6,defenderDistance=2,shooting=75,drive=70,handle=70,dunk=60,
  shotClock=12,openPassScore=-Infinity,threeVThree=false,dribbleReady=true
}={}) {
  const pressure=clamp((1.85-defenderDistance)/1.85,0,1);
  const urgent=shotClock<=3.2;
  if(threeVThree&&openPassScore>1.75&&(pressure>.32||distanceToHoop>4.2)&&shotClock>1.4)return 'pass';
  if(distanceToHoop<=2.15)return dunk>=82&&distanceToHoop<1.75?'dunk':'layup';
  const shotWindow=distanceToHoop<=5.05||urgent;
  const openShot=defenderDistance>=1.48||urgent;
  if(shotWindow&&openShot&&(shooting>=76||distanceToHoop<=3.6||urgent))return 'shoot';
  if(dribbleReady&&pressure>.38&&handle>=76)return 'dribble';
  if(distanceToHoop<=4.8&&drive>=88&&pressure<.8)return 'drive';
  return 'attack';
}


/** Integrate a player's vertical jump with smooth takeoff and landing. */
export function advanceJumpMotion(height,velocity,dt,gravity=16.5) {
  if(![height,velocity,dt,gravity].every(Number.isFinite)||height<0||dt<0||gravity<=0||dt>.05)
    throw new RangeError('Jump height, velocity, time and gravity must be valid');
  if(height<=1e-9&&velocity<=0)return {height:0,velocity:0,onGround:true};
  const nextVelocity=velocity-gravity*dt;
  const nextHeight=height+(velocity+nextVelocity)*.5*dt;
  if(nextHeight<=0&&nextVelocity<=0)return {height:0,velocity:0,onGround:true};
  return {height:Math.max(0,nextHeight),velocity:nextVelocity,onGround:false};
}


/**
 * Find the closest defender who can physically reach a pass at its current point.
 * A receiver is excluded so a teammate cannot intercept their own pass.
 */
export function findPassInterceptor(defenders,ballPosition,receiver=null,reachRadius=.68) {
  if(!Array.isArray(defenders)||!ballPosition||
     ![ballPosition.x,ballPosition.y,ballPosition.z,reachRadius].every(Number.isFinite)||
     reachRadius<=0) {
    throw new TypeError('Pass interception requires defenders, a finite ball position and positive reach');
  }
  if(ballPosition.y<.48)return null;
  let closest=null;
  for(const player of defenders) {
    if(!player||player===receiver||![player.x,player.z].every(Number.isFinite))continue;
    const steal=clamp(player.data?.stats?.steal??70,40,120);
    const jump=clamp(player.jumpHeight??0,0,1.35);
    const reachHeight=2.02+jump+steal*.004;
    if(ballPosition.y>reachHeight+.18)continue;
    const distance=Math.hypot(ballPosition.x-player.x,ballPosition.z-player.z);
    if(distance>reachRadius)continue;
    if(!closest||distance<closest.distance)closest={player,distance,reachHeight};
  }
  return closest;
}


/**
 * Pick a dribble move from a handle-tiered repertoire.
 * The roll is injectable so move variety can be tested deterministically.
 */
export function chooseCpuDribbleMove(handle,roll=.5) {
  if(!Number.isFinite(handle)||!Number.isFinite(roll)||roll<0||roll>1) {
    throw new RangeError('Handle and move roll must be finite; roll must be between 0 and 1');
  }
  const repertoire=handle>=89
    ? ['cross','legs','behind','spin','inout','reverse']
    : handle>=72
      ? ['cross','legs','behind','inout']
      : ['cross','inout'];
  const index=Math.min(repertoire.length-1,Math.floor(roll*repertoire.length));
  return repertoire[index];
}


/**
 * Choose a basketball-shaped off-ball location for 3v3 support players.
 * Bigs cycle through screen, roll and short-roll positions; guards/wings
 * keep opposite-side spacing or time a baseline cut.
 */
export function calculateOffBallSupportTarget(position,handler,attackDirection,clock,index=0,result=null) {
  if(!handler||![handler.x,handler.z,attackDirection,clock,index].every(Number.isFinite)||
     !['PG','SG','SF','PF','C'].includes(position)||Math.abs(attackDirection)!==1||index<0) {
    throw new TypeError('Off-ball movement requires a valid position, handler, attack direction and clock');
  }
  const target=result&&typeof result==='object'?result:{};
  const weakSide=handler.x>=0?-1:1;
  const strongSide=-weakSide;
  const cycle=(clock+index*2.8)%6.4;
  if(position==='PF'||position==='C'){
    if(cycle<2.0){
      target.x=clamp(handler.x+weakSide*.92,-5.7,5.7);
      target.z=clamp(handler.z+attackDirection*1.25,-12.2,12.2);
      target.role='screen';
      return target;
    }
    if(cycle<4.35){
      target.x=clamp(handler.x*.28,-4.5,4.5);
      target.z=clamp(handler.z+attackDirection*3.35,-12.2,12.2);
      target.role='roll';
      return target;
    }
    target.x=clamp(weakSide*2.15,-5.7,5.7);
    target.z=clamp(handler.z+attackDirection*1.15,-12.2,12.2);
    target.role='short-roll';
    return target;
  }
  if(position==='PG'){
    const drift=Math.sin(clock*.68+index)*.55;
    target.x=clamp(handler.x*.34+drift,-3.2,3.2);
    target.z=clamp(handler.z+attackDirection*.95,-12.2,12.2);
    target.role='top-outlet';
    return target;
  }
  if(index===0){
    target.x=clamp(weakSide*4.65,-5.7,5.7);
    target.z=clamp(handler.z+attackDirection*.9,-12.2,12.2);
    target.role='weak-corner';
    return target;
  }
  if(cycle<2.15){
    target.x=clamp(handler.x*.16+weakSide*.72,-5.2,5.2);
    target.z=clamp(handler.z+attackDirection*2.75,-12.2,12.2);
    target.role='baseline-cut';
    return target;
  }
  target.x=clamp(strongSide*4.25,-5.7,5.7);
  target.z=clamp(handler.z+attackDirection*.65,-12.2,12.2);
  target.role='strong-corner';
  return target;
}


/**
 * Find the best live help-block candidate for the current ball location.
 * A defender must be close enough to the shooter AND within actual ball reach.
 * Candidates are ranked by ball distance, then shooter distance.
 */
export function findBestBlocker(defenders,shooter,ball,clock,maxShooterDistance=1.65) {
  if(!Array.isArray(defenders)||!shooter||
     ![shooter.x,shooter.z,ball?.x,ball?.y,ball?.z,clock,maxShooterDistance].every(Number.isFinite)||
     clock<0||maxShooterDistance<=0) {
    throw new TypeError('Block selection requires defenders, finite player/ball positions and a valid game clock');
  }
  let best=null;
  for(const player of defenders) {
    if(!player||![player.x,player.z].every(Number.isFinite))continue;
    if((player.aiBlockCooldown??0)>clock)continue;
    const shooterDistance=Math.hypot(player.x-shooter.x,player.z-shooter.z);
    if(shooterDistance>=maxShooterDistance)continue;
    const projected={...player,vy:Math.max(player.vy||0,5.8)};
    if(!isBlockInRange(projected,ball))continue;
    const ballDistance=Math.hypot(player.x-ball.x,player.z-ball.z);
    const score=ballDistance+shooterDistance*.035;
    if(!best||score<best.score)best={player,shooterDistance,ballDistance,score};
  }
  return best;
}


/**
 * Maintain a defensive matchup until a new attacker creates a clear advantage.
 * This avoids frame-to-frame switching when teammates cross paths.
 */
export function chooseDefensiveMark(defender,attackers,previousMarkId=null,switchMargin=2.2,result=null) {
  if(!defender||![defender.x,defender.z,switchMargin].every(Number.isFinite)||
     !Array.isArray(attackers)||switchMargin<0) {
    throw new TypeError('Defensive matchup selection needs finite player positions and a non-negative switch margin');
  }
  let nearest=null,nearestDistance=Infinity,current=null,currentDistance=Infinity;
  for(const player of attackers){
    if(!player||!Number.isFinite(player.x)||!Number.isFinite(player.z)||player.data?.id===undefined)continue;
    const dx=player.x-defender.x,dz=player.z-defender.z;
    const distance=Math.hypot(dx,dz);
    if(distance<nearestDistance){nearest=player;nearestDistance=distance;}
    if(previousMarkId!==null&&player.data.id===previousMarkId){
      current=player;
      currentDistance=distance;
    }
  }
  if(!nearest)return null;
  let player=nearest,distance=nearestDistance,switched=previousMarkId!==null;
  if(current){
    if(nearest!==current&&currentDistance-nearestDistance>switchMargin){
      player=nearest;distance=nearestDistance;switched=true;
    }else{
      player=current;distance=currentDistance;switched=false;
    }
  }
  const output=result&&typeof result==='object'?result:{};
  output.player=player;output.distance=distance;output.switched=switched;
  return output;
}
