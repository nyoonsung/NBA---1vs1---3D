import test from 'node:test';
import assert from 'node:assert/strict';
import { applyPlayerAppearance, getPlayerUniformPalette, getShotChargeDuration, getPlayerFaceProfile, playerTeamAssignments, playerShotChargeSeconds, playerFaceShapeAssignments } from '../src/player-style.js';

test('every roster player receives a club kit assignment', () => {
  const rosterNames = [
    'Stephen Curry','Shai Gilgeous-Alexander','Luka Dončić','Kyrie Irving','James Harden',
    'Chris Paul','Derrick Rose','Russell Westbrook','Jamal Murray','Lonzo Ball',
    'Dwyane Wade','Manu Ginóbili','Klay Thompson','Devin Booker','Anthony Edwards',
    'Zach LaVine','DeMar DeRozan','Ray Allen','Dennis Schröder','Seth Curry','Jordan Clarkson',
    'LeBron James','Kevin Durant','Kawhi Leonard','Jayson Tatum','Paul George','Jaylen Brown',
    'Jimmy Butler','Paul Pierce','Andrew Wiggins','Mikal Bridges','Dillon Brooks','Gordon Hayward',
    'Giannis Antetokounmpo','Karl Malone','Dirk Nowitzki','Jaren Jackson Jr.','Zion Williamson',
    'Blake Griffin','Dennis Rodman','Lauri Markkanen','Draymond Green','Kyle Anderson',
    'Jonathan Kuminga','Victor Wembanyama','Nikola Jokić','Joel Embiid','Anthony Davis',
    'Hakeem Olajuwon','Pau Gasol','Bam Adebayo','Ben Wallace','Clint Capela','Jusuf Nurkić','Steven Adams'
  ];
  for(const name of rosterNames)assert.ok(playerTeamAssignments[name],name+' needs a team');
});

test('player-specific body types remain distinct across guard archetypes', () => {
  const klay=applyPlayerAppearance('Klay Thompson',{
    skin:0xd2a17e,hair:'short-brown',beard:'stubble',height:1.02,build:'lean',number:11
  });
  const curry=applyPlayerAppearance('Stephen Curry',{build:'compact',height:1});
  const harden=applyPlayerAppearance('James Harden',{build:'power',height:1.02});
  assert.equal(klay.teamId,'dal');
  assert.equal(klay.curryFit,true);
  assert.equal(klay.build,'lean');
  assert.equal(curry.build,'compact');
  assert.equal(harden.build,'power');
  assert.equal(klay.skin,0xd2a17e);
  assert.equal(klay.hair,'short-brown');
  assert.equal(klay.beard,'stubble');
  assert.equal(klay.height,1.02);
  assert.equal(klay.number,11);
});

test('players outside the Curry-like group keep their body type and their own franchise colors', () => {
  const look=applyPlayerAppearance('Luka Dončić',{skin:0xd5a17c,build:'stocky',height:1.04,number:77});
  const palette=getPlayerUniformPalette(look,false,'PG',{});
  assert.equal(look.curryFit,false);
  assert.equal(look.build,'stocky');
  assert.equal(look.teamId,'lal');
  assert.equal(palette.jerseyColor,0x552583);
});

test('every roster player receives a distinct, valid face-shape profile',()=>{
  assert.equal(Object.keys(playerFaceShapeAssignments).length,Object.keys(playerTeamAssignments).length);
  const shapes=new Set();
  for(const name of Object.keys(playerTeamAssignments)){
    const face=getPlayerFaceProfile(name);
    assert.ok(['oval','angular','round','square','long','broad'].includes(face.shape),name);
    for(const key of ['width','height','depth','jaw','eyeSpacing','browWidth','browTilt','noseWidth']){
      assert.ok(Number.isFinite(face[key]),name+' '+key);
      if(key==='browTilt')assert.ok(Math.abs(face[key])<.08,name+' eyebrow angle should stay subtle');
      else assert.ok(face[key]>.8&&face[key]<1.2,name+' '+key+' should stay in safe proportions');
    }
    shapes.add(face.shape);
  }
  assert.ok(shapes.size>=5,'the roster should use several clearly distinct head silhouettes');
});

