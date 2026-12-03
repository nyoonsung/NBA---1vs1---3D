import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('team branding is drawn from each player franchise', async () => {
  const source=await readFile(new URL('../src/main.js',import.meta.url),'utf8');
  assert.ok(source.includes('getPlayerUniformPalette(look,false,playerData.position,jerseyColors)'));
  assert.ok(source.includes('team.city'));
  assert.ok(source.includes('team.name'));
  assert.ok(source.includes('surname,256,91'));
  assert.ok(source.includes('const palette=getPlayerUniformPalette(look,isUser,playerData.position,jerseyColors)'));
});

test('gauge charge, release power and drive layups use player-specific durations', async () => {
  const source=await readFile(new URL('../src/main.js',import.meta.url),'utf8');
  assert.ok(source.includes('game.chargeDuration=getShotChargeDuration(user.data)'));
  assert.ok(source.includes('const chargeDuration=game.chargeDuration||getShotChargeDuration(user.data)'));
  assert.ok(source.includes('(performance.now()/1000-game.chargeStart)/chargeDuration'));
  assert.ok(!source.includes('elapsed/0.95'));
  assert.ok(!source.includes(')/.95'));
  assert.ok(!source.includes('performance.now()/1000-.78'));
});


test('shorts are raised and procedural and rigged facial features are more legible', async () => {
  const source=await readFile(new URL('../src/main.js',import.meta.url),'utf8');
  assert.ok(source.includes('shortsGroup.position.y=.85'));
  assert.ok(source.includes('waistY-.20'));
  assert.ok(source.includes('SphereGeometry(.232,20,14)'));
  assert.ok(source.includes('SphereGeometry(.024,12,10),eyeWhite'));
  assert.ok(source.includes('SphereGeometry(.014,12,10),faceWhite'));
  assert.ok(source.includes('CapsuleGeometry(.0035,.022,3,7),faceDark'));
  assert.ok(source.includes('headBone.scale.multiply(new THREE.Vector3((face.width||1)*.97,(face.height||1)*.99,(face.depth||1)*.96))'));
});

test('jersey follows upper-torso movement while shorts stay anchored to the pelvis', async () => {
  const source=await readFile(new URL('../src/main.js',import.meta.url),'utf8');
  assert.ok(source.includes('if(torsoBone)torsoBone.attach(jerseyGroup)'));
  assert.ok(source.includes('if(pelvisBone)pelvisBone.attach(shortsGroup)'));
  assert.ok(source.includes('chestY-height*.09'));
  assert.ok(source.includes('waistY-.20+uniformLift'));
  assert.ok(source.includes('createFittedJerseyGeometry(jerseyProfile,40)'));
  assert.ok(!source.includes('new THREE.LatheGeometry(jerseyProfile,32)'));
});

test('rigged shorts have a smooth, longer silhouette and remain fitted to the thigh', async () => {
  const source=await readFile(new URL('../src/main.js',import.meta.url),'utf8');
  assert.ok(source.includes('new THREE.CylinderGeometry(.178,.188,.38,32,3,true)'));
  assert.ok(source.includes('new THREE.TorusGeometry(.188,.006,6,32)'));
  assert.ok(source.includes('shortLeg.scale.set(1,1,.84)'));
  assert.ok(source.includes('hemRing.scale.set(1,.84,1)'));
});

test('paint shot meter widens its visual and judged release zone only inside the key', async () => {
  const source=await readFile(new URL('../src/main.js',import.meta.url),'utf8');
  const style=await readFile(new URL('../src/style.css',import.meta.url),'utf8');
  assert.ok(source.includes('isInPaintArea(user.x,user.z,hoopTarget)'));
  assert.ok(source.includes("classList.toggle('paint-shot',inPaintShot)"));
  assert.ok(source.includes('isGoodShotTiming(game.chargeValue,inPaintShot)'));
  assert.ok(style.includes('.shot-meter.paint-shot .meter-perfect{left:66%;width:32%}'));
});

test('rigged players and clothing details avoid self-shadow artifacts', async () => {
  const source=await readFile(new URL('../src/main.js',import.meta.url),'utf8');
  assert.ok(source.includes('object.castShadow=true;object.receiveShadow=false;'));
  assert.ok(source.includes('mesh.castShadow=true;mesh.receiveShadow=false;'));
});


test('rigged uniform set is lifted together and uses a clean front jersey mark',async()=>{
  const source=await readFile(new URL('../src/main.js',import.meta.url),'utf8');
  assert.ok(source.includes('const uniformLift=height*.11'));
  assert.ok(source.includes('chestY-height*.09+uniformLift'));
  assert.ok(source.includes('waistY-.20+uniformLift'));
  assert.ok(source.includes('torso.position.set(0,1.34,0)'));
  assert.ok(source.includes('ctx.fillText(team.abbr,256,112,440)'));
  assert.ok(source.includes('createCurvedJerseyMarkGeometry(jerseyProfile,.29,.34,.005)'));
  assert.ok(source.includes('createFittedJerseyGeometry(jerseyProfile,40)'));
  assert.ok(source.includes('geometry.computeVertexNormals()'));
  assert.ok(source.includes('jerseyMarks.front.position.set')===false);
});

