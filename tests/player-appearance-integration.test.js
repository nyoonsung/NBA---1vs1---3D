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
  assert.ok(source.includes('SphereGeometry(.032,10,8)'));
  assert.ok(source.includes('SphereGeometry(.018,10,8),faceWhite'));
  assert.ok(source.includes('mouth.position.set(0,-.059,.119)'));
});

test('rigged jersey and shorts share a waist anchor to prevent separation during motion', async () => {
  const source=await readFile(new URL('../src/main.js',import.meta.url),'utf8');
  assert.ok(source.includes('if(pelvisBone)pelvisBone.attach(jerseyGroup)'));
  assert.ok(source.includes('if(pelvisBone)pelvisBone.attach(shortsGroup)'));
  assert.ok(source.includes('chestY-height*.09'));
  assert.ok(source.includes('torso.add(shortsGroup)'));
});

test('rigged shorts cover the outer thigh during wide leg swings', async () => {
  const source=await readFile(new URL('../src/main.js',import.meta.url),'utf8');
  assert.ok(source.includes('CylinderGeometry(.18,.195,.38,20,2,false)'));
  assert.ok(source.includes('BoxGeometry(.024,.29,.135)'));
  assert.ok(source.includes('TorusGeometry(.19,.01,6,24)'));
});

test('paint shot meter widens its visual and judged release zone only inside the key', async () => {
  const source=await readFile(new URL('../src/main.js',import.meta.url),'utf8');
  const style=await readFile(new URL('../src/style.css',import.meta.url),'utf8');
  assert.ok(source.includes('isInPaintArea(user.x,user.z)'));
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
  assert.ok(source.includes('createCurvedJerseyMarkGeometry(jerseyProfile,.32,.39,.005)'));
  assert.ok(source.includes('geometry.computeVertexNormals()'));
  assert.ok(source.includes('jerseyMarks.front.position.set')===false);
});