test('Curry-like players still wear their own club kits', () => {
  const curry=applyPlayerAppearance('Stephen Curry',{});
  const klay=applyPlayerAppearance('Klay Thompson',{});
  assert.notEqual(getPlayerUniformPalette(curry).jerseyColor,getPlayerUniformPalette(klay).jerseyColor);
});

test('each roster player has an individual charge duration', () => {
  assert.equal(Object.keys(playerTeamAssignments).length,Object.keys(playerShotChargeSeconds).length);
  for(const [name,seconds] of Object.entries(playerShotChargeSeconds)){
    assert.ok(seconds>=.68&&seconds<=1.22,name);
  }
  assert.ok(getShotChargeDuration({name:'Stephen Curry'})<getShotChargeDuration({name:'Nikola Jokić'}));
  assert.ok(getShotChargeDuration({name:'Ray Allen'})<getShotChargeDuration({name:'Clint Capela'}));
});

test('unlisted players use a stats-based fallback timing', () => {
  const guard=getShotChargeDuration({name:'Custom Guard',position:'PG',stats:{shooting:94,handle:92}});
  const center=getShotChargeDuration({name:'Custom Center',position:'C',stats:{shooting:60,handle:50}});
  assert.ok(guard<center);
});

test('gear is individualized instead of forcing every player into the same sleeve and wristband', async () => {
  const { getPlayerGearProfile } = await import('../src/player-style.js');
  const curry=getPlayerGearProfile('Stephen Curry');
  const kyrie=getPlayerGearProfile('Kyrie Irving');
  const klay=getPlayerGearProfile('Klay Thompson');
  assert.notEqual(curry.wristbands,klay.wristbands);
  assert.equal(kyrie.armSleeve,'right');
  assert.equal(klay.armSleeve,'none');
  assert.equal(curry.armSleeve,'none');
  assert.notEqual(curry.sockHeight,klay.sockHeight);
});

test('every roster player receives a valid individual equipment profile', async () => {
  const { playerTeamAssignments,getPlayerGearProfile } = await import('../src/player-style.js');
  for(const name of Object.keys(playerTeamAssignments)){
    const gear=getPlayerGearProfile(name);
    assert.ok(['left','right','none'].includes(gear.armSleeve),name);
    assert.ok(['left','right','both','none'].includes(gear.wristbands),name);
    assert.ok(gear.sockHeight>=.24&&gear.sockHeight<=.34,name);
  }
});

test('same-side players share every uniform color even when their NBA franchises differ',()=>{
  const curry=applyPlayerAppearance('Stephen Curry',{number:30});
  const luka=applyPlayerAppearance('Luka Dončić',{number:77});
  const shai=applyPlayerAppearance('Shai Gilgeous-Alexander',{number:2});
  const homeA=getPlayerUniformPalette({...curry,uniformSide:'home'});
  const homeB=getPlayerUniformPalette({...luka,uniformSide:'home'});
  const away=getPlayerUniformPalette({...shai,uniformSide:'away'});
  assert.deepEqual(homeA,homeB);
  assert.notDeepEqual(homeA,away);
  assert.notEqual(homeA.jerseyColor,away.jerseyColor);
  assert.notEqual(homeA.shortsColor,away.shortsColor);
  assert.equal(homeA.shoeColor,away.shoeColor);
});
test('without a match-side assignment, players retain their original NBA club palettes',()=>{
  const curry=applyPlayerAppearance('Stephen Curry',{number:30});
  const klay=applyPlayerAppearance('Klay Thompson',{number:31});
  assert.equal(getPlayerUniformPalette(curry).jerseyColor,0x1d428a);
  assert.notEqual(getPlayerUniformPalette(curry).jerseyColor,getPlayerUniformPalette(klay).jerseyColor);
});