test('uploaded athlete model is skinned to the existing gameplay skeleton with a safe fallback', async () => {
  const source=await readFile(new URL('../src/main.js',import.meta.url),'utf8');
  assert.ok(source.includes("playerAthleteLoader.loadAsync('/assets/player-athlete.glb')"));
  assert.ok(source.includes('await Promise.all([playerBasePromise,playerAthletePromise])'));
  assert.ok(source.includes('createSkinnedAthleteBody('));
  assert.ok(source.includes('const converted=skinGarmentGroup(\n      bodyGroup,bindingMesh,ownedGeometries'));
  assert.ok(source.includes('resolveAthleteSkinWeights(position,minY,height)'));
  assert.ok(source.includes('if(customBodyApplied&&baseBodyMesh)baseBodyMesh.visible=false;'));
  assert.ok(source.includes('if(!customBodyApplied)naturalizeRigArms(rig);'));
  assert.ok(source.includes('isUploadedAthlete:customBodyApplied'));
  assert.ok(!source.includes('createSegmentedRigBody(rig,bodySkinMat,ownedGeometries,ownedMaterials)'));
});

test('sleeveless jerseys provide real arm openings and fitted upper-body coverage', async () => {
  const source=await readFile(new URL('../src/main.js',import.meta.url),'utf8');
  assert.ok(source.includes('const inArmhole=midY>.005&&midY<.205;'));
  assert.ok(source.includes('const isArmholeSide=Math.abs(Math.cos(midAngle))>.84;'));
  assert.ok(source.includes('if(inArmhole&&isArmholeSide)continue;'));
  assert.ok(source.includes('skinGarmentGroup(jerseyGroup,rigBindingMesh,ownedGeometries,jerseySkinWeights)'));
  assert.ok(source.includes('skinGarmentGroup(shortsGroup,rigBindingMesh,ownedGeometries,shortsSkinWeights)'));
  assert.ok(source.includes('new THREE.CylinderGeometry(.178,.188,.38,32,3,true)'));
});

test('jersey and shorts panels are skinned to the same avatar skeleton to prevent clothing intersections', async () => {
  const source=await readFile(new URL('../src/main.js',import.meta.url),'utf8');
  for(const fragment of [
    'function createSkinnedGarmentMesh(',
    'new THREE.SkinnedMesh(geometry,sourceMesh.material)',
    'garment.bind(skeleton,bindingMesh.bindMatrix.clone())',
    "['spine_01',spine01]",
    "['clavicle_'+side,shoulder]",
    "['thigh_'+side,thigh]",
    'skinGarmentGroup(jerseyGroup,rigBindingMesh,ownedGeometries,jerseySkinWeights)',
    'skinGarmentGroup(shortsGroup,rigBindingMesh,ownedGeometries,shortsSkinWeights)',
    'sourceMesh.visible=false'
  ]) assert.ok(source.includes(fragment),fragment);
});

test('the uploaded body geometry is converted into a new skinned mesh with computed normals',async()=>{
  const source=await readFile(new URL('../src/main.js',import.meta.url),'utf8');
  assert.ok(source.includes('sourceGeometry=sourceMesh.geometry.clone();'));
  assert.ok(source.includes('sourceGeometry.computeVertexNormals();'));
  assert.ok(source.includes('color:look.skin,roughness:.82,metalness:0,side:THREE.DoubleSide'));
  assert.ok(source.includes('bodyGroup.removeFromParent();'));
  assert.ok(source.includes('sourceGeometry.dispose();'));
});

test('match lineups assign a shared home and away kit before creating each player',async()=>{
  const source=await readFile(new URL('../src/main.js',import.meta.url),'utf8');
  assert.ok(source.includes("makePlayer({...progressPlayerData(base),uniformSide:'home'},true)"));
  assert.ok(source.includes("makePlayer({...base,uniformSide:'away'},false)"));
  assert.ok(source.includes("if(playerData.uniformSide==='home'||playerData.uniformSide==='away')look.uniformSide=playerData.uniformSide;"));
  assert.ok(source.includes("city:'COURTSIDE',name:'STREET LEAGUE',abbr:look.uniformSide==='home'?'HOME':'AWAY'"));
});

test('3v3 sideline camera removes only near-side props from its sightline',async()=>{
  const source=await readFile(new URL('../src/main.js',import.meta.url),'utf8');
  assert.ok(source.includes('const threeVThreeSidelineBlockers=[];'));
  assert.ok(source.includes('if(side>0)threeVThreeSidelineBlockers.push(sidelineBoard);'));
  assert.ok(source.includes('if(x>0)threeVThreeSidelineBlockers.push(palmGroup);'));
  assert.ok(source.includes('if(x>0)threeVThreeSidelineBlockers.push(lampGroup);'));
  assert.ok(source.includes('threeVThreeSidelineBlockers.forEach((object)=>{object.visible=!isFullCourt;});'));
  assert.ok(source.includes('aspect:camera.aspect'));
});
