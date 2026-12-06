import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinnedModel } from 'three/addons/utils/SkeletonUtils.js';
import { BALL_PHYSICS, advanceBallFrame as simulateBallPhysicsFrame, calculatePassFlight, getOutOfBoundsRestartTeam, interpolatePassPosition, isTwoPointShot, solveBallisticVelocity } from './ball-physics.js';
import { calculateSpecialDribbleMove, resolvePlayerMovementInput, advanceMovementVelocity, evaluateMovementArc, calculateDriveBurstProfile, calculateAgilityMovementProfile, calculateStaminaProfile, advancePlayerStamina } from './player-movement.js';
import { DEFAULT_KEY_BINDINGS, normalizeKeyBindings, isPauseShortcut } from './key-bindings.js';
import { applyPlayerAppearance, getPlayerUniformPalette, getTeamBrand, getShotChargeDuration, getPlayerGearProfile } from './player-style.js';
import { resolveAthleteSkinWeights } from './athlete-skinning.js';
import { getStableThreeVThreeCameraTargets, dampCameraValue } from './camera-behavior.js';
import {
  getPlayerShotForm,getPlayerMotionProfile,evaluateShotPose,evaluateShotGatherPose,evaluateDribblePose,evaluateFinishPose,evaluateRunPose,advanceJumpMotion,
  getDribbleCyclePhase,evaluateSpecialDribbleBall,
  isInPaintArea,isGoodShotTiming,getShotTimingScore,
  calculateCpuDefenseTarget,isBlockInRange,chooseAttackLane,scoreCpuPassTarget,chooseCpuOffenseIntent,findPassInterceptor,chooseCpuDribbleMove,calculateOffBallSupportTarget,findBestBlocker,chooseDefensiveMark
} from './player-behavior.js';
import './style.css';
import { OWNED_PLAYER_RARITY_ORDER, sortOwnedPlayers } from './player-collection.js';

const $ = (id) => document.getElementById(id);
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (min, max) => min + Math.random() * (max - min);
const POSITION_LABELS = { PG:'포인트가드', SG:'슈팅가드', SF:'스몰포워드', PF:'파워포워드', C:'센터' };
const TIER_LABELS = { SUPERSTAR:'슈퍼스타', 'ELITE / STAR':'올스타' };
const RARITY_LABELS = { LEGEND:'전설', EPIC:'에픽', RARE:'레어', COMMON:'커먼' };
const STAT_LABELS = { shooting:'슛', handle:'드리블', speed:'속도', defense:'수비' };
const positionLabel = (position) => POSITION_LABELS[position] || position;
const tierLabel = (tier) => TIER_LABELS[tier] || tier;
const rarityLabel = (rarity) => RARITY_LABELS[rarity] || rarity;
const statLabel = (stat) => STAT_LABELS[stat] || stat;
const UI_TRANSLATIONS = [
  ['PLAY PAUSED · PRESS RESUME','일시정지됨 · 계속하기를 눌러 재개하세요'],
  ['PRESS E TO CHECK · THEN ATTACK','이동 키 또는 E를 눌러 체크볼을 시작하세요'],
  ['SET YOUR 3 PLAYER LINEUP FIRST','먼저 3인 팀을 편성하세요'],
  ['STARTING FIVE? NOT TODAY · LINEUP SAVED','팀 구성이 저장되었습니다'],
  ['CHOOSE THREE DIFFERENT PLAYERS','서로 다른 선수 3명을 선택하세요'],
  ['PLAYER NOT IN YOUR COLLECTION','보유하지 않은 선수입니다'],
  ['PASS TO TEAMMATES · P','동료에게 패스 · P'],
  ['SELECT YOUR PLAYER · TIP OFF','선수를 선택하고 경기를 시작하세요'],
  ['SIGNATURE BOOST','시그니처 능력 강화'],
  ['SHOT CLOCK VIOLATION','공격 제한 시간 위반'],
  ['PERFECT RELEASE','완벽한 슛 타이밍'],
  ['GREEN!','그린 릴리스!'],
  ['CONTESTED SHOT','수비 압박 슛'],
  ['GOOD RELEASE','좋은 슛 타이밍'],
  ['OUT OF BOUNDS','라인 아웃'],
  ['REBOUND AVAILABLE','리바운드 기회'],
  ['LIVE BALL · ATTACK','경기 시작 · 공격'],
  ['LIVE BALL · DEFEND','경기 시작 · 수비'],
  ['CHECK THE BALL','체크볼 대기'],
  ['DEFEND THE CHECK','체크볼 수비 대기'],
  ['CHOOSE YOUR PLAYER','선수를 선택하세요'],
  ['NOT ENOUGH COINS','코인이 부족합니다'],
  ['NEED COINS + TRAINING','코인과 훈련권이 필요합니다'],
  ['FIVE PLAYER PACK OPENED','선수 5명 영입 완료'],
  ['PLAYER PACK OPENED','선수 영입 완료'],
  ['KEY ALREADY IN USE','이미 사용 중인 키입니다'],
  ['KEY BINDING SAVED','키 설정 저장 완료'],
  ['DEFAULT KEYS RESTORED','기본 키 설정으로 복구했습니다'],
  ['SIGNATURE RECHARGING','시그니처 능력 재충전 중'],
  ['MOVE COOLDOWN','기술 재사용 대기 중'],
  ['ANKLE BREAK!','수비 돌파 성공!'],
  ['STEAL! · CHECK','스틸 성공 · 체크볼'],
  ['CPU STEAL · CHECK','상대 스틸 · 체크볼'],
  ['REACH IN','스틸 실패'],
  ['GET CLOSER','더 가까이 접근하세요'],
  ['DEFEND THE BALL','공을 가진 상대를 수비하세요'],
  ['BLOCK · REBOUND','블록 성공 · 리바운드'],
  ['CPU BLOCK · REBOUND','상대 블록 · 리바운드'],
  ['GET THE LOOSE BALL','루즈볼을 잡으세요'],
  ['TOO FAR','거리가 너무 멉니다'],
  ['SHOT IN THE AIR','공이 공중에 있습니다'],
  ['CHECK!','체크 완료!'],
  ['CHECK BALL','체크볼'],
  ['VICTORY','승리'],
  ['DEFEAT','패배'],
  ['GAME OVER','경기 종료'],
  ['GAME RECOVERED','게임 복구 완료'],
  ['YOUR PLAYER','내 선수'],
  ['OPPONENT','상대 선수'],
  ['BLUE SIDE','블루팀'],
  ['RED SIDE','레드팀'],
  ['DEFENSE ASSIST','수비 보조'],
  ['YOUR TEAM','우리 팀'],
  ['CPU REBOUND','상대 리바운드'],
  ['CPU RECEIVED THE PASS','상대가 패스받음'],
  ['PASS IN THE AIR','패스 이동 중'],
  ['CATCH · YOUR BALL','캐치 성공 · 우리 팀 공격'],
  ['CATCH & GO!','받고 바로 돌파!'],
  ['FIND THE OPEN MAN!','빈 공간의 동료를 찾으세요!'],
  ['PASS IS AVAILABLE IN 3V3','패스는 3대3에서만 가능합니다'],
  ['POINTS','점'],
  ['POINT','점'],
  ['COINS','코인'],
  ['LEVEL','레벨'],
  ['HOLD','누르고 있기'],
  ['RELEASE','놓기'],
  ['YOUR BALL','우리 팀 공격'],
  ['CPU BALL','상대 팀 공격'],
  ['SPLASH!','깔끔한 득점!'],
  ['POSTER!','포스터 덩크!'],
  ['BUCKET!','득점!']
];
function localizeUiText(value) {
  let text = String(value ?? '');
  for (const [english, korean] of UI_TRANSLATIONS) text = text.replaceAll(english, korean);
  return text;
}

let playerBaseScene = null;
const playerBaseLoader = new GLTFLoader();
const playerBasePromise = playerBaseLoader.loadAsync('/assets/player-base.glb')
  .then((gltf) => {
    playerBaseScene = gltf.scene;
    return playerBaseScene;
  })
  .catch((error) => {
    console.error('Rigged player asset could not be loaded; using the procedural fallback.', error);
    return null;
  });

let playerAthleteScene = null;
const playerAthleteLoader = new GLTFLoader();
const playerAthletePromise = playerAthleteLoader.loadAsync('/assets/player-athlete.glb')
  .then((gltf) => {
    playerAthleteScene = gltf.scene;
    return playerAthleteScene;
  })
  .catch((error) => {
    console.warn('Uploaded athlete model could not be loaded; keeping the original animated player.', error);
    return null;
  });

const roster = [];
const baseStats = {
  PG: { shooting: 84, handle: 94, speed: 88, drive: 80, dunk: 48, defense: 64, steal: 70, block: 38, rebound: 46, strength: 53, stamina: 88 },
  SG: { shooting: 85, handle: 82, speed: 84, drive: 82, dunk: 76, defense: 72, steal: 70, block: 52, rebound: 55, strength: 65, stamina: 86 },
  SF: { shooting: 81, handle: 78, speed: 78, drive: 82, dunk: 78, defense: 82, steal: 76, block: 66, rebound: 73, strength: 78, stamina: 87 },
  PF: { shooting: 70, handle: 67, speed: 68, drive: 82, dunk: 88, defense: 80, steal: 62, block: 80, rebound: 89, strength: 90, stamina: 86 },
  C:  { shooting: 68, handle: 58, speed: 60, drive: 68, dunk: 86, defense: 87, steal: 53, block: 93, rebound: 96, strength: 94, stamina: 84 }
};
const addRoster = (position, players) => {
  players.forEach(([name, tier, style, signature, boosts = {}]) => {
    const stats = { ...baseStats[position], ...boosts };
    stats.threePoint = Number.isFinite(boosts.threePoint) ? boosts.threePoint : stats.shooting;
    stats.agility = Number.isFinite(boosts.agility) ? boosts.agility : 80;
    roster.push({
      id: name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      name, position, tier, style, signature, stats
    });
  });
};

addRoster('PG', [
  ['Stephen Curry','SUPERSTAR','3PT · HANDLE','LIMITLESS RANGE',{shooting:108,threePoint:120,handle:104,speed:105,agility:120,drive:90,stamina:94,defense:57}],
  ['Shai Gilgeous-Alexander','SUPERSTAR','MIDRANGE · DRIVE','SHIFTS & SCORES',{shooting:88,handle:96,speed:90,drive:97,defense:79}],
  ['Luka Dončić','SUPERSTAR','PASS · STEPBACK','LUKA MAGIC',{shooting:94,handle:94,speed:68,drive:90,strength:86}],
  ['Kyrie Irving','SUPERSTAR','HANDLE · FINISH','UNCLE DREW',{shooting:91,handle:100,speed:93,drive:96,dunk:63}],
  ['James Harden','SUPERSTAR','STEPBACK · 3PT','COOKING',{shooting:94,handle:97,speed:77,drive:86,strength:78}],
  ['Chris Paul','SUPERSTAR','PASS · STEAL','POINT GOD',{shooting:86,handle:92,speed:75,defense:87,steal:94}],
  ['Derrick Rose','ELITE / STAR','SPEED · LAYUP','ROSE EXPLOSION',{shooting:68,handle:88,speed:99,drive:98,dunk:88}],
  ['Russell Westbrook','ELITE / STAR','SPEED · DUNK','BRODIE RUSH',{shooting:67,handle:86,speed:99,drive:92,dunk:96,rebound:72,strength:84}],
  ['Jamal Murray','ELITE / STAR','3PT · MIDRANGE','BLUE ARROW',{shooting:91,handle:88,speed:82,drive:81}],
  ['Lonzo Ball','ELITE / STAR','PASS · DEFENSE','TRANSITION VISION',{shooting:81,handle:82,speed:84,defense:91,steal:88}]
]);
addRoster('SG', [
  ['Dwyane Wade','SUPERSTAR','DRIVE · BLOCK','FLASH',{shooting:78,handle:92,speed:94,drive:98,dunk:89,defense:87,block:77}],
  ['Manu Ginóbili','SUPERSTAR','EURO · PASS','GINÓBILI EURO',{shooting:86,handle:94,drive:92,speed:86}],
  ['Klay Thompson','ELITE / STAR','3PT · DEFENSE','CATCH & FIRE',{shooting:98,handle:72,speed:76,defense:88,steal:76}],
  ['Devin Booker','ELITE / STAR','MIDRANGE · 3PT','TOUGH SHOT',{shooting:96,handle:90,drive:84}],
  ['Anthony Edwards','ELITE / STAR','DUNK · 3PT','ANT-MAN TAKEOFF',{shooting:87,handle:87,speed:94,drive:91,dunk:98,strength:88}],
  ['Zach LaVine','ELITE / STAR','DUNK · 3PT','FLIGHT 8',{shooting:89,handle:88,speed:97,drive:90,dunk:100}],
  ['DeMar DeRozan','ELITE / STAR','MIDRANGE · DRIVE','MIDRANGE MASTER',{shooting:88,handle:87,drive:92,speed:79,dunk:73}],
  ['Ray Allen','ELITE / STAR','3PT · QUICK RELEASE','RAY OF LIGHT',{shooting:100,handle:78,speed:87}],
  ['Dennis Schröder','ELITE / STAR','SPEED · STEAL','QUICK STRIKE',{shooting:74,handle:89,speed:96,drive:86,steal:88}],
  ['Seth Curry','ELITE / STAR','PURE 3PT','SNIPER',{shooting:97,handle:78,speed:81}],
  ['Jordan Clarkson','ELITE / STAR','HANDLE · SCORING','MICROWAVE',{shooting:85,handle:91,speed:87,drive:88}]
]);
addRoster('SF', [
  ['LeBron James','SUPERSTAR','POWER · BLOCK','KING POWER',{shooting:85,handle:91,speed:88,drive:97,dunk:98,defense:91,block:90,strength:99,rebound:86}],
  ['Kevin Durant','SUPERSTAR','MIDRANGE · 3PT','UNGUARDABLE',{shooting:99,handle:91,speed:82,drive:87,dunk:82,defense:78}],
  ['Kawhi Leonard','SUPERSTAR','DEFENSE · STEAL','THE KLAW',{shooting:90,handle:83,speed:78,drive:82,defense:100,steal:98,strength:88}],
  ['Jayson Tatum','SUPERSTAR','ALL-AROUND','TWO-WAY STAR',{shooting:91,handle:88,speed:82,drive:89,dunk:87,defense:89,rebound:83}],
  ['Paul George','SUPERSTAR','3&D · STEAL','PG TWO-WAY',{shooting:94,handle:87,speed:85,drive:82,defense:91,steal:90}],
  ['Jaylen Brown','SUPERSTAR','DRIVE · DUNK','BROWN BURST',{shooting:83,handle:83,speed:91,drive:93,dunk:91,defense:86,strength:87}],
  ['Jimmy Butler','SUPERSTAR','DEFENSE · CLUTCH','PLAYOFF JIMMY',{shooting:82,handle:86,speed:80,drive:91,defense:96,steal:91,strength:88}],
  ['Paul Pierce','ELITE / STAR','MIDRANGE · STRENGTH','THE TRUTH',{shooting:91,handle:81,speed:68,drive:79,strength:86}],
  ['Andrew Wiggins','ELITE / STAR','DEFENSE · DUNK','TWO-WAY FLIGHT',{shooting:81,handle:79,speed:87,drive:86,dunk:91,defense:83}],
  ['Mikal Bridges','ELITE / STAR','3&D · DEFENSE','IRON MAN',{shooting:88,handle:78,speed:88,defense:94,steal:88}],
  ['Dillon Brooks','ELITE / STAR','DEFENSE · STEAL','LOCKDOWN EDGE',{shooting:75,handle:72,speed:79,defense:91,steal:86,strength:83}],
  ['Gordon Hayward','ELITE / STAR','MIDRANGE · PLAYMAKING','ALL-ROUND CRAFT',{shooting:86,handle:84,drive:80,pass:82}]
]);
addRoster('PF', [
  ['Giannis Antetokounmpo','SUPERSTAR','DUNK · REBOUND','GREEK FREAK',{shooting:68,handle:88,speed:94,drive:100,dunk:100,defense:94,block:92,rebound:96,strength:100}],
  ['Karl Malone','SUPERSTAR','STRENGTH · MIDRANGE','MAILMAN DELIVERY',{shooting:85,handle:72,speed:70,drive:90,dunk:90,defense:83,rebound:95,strength:100}],
  ['Dirk Nowitzki','SUPERSTAR','MIDRANGE · 3PT','ONE-LEGGED FADE',{shooting:99,handle:78,speed:62,drive:70,defense:66}],
  ['Jaren Jackson Jr.','ELITE / STAR','BLOCK · 3PT','SWAT & SPACE',{shooting:84,block:96,defense:91,rebound:82}],
  ['Zion Williamson','ELITE / STAR','DUNK · STRENGTH','ZION FORCE',{shooting:62,handle:82,speed:86,drive:98,dunk:100,strength:100,rebound:82}],
  ['Blake Griffin','ELITE / STAR','DUNK · REBOUND','POSTER MACHINE',{shooting:79,handle:82,speed:82,drive:88,dunk:98,rebound:86,strength:90}],
  ['Dennis Rodman','ELITE / STAR','REBOUND · DEFENSE','THE WORM',{shooting:45,handle:61,speed:80,drive:56,dunk:58,defense:99,rebound:100,strength:92,block:83}],
  ['Lauri Markkanen','ELITE / STAR','3PT · MIDRANGE','FINNISH FINISHER',{shooting:95,handle:75,speed:76,drive:79,dunk:78,rebound:82}],
  ['Draymond Green','ELITE / STAR','DEFENSE · PASS','SMALL BALL ENGINE',{shooting:68,handle:80,defense:98,block:88,pass:96,rebound:83,strength:88}],
  ['Kyle Anderson','ELITE / STAR','DEFENSE · PLAYMAKING','SLOW-MO CONTROL',{shooting:73,handle:83,speed:55,defense:84,pass:88}],
  ['Jonathan Kuminga','ELITE / STAR','DUNK · SPEED','KUMINGA RISE',{shooting:75,handle:81,speed:91,drive:91,dunk:96}]
]);
addRoster('C', [
  ['Victor Wembanyama','SUPERSTAR','BLOCK · 3PT','ALIEN REACH',{shooting:87,handle:76,speed:83,drive:82,dunk:92,defense:98,block:100,rebound:96,strength:85}],
  ['Nikola Jokić','SUPERSTAR','PASS · REBOUND','JOKER VISION',{shooting:91,handle:83,speed:64,drive:83,dunk:68,defense:82,block:74,rebound:99,strength:93}],
  ['Joel Embiid','SUPERSTAR','MIDRANGE · BLOCK','PROCESS POWER',{shooting:88,handle:79,speed:71,drive:88,dunk:91,defense:94,block:95,rebound:96,strength:99}],
  ['Anthony Davis','SUPERSTAR','BLOCK · DEFENSE','BROW LOCK',{shooting:80,handle:78,speed:87,drive:88,dunk:92,defense:99,block:99,rebound:96}],
  ['Hakeem Olajuwon','SUPERSTAR','POST · BLOCK','DREAM SHAKE',{shooting:78,handle:87,speed:83,drive:91,dunk:86,defense:100,block:99,rebound:98}],
  ['Pau Gasol','SUPERSTAR','REBOUND · MIDRANGE','SPANISH TOUCH',{shooting:85,handle:72,speed:66,drive:80,dunk:77,defense:88,block:87,rebound:94}],
  ['Bam Adebayo','ELITE / STAR','DEFENSE · SPEED','SWITCH EVERYTHING',{shooting:75,handle:76,speed:87,drive:82,dunk:84,defense:96,block:88,rebound:89}],
  ['Ben Wallace','ELITE / STAR','BLOCK · REBOUND','BEN WALLACE WALL',{shooting:43,handle:50,speed:68,drive:55,dunk:78,defense:100,block:100,rebound:100,strength:100}],
  ['Clint Capela','ELITE / STAR','BLOCK · REBOUND','LOB THREAT',{shooting:52,handle:48,speed:76,drive:73,dunk:92,defense:91,block:94,rebound:97}],
  ['Jusuf Nurkić','ELITE / STAR','STRENGTH · SCREEN','BOSNIAN BEAST',{shooting:72,handle:59,speed:57,drive:70,dunk:78,defense:82,block:82,rebound:94,strength:97}],
  ['Steven Adams','ELITE / STAR','STRENGTH · REBOUND','KIWI POWER',{shooting:42,handle:48,speed:57,drive:62,dunk:84,defense:86,block:84,rebound:99,strength:100}]
]);

const signatureStat = (player) => {
  const p = player.position;
  if (player.name.includes('Curry') || player.name.includes('Allen') || player.name.includes('Thompson') || player.name.includes('Nowitzki') || player.name.includes('Markkanen') || player.name.includes('Durant')) return ['shooting', 19];
  if (player.name.includes('Wembanyama') || player.name.includes('Wallace') || player.name.includes('Davis') || player.name.includes('Olajuwon') || player.name.includes('Jackson')) return ['block', 20];
  if (player.name.includes('Giannis') || player.name.includes('Zion') || player.name.includes('Rose') || player.name.includes('Westbrook') || player.name.includes('Edwards') || player.name.includes('LaVine') || player.name.includes('LeBron')) return ['drive', 18];
  if (player.name.includes('Kawhi') || player.name.includes('Butler') || player.name.includes('Paul')) return ['defense', 18];
  if (p === 'C' || p === 'PF') return ['rebound', 18];
  return ['handle', 18];
};


const SAVE_KEY = 'courtside-streetleague-save-v1';
const STARTER_IDS = ['lonzo-ball','mikal-bridges','clint-capela'];
const LEGENDARY_IDS = new Set([
  'stephen-curry','shai-gilgeous-alexander','luka-doncic','kyrie-irving',
  'lebron-james','kevin-durant','giannis-antetokounmpo','victor-wembanyama',
  'nikola-jokic','hakeem-olajuwon'
]);
const rarityOf = (player) => LEGENDARY_IDS.has(player.id) ? 'LEGEND' : player.rarity === 'COMMON' ? 'COMMON' : player.tier === 'SUPERSTAR' ? 'EPIC' : 'RARE';
const defaultSave = () => ({
  version: 1, coins: 2600, training: 4, wins: 0, matches: 0,
  owned: {
    'lonzo-ball': { level: 1, copies: 1 },
    'mikal-bridges': { level: 1, copies: 1 },
    'clint-capela': { level: 1, copies: 1 }
  },
  lineup: [...STARTER_IDS]
});
function loadPlayerSave() {
  let stored = null;
  try { stored = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); } catch {}
  if (!stored || typeof stored !== 'object') return defaultSave();
  const save = {
    ...defaultSave(),
    ...stored,
    owned: stored.owned && typeof stored.owned === 'object' ? { ...stored.owned } : {}
  };
  if (!Object.keys(save.owned).length) {
    save.owned = { ...defaultSave().owned };
    save.coins = Math.max(Number(save.coins) || 0, 1800);
    save.training = Math.max(Number(save.training) || 0, 3);
  }
  for (const id of STARTER_IDS) {
    if (!save.owned[id]) save.owned[id] = { level: 1, copies: 1 };
  }
  save.coins = Math.max(0, Number(save.coins) || 0);
  save.training = Math.max(0, Number(save.training) || 0);
  save.wins = Math.max(0, Number(save.wins) || 0);
  save.matches = Math.max(0, Number(save.matches) || 0);
  const validLineup = Array.isArray(save.lineup) ? save.lineup.filter((id, index, all) =>
    save.owned[id] && all.indexOf(id) === index && roster.some(p => p.id === id)
  ) : [];
  save.lineup = [...validLineup, ...STARTER_IDS.filter(id => !validLineup.includes(id))].slice(0, 3);
  return save;
}
let playerSave = loadPlayerSave();
let selectedCardId = STARTER_IDS[0];
let latestPackPulls = [];
let selectedMode = '1v1';
function persistPlayerSave() {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(playerSave)); } catch (error) {
    console.warn('Player save could not be stored in this browser.', error);
  }
}
function ownedPlayers() {
  const players = Object.keys(playerSave.owned)
    .map(id => roster.find(player => player.id === id))
    .filter(Boolean);
  return sortOwnedPlayers(players, rarityOf);
}
function progressPlayerData(base) {
  const record = playerSave.owned[base.id];
  const level = Math.max(1, Math.min(10, Number(record?.level) || 1));
  const increase = (level - 1) * 2;
  const stats = Object.fromEntries(Object.entries(base.stats).map(([key,value]) =>
    [key, Math.min(120, value + increase)]
  ));
  return { ...base, stats, progressionLevel: level };
}
function randomFrom(list) {
  return list[Math.floor(Math.random() * list.length)] || roster[0];
}
function rollPlayerFromPack() {
  const roll = Math.random();
  const legendary = roster.filter(p => rarityOf(p) === 'LEGEND');
  const epic = roster.filter(p => rarityOf(p) === 'EPIC');
  const rare = roster.filter(p => rarityOf(p) === 'RARE');
  if (roll < .06) return randomFrom(legendary);
  if (roll < .34) return randomFrom(epic);
  return randomFrom(rare);
}
function rarityStars(rarity) {
  return rarity === 'LEGEND' ? '★★★★★' : rarity === 'EPIC' ? '★★★★' : '★★★';
}
function populateOwnedPlayerSelect(select, fallbackId = null) {
  if (!select) return;
  const owned = ownedPlayers();
  const previous = select.value;
  select.innerHTML = '';
  for (const rarity of OWNED_PLAYER_RARITY_ORDER) {
    const tierPlayers = owned.filter(player => rarityOf(player) === rarity);
    if (!tierPlayers.length) continue;
    const group = document.createElement('optgroup');
    group.label = rarityLabel(rarity);
    for (const player of tierPlayers) {
      const option = document.createElement('option');
      option.value = player.id;
      option.textContent = player.name + ' · 레벨 ' + (playerSave.owned[player.id]?.level || 1);
      group.appendChild(option);
    }
    select.appendChild(group);
  }
  const preferred = owned.some(player => player.id === previous)
    ? previous
    : owned.some(player => player.id === fallbackId)
      ? fallbackId
      : owned[0]?.id;
  if (preferred) select.value = preferred;
}
function refreshOwnedPlayerSelects() {
  populateOwnedPlayerSelect(playerSelect, playerSave.lineup[0]);
}
function refreshTeamSlots() {
  const slots = [ $('team-slot-1'), $('team-slot-2'), $('team-slot-3') ];
  slots.forEach((select,index) => {
    if (!select) return;
    const previous = playerSave.lineup[index] || STARTER_IDS[index];
    populateOwnedPlayerSelect(select, previous);
  });
}
function renderPackResults() {
  const result = $('pack-results');
  if (!result) return;
  if (!latestPackPulls.length) {
    result.innerHTML = '<div class="pack-empty">선수 팩을 열어 새로운 선수를 영입하세요.</div>';
    return;
  }
  result.innerHTML = latestPackPulls.map(({player,duplicate}) =>
    '<div class="pull-result rarity-' + rarityOf(player).toLowerCase() + '">' +
      '<span class="pull-stars">' + rarityStars(rarityOf(player)) + '</span>' +
      '<strong>' + player.name + '</strong>' +
      '<small>' + positionLabel(player.position) + ' · ' + rarityLabel(rarityOf(player)) + (duplicate ? ' · 중복 → 훈련권' : ' · 신규 선수') + '</small>' +
    '</div>'
  ).join('');
}
function renderSelectedCard() {
  const panel = $('selected-card');
  const upgradeButton = $('upgrade-player-btn');
  if (!panel || !upgradeButton) return;
  const player = roster.find(p => p.id === selectedCardId && playerSave.owned[p.id]);
  if (!player) {
    panel.innerHTML = '<div class="selected-empty">선수를 선택해.</div>';
    upgradeButton.disabled = true;
    return;
  }
  const record = playerSave.owned[player.id];
  const level = Math.max(1, Number(record.level) || 1);
  const rarity = rarityOf(player);
  const nextCost = 350 + level * 250;
  panel.innerHTML =
    '<div class="selected-rarity rarity-' + rarity.toLowerCase() + '">' + rarityLabel(rarity) + ' 선수 · ' + rarityStars(rarity) + '</div>' +
    '<div class="selected-name">' + player.name + '</div>' +
    '<div class="selected-meta">' + positionLabel(player.position) + ' · ' + player.style + '</div>' +
    '<div class="selected-level">레벨 <strong>' + level + '</strong><span> / 10</span></div>' +
    '<div class="level-track"><i style="width:' + (level * 10) + '%"></i></div>' +
    '<div class="selected-stats">' +
      '<span>슛 <b>' + Math.min(120,player.stats.shooting + (level-1)*2) + '</b></span>' +
      '<span>3점슛 <b>' + Math.min(120,player.stats.threePoint + (level-1)*2) + '</b></span>' +
      '<span>드리블 <b>' + Math.min(120,player.stats.handle + (level-1)*2) + '</b></span>' +
      '<span>속도 <b>' + Math.min(120,player.stats.speed + (level-1)*2) + '</b></span>' +
      '<span>민첩 <b>' + Math.min(120,player.stats.agility + (level-1)*2) + '</b></span>' +
      '<span>수비 <b>' + Math.min(120,player.stats.defense + (level-1)*2) + '</b></span>' +
    '</div>' +
    '<div class="upgrade-cost">다음 강화 · ' + nextCost.toLocaleString() + ' 코인 + 훈련권 1개</div>';
  upgradeButton.textContent = level >= 10 ? '최대 레벨 달성' : '선수 강화  ↗';
  upgradeButton.disabled = level >= 10 || playerSave.coins < nextCost || playerSave.training < 1;
}
function renderCollection() {
  const grid = $('collection-grid');
  if (!grid) return;
  $('collection-coins').textContent = playerSave.coins.toLocaleString();
  $('collection-training').textContent = playerSave.training.toLocaleString();
  $('collection-count').textContent = ownedPlayers().length + ' / ' + roster.length;
  grid.innerHTML = ownedPlayers().map(player => {
    const rarity = rarityOf(player);
    const level = playerSave.owned[player.id]?.level || 1;
    const selected = player.id === selectedCardId ? ' selected' : '';
    return '<button class="collection-card rarity-' + rarity.toLowerCase() + selected + '" data-card-id="' + player.id + '">' +
      '<span class="collection-card-stars">' + rarityStars(rarity) + '</span>' +
      '<strong>' + player.name + '</strong>' +
      '<small>' + positionLabel(player.position) + ' · 레벨 ' + level + '</small>' +
    '</button>';
  }).join('');
  renderPackResults();
  renderSelectedCard();
  refreshOwnedPlayerSelects();
  refreshTeamSlots();
  updatePickMeta();
}
function drawPlayerPack(amount) {
  const cost = amount === 5 ? 2200 : 500;
  if (playerSave.coins < cost) {
    showToast('NOT ENOUGH COINS', '#ff9a7a');
    return;
  }
  playerSave.coins -= cost;
  latestPackPulls = [];
  for (let i=0;i<amount;i++) {
    const player = rollPlayerFromPack();
    const duplicate = Boolean(playerSave.owned[player.id]);
    if (duplicate) {
      playerSave.owned[player.id].copies = (playerSave.owned[player.id].copies || 1) + 1;
      playerSave.training += 1;
      playerSave.coins += 100;
    } else {
      playerSave.owned[player.id] = { level: 1, copies: 1 };
    }
    latestPackPulls.push({player,duplicate});
    selectedCardId = player.id;
  }
  persistPlayerSave();
  renderCollection();
  showToast(amount === 5 ? 'FIVE PLAYER PACK OPENED' : 'PLAYER PACK OPENED', '#ffd27e');
}
function upgradeSelectedPlayer() {
  const player = roster.find(p => p.id === selectedCardId && playerSave.owned[p.id]);
  if (!player) return;
  const record = playerSave.owned[player.id];
  const level = Math.max(1, Number(record.level) || 1);
  if (level >= 10) return;
  const cost = 350 + level * 250;
  if (playerSave.coins < cost || playerSave.training < 1) {
    showToast('NEED COINS + TRAINING', '#ff9a7a');
    return;
  }
  playerSave.coins -= cost;
  playerSave.training -= 1;
  record.level = level + 1;
  persistPlayerSave();
  renderCollection();
  showToast(player.name.toUpperCase() + ' · LEVEL ' + (level+1), '#8ee5c7');
}
function saveTeamLineup() {
  const slots = [ $('team-slot-1'), $('team-slot-2'), $('team-slot-3') ];
  const ids = slots.map(select => select?.value).filter(Boolean);
  if (ids.length !== 3 || new Set(ids).size !== 3) {
    showToast('CHOOSE THREE DIFFERENT PLAYERS', '#ff9a7a');
    return;
  }
  if (ids.some(id => !playerSave.owned[id])) {
    showToast('PLAYER NOT IN YOUR COLLECTION', '#ff9a7a');
    return;
  }
  playerSave.lineup = ids;
  persistPlayerSave();
  $('team-screen').classList.add('hidden');
  renderCollection();
  showToast('STARTING FIVE? NOT TODAY · LINEUP SAVED', '#8ee5c7');
}
function openCollectionScreen() {
  renderCollection();
  $('collection-screen').classList.remove('hidden');
}
function openTeamScreen() {
  refreshTeamSlots();
  $('team-screen').classList.remove('hidden');
}

const playerSelect = $('player-select');
const opponentSelect = $('opponent-select');
const fillRoster = (select, players = roster) => {
  ['PG','SG','SF','PF','C'].forEach((pos) => {
    const group = document.createElement('optgroup');
    group.label = pos;
    players.filter((p) => p.position === pos).forEach((p) => {
      const option = document.createElement('option');
      option.value = p.id;
      option.textContent = p.name;
      group.appendChild(option);
    });
    select.appendChild(group);
  });
};
populateOwnedPlayerSelect(playerSelect, playerSave.lineup[0]);
fillRoster(opponentSelect, roster);
playerSelect.value = playerSave.lineup[0] || STARTER_IDS[0];
opponentSelect.value = roster.find((p) => p.name === 'Kawhi Leonard').id;

const getSelected = (select) => roster.find((p) => p.id === select.value) || roster[0];
const updatePickMeta = () => {
  const a = getSelected(playerSelect);
  const b = getSelected(opponentSelect);
  $('player-meta').textContent = positionLabel(a.position) + ' · ' + tierLabel(a.tier) + ' · ' + a.signature;
  $('opponent-meta').textContent = positionLabel(b.position) + ' · ' + tierLabel(b.tier) + ' · ' + b.signature;
};
playerSelect.addEventListener('change', updatePickMeta);
opponentSelect.addEventListener('change', updatePickMeta);
updatePickMeta();
renderCollection();
const teamSlotSelects = [ $('team-slot-1'), $('team-slot-2'), $('team-slot-3') ];
$('collection-grid').addEventListener('click',(event)=>{
  const card=event.target.closest('[data-card-id]');
  if(!card)return;
  selectedCardId=card.dataset.cardId;
  renderCollection();
});
$('open-collection-btn').addEventListener('click',openCollectionScreen);
$('close-collection-btn').addEventListener('click',()=>$('collection-screen').classList.add('hidden'));
$('open-team-btn').addEventListener('click',openTeamScreen);
$('close-team-btn').addEventListener('click',()=>$('team-screen').classList.add('hidden'));
$('save-team-btn').addEventListener('click',saveTeamLineup);
$('open-box-btn').addEventListener('click',()=>drawPlayerPack(1));
$('open-five-box-btn').addEventListener('click',()=>drawPlayerPack(5));
$('upgrade-player-btn').addEventListener('click',upgradeSelectedPlayer);
document.querySelectorAll('[data-mode]').forEach(button=>{
  button.addEventListener('click',()=>{
    selectedMode=button.dataset.mode;
    applyCourtMode();
    document.querySelectorAll('[data-mode]').forEach(item=>{
      const active=item===button;
      item.classList.toggle('active',active);
      item.setAttribute('aria-pressed',String(active));
    });
    $('menu-mode-tag').textContent=selectedMode==='3v3'?'풀코트 3대3 팀전':'1대1 개인전';
    $('start-btn').innerHTML=selectedMode==='3v3'
      ?'<span><small>TIP-OFF READY · 3V3</small>경기 시작 · 3대3</span><b>↗</b>'
      :'<span><small>TIP-OFF READY</small>경기 시작</span><b>↗</b>';
    $('top-mode-label').textContent=selectedMode==='3v3'?'스트리트 리그 · 풀코트 3대3':'스트리트 리그 · 1대1';
  });
});

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x39525b);
scene.fog = new THREE.Fog(0x39525b, 44, 96);
const camera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.1, 100);
camera.position.set(0, 5.25, 12.45);
camera.lookAt(0, 1.25, -2.0);
const renderer = new THREE.WebGLRenderer({ antialias: innerWidth >= 760, alpha: false, powerPreference: 'high-performance' });
const renderPixelRatio = () => Math.min(devicePixelRatio || 1, innerWidth < 760 ? 1.0 : 1.2);
renderer.setPixelRatio(renderPixelRatio());
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = innerWidth >= 760;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.98;
$('game-root').appendChild(renderer.domElement);
const composer = new EffectComposer(renderer);
composer.setPixelRatio(renderPixelRatio());
composer.setSize(innerWidth, innerHeight);
composer.addPass(new RenderPass(scene, camera));
const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(innerWidth, innerHeight),
  innerWidth < 1000 ? 0.04 : 0.10,
  0.24,
  1.08
);
bloomPass.enabled = innerWidth >= 1000;
composer.addPass(bloomPass);
composer.addPass(new OutputPass());

scene.add(new THREE.HemisphereLight(0xd8f1f5, 0x465c55, 1.28));
const keyLight = new THREE.DirectionalLight(0xffedcf, 2.65);
keyLight.position.set(-7, 15, 9);
keyLight.castShadow = innerWidth >= 760;
keyLight.shadow.mapSize.set(innerWidth < 760 ? 512 : 768, innerWidth < 760 ? 512 : 768);
keyLight.shadow.camera.near = 1;
keyLight.shadow.camera.far = 34;
keyLight.shadow.normalBias = 0.025;
keyLight.shadow.camera.left = -12;
keyLight.shadow.camera.right = 12;
keyLight.shadow.camera.top = 12;
keyLight.shadow.camera.bottom = -12;
keyLight.shadow.bias = -0.0003;
scene.add(keyLight);
const rimLight = new THREE.PointLight(0x55cbd1, 5.5, 24, 2);
rimLight.position.set(0, 6.5, -6);
scene.add(rimLight);
const fillLight = new THREE.PointLight(0xffd08b, 4.2, 28, 2);
fillLight.position.set(8, 6, 4);
scene.add(fillLight);

const floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshStandardMaterial({ color: 0x718781, roughness: 0.98 }));
floor.rotation.x = -Math.PI / 2;
floor.position.y = -0.09;
floor.receiveShadow = true;
scene.add(floor);

const court = new THREE.Group();
scene.add(court);
const woodCanvas = document.createElement('canvas');
woodCanvas.width = 1024;
woodCanvas.height = 1024;
const woodCtx = woodCanvas.getContext('2d');
// Weathered pale concrete with fine aggregate and subtle court-use marks.
woodCtx.fillStyle = '#929f98';
woodCtx.fillRect(0, 0, 1024, 1024);
const concreteWash = woodCtx.createLinearGradient(0, 0, 1024, 1024);
concreteWash.addColorStop(0, 'rgba(245,249,239,.12)');
concreteWash.addColorStop(.52, 'rgba(87,119,110,.08)');
concreteWash.addColorStop(1, 'rgba(36,68,67,.22)');
woodCtx.fillStyle = concreteWash;
woodCtx.fillRect(0, 0, 1024, 1024);
for (let i = 0; i < 19000; i++) {
  const x = Math.random() * 1024, y = Math.random() * 1024;
  const radius = .35 + Math.random() * 1.65;
  const shade = Math.random() > .5 ? '255,255,255' : '62,88,83';
  woodCtx.fillStyle = 'rgba(' + shade + ',' + (0.018 + Math.random() * .065) + ')';
  woodCtx.beginPath();
  woodCtx.arc(x, y, radius, 0, Math.PI * 2);
  woodCtx.fill();
}
for (let i = 0; i < 50; i++) {
  const x = Math.random() * 1024, y = Math.random() * 1024;
  woodCtx.strokeStyle = 'rgba(68,99,94,.075)';
  woodCtx.lineWidth = 1 + Math.random() * 1.8;
  woodCtx.beginPath();
  woodCtx.moveTo(x, y);
  woodCtx.lineTo(x + rand(10, 68), y + rand(-4, 6));
  woodCtx.stroke();
}
const woodTexture = new THREE.CanvasTexture(woodCanvas);
woodTexture.colorSpace = THREE.SRGBColorSpace;
woodTexture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
woodTexture.wrapS = THREE.ClampToEdgeWrapping;
woodTexture.wrapT = THREE.ClampToEdgeWrapping;
const woodMaterial = new THREE.MeshStandardMaterial({
  map: woodTexture,
  bumpMap: woodTexture,
  bumpScale: .022,
  color: 0xe5ebe5,
  roughness: .96,
  metalness: 0
});
const wood = new THREE.Mesh(new THREE.PlaneGeometry(15.2, 14.2), woodMaterial);
wood.rotation.x = -Math.PI / 2;
wood.position.y = 0;
wood.receiveShadow = true;
court.add(wood);
const paintedKey = new THREE.Mesh(
  new THREE.PlaneGeometry(4.8, 4.65),
  new THREE.MeshBasicMaterial({ color: 0x37969b, transparent: true, opacity: .3, depthWrite: false, side: THREE.DoubleSide })
);
paintedKey.rotation.x = -Math.PI / 2;
paintedKey.position.set(0, .008, -3.4);
court.add(paintedKey);
const paintedCenter = new THREE.Mesh(
  new THREE.RingGeometry(1.58, 1.72, 64),
  new THREE.MeshBasicMaterial({ color: 0x245f68, transparent: true, opacity: .78, side: THREE.DoubleSide })
);
paintedCenter.rotation.x = -Math.PI / 2;
paintedCenter.position.set(0, .012, .25);
court.add(paintedCenter);

const lineMaterial = new THREE.LineBasicMaterial({ color: 0x285d64, transparent: true, opacity: 0.94 });
const makeLine = (points, material = lineMaterial) => {
  const geometry = new THREE.BufferGeometry().setFromPoints(points.map(([x,y,z]) => new THREE.Vector3(x,y,z)));
  const line = new THREE.Line(geometry, material);
  court.add(line);
  return line;
};
const rectLine = (x1,z1,x2,z2,y=0.018) => makeLine([[x1,y,z1],[x2,y,z1],[x2,y,z2],[x1,y,z2],[x1,y,z1]]);
const arcLine = (cx,cz,r,start,end,segments=72,y=0.02) => {
  const points=[];
  for(let i=0;i<=segments;i++){const a=start+(end-start)*i/segments;points.push([cx+Math.cos(a)*r,y,cz+Math.sin(a)*r]);}
  makeLine(points);
};
rectLine(-7.5,-7,7.5,7);
rectLine(-2.45,-5.75,2.45,-1.05);
rectLine(-2.45,-5.75,2.45,-1.05,0.022);
makeLine([[-7.5,-0+0.02,0],[7.5,0.02,0]]);
arcLine(0,-1.05,1.8,0,Math.PI,48);
arcLine(0,-5.75,0.58,0,Math.PI*2,48);
arcLine(0,-5.7,6.55,Math.PI*0.07,Math.PI*0.93,96);
makeLine([[-6.55,0.02,-5.7],[-6.55,0.02,-7]]);
makeLine([[6.55,0.02,-5.7],[6.55,0.02,-7]]);
arcLine(0,0.15,1.6,Math.PI,Math.PI*2,48);
const centerCircle = new THREE.Mesh(new THREE.RingGeometry(1.55,1.58,64), new THREE.MeshBasicMaterial({color:0xffe5c6,side:THREE.DoubleSide}));
centerCircle.rotation.x=-Math.PI/2;centerCircle.position.set(0,0.02,0.25);court.add(centerCircle);
const courtMarkCanvas = document.createElement('canvas');
courtMarkCanvas.width = 1024;
courtMarkCanvas.height = 180;
const courtMarkCtx = courtMarkCanvas.getContext('2d');
courtMarkCtx.clearRect(0, 0, 1024, 180);
courtMarkCtx.textAlign = 'center';
courtMarkCtx.textBaseline = 'middle';
courtMarkCtx.font = '900 92px Arial';
courtMarkCtx.fillStyle = 'rgba(255, 255, 255, .94)';
courtMarkCtx.fillText('COURTSIDE', 512, 83);
courtMarkCtx.font = '800 25px Arial';
courtMarkCtx.fillStyle = 'rgba(255, 236, 186, .96)';
courtMarkCtx.fillText('STREET LEAGUE  ·  1 ON 1', 512, 143);
const courtMarkTexture = new THREE.CanvasTexture(courtMarkCanvas);
courtMarkTexture.colorSpace = THREE.SRGBColorSpace;
const courtMark = new THREE.Mesh(
  new THREE.PlaneGeometry(4.4, .78),
  new THREE.MeshBasicMaterial({map:courtMarkTexture,transparent:true,depthWrite:false,side:THREE.DoubleSide})
);
courtMark.rotation.x=-Math.PI/2;
courtMark.position.set(0,.026,.85);
court.add(courtMark);

// The 3v3 mode uses a true full-court layout. Keep the original 1v1 court intact.
const fullCourt=new THREE.Group();
const fullCourtWood=new THREE.Mesh(new THREE.PlaneGeometry(15.2,28.4),woodMaterial);
fullCourtWood.rotation.x=-Math.PI/2;
fullCourtWood.receiveShadow=true;
fullCourt.add(fullCourtWood);
const fullPaintMaterial=new THREE.MeshBasicMaterial({color:0x37969b,transparent:true,opacity:.3,depthWrite:false,side:THREE.DoubleSide});
const fullLineMaterial=new THREE.LineBasicMaterial({color:0x285d64,transparent:true,opacity:.94});
const fullMakeLine=(points,material=fullLineMaterial)=>{
  const geometry=new THREE.BufferGeometry().setFromPoints(points.map(([x,y,z])=>new THREE.Vector3(x,y,z)));
  const line=new THREE.Line(geometry,material);
  fullCourt.add(line);
  return line;
};
const fullRect=(x1,z1,x2,z2,y=.018)=>fullMakeLine([[x1,y,z1],[x2,y,z1],[x2,y,z2],[x1,y,z2],[x1,y,z1]]);
const fullArc=(cx,cz,r,start,end,segments=80,y=.02)=>{
  const points=[];
  for(let i=0;i<=segments;i++){const a=start+(end-start)*i/segments;points.push([cx+Math.cos(a)*r,y,cz+Math.sin(a)*r]);}
  fullMakeLine(points);
};
fullRect(-7.5,-14,7.5,14);
fullMakeLine([[-7.5,.02,0],[7.5,.02,0]]);
const fullCenterCircle=new THREE.Mesh(new THREE.RingGeometry(1.55,1.58,64),new THREE.MeshBasicMaterial({color:0xffe5c6,side:THREE.DoubleSide}));
fullCenterCircle.rotation.x=-Math.PI/2;
fullCenterCircle.position.set(0,.022,0);
fullCourt.add(fullCenterCircle);
for(const end of [-1,1]){
  const rimZ=end*12.7;
  const keyCenterZ=rimZ-end*2.95;
  const key=new THREE.Mesh(new THREE.PlaneGeometry(4.8,4.65),fullPaintMaterial);
  key.rotation.x=-Math.PI/2;
  key.position.set(0,.008,keyCenterZ);
  fullCourt.add(key);
  const closeKeyZ=rimZ-end*.6;
  const freeThrowZ=rimZ-end*5.3;
  fullRect(-2.45,closeKeyZ,2.45,freeThrowZ);
  fullArc(0,freeThrowZ,1.8,end<0?0:Math.PI,end<0?Math.PI:Math.PI*2,56);
  fullArc(0,closeKeyZ,.58,0,Math.PI*2,48);
  const arcCenterZ=rimZ-end*.65;
  fullArc(0,arcCenterZ,6.55,end<0?Math.PI*.07:Math.PI*1.07,end<0?Math.PI*.93:Math.PI*1.93,112);
  for(const side of [-1,1])fullMakeLine([[side*6.55,.02,arcCenterZ],[side*6.55,.02,end*14]]);
}
const fullMarkCanvas=document.createElement('canvas');
fullMarkCanvas.width=1024;fullMarkCanvas.height=180;
const fullMarkCtx=fullMarkCanvas.getContext('2d');
fullMarkCtx.textAlign='center';fullMarkCtx.textBaseline='middle';
fullMarkCtx.font='900 92px Arial';fullMarkCtx.fillStyle='rgba(255,255,255,.94)';
fullMarkCtx.fillText('COURTSIDE',512,82);
fullMarkCtx.font='800 25px Arial';fullMarkCtx.fillStyle='rgba(255,236,186,.96)';
fullMarkCtx.fillText('STREET LEAGUE  ·  FULL COURT 3 ON 3',512,143);
const fullMarkTexture=new THREE.CanvasTexture(fullMarkCanvas);
fullMarkTexture.colorSpace=THREE.SRGBColorSpace;
const fullCourtMark=new THREE.Mesh(new THREE.PlaneGeometry(5.8,.78),new THREE.MeshBasicMaterial({map:fullMarkTexture,transparent:true,depthWrite:false,side:THREE.DoubleSide}));
fullCourtMark.rotation.x=-Math.PI/2;
fullCourtMark.position.set(0,.026,.85);
fullCourt.add(fullCourtMark);
fullCourt.visible=false;
scene.add(fullCourt);

const PLAYER_MOVE_SPEED=4.85;
const PLAYER_SPRINT_SPEED=8.35;
const CPU_MOVE_SPEED=4.95;
const TEAMMATE_MOVE_SPEED=4.65;
const DRIVE_BURST_SPEED=6.35;

const BALL_RADIUS=BALL_PHYSICS.ballRadius;
const RIM_RADIUS=BALL_PHYSICS.rimRadius;
const RIM_TUBE_RADIUS=BALL_PHYSICS.rimTubeRadius;
const BALL_FIXED_STEP=BALL_PHYSICS.fixedStep;

const hoop = new THREE.Group();
hoop.position.set(0,0,-6.35);
scene.add(hoop);
const metal = new THREE.MeshStandardMaterial({color:0xe6eaf0,metalness:0.65,roughness:0.28});
const board = new THREE.Mesh(new THREE.BoxGeometry(1.85,1.08,0.09),new THREE.MeshStandardMaterial({color:0x9adce7,roughness:0.24,metalness:0.07,transparent:true,opacity:.82}));
board.position.set(0,3.5,-0.27);board.castShadow=true;hoop.add(board);
const boardMark = new THREE.Mesh(new THREE.BoxGeometry(0.62,0.42,0.018),new THREE.MeshBasicMaterial({color:0xffedb8}));
boardMark.position.set(0,3.27,-0.212);hoop.add(boardMark);
const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12,0.18,3.35,12),new THREE.MeshStandardMaterial({color:0x326a75,metalness:0.36,roughness:0.48}));
pole.position.set(0,1.67,-0.83);pole.castShadow=true;hoop.add(pole);
const arm = new THREE.Mesh(new THREE.BoxGeometry(0.18,0.18,0.75),metal);arm.position.set(0,3.4,-0.55);hoop.add(arm);
const rim = new THREE.Mesh(new THREE.TorusGeometry(RIM_RADIUS,RIM_TUBE_RADIUS,12,64),new THREE.MeshStandardMaterial({color:0xff7838,metalness:0.35,roughness:0.38}));
rim.rotation.x=Math.PI/2;rim.position.set(0,3.05,0);rim.castShadow=true;hoop.add(rim);
const net = new THREE.Group();
net.name='basket-net';
rim.name='basket-rim';
const netMaterial = new THREE.LineBasicMaterial({color:0xf4f0e8,transparent:true,opacity:0.76});
const netStrands=[];
for(let i=0;i<16;i++){
  const a=i/16*Math.PI*2,b=((i+1)%16)/16*Math.PI*2;
  const p1=[Math.cos(a)*(RIM_RADIUS-.012),2.98,Math.sin(a)*(RIM_RADIUS-.012)];
  const p2=[Math.cos(a)*.132,2.25,Math.sin(a)*.132];
  const p3=[Math.cos(b)*.132,2.25,Math.sin(b)*.132];
  const g=new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(...p1),new THREE.Vector3(...p2),new THREE.Vector3(...p3)]);
  const strand=new THREE.Line(g,netMaterial);
  net.add(strand);netStrands.push({strand,a,b});
}
net.userData.strands=netStrands;
hoop.add(net);
const oppositeHoop=hoop.clone(true);
oppositeHoop.position.set(0,0,12.7);
oppositeHoop.rotation.y=Math.PI;
oppositeHoop.visible=false;
scene.add(oppositeHoop);
const oppositeNet=oppositeHoop.getObjectByName('basket-net');
const oppositeRim=oppositeHoop.getObjectByName('basket-rim');

// Reusable lightweight burst particles, allocated once for the whole match.
const SCORE_PARTICLE_COUNT=48;
let scoreParticleOriginZ=-6.35;
const scoreParticleGeometry=new THREE.BufferGeometry();
const scoreParticlePositions=new Float32Array(SCORE_PARTICLE_COUNT*3);
scoreParticleGeometry.setAttribute('position',new THREE.BufferAttribute(scoreParticlePositions,3).setUsage(THREE.DynamicDrawUsage));
const scoreParticleMaterial=new THREE.PointsMaterial({
  color:0xffc56f,size:.13,sizeAttenuation:true,transparent:true,opacity:0,
  blending:THREE.AdditiveBlending,depthWrite:false
});
const scoreParticles=new THREE.Points(scoreParticleGeometry,scoreParticleMaterial);
scoreParticles.frustumCulled=false;scoreParticles.visible=false;
scoreParticles.userData={age:2,lifetime:1.18,velocities:new Float32Array(SCORE_PARTICLE_COUNT*3)};
scene.add(scoreParticles);

// One pooled low-cost emitter adds readable footwork feedback without spawning meshes.

const ACTION_PARTICLE_COUNT=22;
const actionBurstGeometry=new THREE.BufferGeometry();
const actionBurstPositions=new Float32Array(ACTION_PARTICLE_COUNT*3);
actionBurstGeometry.setAttribute('position',
  new THREE.BufferAttribute(actionBurstPositions,3).setUsage(THREE.DynamicDrawUsage));
const actionBurstMaterial=new THREE.PointsMaterial({
  color:0x70dff2,size:.105,sizeAttenuation:true,transparent:true,opacity:0,
  blending:THREE.AdditiveBlending,depthWrite:false
});
const actionBurst=new THREE.Points(actionBurstGeometry,actionBurstMaterial);
actionBurst.frustumCulled=false;actionBurst.visible=false;
actionBurst.userData={
  age:1,lifetime:.62,originX:0,originZ:0,ringScale:1,
  velocities:new Float32Array(ACTION_PARTICLE_COUNT*3)
};
scene.add(actionBurst);
const actionBurstRing=new THREE.Mesh(
  new THREE.TorusGeometry(.29,.013,6,32),
  new THREE.MeshBasicMaterial({
    color:0x70dff2,transparent:true,opacity:0,
    blending:THREE.AdditiveBlending,depthWrite:false
  })
);
actionBurstRing.rotation.x=Math.PI/2;
actionBurstRing.position.y=.055;
actionBurstRing.visible=false;
actionBurstRing.userData={age:1,lifetime:.54};
scene.add(actionBurstRing);

// A single reusable expanding ring makes every made basket feel like an impact.
const scoreRing = new THREE.Mesh(
  new THREE.TorusGeometry(.34,.022,8,40),
  new THREE.MeshBasicMaterial({
    color:0xffc36e,transparent:true,opacity:0,
    blending:THREE.AdditiveBlending,depthWrite:false
  })
);
scoreRing.rotation.x=Math.PI/2;
scoreRing.position.set(0,3.07,-6.35);
scoreRing.visible=false;
scoreRing.userData={age:0,lifetime:.78};
scene.add(scoreRing);

const scoreLight=new THREE.PointLight(0xffc36e,0,8,2);
scoreLight.position.set(0,3.45,-6.35);
scene.add(scoreLight);

// A short, preallocated streak follows the ball during flight.
const BALL_TRAIL_COUNT=10;
const ballTrailGeometry=new THREE.BufferGeometry();
const ballTrailPositions=new Float32Array(BALL_TRAIL_COUNT*3);
ballTrailGeometry.setAttribute(
  'position',
  new THREE.BufferAttribute(ballTrailPositions,3).setUsage(THREE.DynamicDrawUsage)
);
const ballTrailMaterial=new THREE.LineBasicMaterial({
  color:0xffd18b,transparent:true,opacity:.58,
  blending:THREE.AdditiveBlending,depthWrite:false
});
const ballTrail=new THREE.Line(ballTrailGeometry,ballTrailMaterial);
ballTrail.frustumCulled=false;
ballTrail.visible=false;
scene.add(ballTrail);
let ballTrailSampleElapsed=0;
let ballTrailPrimed=false;

const standMaterial = new THREE.MeshStandardMaterial({color:0x36717a,roughness:.88});
const seatMaterial = new THREE.MeshStandardMaterial({color:0xe9aa75,roughness:.8});
const fanBodyGeometry = new THREE.CapsuleGeometry(.075,.2,3,6);
const fanHeadGeometry = new THREE.SphereGeometry(.087,9,7);
const fanBodyMaterial = new THREE.MeshStandardMaterial({color:0xffffff,roughness:.95});
const fanHeadMaterial = new THREE.MeshStandardMaterial({color:0xffffff,roughness:.98});
const fanShirtPalette = [0x35a6b5,0xf08b65,0x5269bb,0xe5bd56,0x6eaa79,0xd96e8b,0x8e77c7,0xf1d2a2];
const fanSkinPalette = [0xb47e5d,0x8f6249,0xd1a17b,0x704a38,0xa87552];
const fanDummy = new THREE.Object3D();
for (const side of [-1,1]) {
  for(let row=0;row<4;row++){
    const seat=new THREE.Mesh(new THREE.BoxGeometry(.78,.24,28.2),seatMaterial);
    seat.position.set(side*(7.9+row*.55),.27+row*.27,0);
    seat.receiveShadow=true;scene.add(seat);
  }
  const count=4*28;
  const bodies=new THREE.InstancedMesh(fanBodyGeometry,fanBodyMaterial,count);
  const heads=new THREE.InstancedMesh(fanHeadGeometry,fanHeadMaterial,count);
  bodies.castShadow=true;heads.castShadow=true;
  let index=0;
  for(let row=0;row<4;row++){
    for(let col=0;col<28;col++){
      const x=side*(7.92+row*.55);
      const z=-13.55+col*1.0+(row%2)*.18;
      const baseY=.73+row*.27;
      fanDummy.position.set(x,baseY,z);
      fanDummy.rotation.set(.08,side===-1?Math.PI/2:-Math.PI/2,0);
      fanDummy.scale.set(1,1,1);
      fanDummy.updateMatrix();
      bodies.setMatrixAt(index,fanDummy.matrix);
      bodies.setColorAt(index,new THREE.Color(fanShirtPalette[(row*5+col*3)%fanShirtPalette.length]));
      fanDummy.position.set(x,baseY+.22,z);
      fanDummy.rotation.set(0,0,0);
      fanDummy.scale.set(1,1,1);
      fanDummy.updateMatrix();
      heads.setMatrixAt(index,fanDummy.matrix);
      heads.setColorAt(index,new THREE.Color(fanSkinPalette[(row+col*2)%fanSkinPalette.length]));
      index++;
    }
  }
  bodies.instanceMatrix.needsUpdate=true;heads.instanceMatrix.needsUpdate=true;
  if(bodies.instanceColor)bodies.instanceColor.needsUpdate=true;
  if(heads.instanceColor)heads.instanceColor.needsUpdate=true;
  scene.add(bodies,heads);
}
const arenaSignCanvas=document.createElement('canvas');
arenaSignCanvas.width=1024;arenaSignCanvas.height=200;
const arenaSignCtx=arenaSignCanvas.getContext('2d');
const signGradient=arenaSignCtx.createLinearGradient(0,0,1024,0);
signGradient.addColorStop(0,'#145d72');signGradient.addColorStop(.5,'#247f8b');signGradient.addColorStop(1,'#145d72');
arenaSignCtx.fillStyle=signGradient;arenaSignCtx.fillRect(0,0,1024,200);
arenaSignCtx.strokeStyle='rgba(255,255,255,.22)';arenaSignCtx.lineWidth=5;arenaSignCtx.strokeRect(8,8,1008,184);
arenaSignCtx.textAlign='center';arenaSignCtx.textBaseline='middle';
arenaSignCtx.font='900 110px Arial';arenaSignCtx.fillStyle='#ffffff';arenaSignCtx.fillText('COURTSIDE',512,87);
arenaSignCtx.font='800 26px Arial';arenaSignCtx.fillStyle='#ffe1a7';arenaSignCtx.fillText('STREET LEAGUE',512,158);
const arenaSignTexture=new THREE.CanvasTexture(arenaSignCanvas);
arenaSignTexture.colorSpace=THREE.SRGBColorSpace;
const arenaSign=new THREE.Mesh(
  new THREE.PlaneGeometry(6.5,1.27),
  new THREE.MeshBasicMaterial({map:arenaSignTexture,side:THREE.DoubleSide})
);
arenaSign.position.set(0,5.85,-13.72);scene.add(arenaSign);
const oppositeArenaSign=arenaSign.clone();
oppositeArenaSign.position.set(0,5.85,13.72);
oppositeArenaSign.rotation.y=Math.PI;
oppositeArenaSign.visible=false;
scene.add(oppositeArenaSign);
const threeVThreeSidelineBlockers=[];
const sidelineBoardMaterial=new THREE.MeshStandardMaterial({color:0x287580,emissive:0x0b353b,emissiveIntensity:.22,roughness:.62});
for(const side of [-1,1]){
  const sidelineBoard=new THREE.Mesh(new THREE.BoxGeometry(.16,.42,28.2),sidelineBoardMaterial);
  sidelineBoard.position.set(side*7.62,.23,0);scene.add(sidelineBoard);
  if(side>0)threeVThreeSidelineBlockers.push(sidelineBoard);
}
// A compact neighborhood blacktop: pastel shopfronts, awnings, palms and street lamps.
const streetEnvironment = new THREE.Group();
scene.add(streetEnvironment);
const facadeTrim = new THREE.MeshStandardMaterial({ color: 0xffefda, roughness: .78 });
const facadeWindow = new THREE.MeshStandardMaterial({ color: 0x70c7d5, roughness: .25, metalness: .05, emissive: 0x14505a, emissiveIntensity: .1 });
const facadeGlass = new THREE.MeshStandardMaterial({ color: 0xa7dce0, roughness: .3, metalness: .04 });
const facadeDoorColors = [0x3c7c84,0xdf805e,0x4e6fa3].map(color => new THREE.MeshStandardMaterial({ color, roughness: .8 }));
const facadeColors = [0xf1c2a4,0xb3ded4,0xf0d99f,0xb8c8e9];
function makeStreetBuilding(x,z,width,height,color,columns=3,rows=2){
  const depth=.78;
  const wall=new THREE.Mesh(new THREE.BoxGeometry(width,height,depth),new THREE.MeshStandardMaterial({color,roughness:.95}));
  wall.position.set(x,height/2-.02,z);wall.castShadow=true;wall.receiveShadow=true;streetEnvironment.add(wall);
  const frontZ=z+depth/2+.025;
  const roof=new THREE.Mesh(new THREE.BoxGeometry(width+.28,.2,depth+.16),facadeTrim);
  roof.position.set(x,height+.08,z);roof.castShadow=true;streetEnvironment.add(roof);
  for(let row=0;row<rows;row++)for(let col=0;col<columns;col++){
    const usable=width-1.05;
    const wx=x-usable/2+(col+.5)*usable/columns;
    const wy=1.45+row*1.45;
    if(wy>height-.7)continue;
    const frame=new THREE.Mesh(new THREE.BoxGeometry(.88,.96,.085),facadeTrim);
    frame.position.set(wx,wy,frontZ);streetEnvironment.add(frame);
    const glass=new THREE.Mesh(new THREE.BoxGeometry(.68,.75,.035),((row+col)%2)?facadeGlass:facadeWindow);
    glass.position.set(wx,wy,frontZ+.05);streetEnvironment.add(glass);
    const mullion=new THREE.Mesh(new THREE.BoxGeometry(.035,.76,.02),facadeTrim);
    mullion.position.set(wx,wy,frontZ+.072);streetEnvironment.add(mullion);
    const sill=new THREE.Mesh(new THREE.BoxGeometry(.98,.09,.14),facadeTrim);
    sill.position.set(wx,wy-.54,frontZ+.045);streetEnvironment.add(sill);
  }
  const door=new THREE.Mesh(new THREE.BoxGeometry(.88,1.82,.11),facadeDoorColors[Math.abs(Math.round(x))%facadeDoorColors.length]);
  door.position.set(x,.91,frontZ+.06);streetEnvironment.add(door);
  const awningColor=x<0?0xf18e62:0x4eaeb0;
  const awning=new THREE.Mesh(new THREE.BoxGeometry(1.45,.16,.72),new THREE.MeshStandardMaterial({color:awningColor,roughness:.76}));
  awning.position.set(x,2.02,frontZ+.32);awning.rotation.x=-.06;streetEnvironment.add(awning);
}
makeStreetBuilding(-9.4,-14.15,6.4,6.35,facadeColors[0],3,3);
makeStreetBuilding(9.4,-14.15,6.4,6.35,facadeColors[1],3,3);
makeStreetBuilding(0,-14.65,8.0,4.55,facadeColors[2],4,2);
const palmTrunkMat=new THREE.MeshStandardMaterial({color:0x936b49,roughness:1});
const palmLeafMats=[0x4aa879,0x3d936e].map(color=>new THREE.MeshStandardMaterial({color,roughness:.94,side:THREE.DoubleSide}));
const palmTrunkGeometry=new THREE.CylinderGeometry(.13,.25,1,7);
const palmLeafGeometry=new THREE.CapsuleGeometry(.055,.92,3,5);
function addPalm(x,z,height=6.3,index=0){
  const palmGroup=new THREE.Group();
  palmGroup.name='StreetPalm_'+(x<0?'left':'right')+'_'+z;
  const trunk=new THREE.Mesh(palmTrunkGeometry,palmTrunkMat);
  trunk.scale.y=height;trunk.position.set(x,height/2,z);trunk.rotation.z=x<0?-.055:.055;trunk.castShadow=true;palmGroup.add(trunk);
  const crownY=height-.12;
  const leafMat=palmLeafMats[index%palmLeafMats.length];
  for(let i=0;i<8;i++){
    const a=i/8*Math.PI*2;
    const leaf=new THREE.Mesh(palmLeafGeometry,leafMat);
    leaf.position.set(x+Math.cos(a)*.47,crownY-.14,z+Math.sin(a)*.47);
    leaf.rotation.z=Math.cos(a)*.75;
    leaf.rotation.x=Math.sin(a)*.75;
    leaf.rotation.y=a;
    leaf.scale.set(1,1.3,1);
    leaf.castShadow=true;palmGroup.add(leaf);
  }
  streetEnvironment.add(palmGroup);
  if(x>0)threeVThreeSidelineBlockers.push(palmGroup);
}
addPalm(-11.35,-7.4,6.8,0);
addPalm(11.35,-7.4,6.8,1);
addPalm(-11.4,3.2,6.1,1);
addPalm(11.4,3.2,6.1,0);
const lampPoleMat=new THREE.MeshStandardMaterial({color:0x35606a,metalness:.4,roughness:.48});
const lampGlowMat=new THREE.MeshStandardMaterial({color:0xfff0c9,emissive:0xffd486,emissiveIntensity:.5});
for(const x of [-8.45,8.45]){
  const lampGroup=new THREE.Group();
  lampGroup.name='StreetLamp_'+(x<0?'left':'right');
  const pole=new THREE.Mesh(new THREE.CylinderGeometry(.05,.08,4.9,8),lampPoleMat);
  pole.position.set(x,2.45,-2.9);lampGroup.add(pole);
  const arm=new THREE.Mesh(new THREE.BoxGeometry(.75,.065,.07),lampPoleMat);
  arm.position.set(x+(x<0?.32:-.32),4.84,-2.9);lampGroup.add(arm);
  const lamp=new THREE.Mesh(new THREE.BoxGeometry(.3,.11,.25),lampGlowMat);
  lamp.position.set(x+(x<0?.64:-.64),4.78,-2.9);lampGroup.add(lamp);
  streetEnvironment.add(lampGroup);
  if(x>0)threeVThreeSidelineBlockers.push(lampGroup);
}


function createBall() {
  const group=new THREE.Group();
  const ballCanvas=document.createElement('canvas');
  ballCanvas.width=512;ballCanvas.height=256;
  const ballCtx=ballCanvas.getContext('2d');
  const ballGradient=ballCtx.createLinearGradient(0,0,0,256);
  ballGradient.addColorStop(0,'#df8747');ballGradient.addColorStop(.5,'#c96c2d');ballGradient.addColorStop(1,'#99471f');
  ballCtx.fillStyle=ballGradient;ballCtx.fillRect(0,0,512,256);
  for(let i=0;i<1150;i++){
    const x=Math.random()*512,y=Math.random()*256,r=.35+Math.random()*1.1;
    ballCtx.fillStyle='rgba(62, 31, 17, '+(0.035+Math.random()*.07)+')';
    ballCtx.beginPath();ballCtx.arc(x,y,r,0,Math.PI*2);ballCtx.fill();
  }
  const ballTexture=new THREE.CanvasTexture(ballCanvas);
  ballTexture.colorSpace=THREE.SRGBColorSpace;
  ballTexture.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
  const sphere=new THREE.Mesh(new THREE.SphereGeometry(BALL_RADIUS,48,40),new THREE.MeshStandardMaterial({map:ballTexture,bumpMap:ballTexture,bumpScale:.006,color:0xffffff,roughness:.58}));
  sphere.castShadow=true;group.add(sphere);
  const seamMat=new THREE.MeshStandardMaterial({color:0x17100c,roughness:.92,metalness:0});
  for(let i=0;i<3;i++){
    const curve=new THREE.EllipseCurve(0,0,BALL_RADIUS*.995,BALL_RADIUS*.995,0,Math.PI*2,false,0);
    const pts=curve.getPoints(96).map(v=>new THREE.Vector3(v.x,v.y,0));
    const path=new THREE.CatmullRomCurve3(pts,true,'centripetal');
    const seam=new THREE.Mesh(new THREE.TubeGeometry(path,128,.0046,7,true),seamMat);
    seam.rotation.y=i*Math.PI/3;
    group.add(seam);
  }
  return group;
}
const ball=createBall();
scene.add(ball);

const jerseyColors = {PG:0x356fce,SG:0xe35b4c,SF:0x22a3a0,PF:0x8756bd,C:0xd79539};
function makeSegment(parent, material, from, to, radiusA, radiusB=radiusA) {
  const a=new THREE.Vector3(...from),b=new THREE.Vector3(...to);
  const d=new THREE.Vector3().subVectors(b,a);
  const mesh=new THREE.Mesh(new THREE.CylinderGeometry(radiusB,radiusA,d.length(),9),material);
  mesh.position.copy(a).add(b).multiplyScalar(.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());
  mesh.castShadow=true;parent.add(mesh);return mesh;
}
const PLAYER_LOOKS = {
  'Stephen Curry':{skin:0xb98260,hair:'short-curl',beard:'short',build:'compact',height:1.00,number:30},
  'Shai Gilgeous-Alexander':{skin:0x80583f,hair:'short-twist',beard:'short',build:'lean',height:1.04,number:2},
  'Luka Dončić':{skin:0xd5a17c,hair:'short-brown',beard:'full',build:'stocky',height:1.04,number:77},
  'Kyrie Irving':{skin:0x986747,hair:'short-curl',beard:'full',build:'lean',height:1.00,number:11,headband:true},
  'James Harden':{skin:0x80563d,hair:'close',beard:'long',build:'power',height:1.02,number:13},
  'Chris Paul':{skin:0x916748,hair:'close',beard:'goatee',build:'compact',height:.96,number:3},
  'Derrick Rose':{skin:0x80563c,hair:'short-fade',beard:'goatee',build:'athletic',height:.98,number:1},
  'Russell Westbrook':{skin:0x80573f,hair:'short-curl',beard:'short',build:'power',height:1.00,number:0,headband:true},
  'Jamal Murray':{skin:0xa87554,hair:'short-curl',beard:'short',build:'athletic',height:1.00,number:27},
  'Lonzo Ball':{skin:0x956748,hair:'curly-top',beard:'short',build:'lean',height:1.02,number:2},
  'Dwyane Wade':{skin:0x754b36,hair:'close',beard:'short',build:'power',height:1.00,number:3},
  'Manu Ginóbili':{skin:0xd1a07f,hair:'close',beard:'full',build:'lean',height:1.00,number:20},
  'Klay Thompson':{skin:0xd2a17e,hair:'short-brown',beard:'stubble',build:'lean',height:1.02,number:11},
  'Devin Booker':{skin:0x9a6b4c,hair:'short-fade',beard:'short',build:'athletic',height:1.00,number:1},
  'Anthony Edwards':{skin:0x80543b,hair:'short-curl',beard:'short',build:'power',height:1.01,number:5},
  'Zach LaVine':{skin:0x9c6d4f,hair:'short-fade',beard:'short',build:'athletic',height:1.02,number:8},
  'DeMar DeRozan':{skin:0x724a35,hair:'close',beard:'short',build:'power',height:1.00,number:10},
  'Ray Allen':{skin:0x80563d,hair:'bald',beard:'none',build:'athletic',height:1.00,number:34},
  'Dennis Schröder':{skin:0x80543a,hair:'short-twist',beard:'goatee',build:'lean',height:.97,number:17},
  'Seth Curry':{skin:0xb98260,hair:'short-curl',beard:'short',build:'lean',height:.98,number:30},
  'Jordan Clarkson':{skin:0xb27d5c,hair:'long-wave',beard:'goatee',build:'athletic',height:.99,number:0},
  'LeBron James':{skin:0x815438,hair:'bald',beard:'full',build:'power',height:1.04,number:23,headband:true},
  'Kevin Durant':{skin:0x956747,hair:'close',beard:'goatee',build:'long-lean',height:1.13,number:7},
  'Kawhi Leonard':{skin:0x80543a,hair:'short-braid',beard:'short',build:'power',height:1.03,number:2},
  'Jayson Tatum':{skin:0x9d6e4f,hair:'short-curl',beard:'short',build:'athletic',height:1.04,number:0},
  'Paul George':{skin:0x916243,hair:'short-fade',beard:'short',build:'lean',height:1.04,number:13},
  'Jaylen Brown':{skin:0x805439,hair:'short-curl',beard:'short',build:'power',height:1.02,number:7},
  'Jimmy Butler':{skin:0x80563d,hair:'short-fade',beard:'full',build:'power',height:1.01,number:22},
  'Paul Pierce':{skin:0x82593f,hair:'short-fade',beard:'short',build:'stocky',height:1.00,number:34},
  'Andrew Wiggins':{skin:0x956747,hair:'short-curl',beard:'short',build:'athletic',height:1.02,number:22},
  'Mikal Bridges':{skin:0x80553a,hair:'short-curl',beard:'short',build:'lean',height:1.03,number:25},
  'Dillon Brooks':{skin:0x9a6b4c,hair:'short-fade',beard:'short',build:'power',height:1.00,number:9},
  'Gordon Hayward':{skin:0xd8ad8d,hair:'short-brown',beard:'stubble',build:'athletic',height:1.02,number:20},
  'Giannis Antetokounmpo':{skin:0x80543a,hair:'short-curl',beard:'short',build:'giant-power',height:1.15,number:34},
  'Karl Malone':{skin:0xb98260,hair:'short-brown',beard:'stubble',build:'giant-power',height:1.08,number:32},
  'Dirk Nowitzki':{skin:0xdab18e,hair:'short-blond',beard:'stubble',build:'long-lean',height:1.14,number:41},
  'Jaren Jackson Jr.':{skin:0x80543a,hair:'short-curl',beard:'short',build:'long-athletic',height:1.10,number:13},
  'Zion Williamson':{skin:0x80543a,hair:'short-fade',beard:'short',build:'stocky-power',height:1.04,number:1},
  'Blake Griffin':{skin:0xd5a17e,hair:'short-brown',beard:'full',build:'power',height:1.07,number:23},
  'Dennis Rodman':{skin:0x80543a,hair:'colored-curl',beard:'none',build:'athletic',height:1.02,number:91,hairColor:0x38d66b},
  'Lauri Markkanen':{skin:0xdab18e,hair:'short-blond',beard:'stubble',build:'long-lean',height:1.12,number:23},
  'Draymond Green':{skin:0x80543a,hair:'short-fade',beard:'full',build:'stocky-power',height:1.02,number:23},
  'Kyle Anderson':{skin:0x9a6a4a,hair:'short-fade',beard:'short',build:'stocky',height:1.04,number:1},
  'Jonathan Kuminga':{skin:0x80543a,hair:'short-curl',beard:'goatee',build:'athletic',height:1.04,number:0},
  'Victor Wembanyama':{skin:0x986747,hair:'high-curl',beard:'goatee',build:'ultra-tall-lean',height:1.25,number:1},
  'Nikola Jokić':{skin:0xd7a986,hair:'short-brown',beard:'full',build:'giant-stocky',height:1.14,number:15},
  'Joel Embiid':{skin:0x80543a,hair:'short-fade',beard:'full',build:'giant-power',height:1.12,number:21},
  'Anthony Davis':{skin:0x80543a,hair:'short-curl',beard:'full',build:'long-power',height:1.12,number:3,unibrow:true},
  'Hakeem Olajuwon':{skin:0x80543a,hair:'short-fade',beard:'stubble',build:'athletic',height:1.11,number:34},
  'Pau Gasol':{skin:0xd5a17e,hair:'short-brown',beard:'full',build:'long-lean',height:1.12,number:16},
  'Bam Adebayo':{skin:0x80543a,hair:'short-curl',beard:'short',build:'power',height:1.06,number:13},
  'Ben Wallace':{skin:0x80543a,hair:'bald',beard:'goatee',build:'giant-power',height:1.07,number:3},
  'Clint Capela':{skin:0x80543a,hair:'short-braid',beard:'short',build:'long-athletic',height:1.10,number:15},
  'Jusuf Nurkić':{skin:0xd1a07f,hair:'short-brown',beard:'full',build:'giant-stocky',height:1.08,number:27},
  'Steven Adams':{skin:0xd6b18e,hair:'long-wave',beard:'full',build:'giant-power',height:1.09,number:12}
};

function playerLook(playerData){
  const baseLook=PLAYER_LOOKS[playerData.name]||{
    skin:0x986b50,hair:'short-fade',beard:'short',
    build:playerData.position==='C'?'giant-power':playerData.position==='PF'?'power':'athletic',
    height:playerData.position==='C'?1.1:playerData.position==='PF'?1.06:1,
    number:playerData.position==='PG'?3:playerData.position==='SG'?8:playerData.position==='SF'?22:playerData.position==='PF'?23:15
  };
  const look=applyPlayerAppearance(playerData.name,baseLook);
  if(playerData.uniformSide==='home'||playerData.uniformSide==='away')look.uniformSide=playerData.uniformSide;
  return look;
}

function addFaceDetails(group,look,skinMat,hairMat){
  const face=look.faceProfile||{eyeSpacing:1,browWidth:1,browTilt:0,noseWidth:1};
  const eyeSpacing=face.eyeSpacing||1;
  const eyeWhite=new THREE.MeshStandardMaterial({color:0xf4eee6,roughness:.55});
  const eyeDark=new THREE.MeshStandardMaterial({color:0x171513,roughness:.55});
  const featureMat=new THREE.MeshStandardMaterial({color:0x3a2119,roughness:.9});
  const eyeL=new THREE.Mesh(new THREE.SphereGeometry(.024,12,10),eyeWhite);
  const eyeR=eyeL.clone();
  eyeL.position.set(-.078*eyeSpacing,1.995,.198);eyeR.position.set(.078*eyeSpacing,1.995,.198);
  group.add(eyeL,eyeR);
  for(const x of [-.078,.078]){
    const pupil=new THREE.Mesh(new THREE.SphereGeometry(.014,8,6),eyeDark);
    pupil.position.set(x*eyeSpacing,1.993,.221);group.add(pupil);
  }
  const nose=new THREE.Mesh(new THREE.SphereGeometry(.026,12,10),skinMat);
  nose.scale.set(.72,1.08,.88);nose.position.set(0,1.945,.218);group.add(nose);
  const mouth=new THREE.Mesh(new THREE.BoxGeometry(.072,.01,.012),featureMat);
  mouth.position.set(0,1.895,.205);group.add(mouth);
  for(const x of [-.078,.078]){
    const brow=new THREE.Mesh(new THREE.BoxGeometry(.06*(face.browWidth||1),.011,.012),hairMat);
    brow.position.set(x*eyeSpacing,2.04,.202);brow.rotation.z=x<0?-(face.browTilt||0):(face.browTilt||0);group.add(brow);
    const ear=new THREE.Mesh(new THREE.SphereGeometry(.044,10,8),skinMat);
    ear.scale.set(.65,1,.65);ear.position.set(x*2.85,1.96,0);group.add(ear);
  }
  if(look.unibrow){
    const brow=new THREE.Mesh(new THREE.BoxGeometry(.18,.018,.018),hairMat);
    brow.position.set(0,2.043,.205);group.add(brow);
  }
  if(look.beard&&look.beard!=='none'){
    const beardColor=look.hairColor||0x211a17;
    const beardMat=new THREE.MeshStandardMaterial({color:beardColor,roughness:1});
    if(look.beard==='full'||look.beard==='long'){
      const beard=new THREE.Mesh(new THREE.SphereGeometry(.17,14,10),beardMat);
      beard.scale.set(.92,.55,.62);beard.position.set(0,1.868,.117);group.add(beard);
    }else if(look.beard==='goatee'){
      const beard=new THREE.Mesh(new THREE.SphereGeometry(.105,12,8),beardMat);
      beard.scale.set(.85,.5,.55);beard.position.set(0,1.86,.16);group.add(beard);
    }else if(look.beard==='short'||look.beard==='stubble'){
      const beard=new THREE.Mesh(new THREE.SphereGeometry(.155,12,8),beardMat);
      beard.scale.set(.9,.36,.5);beard.position.set(0,1.875,.145);group.add(beard);
    }
    if(look.beard!=='goatee'){
      const moustache=new THREE.Mesh(new THREE.SphereGeometry(.068,10,7),beardMat);
      moustache.scale.set(1,.38,.36);moustache.position.set(0,1.925,.198);group.add(moustache);
    }
  }
}
function addHairStyle(group,look,hairMat){
  const style=look.hair||'short-fade';
  if(style==='bald')return;
  if(style==='long-wave'){
    const cap=new THREE.Mesh(new THREE.SphereGeometry(.236,16,10,0,Math.PI*2,0,Math.PI*.58),hairMat);
    cap.position.set(0,2.045,-.005);group.add(cap);
    for(const side of [-1,1]){
      const tail=new THREE.Mesh(new THREE.CapsuleGeometry(.048,.28,4,7),hairMat);
      tail.position.set(side*.17,1.91,-.105);tail.rotation.z=side*.18;group.add(tail);
    }
    return;
  }
  if(style==='short-braid'){
    const cap=new THREE.Mesh(new THREE.SphereGeometry(.236,16,10,0,Math.PI*2,0,Math.PI*.48),hairMat);
    cap.position.y=2.045;group.add(cap);
    for(let row=0;row<3;row++)for(let col=0;col<4;col++){
      const braid=new THREE.Mesh(new THREE.CapsuleGeometry(.018,.19,3,5),hairMat);
      braid.position.set(-.15+col*.1,2.04,-.02-row*.055);braid.rotation.z=(col-1.5)*.09;group.add(braid);
    }
    return;
  }
  if(style==='high-curl'||style==='colored-curl'){
    const afro=new THREE.Mesh(new THREE.SphereGeometry(style==='high-curl'?.265:.25,18,12),hairMat);
    afro.scale.set(1,.84,1);afro.position.set(0,2.11,-.005);group.add(afro);
    if(style==='high-curl'){
      const top=new THREE.Mesh(new THREE.SphereGeometry(.13,12,8),hairMat);
      top.scale.set(1,.8,1);top.position.set(0,2.27,-.005);group.add(top);
    }
    return;
  }
  if(style==='short-curl'||style==='curly-top'||style==='short-twist'){
    const cap=new THREE.Mesh(new THREE.SphereGeometry(.238,16,10,0,Math.PI*2,0,Math.PI*.52),hairMat);
    cap.position.y=2.045;group.add(cap);
    const columns=style==='curly-top'?3:4,rows=style==='short-twist'?2:3;
    for(let row=0;row<rows;row++)for(let col=0;col<columns;col++){
      const x=(col-(columns-1)/2)*.075;
      const z=(row-(rows-1)/2)*.065+.01;
      if(style==='short-twist'){
        const twist=new THREE.Mesh(new THREE.CapsuleGeometry(.014,.055,3,5),hairMat);
        twist.position.set(x,2.125,z);twist.rotation.z=(row+col)%2?.14:-.14;group.add(twist);
      }else{
        const curl=new THREE.Mesh(new THREE.SphereGeometry(style==='curly-top'?.044:.037,9,7),hairMat);
        curl.position.set(x,2.12+(col%2)*.012,z);group.add(curl);
      }
    }
    return;
  }
  const cap=new THREE.Mesh(new THREE.SphereGeometry(.232,16,10,0,Math.PI*2,0,Math.PI*.5),hairMat);
  cap.position.y=2.045;group.add(cap);
  if(style==='short-blond'){
    const front=new THREE.Mesh(new THREE.SphereGeometry(.105,10,7),hairMat);
    front.scale.set(1,.36,.65);front.position.set(0,2.12,.145);group.add(front);
  }
}
function makeProceduralPlayer(playerData, isUser) {
  const group=new THREE.Group();
  const look=playerLook(playerData);
  const palette=getPlayerUniformPalette(look,isUser,playerData.position,jerseyColors);
  const jerseyColor=palette.jerseyColor;
  const jersey=new THREE.MeshStandardMaterial({color:jerseyColor,roughness:.62,metalness:.015});
  const shorts=new THREE.MeshStandardMaterial({color:palette.shortsColor,roughness:.76});
  const skin=new THREE.MeshStandardMaterial({color:look.skin,roughness:.82});
  const hairMat=new THREE.MeshStandardMaterial({color:look.hairColor||0x211a17,roughness:.95});
  const shoeMat=new THREE.MeshStandardMaterial({color:palette.shoeColor,roughness:.5,metalness:.04});
  const shoeAccent=new THREE.MeshStandardMaterial({color:palette.shoeAccentColor,roughness:.48});
  const soleMat=new THREE.MeshStandardMaterial({color:palette.soleColor,roughness:.88});
  const trim=new THREE.MeshStandardMaterial({color:0xf4f0e8,roughness:.52});
  const build={
    compact:[.92,.99,.93],lean:[.90,1.04,.92],athletic:[.95,1.02,.95],
    power:[1.02,1.03,.99],stocky:[1.04,1,1.02],
    'stocky-power':[1.06,1.03,1.04],'giant-power':[1.08,1.12,1.05],
    'giant-stocky':[1.10,1.10,1.08],'long-lean':[.91,1.14,.91],
    'long-athletic':[.94,1.12,.94],'long-power':[1.02,1.12,1],
    'ultra-tall-lean':[.89,1.2,.90]
  }[look.build]||[.95,1,.95];

  const torso=new THREE.Group();
  torso.name='torso';
  torso.position.set(0,1.34,0);
  group.add(torso);
  const torsoShell=new THREE.Mesh(new THREE.CapsuleGeometry(.315,.54,8,18),jersey);
  torsoShell.scale.set(1,.98,.82);
  torsoShell.castShadow=true;
  torso.add(torsoShell);
  const chestPanel=new THREE.Mesh(new THREE.BoxGeometry(.39,.21,.014),new THREE.MeshStandardMaterial({color:isUser?0x1e5d94:0x202b3d,roughness:.78}));
  chestPanel.position.set(0,.13,.292);torso.add(chestPanel);
  const hem=new THREE.Mesh(new THREE.BoxGeometry(.50,.035,.16),trim);
  hem.position.set(0,-.42,.005);torso.add(hem);
  const collar=new THREE.Mesh(new THREE.TorusGeometry(.102,.014,8,28),trim);
  collar.rotation.x=Math.PI/2;collar.position.set(0,.55,0);torso.add(collar);
  const shoulderAccent=new THREE.MeshStandardMaterial({color:palette.trimColor,roughness:.55});
  for(const side of [-1,1]){
    const shoulderPad=new THREE.Mesh(new THREE.SphereGeometry(.16,14,10),jersey);
    shoulderPad.scale.set(1,.68,.8);shoulderPad.position.set(side*.285,.25,0);torso.add(shoulderPad);
    const sideStripe=new THREE.Mesh(new THREE.BoxGeometry(.035,.66,.19),shoulderAccent);
    sideStripe.position.set(side*.315,-.01,.015);torso.add(sideStripe);
    const armHoleTrim=new THREE.Mesh(new THREE.TorusGeometry(.095,.012,6,20),trim);
    armHoleTrim.rotation.x=Math.PI/2;armHoleTrim.position.set(side*.31,.27,.005);armHoleTrim.scale.set(1,1,.8);torso.add(armHoleTrim);
  }
  const shortsGroup=new THREE.Group();
  shortsGroup.position.y=.85;torso.add(shortsGroup);shortsGroup.position.y-=torso.position.y;
  const shortsMesh=new THREE.Mesh(new THREE.CylinderGeometry(.245,.27,.38,20,2,false),shorts);
  shortsMesh.castShadow=true;shortsGroup.add(shortsMesh);
  const waistBand=new THREE.Mesh(new THREE.CylinderGeometry(.252,.252,.05,20),trim);
  waistBand.position.y=.2;shortsGroup.add(waistBand);
  for(const side of [-1,1]){
    const shortStripe=new THREE.Mesh(new THREE.BoxGeometry(.035,.34,.27),shoulderAccent);
    shortStripe.position.set(side*.292,-.025,.01);shortsGroup.add(shortStripe);
  }

  const head=new THREE.Mesh(new THREE.SphereGeometry(.232,20,14),skin);
  const faceProfile=look.faceProfile||{width:1,height:1,depth:1};
  head.scale.set(.96*(faceProfile.width||1),1.02*(faceProfile.height||1),.94*(faceProfile.depth||1));
  head.position.y=1.98;head.castShadow=true;group.add(head);
  const neck=new THREE.Mesh(new THREE.CylinderGeometry(.105,.13,.2,14),skin);
  neck.position.y=1.76;group.add(neck);
  addHairStyle(group,look,hairMat);
  addFaceDetails(group,look,skin,hairMat);
  if(look.headband){
    const band=new THREE.Mesh(new THREE.TorusGeometry(.216,.027,8,36),new THREE.MeshStandardMaterial({color:0xf1eee8,roughness:.72}));
    band.rotation.x=Math.PI/2;band.position.set(0,2.055,0);band.scale.set(1,1,.96);group.add(band);
  }

  const armPivots={},elbowPivots={},handPivots={};
  for(const side of [-1,1]){
    const pivot=new THREE.Group();
    pivot.name=side<0?'armL':'armR';
    pivot.position.set(side*.365,1.56,0);
    group.add(pivot);
    makeSegment(pivot,skin,[0,0,0],[side*.045,-.31,.015],.105,.078);
    const elbowPivot=new THREE.Group();
    elbowPivot.name=side<0?'elbowL':'elbowR';
    elbowPivot.position.set(side*.045,-.31,.015);
    pivot.add(elbowPivot);
    const elbow=new THREE.Mesh(new THREE.SphereGeometry(.078,12,10),skin);
    elbow.position.set(0,0,0);elbowPivot.add(elbow);
    makeSegment(elbowPivot,skin,[0,0,0],[side*.03,-.28,.03],.078,.058);
    const cuff=new THREE.Mesh(new THREE.CylinderGeometry(.062,.062,.075,12),look.headband?trim:shoeAccent);
    cuff.rotation.z=Math.PI/2;
    cuff.position.set(side*.03,-.26,.028);elbowPivot.add(cuff);
    const hand=new THREE.Group();
    hand.name=side<0?'handL':'handR';
    hand.position.set(side*.03,-.34,.04);elbowPivot.add(hand);
    const palm=new THREE.Mesh(new THREE.SphereGeometry(.072,12,10),skin);
    palm.scale.set(.9,1.1,.62);hand.add(palm);
    for(let finger=0;finger<4;finger++){
      const digit=new THREE.Mesh(new THREE.CapsuleGeometry(.018,.055,3,5),skin);
      digit.position.set((finger-1.5)*.027,-.07,.012);
      digit.rotation.z=(finger-1.5)*-.12;
      hand.add(digit);
    }
    armPivots[side]=pivot;elbowPivots[side]=elbowPivot;handPivots[side]=hand;
  }
  const armL=armPivots[-1],armR=armPivots[1];
  const elbowL=elbowPivots[-1],elbowR=elbowPivots[1];
  const handL=handPivots[-1],handR=handPivots[1];

  const legPivots={};
  const kneePivots={};
  const shoes={};
  for(const side of [-1,1]){
    const hip=new THREE.Group();
    hip.name=side<0?'legL':'legR';
    hip.position.set(side*.17,.66,0);group.add(hip);
    makeSegment(hip,skin,[0,0,0],[0,-.34,0],.125,.091);
    const knee=new THREE.Mesh(new THREE.SphereGeometry(.092,12,10),skin);
    knee.position.set(0,-.34,0);hip.add(knee);
    const shin=new THREE.Group();shin.name=side<0?'kneeL':'kneeR';shin.position.set(0,-.34,0);hip.add(shin);
    makeSegment(shin,skin,[0,0,0],[0,-.34,.015],.09,.068);
    const sock=new THREE.Mesh(new THREE.CylinderGeometry(.073,.083,.105,12),trim);
    sock.position.set(0,-.24,.005);shin.add(sock);
    const shoeGroup=new THREE.Group();
    shoeGroup.position.set(0,-.355,-.055);shin.add(shoeGroup);
    const sole=new THREE.Mesh(new THREE.BoxGeometry(.245,.055,.39),soleMat);
    sole.position.set(0,-.055,-.015);shoeGroup.add(sole);
    const upperShoe=new THREE.Mesh(new THREE.BoxGeometry(.225,.12,.345),shoeMat);
    upperShoe.position.set(0,.005,-.005);upperShoe.castShadow=true;shoeGroup.add(upperShoe);
    const toe=new THREE.Mesh(new THREE.SphereGeometry(.112,12,8),shoeMat);
    toe.scale.set(1,.62,1.28);toe.position.set(0,.012,-.12);shoeGroup.add(toe);
    const sideMark=new THREE.Mesh(new THREE.BoxGeometry(.018,.038,.18),shoeAccent);
    sideMark.position.set(side*.116,.035,.005);shoeGroup.add(sideMark);
    for(let lace=0;lace<3;lace++){
      const laceLine=new THREE.Mesh(new THREE.BoxGeometry(.095,.009,.012),trim);
      laceLine.position.set(0,.069,-.075+lace*.045);shoeGroup.add(laceLine);
    }
    legPivots[side]=hip;kneePivots[side]=shin;shoes[side]=shoeGroup;
  }
  const legL=legPivots[-1],legR=legPivots[1];
  const kneeL=kneePivots[-1],kneeR=kneePivots[1];
  const shoeL=shoes[-1],shoeR=shoes[1];

  const numberCanvas=document.createElement('canvas');numberCanvas.width=256;numberCanvas.height=256;
  const numberCtx=numberCanvas.getContext('2d');
  numberCtx.textAlign='center';numberCtx.textBaseline='middle';
  numberCtx.font='900 156px Arial';
  numberCtx.lineWidth=10;numberCtx.strokeStyle='rgba(7,14,24,.5)';
  numberCtx.strokeText(String(look.number??'0'),128,132);
  numberCtx.fillStyle='#fff';numberCtx.fillText(String(look.number??'0'),128,132);
  const numberTex=new THREE.CanvasTexture(numberCanvas);numberTex.colorSpace=THREE.SRGBColorSpace;
  const numberGeometry=new THREE.PlaneGeometry(.31,.34);
  const numberMaterial=new THREE.MeshBasicMaterial({map:numberTex,transparent:true,depthWrite:false,side:THREE.DoubleSide});
  const number=new THREE.Mesh(numberGeometry,numberMaterial);
  number.position.set(0,.02,.354);torso.add(number);
  const backNumber=new THREE.Mesh(numberGeometry,numberMaterial);
  backNumber.position.set(0,.02,-.284);backNumber.rotation.y=Math.PI;torso.add(backNumber);

  const nameCanvas=document.createElement('canvas');nameCanvas.width=512;nameCanvas.height=64;
  const nameCtx=nameCanvas.getContext('2d');
  nameCtx.fillStyle='#fff';nameCtx.font='900 27px Arial';nameCtx.textAlign='center';nameCtx.textBaseline='middle';
  nameCtx.fillText(playerData.name.toUpperCase(),256,32,490);
  const nameTexture=new THREE.CanvasTexture(nameCanvas);nameTexture.colorSpace=THREE.SRGBColorSpace;
  const namePlate=new THREE.Mesh(new THREE.PlaneGeometry(.57,.074),new THREE.MeshBasicMaterial({map:nameTexture,transparent:true,depthWrite:false,side:THREE.DoubleSide}));
  namePlate.position.set(0,.36,-.287);namePlate.rotation.y=Math.PI;torso.add(namePlate);

  const playerHeight=look.height??(playerData.position==='C'?1.12:playerData.position==='PF'?1.06:1);
  group.scale.set(build[0],build[1]*playerHeight,build[2]);
  const shadow=new THREE.Mesh(
    new THREE.CircleGeometry(.48,32),
    new THREE.MeshBasicMaterial({color:0x05080e,transparent:true,opacity:.25,depthWrite:false})
  );
  shadow.rotation.x=-Math.PI/2;shadow.position.set(0,.025,0);shadow.scale.set(1.22,.82,1);shadow.renderOrder=1;
  scene.add(group,shadow);
  return {
    data:playerData,look,group,armL,armR,elbowL,elbowR,handL,handR,legL,legR,kneeL,kneeR,torso,head,shoeL,shoeR,shadow,
    mixer:new THREE.AnimationMixer(group),currentAnimation:'',currentAnimationAction:null,
    isUser,x:0,z:0,vx:0,vz:0,vy:0,jumpHeight:0,onGround:true,stamina:100,moveX:0,moveZ:0,anim:0,jumpTime:0,dribbleHand:isUser?1:-1,
    action:'idle',actionTime:0,buffUntil:0,buffStat:'',buffAmount:0,signatureReady:true,
    signatureCooldown:0,stealCooldown:0,blockCooldown:0,skillCooldown:0,skillName:'',
    skillTimer:0,attackFacing:0
  };
}

const PLAYER_RIG_BONES = [
  'pelvis','spine_01','spine_02','spine_03','neck_01','Head',
  'upperarm_l','lowerarm_l','hand_l','upperarm_r','lowerarm_r','hand_r',
  'thigh_l','calf_l','foot_l','thigh_r','calf_r','foot_r'
];
function naturalizeRigArms(rig) {
  rig.updateMatrixWorld(true);
  for (const side of ['left','right']) {
    const suffix=side==='left'?'l':'r';
    const direction=new THREE.Vector3(side==='left'?.04:-.04,-1,0).normalize();
    for (const [joint,child] of [['upperarm','lowerarm'],['lowerarm','hand']]) {
      const bone=rig.getObjectByName(joint+'_'+suffix);
      const childBone=rig.getObjectByName(child+'_'+suffix);
      if(!bone||!childBone)continue;
      const from=childBone.getWorldPosition(new THREE.Vector3())
        .sub(bone.getWorldPosition(new THREE.Vector3())).normalize();
      const world=new THREE.Quaternion()
        .setFromUnitVectors(from,direction)
        .multiply(bone.getWorldQuaternion(new THREE.Quaternion()));
      bone.quaternion.copy(
        bone.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(world)
      );
      bone.updateWorldMatrix(false,true);
    }
  }
  rig.updateMatrixWorld(true);
}
const rigPose=(...samples)=>samples;
const RIGGED_POSES={
  idle:{duration:2,poses:{
    upperarm_l:rigPose([0,0,-2],[0,0,-1],[0,0,-2],[0,0,-3],[0,0,-2]),
    upperarm_r:rigPose([0,0,2],[0,0,1],[0,0,2],[0,0,3],[0,0,2]),
    pelvis:rigPose([0,0,0],[1,0,0],[0,0,0],[-1,0,0],[0,0,0]),
    spine_02:rigPose([0,0,0],[1,0,0],[0,0,0],[-1,0,0],[0,0,0]),
    spine_03:rigPose([0,0,-1],[1,0,0],[0,0,1],[-1,0,0],[0,0,-1])
  }},
  run:{duration:.72,poses:{
    thigh_l:rigPose([30,0,0],[0,0,0],[-30,0,0],[0,0,0],[30,0,0]),
    thigh_r:rigPose([-30,0,0],[0,0,0],[30,0,0],[0,0,0],[-30,0,0]),
    calf_l:rigPose([0,0,0],[22,0,0],[38,0,0],[8,0,0],[0,0,0]),
    calf_r:rigPose([0,0,0],[8,0,0],[38,0,0],[22,0,0],[0,0,0]),
    upperarm_l:rigPose([-26,0,-7],[-4,0,-7],[26,0,-7],[4,0,-7],[-26,0,-7]),
    upperarm_r:rigPose([26,0,7],[4,0,7],[-26,0,7],[-4,0,7],[26,0,7]),
    lowerarm_l:rigPose([10,0,0],[18,0,0],[10,0,0],[4,0,0],[10,0,0]),
    lowerarm_r:rigPose([10,0,0],[4,0,0],[10,0,0],[18,0,0],[10,0,0]),
    foot_l:rigPose([-12,0,0],[2,0,0],[16,0,0],[5,0,0],[-12,0,0]),
    foot_r:rigPose([16,0,0],[5,0,0],[-12,0,0],[2,0,0],[16,0,0]),
    spine_02:rigPose([-3,0,-2],[-5,0,0],[-3,0,2],[-1,0,0],[-3,0,-2]),
    spine_03:rigPose([2,0,-2],[4,0,-1],[2,0,1],[0,0,-1],[2,0,-2]),
    pelvis:rigPose([2,0,0],[0,0,0],[-2,0,0],[0,0,0],[2,0,0])
  }},
  dribble:{duration:.56,poses:{
    upperarm_r:rigPose([8,0,8],[14,0,8],[22,0,8],[14,0,8],[8,0,8]),
    lowerarm_r:rigPose([15,0,0],[28,0,0],[44,0,0],[28,0,0],[15,0,0]),
    upperarm_l:rigPose([4,0,-5],[8,0,-5],[4,0,-5],[0,0,-5],[4,0,-5]),
    lowerarm_l:rigPose([8,0,0],[14,0,0],[20,0,0],[14,0,0],[8,0,0]),
    spine_02:rigPose([-3,0,0],[-5,0,0],[-7,0,0],[-5,0,0],[-3,0,0]),
    spine_03:rigPose([1,0,0],[2,0,0],[1,0,0],[0,0,0],[1,0,0])
  }},
  cross:{duration:.58,poses:{
    upperarm_l:rigPose([8,0,-22],[26,0,-42],[38,0,-48],[16,0,-22],[8,0,-22]),
    upperarm_r:rigPose([5,0,18],[23,0,38],[36,0,46],[16,0,22],[5,0,18]),
    lowerarm_l:rigPose([8,0,0],[34,0,0],[48,0,0],[20,0,0],[8,0,0]),
    lowerarm_r:rigPose([8,0,0],[28,0,0],[43,0,0],[18,0,0],[8,0,0]),
    thigh_l:rigPose([0,0,0],[18,0,-8],[30,0,-12],[10,0,-4],[0,0,0]),
    thigh_r:rigPose([0,0,0],[-13,0,8],[-24,0,12],[-8,0,4],[0,0,0]),
    calf_l:rigPose([0,0,0],[12,0,0],[24,0,0],[8,0,0],[0,0,0]),
    calf_r:rigPose([0,0,0],[8,0,0],[18,0,0],[5,0,0],[0,0,0]),
    spine_02:rigPose([0,0,0],[-7,-8,-14],[-11,-13,-18],[-5,-5,-8],[0,0,0]),
    spine_03:rigPose([0,0,0],[-3,-5,-8],[-5,-8,-11],[-2,-3,-5],[0,0,0])
  }},
  legs:{duration:.62,poses:{
    upperarm_l:rigPose([0,0,-8],[16,0,-22],[24,0,-30],[10,0,-13],[0,0,-8]),
    upperarm_r:rigPose([0,0,8],[10,0,14],[16,0,22],[6,0,11],[0,0,8]),
    lowerarm_l:rigPose([8,0,0],[23,0,0],[37,0,0],[16,0,0],[8,0,0]),
    thigh_l:rigPose([0,0,0],[18,0,-8],[28,0,-13],[10,0,-4],[0,0,0]),
    thigh_r:rigPose([0,0,0],[-18,0,8],[-29,0,14],[-10,0,4],[0,0,0]),
    calf_l:rigPose([0,0,0],[16,0,0],[32,0,0],[10,0,0],[0,0,0]),
    calf_r:rigPose([0,0,0],[10,0,0],[22,0,0],[7,0,0],[0,0,0]),
    foot_l:rigPose([0,0,0],[8,0,0],[14,0,0],[5,0,0],[0,0,0]),
    foot_r:rigPose([0,0,0],[-7,0,0],[-12,0,0],[-4,0,0],[0,0,0]),
    spine_02:rigPose([0,0,0],[-7,-4,-5],[-10,-7,-8],[-4,-3,-3],[0,0,0])
  }},
  behind:{duration:.60,poses:{
    upperarm_l:rigPose([5,0,-12],[21,0,-30],[32,0,-42],[16,0,-22],[5,0,-12]),
    upperarm_r:rigPose([8,0,10],[21,0,28],[32,0,40],[16,0,20],[8,0,10]),
    lowerarm_l:rigPose([10,0,0],[30,0,0],[43,0,0],[19,0,0],[10,0,0]),
    lowerarm_r:rigPose([10,0,0],[29,0,0],[42,0,0],[18,0,0],[10,0,0]),
    thigh_l:rigPose([0,0,0],[14,0,8],[25,0,15],[9,0,5],[0,0,0]),
    thigh_r:rigPose([0,0,0],[-15,0,-8],[-26,0,-15],[-9,0,-5],[0,0,0]),
    calf_l:rigPose([0,0,0],[11,0,0],[22,0,0],[7,0,0],[0,0,0]),
    calf_r:rigPose([0,0,0],[14,0,0],[26,0,0],[9,0,0],[0,0,0]),
    spine_02:rigPose([0,0,0],[-7,5,11],[-11,8,18],[-5,4,8],[0,0,0]),
    spine_03:rigPose([0,0,0],[-3,4,7],[-5,7,12],[-2,3,5],[0,0,0])
  }},
  spin:{duration:.76,poses:{
    upperarm_l:rigPose([8,0,-12],[22,-8,-25],[34,-16,-38],[18,-8,-20],[8,0,-12]),
    upperarm_r:rigPose([8,0,12],[22,8,25],[34,16,38],[18,8,20],[8,0,12]),
    thigh_l:rigPose([0,0,0],[22,-6,0],[-12,-12,0],[-18,-6,0],[0,0,0]),
    thigh_r:rigPose([0,0,0],[-18,6,0],[12,12,0],[22,6,0],[0,0,0]),
    calf_l:rigPose([0,0,0],[12,0,0],[22,0,0],[8,0,0],[0,0,0]),
    calf_r:rigPose([0,0,0],[8,0,0],[17,0,0],[5,0,0],[0,0,0]),
    spine_02:rigPose([0,0,0],[-5,-8,-13],[-9,-18,-21],[-5,-9,-12],[0,0,0]),
    spine_03:rigPose([0,0,0],[-3,-6,-8],[-5,-12,-13],[-3,-6,-7],[0,0,0])
  }},
  inout:{duration:.58,poses:{
    upperarm_r:rigPose([3,0,8],[24,0,27],[10,0,14],[0,0,4],[3,0,8]),
    lowerarm_r:rigPose([8,0,0],[36,0,0],[18,0,0],[4,0,0],[8,0,0]),
    upperarm_l:rigPose([3,0,-6],[8,0,-13],[4,0,-8],[0,0,-4],[3,0,-6]),
    thigh_l:rigPose([0,0,0],[12,0,-6],[20,0,-9],[7,0,-3],[0,0,0]),
    thigh_r:rigPose([0,0,0],[-10,0,6],[-18,0,9],[-6,0,3],[0,0,0]),
    spine_02:rigPose([0,0,0],[-7,-3,-4],[-10,-5,-7],[-4,-2,-3],[0,0,0])
  }},
  reverse:{duration:.64,poses:{
    upperarm_r:rigPose([5,0,8],[22,0,25],[32,0,38],[14,0,18],[5,0,8]),
    upperarm_l:rigPose([5,0,-8],[22,0,-25],[32,0,-38],[14,0,-18],[5,0,-8]),
    lowerarm_r:rigPose([8,0,0],[34,0,0],[45,0,0],[18,0,0],[8,0,0]),
    lowerarm_l:rigPose([8,0,0],[34,0,0],[45,0,0],[18,0,0],[8,0,0]),
    thigh_l:rigPose([0,0,0],[-15,0,8],[24,0,14],[10,0,4],[0,0,0]),
    thigh_r:rigPose([0,0,0],[18,0,-8],[-23,0,-14],[-9,0,-4],[0,0,0]),
    calf_l:rigPose([0,0,0],[13,0,0],[24,0,0],[8,0,0],[0,0,0]),
    calf_r:rigPose([0,0,0],[10,0,0],[20,0,0],[7,0,0],[0,0,0]),
    spine_02:rigPose([0,0,0],[-7,5,12],[-11,8,19],[-5,4,8],[0,0,0]),
    spine_03:rigPose([0,0,0],[-4,3,7],[-6,6,12],[-3,3,5],[0,0,0])
  }},
  drive:{duration:.52,poses:{
    upperarm_l:rigPose([5,0,-5],[24,0,-14],[12,0,-10],[0,0,-4],[5,0,-5]),
    upperarm_r:rigPose([5,0,5],[16,0,12],[24,0,18],[10,0,8],[5,0,5]),
    lowerarm_l:rigPose([8,0,0],[22,0,0],[12,0,0],[5,0,0],[8,0,0]),
    lowerarm_r:rigPose([8,0,0],[18,0,0],[34,0,0],[12,0,0],[8,0,0]),
    spine_02:rigPose([-4,0,0],[-10,0,0],[-12,0,0],[-7,0,0],[-4,0,0]),
    thigh_l:rigPose([12,0,0],[25,0,0],[-3,0,0],[-15,0,0],[12,0,0]),
    thigh_r:rigPose([-12,0,0],[-3,0,0],[25,0,0],[12,0,0],[-12,0,0])
  }},
  shoot:{duration:.74,poses:{
    upperarm_r:rigPose([4,0,6],[25,0,4],[78,0,0],[78,0,0],[78,0,0]),
    lowerarm_r:rigPose([10,0,0],[42,0,0],[60,0,0],[58,0,0],[58,0,0]),
    upperarm_l:rigPose([4,0,-6],[22,0,-6],[56,0,-5],[56,0,-5],[56,0,-5]),
    lowerarm_l:rigPose([10,0,0],[28,0,0],[44,0,0],[44,0,0],[44,0,0]),
    spine_02:rigPose([0,0,0],[-7,0,0],[-5,0,0],[-4,0,0],[-4,0,0]),
    thigh_l:rigPose([0,0,0],[-8,0,0],[-3,0,0],[-2,0,0],[-2,0,0]),
    thigh_r:rigPose([0,0,0],[-8,0,0],[-3,0,0],[-2,0,0],[-2,0,0])
  }},
  layup:{duration:.66,poses:{
    upperarm_r:rigPose([5,0,5],[28,0,0],[88,0,0],[88,0,0],[88,0,0]),
    lowerarm_r:rigPose([8,0,0],[30,0,0],[54,0,0],[50,0,0],[50,0,0]),
    upperarm_l:rigPose([5,0,-5],[16,0,-10],[46,0,-12],[46,0,-12],[46,0,-12]),
    lowerarm_l:rigPose([8,0,0],[20,0,0],[36,0,0],[36,0,0],[36,0,0]),
    spine_02:rigPose([0,0,0],[-10,0,0],[-8,0,0],[-7,0,0],[-7,0,0]),
    thigh_l:rigPose([0,0,0],[18,0,0],[4,0,0],[4,0,0],[4,0,0]),
    thigh_r:rigPose([0,0,0],[-14,0,0],[-3,0,0],[-3,0,0],[-3,0,0])
  }},
  dunk:{duration:.95,poses:{
    upperarm_r:rigPose([5,0,4],[34,0,0],[112,0,0],[112,0,0],[112,0,0]),
    lowerarm_r:rigPose([8,0,0],[24,0,0],[18,0,0],[18,0,0],[18,0,0]),
    upperarm_l:rigPose([5,0,-4],[24,0,-10],[84,0,-12],[84,0,-12],[84,0,-12]),
    lowerarm_l:rigPose([8,0,0],[18,0,0],[20,0,0],[20,0,0],[20,0,0]),
    spine_02:rigPose([0,0,0],[-12,0,0],[-10,0,0],[-10,0,0],[-10,0,0]),
    thigh_l:rigPose([0,0,0],[22,0,0],[-12,0,0],[-12,0,0],[-12,0,0]),
    thigh_r:rigPose([0,0,0],[-18,0,0],[12,0,0],[12,0,0],[12,0,0])
  }},
  screen:{duration:1.1,poses:{
    upperarm_l:rigPose([18,0,-18],[18,0,-22],[18,0,-22],[18,0,-22],[18,0,-18]),
    upperarm_r:rigPose([18,0,18],[18,0,22],[18,0,22],[18,0,22],[18,0,18]),
    lowerarm_l:rigPose([8,0,0],[12,0,0],[12,0,0],[12,0,0],[8,0,0]),
    lowerarm_r:rigPose([8,0,0],[12,0,0],[12,0,0],[12,0,0],[8,0,0]),
    thigh_l:rigPose([0,0,-7],[-7,0,-9],[-7,0,-9],[-7,0,-9],[0,0,-7]),
    thigh_r:rigPose([0,0,7],[-7,0,9],[-7,0,9],[-7,0,9],[0,0,7]),
    calf_l:rigPose([0,0,0],[14,0,0],[14,0,0],[14,0,0],[0,0,0]),
    calf_r:rigPose([0,0,0],[14,0,0],[14,0,0],[14,0,0],[0,0,0]),
    pelvis:rigPose([1,0,0],[2,0,0],[2,0,0],[2,0,0],[1,0,0]),
    spine_02:rigPose([-2,0,0],[-3,0,0],[-3,0,0],[-3,0,0],[-2,0,0])
  }},
  block:{duration:.58,poses:{
    upperarm_l:rigPose([4,0,-5],[32,0,-8],[112,0,-8],[112,0,-8],[112,0,-8]),
    upperarm_r:rigPose([4,0,5],[32,0,8],[112,0,8],[112,0,8],[112,0,8]),
    lowerarm_l:rigPose([8,0,0],[18,0,0],[20,0,0],[20,0,0],[20,0,0]),
    lowerarm_r:rigPose([8,0,0],[18,0,0],[20,0,0],[20,0,0],[20,0,0]),
    spine_02:rigPose([0,0,0],[-6,0,0],[-4,0,0],[-4,0,0],[-4,0,0])
  }},
  stumble:{duration:.5,poses:{
    upperarm_l:rigPose([4,0,-8],[28,0,-32],[38,0,-42],[38,0,-42],[38,0,-42]),
    upperarm_r:rigPose([4,0,8],[24,0,32],[34,0,42],[34,0,42],[34,0,42]),
    lowerarm_l:rigPose([8,0,0],[26,0,0],[32,0,0],[32,0,0],[32,0,0]),
    lowerarm_r:rigPose([8,0,0],[24,0,0],[30,0,0],[30,0,0],[30,0,0]),
    spine_02:rigPose([0,0,0],[-4,0,10],[-2,0,18],[-2,0,18],[-2,0,18]),
    thigh_l:rigPose([0,0,0],[-15,0,0],[20,0,0],[20,0,0],[20,0,0]),
    thigh_r:rigPose([0,0,0],[18,0,0],[-12,0,0],[-12,0,0],[-12,0,0])
  }}
};
function buildRiggedAnimations(rig) {
  const bones=new Map();
  PLAYER_RIG_BONES.forEach((name)=>{
    const bone=rig.getObjectByName(name);
    if(bone)bones.set(name,bone);
  });
  const base=new Map([...bones].map(([name,bone])=>[name,bone.quaternion.clone()]));
  const animations={};
  for(const [clipName,definition] of Object.entries(RIGGED_POSES)){
    const {duration,poses}=definition;
    const times=[0,duration*.25,duration*.5,duration*.75,duration];
    const tracks=[];
    for(const [boneName,bone] of bones){
      const samples=poses[boneName]||Array.from({length:5},()=>[0,0,0]);
      const rest=base.get(boneName);
      const values=[];
      for(let i=0;i<5;i++){
        const degrees=samples[Math.min(i,samples.length-1)];
        const delta=new THREE.Quaternion().setFromEuler(new THREE.Euler(
          THREE.MathUtils.degToRad(degrees[0]),
          THREE.MathUtils.degToRad(degrees[1]),
          THREE.MathUtils.degToRad(degrees[2]),
          'XYZ'
        ));
        const q=rest.clone().multiply(delta);
        values.push(q.x,q.y,q.z,q.w);
      }
      tracks.push(new THREE.QuaternionKeyframeTrack(boneName+'.quaternion',times,values));
    }
    animations[clipName]=new THREE.AnimationClip(clipName,duration,tracks);
  }
  return animations;
}
function addOwnedMesh(parent,geometry,material,ownedGeometries,ownedMaterials) {
  const mesh=new THREE.Mesh(geometry,material);
  mesh.castShadow=true;mesh.receiveShadow=false;
  parent.add(mesh);
  ownedGeometries.add(geometry);ownedMaterials.add(material);
  return mesh;
}
function addBoneSegment(rig,startName,endName,material,ownedGeometries,ownedMaterials,startRadius,endRadius) {
  const startBone=rig.getObjectByName(startName);
  const endBone=rig.getObjectByName(endName);
  if(!startBone||!endBone)return null;
  const offset=endBone.position.clone();
  const length=offset.length();
  if(length<.012)return null;
  const axis=offset.clone().normalize();
  const overlap=(startRadius+endRadius)*.55;
  const geometry=new THREE.CylinderGeometry(
    endRadius,startRadius,length+overlap*2,18,2,false
  );
  const segment=addOwnedMesh(startBone,geometry,material,ownedGeometries,ownedMaterials);
  segment.position.copy(offset).multiplyScalar(.5);
  segment.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),axis);
  // A slightly oval cross-section reads as anatomy, not as a stack of toy cylinders.
  segment.scale.set(1,1,.88);
  return segment;
}
function addBoneJoint(rig,boneName,material,ownedGeometries,ownedMaterials,radius,depthScale=.88) {
  const bone=rig.getObjectByName(boneName);
  if(!bone)return null;
  const joint=addOwnedMesh(
    bone,new THREE.SphereGeometry(radius,16,12),material,ownedGeometries,ownedMaterials
  );
  joint.scale.set(.96,1,depthScale);
  return joint;
}
function createSegmentedRigBody(rig,skinMaterial,ownedGeometries,ownedMaterials) {
  // Build the hidden core in overlapping sections so small torso rotations do not split it.
  addBoneSegment(rig,'pelvis','spine_01',skinMaterial,ownedGeometries,ownedMaterials,.125,.135);
  addBoneSegment(rig,'spine_01','spine_02',skinMaterial,ownedGeometries,ownedMaterials,.135,.15);
  addBoneSegment(rig,'spine_02','spine_03',skinMaterial,ownedGeometries,ownedMaterials,.15,.13);
  addBoneJoint(rig,'pelvis',skinMaterial,ownedGeometries,ownedMaterials,.125,.9);

  // Neck and head remain attached to their own joints, so head motion never drags the torso.
  addBoneSegment(rig,'neck_01','Head',skinMaterial,ownedGeometries,ownedMaterials,.045,.052);
  addBoneJoint(rig,'neck_01',skinMaterial,ownedGeometries,ownedMaterials,.047,.9);
  const headBone=rig.getObjectByName('Head');
  if(headBone){
    const head=addOwnedMesh(
      headBone,new THREE.SphereGeometry(.105,24,18),skinMaterial,ownedGeometries,ownedMaterials
    );
    head.scale.set(1.00,1.12,1.03);
    head.position.set(0,0,0);
  }

  for(const side of ['l','r']){
    // Each visible arm is split at the elbow and wrist, with small overlapping joint caps.
    addBoneSegment(rig,'clavicle_'+side,'upperarm_'+side,skinMaterial,ownedGeometries,ownedMaterials,.043,.056);
    addBoneSegment(rig,'upperarm_'+side,'lowerarm_'+side,skinMaterial,ownedGeometries,ownedMaterials,.058,.047);
    addBoneSegment(rig,'lowerarm_'+side,'hand_'+side,skinMaterial,ownedGeometries,ownedMaterials,.047,.032);
    addBoneJoint(rig,'upperarm_'+side,skinMaterial,ownedGeometries,ownedMaterials,.058,.9);
    addBoneJoint(rig,'lowerarm_'+side,skinMaterial,ownedGeometries,ownedMaterials,.047,.88);
    addBoneJoint(rig,'hand_'+side,skinMaterial,ownedGeometries,ownedMaterials,.033,.82);

    const handBone=rig.getObjectByName('hand_'+side);
    if(handBone){
      const palm=addOwnedMesh(
        handBone,new THREE.SphereGeometry(1,16,12),skinMaterial,ownedGeometries,ownedMaterials
      );
      palm.scale.set(.041,.071,.027);
      palm.position.set(0,.043,0);
    }

    // The five fingers use their own phalange bones instead of one mitten-shaped hand.
    const fingerRadii={index:.012,middle:.0125,ring:.0115,pinky:.0105,thumb:.014};
    for(const [finger,baseRadius] of Object.entries(fingerRadii)){
      for(let part=1;part<=3;part++){
        const startName=finger+'_0'+part+'_'+side;
        const endName=part===3?finger+'_04_leaf_'+side:finger+'_0'+(part+1)+'_'+side;
        const startRadius=baseRadius*(part===1?1:.9);
        const endRadius=baseRadius*(part===3?.68:.82);
        addBoneSegment(
          rig,startName,endName,skinMaterial,ownedGeometries,ownedMaterials,startRadius,endRadius
        );
        addBoneJoint(
          rig,startName,skinMaterial,ownedGeometries,ownedMaterials,startRadius*.96,.9
        );
      }
    }

    // Shorts cover the upper attachment; thighs and calves remain separate below the hem.
    addBoneSegment(rig,'thigh_'+side,'calf_'+side,skinMaterial,ownedGeometries,ownedMaterials,.079,.064);
    addBoneSegment(rig,'calf_'+side,'foot_'+side,skinMaterial,ownedGeometries,ownedMaterials,.064,.044);
    addBoneJoint(rig,'thigh_'+side,skinMaterial,ownedGeometries,ownedMaterials,.078,.9);
    addBoneJoint(rig,'calf_'+side,skinMaterial,ownedGeometries,ownedMaterials,.064,.88);
    addBoneJoint(rig,'foot_'+side,skinMaterial,ownedGeometries,ownedMaterials,.044,.86);
  }
}
function createFittedJerseyGeometry(profile,radialSegments=40) {
  const positions=[],uvs=[],indices=[];
  for(let ring=0;ring<profile.length;ring++){
    const section=profile[ring];
    for(let segment=0;segment<=radialSegments;segment++){
      const u=segment/radialSegments;
      const angle=u*Math.PI*2;
      positions.push(Math.cos(angle)*section.x,section.y,Math.sin(angle)*section.z);
      uvs.push(u,ring/(profile.length-1));
    }
  }
  for(let ring=0;ring<profile.length-1;ring++){
    for(let segment=0;segment<radialSegments;segment++){
      const midAngle=(segment+.5)/radialSegments*Math.PI*2;
      const midY=(profile[ring].y+profile[ring+1].y)*.5;
      // Leave genuine openings at both arm sides. The forearms should pass
      // through the jersey instead of intersecting a closed cylindrical shell.
      const inArmhole=midY>.005&&midY<.205;
      const isArmholeSide=Math.abs(Math.cos(midAngle))>.84;
      if(inArmhole&&isArmholeSide)continue;
      const a=ring*(radialSegments+1)+segment;
      const b=a+radialSegments+1;
      indices.push(a,b,a+1,a+1,b,b+1);
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}
function createUniformFabricTexture(ownedTextures,variant='jersey') {
  const canvas=document.createElement('canvas');canvas.width=256;canvas.height=256;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#f4f2ed';ctx.fillRect(0,0,256,256);
  ctx.strokeStyle='rgba(28,35,48,.055)';ctx.lineWidth=1;
  for(let y=0;y<256;y+=4){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(256,y);ctx.stroke();}
  for(let y=2;y<256;y+=4)for(let x=2;x<256;x+=4){
    ctx.fillStyle=variant==='shorts'?'rgba(10,17,29,.08)':'rgba(10,17,29,.105)';
    ctx.fillRect(x,y,1.2,1.2);
  }
  ctx.strokeStyle='rgba(255,255,255,.16)';ctx.lineWidth=1;
  for(let offset=-256;offset<512;offset+=18){
    ctx.beginPath();ctx.moveTo(offset,0);ctx.lineTo(offset+256,256);ctx.stroke();
  }
  ctx.fillStyle='rgba(255,255,255,.17)';
  for(let y=8;y<256;y+=16)for(let x=8;x<256;x+=16){
    ctx.beginPath();ctx.arc(x,y,1.1,0,Math.PI*2);ctx.fill();
  }
  const edge=ctx.createLinearGradient(0,0,256,256);
  edge.addColorStop(0,'rgba(255,255,255,.18)');edge.addColorStop(.5,'rgba(255,255,255,0)');
  edge.addColorStop(1,'rgba(0,0,0,.12)');
  ctx.fillStyle=edge;ctx.fillRect(0,0,256,256);
  const texture=new THREE.CanvasTexture(canvas);
  texture.colorSpace=THREE.SRGBColorSpace;
  texture.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
  ownedTextures.add(texture);
  return texture;
}
function createCurvedJerseyMarkGeometry(profile,width=.29,height=.34,centerY=.005) {
  const columns=18,rows=26;
  const positions=[],uvs=[],indices=[];
  const sectionAt=(y)=>{
    if(y<=profile[0].y)return profile[0];
    for(let i=1;i<profile.length;i++){
      if(y<=profile[i].y){
        const a=profile[i-1],b=profile[i];
        const t=(y-a.y)/Math.max(1e-6,b.y-a.y);
        return {x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t};
      }
    }
    return profile[profile.length-1];
  };
  for(let row=0;row<=rows;row++){
    const v=row/rows;
    const y=centerY+(v-.5)*height;
    const section=sectionAt(y);
    for(let column=0;column<=columns;column++){
      const u=column/columns;
      const x=(u-.5)*width;
      const z=section.z*Math.sqrt(Math.max(.001,1-(x*x)/(section.x*section.x)))+.004;
      positions.push(x,y,z);uvs.push(u,v);
    }
  }
  for(let row=0;row<rows;row++)for(let column=0;column<columns;column++){
    const a=row*(columns+1)+column,b=a+columns+1;
    indices.push(a,a+1,b,a+1,b+1,b);
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function createJerseyMark(playerData,look,ownedGeometries,ownedMaterials,ownedTextures,jerseyProfile) {
  const team=look.uniformSide
    ?{city:'COURTSIDE',name:'STREET LEAGUE',abbr:look.uniformSide==='home'?'HOME':'AWAY'}
    :getTeamBrand(look.teamId);
  const palette=getPlayerUniformPalette(look,false,playerData.position,jerseyColors);
  const color=(hex)=>'#'+hex.toString(16).padStart(6,'0');
  const number=String(look.number??0);
  const surname=(look.jerseyName||playerData.name.split(' ').at(-1)).toUpperCase();
  const makeTexture=(draw)=>{
    const canvas=document.createElement('canvas');canvas.width=512;canvas.height=512;
    const ctx=canvas.getContext('2d');draw(ctx);
    const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
    ownedTextures.add(texture);return texture;
  };
  const frontTexture=makeTexture((ctx)=>{
    ctx.textAlign='center';ctx.textBaseline='middle';
    const accent=color(palette.trimColor);
    ctx.fillStyle=accent;ctx.font='900 31px Arial';
    ctx.fillText(team.city,256,49,460);
    ctx.fillStyle='rgba(255,255,255,.94)';ctx.font='900 45px Arial';
    ctx.fillText(team.abbr,256,112,440);
    ctx.fillStyle=accent;ctx.fillRect(115,151,282,7);
    ctx.fillRect(145,421,222,5);
    ctx.font='900 230px Arial';ctx.lineWidth=17;
    ctx.lineJoin='round';ctx.strokeStyle='rgba(5,12,28,.82)';
    ctx.strokeText(number,256,314,360);
    ctx.fillStyle='#ffffff';ctx.fillText(number,256,314,360);
    ctx.fillStyle=accent;ctx.font='800 25px Arial';
    ctx.fillText(team.name,256,466,450);
  });
  const backTexture=makeTexture((ctx)=>{
    ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.fillStyle=color(palette.trimColor);ctx.font='900 65px Arial';
    ctx.shadowColor='rgba(0,0,0,.45)';ctx.shadowBlur=8;ctx.shadowOffsetY=4;
    ctx.fillText(surname,256,91,470);
    ctx.shadowBlur=0;ctx.shadowOffsetY=0;
    ctx.font='900 255px Arial';ctx.lineWidth=18;
    ctx.strokeStyle='rgba(5,12,28,.95)';ctx.strokeText(number,256,335);
    ctx.fillStyle='#ffffff';ctx.fillText(number,256,335);
    ctx.fillStyle=color(palette.trimColor);ctx.font='800 30px Arial';
    ctx.fillText(team.name,256,465,470);
  });
  const frontMaterial=new THREE.MeshBasicMaterial({map:frontTexture,transparent:true,depthWrite:false,side:THREE.DoubleSide});
  const backMaterial=new THREE.MeshBasicMaterial({map:backTexture,transparent:true,depthWrite:false,side:THREE.DoubleSide});
  ownedMaterials.add(frontMaterial);ownedMaterials.add(backMaterial);
  const geometry=createCurvedJerseyMarkGeometry(jerseyProfile,.29,.34,.005);
  ownedGeometries.add(geometry);
  const front=new THREE.Mesh(geometry,frontMaterial);front.position.set(0,0,0);
  const back=new THREE.Mesh(geometry,backMaterial);back.position.set(0,0,0);back.rotation.y=Math.PI;
  // Surname is already included in the back print.
  const namePlate=new THREE.Group();namePlate.visible=false;
  return {front,back,namePlate};
}

function jerseySkinWeights(position) {
  const y=position.y;
  let spine01=0,spine02=0,spine03=0;
  if(y<-.045){
    const blend=clamp((y+.245)/.20,0,1);
    spine01=1-blend;spine02=blend;
  }else{
    const blend=clamp((y+.045)/.29,0,1);
    spine02=1-blend;spine03=blend;
  }
  // Shoulder fabric follows the clavicles instead of cutting across a rigid chest shell.
  const shoulder=clamp((Math.abs(position.x)-.105)/.115,0,1)*
    clamp((y-.005)/.17,0,1)*.88;
  const side=position.x<0?'l':'r';
  return [
    ['spine_01',spine01],
    ['spine_02',spine02*(1-shoulder)],
    ['spine_03',spine03*(1-shoulder)],
    ['clavicle_'+side,shoulder]
  ];
}
function shortsSkinWeights(position) {
  const side=position.x<0?'l':'r';
  // The waistband stays on the pelvis; the lower fabric follows each thigh during strides.
  const thigh=clamp((-.005-position.y)/.16,0,.995);
  return [['pelvis',1-thigh],['thigh_'+side,thigh]];
}
function createSkinnedGarmentMesh(sourceMesh,sourceGroup,bindingMesh,ownedGeometries,weightResolver) {
  if(!sourceMesh?.geometry?.attributes?.position||!bindingMesh?.skeleton)return null;
  const skeleton=bindingMesh.skeleton;
  const boneIndices=new Map(skeleton.bones.map((bone,index)=>[bone.name,index]));
  const groupInverse=sourceGroup.matrixWorld.clone().invert();
  const sourceToGroup=groupInverse.multiply(sourceMesh.matrixWorld.clone());
  const worldToBinding=bindingMesh.matrixWorld.clone().invert();
  const sourcePositions=sourceMesh.geometry.attributes.position;
  const geometry=sourceMesh.geometry.clone();
  const positionArray=new Float32Array(sourcePositions.count*3);
  const skinIndices=new Uint16Array(sourcePositions.count*4);
  const skinWeights=new Float32Array(sourcePositions.count*4);
  const sourceToWorld=sourceMesh.matrixWorld;
  for(let vertex=0;vertex<sourcePositions.count;vertex++){
    const sourcePosition=new THREE.Vector3().fromBufferAttribute(sourcePositions,vertex);
    const groupPosition=sourcePosition.clone().applyMatrix4(sourceToGroup);
    const bindingPosition=sourcePosition.clone().applyMatrix4(sourceToWorld).applyMatrix4(worldToBinding);
    positionArray[vertex*3]=bindingPosition.x;
    positionArray[vertex*3+1]=bindingPosition.y;
    positionArray[vertex*3+2]=bindingPosition.z;
    const resolved=weightResolver(groupPosition)
      .map(([boneName,weight])=>({index:boneIndices.get(boneName),weight}))
      .filter(item=>Number.isInteger(item.index)&&item.weight>1e-5)
      .sort((a,b)=>b.weight-a.weight)
      .slice(0,4);
    let total=resolved.reduce((sum,item)=>sum+item.weight,0);
    if(total<1e-5){
      const fallback=boneIndices.get('spine_02')??boneIndices.get('pelvis')??0;
      resolved.push({index:fallback,weight:1});total=1;
    }
    resolved.forEach((item,index)=>{
      skinIndices[vertex*4+index]=item.index;
      skinWeights[vertex*4+index]=item.weight/total;
    });
  }
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positionArray,3));
  geometry.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(skinIndices,4));
  geometry.setAttribute('skinWeight',new THREE.Float32BufferAttribute(skinWeights,4));
  geometry.computeVertexNormals();
  geometry.computeBoundingBox();geometry.computeBoundingSphere();
  const garment=new THREE.SkinnedMesh(geometry,sourceMesh.material);
  garment.name=(sourceMesh.name||'UniformPart')+'_Skinned';
  garment.position.copy(bindingMesh.position);
  garment.quaternion.copy(bindingMesh.quaternion);
  garment.scale.copy(bindingMesh.scale);
  garment.matrixAutoUpdate=bindingMesh.matrixAutoUpdate;
  if(garment.matrixAutoUpdate)garment.updateMatrix();
  else garment.matrix.copy(bindingMesh.matrix);
  garment.matrixWorldNeedsUpdate=true;
  garment.castShadow=sourceMesh.castShadow;
  garment.receiveShadow=false;
  garment.frustumCulled=false;
  const parent=bindingMesh.parent||sourceGroup.parent;
  if(!parent)return null;
  parent.add(garment);
  garment.bind(skeleton,bindingMesh.bindMatrix.clone());
  garment.bindMode=bindingMesh.bindMode;
  garment.updateMatrixWorld(true);
  sourceMesh.visible=false;
  ownedGeometries.add(geometry);
  return garment;
}
function skinGarmentGroup(sourceGroup,bindingMesh,ownedGeometries,weightResolver) {
  if(!bindingMesh?.skeleton)return 0;
  sourceGroup.updateMatrixWorld(true);
  bindingMesh.updateMatrixWorld(true);
  const sourceMeshes=[];
  sourceGroup.traverse((object)=>{
    if(object.isMesh&&object.geometry?.attributes?.position)sourceMeshes.push(object);
  });
  let converted=0;
  for(const mesh of sourceMeshes){
    if(createSkinnedGarmentMesh(mesh,sourceGroup,bindingMesh,ownedGeometries,weightResolver))converted++;
  }
  return converted;
}

function setBoneWorldPositionFromRigLocal(rig,bone,position) {
  if(!bone?.parent)return false;
  rig.updateMatrixWorld(true);
  const worldPosition=rig.localToWorld(new THREE.Vector3(position[0],position[1],position[2]));
  bone.parent.updateWorldMatrix(true,false);
  bone.position.copy(bone.parent.worldToLocal(worldPosition));
  bone.updateMatrix();
  rig.updateMatrixWorld(true);
  return true;
}

function scaleBoneChildLength(childBone,length) {
  const current=childBone?.position?.length?.()??0;
  if(!childBone||current<1e-6||!Number.isFinite(length)||length<=0)return false;
  childBone.position.multiplyScalar(length/current);
  childBone.updateMatrix();
  return true;
}

function alignBoneWithChildDirection(rig,bone,childBone,fromPoint,toPoint) {
  if(!bone?.parent||!childBone)return false;
  rig.updateMatrixWorld(true);
  const currentDirection=childBone.getWorldPosition(new THREE.Vector3())
    .sub(bone.getWorldPosition(new THREE.Vector3()));
  const startWorld=rig.localToWorld(new THREE.Vector3(fromPoint[0],fromPoint[1],fromPoint[2]));
  const endWorld=rig.localToWorld(new THREE.Vector3(toPoint[0],toPoint[1],toPoint[2]));
  const targetDirection=endWorld.sub(startWorld);
  if(currentDirection.lengthSq()<1e-8||targetDirection.lengthSq()<1e-8)return false;
  const worldRotation=new THREE.Quaternion()
    .setFromUnitVectors(currentDirection.normalize(),targetDirection.normalize())
    .multiply(bone.getWorldQuaternion(new THREE.Quaternion()));
  bone.quaternion.copy(
    bone.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(worldRotation)
  );
  bone.updateMatrix();
  rig.updateMatrixWorld(true);
  return true;
}

function prepareUploadedAthleteRestPose(rig,bindingMesh,minY,height) {
  const skeleton=bindingMesh?.skeleton;
  if(!skeleton||!Number.isFinite(minY)||!Number.isFinite(height)||height<=0)return null;
  const boneNames=[
    'clavicle_l','upperarm_l','lowerarm_l','hand_l',
    'clavicle_r','upperarm_r','lowerarm_r','hand_r',
    'thigh_l','calf_l','foot_l','thigh_r','calf_r','foot_r'
  ];
  const bones=new Map();
  for(const name of boneNames){
    const bone=rig.getObjectByName(name);
    if(bone)bones.set(name,{
      position:bone.position.clone(),
      quaternion:bone.quaternion.clone(),
      scale:bone.scale.clone()
    });
  }
  const originalInverses=skeleton.boneInverses.map(matrix=>matrix.clone());
  const y=value=>minY+value*height;
  const point=(x,vertical)=>[x*height,y(vertical),0];
  try{
    for(const side of ['l','r']){
      const sign=side==='l'?1:-1;
      const clavicle=rig.getObjectByName('clavicle_'+side);
      const upperarm=rig.getObjectByName('upperarm_'+side);
      const lowerarm=rig.getObjectByName('lowerarm_'+side);
      const hand=rig.getObjectByName('hand_'+side);
      const thigh=rig.getObjectByName('thigh_'+side);
      const calf=rig.getObjectByName('calf_'+side);
      const foot=rig.getObjectByName('foot_'+side);
      if(!clavicle||!upperarm||!lowerarm||!hand||!thigh||!calf||!foot){
        throw new Error('The player skeleton is missing an expected limb bone.');
      }

      const shoulder=point(sign*.102,.73);
      const elbow=point(sign*.25,.63);
      const wrist=point(sign*.123,.48);
      const hip=point(sign*.078,.44);
      const knee=point(sign*.085,.22);
      const ankle=point(sign*.085,.05);

      if(!setBoneWorldPositionFromRigLocal(rig,clavicle,point(sign*.045,.72))||
         !setBoneWorldPositionFromRigLocal(rig,upperarm,shoulder)){
        throw new Error('Could not position the athlete shoulder bones.');
      }
      const upperLength=new THREE.Vector3(...elbow).distanceTo(new THREE.Vector3(...shoulder));
      const lowerLength=new THREE.Vector3(...wrist).distanceTo(new THREE.Vector3(...elbow));
      if(!scaleBoneChildLength(lowerarm,upperLength)||
         !alignBoneWithChildDirection(rig,upperarm,lowerarm,shoulder,elbow)||
         !scaleBoneChildLength(hand,lowerLength)||
         !alignBoneWithChildDirection(rig,lowerarm,hand,elbow,wrist)){
        throw new Error('Could not align the uploaded athlete arm bones.');
      }

      if(!setBoneWorldPositionFromRigLocal(rig,thigh,hip)){
        throw new Error('Could not position the athlete hip bones.');
      }
      const thighLength=new THREE.Vector3(...knee).distanceTo(new THREE.Vector3(...hip));
      const calfLength=new THREE.Vector3(...ankle).distanceTo(new THREE.Vector3(...knee));
      if(!scaleBoneChildLength(calf,thighLength)||
         !alignBoneWithChildDirection(rig,thigh,calf,hip,knee)||
         !scaleBoneChildLength(foot,calfLength)||
         !alignBoneWithChildDirection(rig,calf,foot,knee,ankle)){
        throw new Error('Could not align the uploaded athlete leg bones.');
      }
    }
    rig.updateMatrixWorld(true);
    skeleton.calculateInverses();
    skeleton.update();
    return {bones,originalInverses};
  }catch(error){
    for(const [name,snapshot] of bones){
      const bone=rig.getObjectByName(name);
      bone.position.copy(snapshot.position);
      bone.quaternion.copy(snapshot.quaternion);
      bone.scale.copy(snapshot.scale);
      bone.updateMatrix();
    }
    rig.updateMatrixWorld(true);
    skeleton.boneInverses=originalInverses;
    skeleton.update();
    console.warn('Could not prepare the uploaded athlete rest pose; using the original player rig.',error);
    return null;
  }
}

function restoreUploadedAthleteRestPose(rig,bindingMesh,snapshot) {
  if(!snapshot)return;
  for(const [name,pose] of snapshot.bones){
    const bone=rig.getObjectByName(name);
    if(!bone)continue;
    bone.position.copy(pose.position);
    bone.quaternion.copy(pose.quaternion);
    bone.scale.copy(pose.scale);
    bone.updateMatrix();
  }
  rig.updateMatrixWorld(true);
  bindingMesh.skeleton.boneInverses=snapshot.originalInverses.map(matrix=>matrix.clone());
  bindingMesh.skeleton.update();
}

function createSkinnedAthleteBody(rig,bindingMesh,look,minY,height,ownedGeometries,ownedMaterials) {
  if(!playerAthleteScene||!bindingMesh?.skeleton)return false;
  const restPose=prepareUploadedAthleteRestPose(rig,bindingMesh,minY,height);
  if(!restPose)return false;
  const parent=bindingMesh.parent;
  const originalChildren=new Set(parent?.children??[]);
  const originalGeometries=new Set(ownedGeometries);
  const originalMaterials=new Set(ownedMaterials);
  let bodyGroup=null,sourceGeometry=null,bodyMaterial=null;
  try{
    playerAthleteScene.updateMatrixWorld(true);
    const sourceBounds=new THREE.Box3().setFromObject(playerAthleteScene);
    const sourceSize=sourceBounds.getSize(new THREE.Vector3());
    if(!Number.isFinite(sourceSize.y)||sourceSize.y<.1){
      throw new Error('The uploaded athlete model has invalid dimensions.');
    }
    let sourceMesh=null;
    playerAthleteScene.traverse(object=>{
      if(!sourceMesh&&object.isMesh&&object.geometry?.attributes?.position)sourceMesh=object;
    });
    if(!sourceMesh)throw new Error('The uploaded athlete model contains no mesh.');

    const scale=height/sourceSize.y;
    const centerX=(sourceBounds.min.x+sourceBounds.max.x)*.5;
    const centerZ=(sourceBounds.min.z+sourceBounds.max.z)*.5;
    sourceGeometry=sourceMesh.geometry.clone();
    const sourcePositions=sourceMesh.geometry.attributes.position;
    const transformed=new Float32Array(sourcePositions.count*3);
    const point=new THREE.Vector3();
    for(let i=0;i<sourcePositions.count;i++){
      point.fromBufferAttribute(sourcePositions,i).applyMatrix4(sourceMesh.matrixWorld);
      transformed[i*3]=(point.x-centerX)*scale;
      transformed[i*3+1]=minY+(point.y-sourceBounds.min.y)*scale;
      transformed[i*3+2]=(point.z-centerZ)*scale;
    }
    sourceGeometry.setAttribute('position',new THREE.BufferAttribute(transformed,3));
    sourceGeometry.computeVertexNormals();
    sourceGeometry.computeBoundingBox();
    sourceGeometry.computeBoundingSphere();

    bodyMaterial=new THREE.MeshStandardMaterial({
      color:look.skin,roughness:.82,metalness:0,side:THREE.DoubleSide
    });
    ownedMaterials.add(bodyMaterial);
    bodyGroup=new THREE.Group();
    bodyGroup.name='UploadedAthleteBody';
    rig.add(bodyGroup);
    const sourceBody=new THREE.Mesh(sourceGeometry,bodyMaterial);
    sourceBody.name='UploadedAthleteSourceMesh';
    sourceBody.castShadow=true;
    sourceBody.receiveShadow=false;
    sourceBody.frustumCulled=false;
    bodyGroup.add(sourceBody);
    rig.updateMatrixWorld(true);

    const converted=skinGarmentGroup(
      bodyGroup,bindingMesh,ownedGeometries,
      position=>resolveAthleteSkinWeights(position,minY,height)
    );
    if(converted!==1)throw new Error('Could not bind the uploaded athlete mesh to the game skeleton.');
    bodyGroup.removeFromParent();
    sourceGeometry.dispose();
    sourceGeometry=null;
    return true;
  }catch(error){
    if(bodyGroup?.parent)bodyGroup.removeFromParent();
    for(const child of [...(parent?.children??[])]){
      if(!originalChildren.has(child))child.removeFromParent();
    }
    for(const geometry of [...ownedGeometries]){
      if(!originalGeometries.has(geometry)){
        geometry.dispose();
        ownedGeometries.delete(geometry);
      }
    }
    for(const material of [...ownedMaterials]){
      if(!originalMaterials.has(material)){
        material.dispose();
        ownedMaterials.delete(material);
      }
    }
    if(sourceGeometry)sourceGeometry.dispose();
    restoreUploadedAthleteRestPose(rig,bindingMesh,restPose);
    console.warn('Uploaded athlete skinning failed; using the original rigged player.',error);
    return false;
  }
}

function makeRiggedPlayer(playerData,isUser) {
  const look=playerLook(playerData);
  const rig=cloneSkinnedModel(playerBaseScene);
  rig.name='RiggedPlayer_'+playerData.id;
  rig.rotation.y=Math.PI;
  rig.updateMatrixWorld(true);
  const ownedGeometries=new Set(),ownedMaterials=new Set(),ownedTextures=new Set();
  rig.traverse((object)=>{
    if(!object.isMesh)return;
    const materials=Array.isArray(object.material)?object.material:[object.material];
    const cloned=materials.map((original)=>{
      const material=original.clone();
      ownedMaterials.add(material);
      return material;
    });
    object.material=Array.isArray(object.material)?cloned:cloned[0];
    if(/SuperHero_Male/i.test(object.name))cloned.forEach(m=>m.color?.setHex(look.skin));
    else if(/Eyebrow/i.test(object.name))cloned.forEach(m=>m.color?.setHex(look.hairColor||0x211a17));
    else if(/Eye/i.test(object.name))cloned.forEach(m=>m.color?.setHex(0x251b18));
    object.castShadow=true;object.receiveShadow=false;
  });
  const bounds=new THREE.Box3().setFromObject(rig);
  const size=bounds.getSize(new THREE.Vector3());
  const minY=bounds.min.y;
  const height=Math.max(1,size.y);
  // The source avatar is kept for its rig only; its one-piece body mesh is replaced by
  // joint-following segments below. The original bounds are measured before hiding it.
  let rigBindingMesh=null,baseBodyMesh=null;
  rig.traverse((object)=>{
    if(object.isSkinnedMesh&&/SuperHero_Male/i.test(object.name)){
      rigBindingMesh=object;
      baseBodyMesh=object;
      object.visible=true;
    }
    if(/Eyebrows|Eyes/i.test(object.name))object.visible=false;
  });
  const build={
    compact:[.92,.99,.93],lean:[.90,1.04,.92],athletic:[.95,1,.95],
    power:[1.02,1.03,.99],stocky:[1.04,1,1.02],
    'stocky-power':[1.06,1.03,1.04],'giant-power':[1.08,1.12,1.05],
    'giant-stocky':[1.10,1.10,1.08],'long-lean':[.91,1.14,.91],
    'long-athletic':[.94,1.12,.94],'long-power':[1.02,1.12,1],
    'ultra-tall-lean':[.89,1.2,.90]
  }[look.build]||[.95,1,.95];
  const playerHeight=look.height??(playerData.position==='C'?1.12:playerData.position==='PF'?1.06:1);
  rig.scale.set(build[0],build[1]*playerHeight,build[2]);
  rig.updateMatrixWorld(true);
  // Keep the existing animation rig, but replace its visible body surface with
  // the supplied basketball athlete. Failed skin binding safely keeps the base body.
  const customBodyApplied=createSkinnedAthleteBody(
    rig,rigBindingMesh,look,minY,height,ownedGeometries,ownedMaterials
  );
  if(customBodyApplied&&baseBodyMesh)baseBodyMesh.visible=false;
  const waistY=minY+height*.48;
  const chestY=minY+height*.68;
  const torsoBone=rig.getObjectByName('spine_02')||rig.getObjectByName('spine_01');
  const pelvisBone=rig.getObjectByName('pelvis');
  const headBone=rig.getObjectByName('Head');
  const palette=getPlayerUniformPalette(look,isUser,playerData.position,jerseyColors);
  const jerseyColor=palette.jerseyColor;
  const trimColor=palette.trimColor;
  const uniformLift=height*.11;
  const jerseyGroup=new THREE.Group();jerseyGroup.name='Jersey_'+playerData.id;
  rig.add(jerseyGroup);jerseyGroup.position.set(0,chestY-height*.09+uniformLift,0);rig.updateMatrixWorld(true);
  // The jersey follows the upper torso; shorts stay on the pelvis for natural waist separation.
  if(torsoBone)torsoBone.attach(jerseyGroup);
  else if(pelvisBone)pelvisBone.attach(jerseyGroup);
  const jerseyFabric=createUniformFabricTexture(ownedTextures,'jersey');
  const jerseyMat=new THREE.MeshStandardMaterial({color:jerseyColor,map:jerseyFabric,roughness:.84,metalness:.01,side:THREE.DoubleSide});
  const trimMat=new THREE.MeshStandardMaterial({color:0xf4f0e8,roughness:.6,side:THREE.DoubleSide});
  const accentMat=new THREE.MeshStandardMaterial({color:trimColor,roughness:.58,side:THREE.DoubleSide});
  // A shaped cross-section tapers at the waist, opens gently over the chest,
  // and narrows into the neck instead of creating a straight cylindrical shell.
  const jerseyProfile=[
    new THREE.Vector3(.244,-.255,.155),
    new THREE.Vector3(.243,-.215,.159),
    new THREE.Vector3(.249,-.145,.166),
    new THREE.Vector3(.261,-.065,.173),
    new THREE.Vector3(.274,.015,.181),
    new THREE.Vector3(.284,.095,.187),
    new THREE.Vector3(.282,.165,.184),
    new THREE.Vector3(.252,.205,.166),
    new THREE.Vector3(.205,.232,.143),
    new THREE.Vector3(.145,.253,.119)
  ];
  const jerseyGeometry=createFittedJerseyGeometry(jerseyProfile,40);
  const jerseyBody=addOwnedMesh(jerseyGroup,jerseyGeometry,jerseyMat,ownedGeometries,ownedMaterials);
  jerseyBody.position.set(0,0,0);
  const collar=addOwnedMesh(jerseyGroup,new THREE.TorusGeometry(.118,.009,8,32),trimMat,ownedGeometries,ownedMaterials);
  collar.rotation.x=Math.PI/2;collar.scale.set(1,.76,1);collar.position.set(0,.243,0);
  const hem=addOwnedMesh(jerseyGroup,new THREE.TorusGeometry(.236,.007,6,36),trimMat,ownedGeometries,ownedMaterials);
  hem.rotation.x=Math.PI/2;hem.scale.set(1,.59,1);hem.position.y=-.244;
  for(const side of [-1,1]){
    const strap=addOwnedMesh(jerseyGroup,new THREE.BoxGeometry(.042,.19,.012),jerseyMat,ownedGeometries,ownedMaterials);
    strap.position.set(side*.15,.17,.132);
    const strapEdge=addOwnedMesh(jerseyGroup,new THREE.BoxGeometry(.007,.18,.014),accentMat,ownedGeometries,ownedMaterials);
    strapEdge.position.set(side*.17,.17,.133);
    const armHole=addOwnedMesh(jerseyGroup,new THREE.TorusGeometry(.092,.007,6,24),trimMat,ownedGeometries,ownedMaterials);
    armHole.rotation.y=Math.PI/2;armHole.position.set(side*.226,.115,0);
    const stripe=addOwnedMesh(jerseyGroup,new THREE.BoxGeometry(.012,.43,.01),accentMat,ownedGeometries,ownedMaterials);
    stripe.position.set(side*.235,-.025,.045);
    const insetStripe=addOwnedMesh(jerseyGroup,new THREE.BoxGeometry(.006,.36,.008),trimMat,ownedGeometries,ownedMaterials);
    insetStripe.position.set(side*.208,-.025,.078);
    const shoulderLine=addOwnedMesh(jerseyGroup,new THREE.BoxGeometry(.014,.14,.01),accentMat,ownedGeometries,ownedMaterials);
    shoulderLine.position.set(side*.15,.18,.139);
  }
  const necklineCurve=new THREE.CatmullRomCurve3([
    new THREE.Vector3(-.095,.245,.07),new THREE.Vector3(-.068,.205,.125),
    new THREE.Vector3(0,.17,.156),new THREE.Vector3(.068,.205,.125),new THREE.Vector3(.095,.245,.07)
  ]);
  addOwnedMesh(jerseyGroup,new THREE.TubeGeometry(necklineCurve,24,.011,6,false),accentMat,ownedGeometries,ownedMaterials);
  const shoulderYoke=addOwnedMesh(jerseyGroup,new THREE.BoxGeometry(.22,.016,.008),accentMat,ownedGeometries,ownedMaterials);
  shoulderYoke.position.set(0,.221,.13);
  const shoulderYokeEdge=addOwnedMesh(jerseyGroup,new THREE.BoxGeometry(.225,.006,.008),trimMat,ownedGeometries,ownedMaterials);
  shoulderYokeEdge.position.set(0,.205,.134);
  const jerseyMarks=createJerseyMark(playerData,look,ownedGeometries,ownedMaterials,ownedTextures,jerseyProfile);
  jerseyMarks.front.scale.set(1,1,1);
  jerseyMarks.back.scale.set(1,1,1);
  jerseyMarks.namePlate.scale.set(.86,.9,1);
  jerseyMarks.namePlate.position.set(0,.205,-.15);
  jerseyGroup.add(jerseyMarks.front,jerseyMarks.back,jerseyMarks.namePlate);

  const shortsGroup=new THREE.Group();shortsGroup.name='Shorts_'+playerData.id;
  rig.add(shortsGroup);shortsGroup.position.set(0,waistY-.20+uniformLift,0);rig.updateMatrixWorld(true);
  if(pelvisBone)pelvisBone.attach(shortsGroup);
  const shortsFabric=createUniformFabricTexture(ownedTextures,'shorts');
  const shortsMat=new THREE.MeshStandardMaterial({color:palette.shortsColor,map:shortsFabric,roughness:.9,side:THREE.DoubleSide});
  for(const side of [-1,1]){
    const shortLeg=addOwnedMesh(shortsGroup,new THREE.CylinderGeometry(.178,.188,.38,32,3,true),shortsMat,ownedGeometries,ownedMaterials);
    shortLeg.position.set(side*.126,-.045,0);shortLeg.scale.set(1,1,.84);
    const shortSidePanel=addOwnedMesh(shortsGroup,new THREE.BoxGeometry(.012,.25,.012),accentMat,ownedGeometries,ownedMaterials);
    shortSidePanel.position.set(side*.276,-.045,.008);
    const piping=addOwnedMesh(shortsGroup,new THREE.BoxGeometry(.008,.26,.008),accentMat,ownedGeometries,ownedMaterials);
    piping.position.set(side*.286,-.045,.016);
    const innerPiping=addOwnedMesh(shortsGroup,new THREE.BoxGeometry(.006,.21,.008),trimMat,ownedGeometries,ownedMaterials);
    innerPiping.position.set(side*.245,-.045,.018);
    const hemRing=addOwnedMesh(shortsGroup,new THREE.TorusGeometry(.188,.006,6,32),accentMat,ownedGeometries,ownedMaterials);
    hemRing.rotation.x=Math.PI/2;hemRing.scale.set(1,.84,1);hemRing.position.set(side*.126,-.225,0);
  }
  const waistMat=new THREE.MeshStandardMaterial({color:0xece9df,roughness:.68});
  const waist=addOwnedMesh(shortsGroup,new THREE.CylinderGeometry(.242,.242,.05,32),waistMat,ownedGeometries,ownedMaterials);
  waist.position.y=.12;waist.scale.set(1,1,.60);
  const waistbandAccent=addOwnedMesh(shortsGroup,new THREE.TorusGeometry(.242,.006,6,36),accentMat,ownedGeometries,ownedMaterials);
  waistbandAccent.rotation.x=Math.PI/2;waistbandAccent.scale.set(1,.60,1);waistbandAccent.position.y=.145;
  const drawstring=addOwnedMesh(shortsGroup,new THREE.BoxGeometry(.07,.008,.012),trimMat,ownedGeometries,ownedMaterials);
  drawstring.position.set(0,.15,.145);

  // Bind every visible uniform panel to the avatar skeleton. This removes rigid-shell
  // intersections at the waist, shoulders, and shorts hems during running and shooting.
  rig.updateMatrixWorld(true);
  const skinnedJerseyParts=skinGarmentGroup(jerseyGroup,rigBindingMesh,ownedGeometries,jerseySkinWeights);
  const skinnedShortsParts=skinGarmentGroup(shortsGroup,rigBindingMesh,ownedGeometries,shortsSkinWeights);
  if(!skinnedJerseyParts||!skinnedShortsParts){
    console.warn('Uniform skin binding was incomplete; retaining the procedural garment fallback.');
    jerseyGroup.traverse(object=>{if(object.isMesh)object.visible=true;});
    shortsGroup.traverse(object=>{if(object.isMesh)object.visible=true;});
  }

  const hairColor=look.hairColor||(look.hair==='short-blond'?0xb58a4c:look.hair==='short-brown'?0x5a3b29:0x211a17);
  const hairMat=new THREE.MeshStandardMaterial({color:hairColor,roughness:.94});
  ownedMaterials.add(hairMat);
  if(headBone){
    const face=look.faceProfile||{width:1,height:1,depth:1,jaw:1,eyeSpacing:1,browWidth:1,browTilt:0,noseWidth:1};
    // Scale the head bone once so the skin, hair and added facial details stay aligned.
    headBone.scale.multiply(new THREE.Vector3((face.width||1)*.97,(face.height||1)*.99,(face.depth||1)*.96));
    headBone.updateMatrix();
    const hairStyle=look.hair||'short-fade';
    if(hairStyle!=='bald'){
      const capRadius=hairStyle==='close'?.112:.12;
      const cap=addOwnedMesh(headBone,new THREE.SphereGeometry(capRadius,18,12,0,Math.PI*2,0,Math.PI*.58),hairMat,ownedGeometries,ownedMaterials);
      cap.position.set(0,hairStyle==='close'?.058:.072,0);
      cap.scale.set(1.02,hairStyle==='close'?.72:.88,1);
      if(hairStyle==='short-fade'){
        for(const side of [-1,1]){
          const fade=addOwnedMesh(headBone,new THREE.SphereGeometry(.038,10,7),hairMat,ownedGeometries,ownedMaterials);
          fade.scale.set(.72,.46,.9);fade.position.set(side*.105,.015,.005);
        }
      }
      if(['short-curl','curly-top','short-twist','high-curl','colored-curl'].includes(hairStyle)){
        const high=hairStyle==='high-curl',colored=hairStyle==='colored-curl';
        const columns=high?5:4,rows=high?3:2;
        for(let row=0;row<rows;row++)for(let col=0;col<columns;col++){
          if(hairStyle==='curly-top'&&Math.abs(col-(columns-1)/2)>1)continue;
          const x=(col-(columns-1)/2)*(high?.047:.045);
          const z=(row-(rows-1)/2)*(high?.052:.05)+.002;
          const y=high?.12+(1-Math.abs(x)/.13)*.015:.115+(1-Math.abs(x)/.1)*.012;
          if(hairStyle==='short-twist'){
            const twist=addOwnedMesh(headBone,new THREE.CapsuleGeometry(.012,.052,3,6),hairMat,ownedGeometries,ownedMaterials);
            twist.position.set(x,y,z);twist.rotation.z=((row+col)%2?-.16:.16);
          }else{
            const radius=high?.026:colored?.024:.022;
            const curl=addOwnedMesh(headBone,new THREE.SphereGeometry(radius,9,7),hairMat,ownedGeometries,ownedMaterials);
            curl.position.set(x,y+(colored?.008:0),z);
          }
        }
        if(high){
          const crown=addOwnedMesh(headBone,new THREE.SphereGeometry(.052,12,9),hairMat,ownedGeometries,ownedMaterials);
          crown.scale.set(1.05,.8,1);crown.position.set(0,.145,-.005);
        }
      }else if(hairStyle==='long-wave'){
        for(const side of [-1,1]){
          const upperWave=addOwnedMesh(headBone,new THREE.CapsuleGeometry(.026,.115,4,7),hairMat,ownedGeometries,ownedMaterials);
          upperWave.position.set(side*.105,-.012,-.045);upperWave.rotation.z=side*.18;
          const lowerWave=addOwnedMesh(headBone,new THREE.CapsuleGeometry(.022,.09,4,7),hairMat,ownedGeometries,ownedMaterials);
          lowerWave.position.set(side*.12,-.085,-.065);lowerWave.rotation.z=side*.22;
        }
      }else if(hairStyle==='short-braid'){
        for(let row=0;row<3;row++)for(let col=0;col<4;col++){
          const braid=addOwnedMesh(headBone,new THREE.CapsuleGeometry(.012,.072,3,6),hairMat,ownedGeometries,ownedMaterials);
          braid.position.set(-.067+col*.045,.065,-.045+row*.045);
          braid.rotation.z=(col%2===0?-.12:.12);
        }
        for(const side of [-1,1]){
          const templeBraid=addOwnedMesh(headBone,new THREE.CapsuleGeometry(.012,.09,3,6),hairMat,ownedGeometries,ownedMaterials);
          templeBraid.position.set(side*.105,-.025,-.055);templeBraid.rotation.z=side*.16;
        }
      }else if(hairStyle==='short-blond'||hairStyle==='short-brown'){
        const fringe=addOwnedMesh(headBone,new THREE.CapsuleGeometry(.024,.065,4,7),hairMat,ownedGeometries,ownedMaterials);
        fringe.position.set(0,.035,.105);fringe.rotation.z=-.06;
        const sideFringe=addOwnedMesh(headBone,new THREE.SphereGeometry(.036,9,7),hairMat,ownedGeometries,ownedMaterials);
        sideFringe.scale.set(.75,.55,.65);sideFringe.position.set(.075,.045,.075);
      }
    }
    if(look.beard&&look.beard!=='none'){
      const beardShape=look.beard;
      const beardRadius=beardShape==='long'?.082:beardShape==='full'?.076:beardShape==='goatee'?.055:.064;
      const beard=addOwnedMesh(headBone,new THREE.SphereGeometry(beardRadius,14,10),hairMat,ownedGeometries,ownedMaterials);
      beard.scale.set((face.jaw||1)*.96,beardShape==='long'?.82:beardShape==='full'?.58:beardShape==='goatee'?.62:.30,.50);
      beard.position.set(0,beardShape==='long'?-.073:beardShape==='goatee'?-.066:-.06,.074);
      if(beardShape==='full'||beardShape==='long'){
        for(const side of [-1,1]){
          const jawPanel=addOwnedMesh(headBone,new THREE.SphereGeometry(.043,10,8),hairMat,ownedGeometries,ownedMaterials);
          jawPanel.scale.set(.78,.62,.55);jawPanel.position.set(side*.061,-.03,.052);
        }
      }
      if(beardShape!=='stubble'){
        for(const side of [-1,1]){
          const moustache=addOwnedMesh(headBone,new THREE.SphereGeometry(.032,10,7),hairMat,ownedGeometries,ownedMaterials);
          moustache.scale.set(1,.33,.38);moustache.position.set(side*.024,-.032,.111);
        }
      }
    }
    const faceSkin=new THREE.MeshStandardMaterial({color:look.skin,roughness:.84});
    const faceDark=new THREE.MeshStandardMaterial({color:0x211915,roughness:.9});
    const faceWhite=new THREE.MeshStandardMaterial({color:0xf4eee6,roughness:.42});
    ownedMaterials.add(faceSkin);ownedMaterials.add(faceDark);ownedMaterials.add(faceWhite);
    const eyeY=.022,eyeZ=.119,eyeX=.047*(face.eyeSpacing||1);
    for(const side of [-1,1]){
      const ear=addOwnedMesh(headBone,new THREE.SphereGeometry(.023,12,10),faceSkin,ownedGeometries,ownedMaterials);
      ear.position.set(side*.112,-.005,.005);
      const eye=addOwnedMesh(headBone,new THREE.SphereGeometry(.014,12,10),faceWhite,ownedGeometries,ownedMaterials);
      eye.position.set(side*eyeX,eyeY,eyeZ);
      const pupil=addOwnedMesh(headBone,new THREE.SphereGeometry(.007,10,8),faceDark,ownedGeometries,ownedMaterials);
      pupil.position.set(side*eyeX,eyeY,eyeZ+.011);
      const brow=addOwnedMesh(headBone,new THREE.CapsuleGeometry(.005,.033,3,7),hairMat,ownedGeometries,ownedMaterials);
      brow.position.set(side*eyeX,.046,.106);
      brow.rotation.z=Math.PI/2+side*(face.browTilt||0)+side*.018;
    }
    const nose=addOwnedMesh(headBone,new THREE.SphereGeometry(.016*(face.noseWidth||1),12,10),faceSkin,ownedGeometries,ownedMaterials);
    nose.scale.set(.68,.92,.78);nose.position.set(0,-.024,.13);
    const mouth=addOwnedMesh(headBone,new THREE.CapsuleGeometry(.0035,.022,3,7),faceDark,ownedGeometries,ownedMaterials);
    mouth.rotation.z=Math.PI/2;mouth.position.set(0,-.059,.12);
    if(look.unibrow){
      const brow=addOwnedMesh(headBone,new THREE.BoxGeometry(.102,.012,.015),hairMat,ownedGeometries,ownedMaterials);
      brow.position.set(0,.047,.105);
    }
    if(look.headband){
      const bandMat=new THREE.MeshStandardMaterial({color:0xf2eee6,roughness:.72});
      ownedMaterials.add(bandMat);
      const band=addOwnedMesh(headBone,new THREE.TorusGeometry(.115,.012,8,32),bandMat,ownedGeometries,ownedMaterials);
      band.rotation.x=Math.PI/2;band.position.set(0,.035,0);
    }
  }
  const shoeMat=new THREE.MeshStandardMaterial({color:palette.shoeColor,roughness:.52});
  const shoeAccent=new THREE.MeshStandardMaterial({color:palette.shoeAccentColor,roughness:.48});
  const soleMat=new THREE.MeshStandardMaterial({color:palette.soleColor,roughness:.9});
  ownedMaterials.add(shoeMat);ownedMaterials.add(shoeAccent);ownedMaterials.add(soleMat);
  for(const side of ['l','r']){
    const footBone=rig.getObjectByName('foot_'+side);
    if(!footBone)continue;
    const sockCuff=addOwnedMesh(footBone,new THREE.TorusGeometry(.064,.009,6,20),trimMat,ownedGeometries,ownedMaterials);
    sockCuff.rotation.x=Math.PI/2;sockCuff.position.set(0,.045,0);
    const shoeGroup=new THREE.Group();shoeGroup.name='Shoe_'+side;
    footBone.add(shoeGroup);
    const sole=addOwnedMesh(shoeGroup,new THREE.BoxGeometry(.22,.05,.34),soleMat,ownedGeometries,ownedMaterials);
    sole.position.set(0,-.025,.055);
    const upper=addOwnedMesh(shoeGroup,new THREE.SphereGeometry(1,22,16),shoeMat,ownedGeometries,ownedMaterials);
    upper.scale.set(.103,.064,.163);upper.position.set(0,.026,.058);
    const toeOverlay=addOwnedMesh(shoeGroup,new THREE.BoxGeometry(.17,.025,.075),shoeAccent,ownedGeometries,ownedMaterials);
    toeOverlay.position.set(0,.071,.176);
    const sideLogo=addOwnedMesh(shoeGroup,new THREE.BoxGeometry(.05,.026,.075),shoeAccent,ownedGeometries,ownedMaterials);
    sideLogo.position.set(side==='l'?.104:-.104,.045,.02);
    const stripe=addOwnedMesh(shoeGroup,new THREE.BoxGeometry(.016,.03,.17),shoeAccent,ownedGeometries,ownedMaterials);
    stripe.position.set(side==='l'?.105:-.105,.035,.055);
    const tongue=addOwnedMesh(shoeGroup,new THREE.BoxGeometry(.075,.095,.04),shoeMat,ownedGeometries,ownedMaterials);
    tongue.position.set(0,.077,.115);
    const heel=addOwnedMesh(shoeGroup,new THREE.BoxGeometry(.19,.075,.045),shoeAccent,ownedGeometries,ownedMaterials);
    heel.position.set(0,.045,-.09);
    for(let lace=0;lace<4;lace++){
      const laceBar=addOwnedMesh(shoeGroup,new THREE.BoxGeometry(.078,.009,.014),trimMat,ownedGeometries,ownedMaterials);
      laceBar.position.set((lace%2===0?-.006:.006),.086,.015+lace*.028);
      laceBar.rotation.z=lace%2===0?-.12:.12;
    }
    const soleAccent=addOwnedMesh(shoeGroup,new THREE.BoxGeometry(.19,.012,.22),shoeAccent,ownedGeometries,ownedMaterials);
    soleAccent.position.set(0,-.001,.055);
    const midsoleBand=addOwnedMesh(shoeGroup,new THREE.BoxGeometry(.224,.012,.29),shoeAccent,ownedGeometries,ownedMaterials);
    midsoleBand.position.set(0,-.045,.055);
    const heelTab=addOwnedMesh(shoeGroup,new THREE.BoxGeometry(.078,.042,.018),shoeAccent,ownedGeometries,ownedMaterials);
    heelTab.position.set(0,.079,-.105);
  }
  const wristSides=look.wristbands==='both'?['l','r']:look.wristbands==='left'?['l']:look.wristbands==='right'?['r']:[];
  for(const side of wristSides){
    const wristBone=rig.getObjectByName('hand_'+side);
    if(!wristBone)continue;
    const wristBand=addOwnedMesh(wristBone,new THREE.TorusGeometry(.052,.009,6,18),accentMat,ownedGeometries,ownedMaterials);
    wristBand.rotation.x=Math.PI/2;wristBand.position.set(0,.015,0);
  }
  const compressionMat=new THREE.MeshStandardMaterial({
    color:palette.shortsColor,map:jerseyFabric,roughness:.88,side:THREE.DoubleSide
  });
  ownedMaterials.add(compressionMat);
  if(look.armSleeve==='left'||look.armSleeve==='right'){
    const sleeveSide=look.armSleeve==='left'?'l':'r';
    const sleeveBone=rig.getObjectByName('lowerarm_'+sleeveSide);
    if(sleeveBone){
      const compressionSleeve=addOwnedMesh(sleeveBone,new THREE.CylinderGeometry(.054,.064,.235,12,1,true),compressionMat,ownedGeometries,ownedMaterials);
      compressionSleeve.position.set(0,-.105,0);
      for(const y of [-.012,-.218]){
        const sleeveCuff=addOwnedMesh(sleeveBone,new THREE.TorusGeometry(.058,.008,5,16),accentMat,ownedGeometries,ownedMaterials);
        sleeveCuff.rotation.x=Math.PI/2;sleeveCuff.position.set(0,y,0);
      }
    }
  }
  for(const legSide of ['l','r']){
    const calfBone=rig.getObjectByName('calf_'+legSide);
    if(!calfBone)continue;
    const sockMat=new THREE.MeshStandardMaterial({color:palette.sockColor,roughness:.9,side:THREE.DoubleSide});
    ownedMaterials.add(sockMat);
    const sockLength=look.sockHeight??.28;
    const legSleeve=addOwnedMesh(calfBone,new THREE.CylinderGeometry(.057,.068,sockLength,12,1,true),sockMat,ownedGeometries,ownedMaterials);
    legSleeve.position.set(0,-sockLength*.47,0);
    const legSleeveTop=addOwnedMesh(calfBone,new THREE.TorusGeometry(.061,.008,5,16),accentMat,ownedGeometries,ownedMaterials);
    legSleeveTop.rotation.x=Math.PI/2;legSleeveTop.position.set(0,-.018,0);
  }
  // Keep the uploaded model's hands-on-hips rest pose; only the original body
  // needs the old arm-straightening correction.
  if(!customBodyApplied)naturalizeRigArms(rig);
  const dribbleRest={},dribbleBones={};
  ['upperarm_l','lowerarm_l','hand_l','upperarm_r','lowerarm_r','hand_r',
   'spine_02','spine_03','pelvis','thigh_l','thigh_r','calf_l','calf_r','foot_l','foot_r'].forEach(name=>{
    const bone=rig.getObjectByName(name);
    if(bone){dribbleBones[name]=bone;dribbleRest[name]=bone.quaternion.clone();}
  });
  const group=new THREE.Group();group.name='Player_'+playerData.id;group.add(rig);
  const mixer=new THREE.AnimationMixer(rig);
  const animations=buildRiggedAnimations(rig);
  const shadow=new THREE.Mesh(new THREE.CircleGeometry(.48,32),new THREE.MeshBasicMaterial({color:0x05080e,transparent:true,opacity:.25,depthWrite:false}));
  shadow.rotation.x=-Math.PI/2;shadow.position.set(0,.025,0);shadow.scale.set(1.22,.82,1);shadow.renderOrder=1;
  scene.add(group,shadow);
  const handL=rig.getObjectByName('hand_l'),handR=rig.getObjectByName('hand_r');
  const armL=rig.getObjectByName('upperarm_l'),armR=rig.getObjectByName('upperarm_r');
  const elbowL=rig.getObjectByName('lowerarm_l'),elbowR=rig.getObjectByName('lowerarm_r');
  const legL=rig.getObjectByName('thigh_l'),legR=rig.getObjectByName('thigh_r');
  const kneeL=rig.getObjectByName('calf_l'),kneeR=rig.getObjectByName('calf_r');
  return {
    data:playerData,look,group,rig,armL,armR,elbowL,elbowR,handL,handR,legL,legR,kneeL,kneeR,
    torso:rig.getObjectByName('spine_02'),head:headBone,shoeL:rig.getObjectByName('Shoe_l'),shoeR:rig.getObjectByName('Shoe_r'),
    shadow,mixer,animations,dribbleRest,dribbleBones,currentAnimation:'',currentAnimationAction:null,isRigged:true,
    ownedGeometries,ownedMaterials,ownedTextures,isUploadedAthlete:customBodyApplied,
    isUser,x:0,z:0,vx:0,vz:0,vy:0,jumpHeight:0,onGround:true,stamina:100,moveX:0,moveZ:0,anim:0,jumpTime:0,
    dribbleHand:isUser?1:-1,action:'idle',actionTime:0,buffUntil:0,buffStat:'',buffAmount:0,
    signatureReady:true,signatureCooldown:0,stealCooldown:0,blockCooldown:0,skillCooldown:0,skillName:'',
    skillTimer:0,attackFacing:0
  };
}
function makePlayer(playerData,isUser) {
  let player=null;
  if(playerBaseScene){
    try{player=makeRiggedPlayer(playerData,isUser);}
    catch(error){console.error('Could not build the rigged player; using the procedural fallback for '+playerData.name,error);}
  }
  if(!player)player=makeProceduralPlayer(playerData,isUser);
  player.shotForm=getPlayerShotForm(playerData.name,playerData.position,playerData.stats);
  player.motionProfile=getPlayerMotionProfile(playerData.name,playerData.position,playerData.stats);
  player.gear=getPlayerGearProfile(playerData.name);
  player.offBallTargetScratch={x:0,z:0,role:''};
  player.shotPose=null;player.aiBurst=null;player.aiMoveCooldown=0;player.aiBlockCooldown=0;
  player.aiLaneChoice=null;player.aiLaneUntil=0;
  return player;
}


let user=null,cpu=null;
let userTeam=[];
let cpuTeam=[];
let matchPlayers=[];
const game={
  started:false,paused:false,finished:false,scoreYou:0,scoreCpu:0,shotClock:12,clock:0,
  carrier:'user',ballState:'held',ballVelocity:new THREE.Vector3(),ballAngularVelocity:new THREE.Vector3(),ballSpin:0,
  floorBounces:0,goalCrossed:false,
  pendingCheck:true,charging:false,chargeStart:0,chargeValue:0,shotType:'jump',
  shotResolved:false,releaseAt:0,lastBallY:0,looseTimer:0,
  defensiveAssist:false,blockWindow:0,toastTimer:0,aiShotCooldown:0,reboundPending:false,reboundTime:0,
  startAt:0,elapsed:0,signatureCooldown:0,moveDir:new THREE.Vector3(),netPulse:0,rimPulse:0,netAge:0,
  cameraZoom:0,cameraShake:0,cameraAimX:0,cameraAimZ:-2,scoreFxSerial:0,rimCollisionUntil:0,previousBallZ:0,
  lastScoreBy:'',lastAction:'',lastTouchTeam:'user',passTarget:null,passTeam:'user',passTimer:0,passDuration:.42,passStart:new THREE.Vector3(),passEnd:new THREE.Vector3(),passArcHeight:.58,passInterceptionAttempted:false,autoBlockAttempted:false,cpuPassCooldown:2
};
const tmpVec=new THREE.Vector3();
const tmpHandFrom=new THREE.Vector3();
const tmpHandTo=new THREE.Vector3();
const hoopTarget=new THREE.Vector3(0,3.05,-6.35);
const ballPhysicsOptions={...BALL_PHYSICS};
function getAttackDirection(team='user'){
  return selectedMode==='3v3'&&team==='cpu'?1:-1;
}
function getShotClockLimit(){
  return selectedMode==='3v3'?24:12;
}
function syncHoopTarget(team=game.carrier){
  const direction=getAttackDirection(team);
  hoopTarget.set(0,3.05,selectedMode==='3v3'?direction*12.7:-6.35);
  return direction;
}
function applyCourtMode(){
  const isFullCourt=selectedMode==='3v3';
  court.visible=!isFullCourt;
  fullCourt.visible=isFullCourt;
  hoop.position.set(0,0,isFullCourt?-12.7:-6.35);
  oppositeHoop.position.set(0,0,12.7);
  oppositeHoop.visible=isFullCourt;
  arenaSign.position.z=isFullCourt?-15.25:-13.72;
  oppositeArenaSign.position.z=15.25;
  oppositeArenaSign.visible=isFullCourt;
  threeVThreeSidelineBlockers.forEach((object)=>{object.visible=!isFullCourt;});
  syncHoopTarget(game.carrier);
  scoreRing.position.set(0,3.07,hoopTarget.z);
  scoreLight.position.set(0,3.45,hoopTarget.z);
}

function setStatus(message, hint=message) {
  $('status-text').textContent=localizeUiText(message);
  $('action-hint').textContent=localizeUiText(hint);
}
function showToast(message,color='#fff') {
  const el=$('toast');el.textContent=localizeUiText(message);el.style.color=color;el.classList.remove('hidden');game.toastTimer=1.2;
}
function triggerScoreEffects(by,points) {
  game.scoreFxSerial++;
  scoreParticleOriginZ=hoopTarget.z;
  if(points<=0)return;
  const greenRelease=(game.shotQuality||0)>.92;
  const posterFinish=game.shotType==='dunk';
  game.netPulse=Math.max(game.netPulse,posterFinish?3.25:greenRelease?3.0:2.75);
  game.rimPulse=Math.max(game.rimPulse,posterFinish?2.2:1.85);
  game.cameraShake=Math.max(game.cameraShake,posterFinish?0.28:greenRelease?0.21:points>1?0.19:0.13);

  scoreRing.material.color.setHex(by==='user'?0xffc36e:0x79caff);
  scoreRing.position.set(0,3.07,hoopTarget.z);
  scoreLight.position.set(0,3.45,hoopTarget.z);
  scoreRing.scale.setScalar(.28);
  scoreRing.material.opacity=.96;
  scoreRing.userData.age=0;
  scoreRing.visible=true;
  scoreLight.color.setHex(by==='user'?0xffc36e:0x79caff);
  scoreLight.intensity=posterFinish?4.4:greenRelease?3.9:3.2;

  const effect=$('score-effect');
  if(effect){
    const headline=posterFinish?'POSTER!':greenRelease?'GREEN!':points>1?'SPLASH!':'BUCKET!';
    const detail=(points>1?'2 POINTS':'1 POINT')+' · '+(by==='user'?'BLUE SIDE':'RED SIDE');
    effect.innerHTML='<strong>'+(by==='user'?'+':'−')+points+'</strong><span>'+localizeUiText(headline)+'</span><small>'+localizeUiText(detail)+'</small>';
    effect.className='score-effect '+(by==='user'?'score-for-user':'score-for-cpu');
    void effect.offsetWidth;effect.classList.add('play');
  }
  const flash=$('score-flash');
  if(flash){
    flash.className='score-flash '+(by==='user'?'flash-for-user':'flash-for-cpu');
    void flash.offsetWidth;flash.classList.add('play');
  }
  const scoreNode=$(by==='user'?'you-score':'cpu-score');
  if(scoreNode){scoreNode.classList.remove('score-bump');void scoreNode.offsetWidth;scoreNode.classList.add('score-bump');}

  const positions=scoreParticles.geometry.attributes.position,velocities=scoreParticles.userData.velocities;
  scoreParticles.material.color.setHex(by==='user'?0xffc36e:0x7dcaff);
  scoreParticles.material.size=.17;
  for(let i=0;i<SCORE_PARTICLE_COUNT;i++){
    const angle=i/SCORE_PARTICLE_COUNT*Math.PI*2+Math.random()*.2;
    const speed=.8+Math.random()*1.8;
    positions.array[i*3]=Math.cos(angle)*(.13+Math.random()*.16);
    positions.array[i*3+1]=3.03+Math.random()*.28;
    positions.array[i*3+2]=scoreParticleOriginZ+Math.sin(angle)*(.13+Math.random()*.16);
    velocities[i*3]=Math.cos(angle)*speed;
    velocities[i*3+1]=1.5+Math.random()*2.8;
    velocities[i*3+2]=Math.sin(angle)*speed;
  }
  positions.needsUpdate=true;
  scoreParticles.userData.age=0;
  scoreParticles.visible=true;
}
function updateScoreParticles(dt) {
  if(scoreRing.visible){
    const ring=scoreRing.userData;
    ring.age+=dt;
    const t=clamp(ring.age/ring.lifetime,0,1);
    const eased=1-Math.pow(1-t,2);
    scoreRing.scale.setScalar(.28+eased*2.7);
    scoreRing.material.opacity=(1-t)*.88;
    scoreRing.rotation.z+=dt*1.8;
    if(t>=1)scoreRing.visible=false;
  }
  if(scoreLight.intensity>0)scoreLight.intensity=Math.max(0,scoreLight.intensity-dt*7.5);

  const burst=scoreParticles.userData;
  if(!scoreParticles.visible)return;
  burst.age+=dt;const t=burst.age;
  if(t>=burst.lifetime){scoreParticles.visible=false;scoreParticles.material.opacity=0;return;}
  const positions=scoreParticles.geometry.attributes.position,velocities=burst.velocities;
  for(let i=0;i<SCORE_PARTICLE_COUNT;i++){
    positions.array[i*3]=Math.cos(i/SCORE_PARTICLE_COUNT*Math.PI*2)*.13+velocities[i*3]*t;
    positions.array[i*3+1]=3.03+velocities[i*3+1]*t-3.2*t*t;
    positions.array[i*3+2]=scoreParticleOriginZ+Math.sin(i/SCORE_PARTICLE_COUNT*Math.PI*2)*.13+velocities[i*3+2]*t;
  }
  positions.needsUpdate=true;
  scoreParticles.material.opacity=1-t/burst.lifetime;
}

function updateBallTrail(dt) {
  if(game.ballState!=='flight'&&game.ballState!=='pass'){
    ballTrail.visible=false;
    ballTrailSampleElapsed=0;
    ballTrailPrimed=false;
    return;
  }
  ballTrailSampleElapsed+=dt;
  if(!ballTrailPrimed){
    for(let i=0;i<BALL_TRAIL_COUNT;i++){
      ballTrailPositions[i*3]=ball.position.x;
      ballTrailPositions[i*3+1]=ball.position.y;
      ballTrailPositions[i*3+2]=ball.position.z;
    }
    ballTrailGeometry.attributes.position.needsUpdate=true;
    ballTrailPrimed=true;
  }
  if(ballTrailSampleElapsed>=.026){
    ballTrailSampleElapsed=0;
    for(let i=BALL_TRAIL_COUNT-1;i>0;i--){
      ballTrailPositions[i*3]=ballTrailPositions[(i-1)*3];
      ballTrailPositions[i*3+1]=ballTrailPositions[(i-1)*3+1];
      ballTrailPositions[i*3+2]=ballTrailPositions[(i-1)*3+2];
    }
    ballTrailPositions[0]=ball.position.x;
    ballTrailPositions[1]=ball.position.y;
    ballTrailPositions[2]=ball.position.z;
    ballTrailGeometry.attributes.position.needsUpdate=true;
  }
  const greenRelease=(game.shotQuality||0)>.92;
  const trailColor=game.ballState==='pass'?0x83dfff:game.shotType==='dunk'?0xffa261:greenRelease?0x9cf0c6:(game.carrier==='user'?0xffd18b:0x9bd7ff);
  ballTrailMaterial.color.setHex(trailColor);
  ballTrailMaterial.opacity=game.ballState==='pass'?.48:game.shotType==='dunk'?.82:greenRelease?.78:.58;
  ballTrail.visible=true;
}

function triggerActionBurst(kind,player) {
  if(!player)return;
  const palette={
    drive:0xffa46a,dribble:0x65dff2,ankle:0xff8cce,
    block:0x9bcaff,steal:0x9cefc4,release:0xffe3a0,pass:0x83dfff
  };
  const burst=actionBurst.userData;
  const color=palette[kind]||palette.dribble;
  const spread=kind==='drive'?1.36:kind==='block'?1.18:kind==='ankle'?1.08:kind==='release'?.72:kind==='pass'?1.02:.84;
  burst.originX=player.x;burst.originZ=player.z;
  burst.ringScale=spread;burst.age=0;
  burst.lifetime=kind==='release'?.46:.62;
  actionBurstMaterial.color.setHex(color);
  actionBurstMaterial.size=kind==='release'?.115:.095;
  actionBurstMaterial.opacity=.92;
  for(let i=0;i<ACTION_PARTICLE_COUNT;i++){
    const angle=i/ACTION_PARTICLE_COUNT*Math.PI*2+rand(-.12,.12);
    const speed=(.55+Math.random()*.95)*spread;
    const offset=.06+Math.random()*.09;
    actionBurstPositions[i*3]=player.x+Math.cos(angle)*offset;
    actionBurstPositions[i*3+1]=.075+Math.random()*.08;
    actionBurstPositions[i*3+2]=player.z+Math.sin(angle)*offset;
    burst.velocities[i*3]=Math.cos(angle)*speed;
    burst.velocities[i*3+1]=.48+Math.random()*.86;
    burst.velocities[i*3+2]=Math.sin(angle)*speed;
  }
  actionBurstGeometry.attributes.position.needsUpdate=true;
  actionBurst.visible=true;

  actionBurstRing.material.color.setHex(color);
  actionBurstRing.material.opacity=.72;
  actionBurstRing.position.set(player.x,.055,player.z);
  actionBurstRing.scale.setScalar(.22);
  actionBurstRing.userData.age=0;
  actionBurstRing.userData.lifetime=kind==='release'?.48:.56;
  actionBurstRing.visible=true;
}
function updateActionBurst(dt) {
  const burst=actionBurst.userData;
  if(actionBurst.visible){
    burst.age+=dt;
    const t=clamp(burst.age/burst.lifetime,0,1);
    if(t>=1){
      actionBurst.visible=false;
      actionBurstMaterial.opacity=0;
    }else{
      const positions=actionBurstGeometry.attributes.position;
      for(let i=0;i<ACTION_PARTICLE_COUNT;i++){
        positions.array[i*3]=burst.originX+Math.cos(i/ACTION_PARTICLE_COUNT*Math.PI*2)*.07+burst.velocities[i*3]*burst.age;
        positions.array[i*3+1]=.075+burst.velocities[i*3+1]*burst.age-1.65*burst.age*burst.age;
        positions.array[i*3+2]=burst.originZ+Math.sin(i/ACTION_PARTICLE_COUNT*Math.PI*2)*.07+burst.velocities[i*3+2]*burst.age;
      }
      positions.needsUpdate=true;
      actionBurstMaterial.opacity=.92*(1-t);
    }
  }
  if(actionBurstRing.visible){
    const ring=actionBurstRing.userData;
    ring.age+=dt;
    const t=clamp(ring.age/ring.lifetime,0,1);
    const eased=1-Math.pow(1-t,2);
    actionBurstRing.scale.setScalar(.22+eased*burst.ringScale*1.12);
    actionBurstRing.material.opacity=(1-t)*.68;
    if(t>=1)actionBurstRing.visible=false;
  }
}

function updateCourtEffects(dt) {
  game.netAge+=dt;
  game.netPulse=Math.max(0,game.netPulse-dt*1.72);
  game.rimPulse=Math.max(0,game.rimPulse-dt*2.5);
  const pulse=game.netPulse,strands=net.userData.strands||[];
  if(pulse<.005&&game.rimPulse<.005)return;
  for(let i=0;i<strands.length;i++){
    const {strand,a,b}=strands[i],phase=game.netAge*29+i*.72;
    const snap=Math.sin(phase)*pulse+Math.sin(phase*.55-i*.3)*pulse*.22;
    const sway=Math.cos(phase*.73)*pulse;
    const ax=Math.cos(a),az=Math.sin(a),bx=Math.cos(b),bz=Math.sin(b);
    const r2=.132+snap*.072,r3=.132+Math.sin(phase+.9)*pulse*.072;
    const attr=strand.geometry.attributes.position,p=attr.array;
    p[0]=ax*(RIM_RADIUS-.012);p[1]=2.98;p[2]=az*(RIM_RADIUS-.012);
    p[3]=ax*r2-sway*.034;p[4]=2.25-pulse*(.16+.07*Math.sin(phase*.6));p[5]=az*r2+sway*.034;
    p[6]=bx*r3-sway*.034;p[7]=2.25-pulse*(.16+.07*Math.sin(phase*.6+.4));p[8]=bz*r3+sway*.034;
    attr.needsUpdate=true;
  }
  for(const activeNet of [net,oppositeNet].filter(Boolean)){
    activeNet.rotation.x=Math.sin(game.netAge*21)*pulse*.09;
    activeNet.rotation.z=Math.cos(game.netAge*18)*pulse*.12;
  }
  for(const activeRim of [rim,oppositeRim].filter(Boolean)){
    activeRim.rotation.z=Math.sin(game.netAge*20)*game.rimPulse*.035+Math.sin(game.netAge*31)*game.rimPulse*.018;
    activeRim.rotation.x=Math.PI/2+Math.cos(game.netAge*17)*game.rimPulse*.022;
    activeRim.scale.set(1+game.rimPulse*.026,1,1+game.rimPulse*.026);
  }
}
function updateScoreboard() {
  $('you-score').textContent=game.scoreYou;
  $('cpu-score').textContent=game.scoreCpu;
  $('game-clock').textContent=game.pendingCheck?'체크볼':Math.ceil(game.shotClock)+'초';
  $('you-name').textContent=user?user.data.name.toUpperCase():'내 선수';
  $('cpu-name').textContent=cpu?cpu.data.name.toUpperCase():'상대 선수';
  $('you-pos').textContent=user?positionLabel(user.data.position)+' · '+tierLabel(user.data.tier):'';
  $('cpu-pos').textContent=cpu?positionLabel(cpu.data.position)+' · '+tierLabel(cpu.data.tier):'';
  $('shot-clock').textContent=Math.ceil(game.shotClock);
  $('stamina-fill').style.width=(user?user.stamina:100)+'%';
  $('defense-assist').innerHTML='수비 보조 <b>'+(game.defensiveAssist?'켜짐':'꺼짐')+'</b>';
  $('defense-assist').querySelector('b').style.color=game.defensiveAssist?'#70e3b0':'#e4a56e';
}
function faceToward(player,x,z) {
  const dx=x-player.x,dz=z-player.z;
  player.targetYaw=Math.atan2(-dx,-dz);
}
function setPlayerPosition(player,x,z) {
  player.x=clamp(x,-7,7);player.z=clamp(z,selectedMode==='3v3'?-13.7:-6.65,selectedMode==='3v3'?13.7:6.75);
  player.group.position.set(player.x,player.jumpHeight||0,player.z);
  if(player.shadow)player.shadow.position.set(player.x,.025,player.z);
}
function resetForCheck(scorer='user',restart='center') {
  game.carrier=scorer;syncHoopTarget(scorer);
  game.lastTouchTeam=scorer;game.ballState='held';game.reboundPending=false;game.reboundTime=0;
  game.pendingCheck=true;game.checkTimer=0;game.charging=false;game.shotClock=getShotClockLimit();
  game.ballVelocity.set(0,0,0);game.ballAngularVelocity.set(0,0,0);game.floorBounces=0;game.goalCrossed=false;
  game.passTarget=null;game.passTimer=0;game.passInterceptionAttempted=false;game.autoBlockAttempted=false;
  matchPlayers.forEach((player)=>{
    player.vx=0;player.vz=0;player.moveX=0;player.moveZ=0;
    player.vy=0;player.jumpHeight=0;player.onGround=true;
    player.dribbleMove=null;player.aiBurst=null;player.shotPose=null;
    player.action='idle';player.actionTime=0;player.isSprinting=false;
    player.defensiveMarkId=null;
    if(player===cpu){player.aiLaneChoice=null;player.aiLaneUntil=0;player.aiMoveCooldown=game.clock+.55;}
  });
  if(selectedMode==='3v3'){
    const attackDirection=getAttackDirection(scorer);
    const ownEndZ=-attackDirection*12.7;
    if(restart==='inbound'){
      const inboundZ=ownEndZ+attackDirection*1.9;
      setPlayerPosition(scorer==='user'?user:cpu,0,inboundZ);
      setPlayerPosition(scorer==='user'?cpu:user,0,inboundZ+attackDirection*3.1);
      faceToward(scorer==='user'?user:cpu,0,attackDirection<0?-12.7:12.7);
      faceToward(scorer==='user'?cpu:user,0,inboundZ);
      const attacking=scorerTeamPlayers(scorer);
      const defending=scorerTeamPlayers(scorer==='user'?'cpu':'user');
      attacking.forEach((player,index)=>{
        if(player===(scorer==='user'?user:cpu))return;
        setPlayerPosition(player,index===1?-4.15:4.15,inboundZ+attackDirection*1.2);
        faceToward(player,0,attackDirection<0?-12.7:12.7);
      });
      defending.forEach((player,index)=>{
        if(player===(scorer==='user'?cpu:user))return;
        setPlayerPosition(player,index===1?-4.15:4.15,inboundZ+attackDirection*3.7);
        faceToward(player,0,inboundZ);
      });
      ball.position.copy(ballAtHand(scorer==='user'?user:cpu,game.clock));
    }else{
      setPlayerPosition(user,0,1.2);setPlayerPosition(cpu,0,-1.2);
      faceToward(user,0,-12.7);faceToward(cpu,0,12.7);
      userTeam.forEach((player,index)=>{
        if(player===user)return;
        setPlayerPosition(player,index===1?-4.15:4.15,3.5);
        faceToward(player,0,-12.7);
      });
      cpuTeam.forEach((player,index)=>{
        if(player===cpu)return;
        setPlayerPosition(player,index===1?-4.15:4.15,-3.5);
        faceToward(player,0,12.7);
      });
      ball.position.copy(ballAtHand(scorer==='user'?user:cpu,game.clock));
    }
  }else{
    if(scorer==='user'){
      setPlayerPosition(user,-.78,.78);setPlayerPosition(cpu,.82,-.62);
      faceToward(user,0,-6.2);faceToward(cpu,user.x,user.z);
    }else{
      setPlayerPosition(cpu,.78,.78);setPlayerPosition(user,-.82,-.62);
      faceToward(cpu,0,-6.2);faceToward(user,cpu.x,cpu.z);
    }
    ball.position.set(0,1,0.2);
  }
  $('shot-meter').classList.add('hidden');
  const checkHint=$('check-hint');
  if(checkHint){checkHint.textContent=scorer==='user'?'방향키 / WASD 또는 E를 눌러 공격을 시작하세요':'상대의 체크볼을 기다리는 중입니다';checkHint.classList.remove('hidden');}
  setStatus('CHECK THE BALL',scorer==='user'?'PRESS E TO CHECK · THEN ATTACK':'DEFEND THE CHECK');
  updateScoreboard();
}
function scorerTeamPlayers(team){
  return team==='user'?userTeam:cpuTeam;
}
let gameStartLoading=false;
async function startGame() {
  if(gameStartLoading)return;
  gameStartLoading=true;
  const startButton=$('start-btn');
  const previousStartHtml=startButton.innerHTML;
  startButton.disabled=true;
  startButton.innerHTML='<span>선수 배치 중...</span><b>⌛</b>';
  try{
    // Wait for both character assets before constructing a lineup, preventing
    // a match from being created with a different model while loading.
    await Promise.all([playerBasePromise,playerAthletePromise]);
    for(const player of matchPlayers){
      scene.remove(player.group);
      disposePlayer(player);
    }
    matchPlayers=[];
    userTeam=[];cpuTeam=[];
    const blueIds=selectedMode==='3v3'?[...playerSave.lineup]:[playerSelect.value];
    if(selectedMode==='3v3'&&(blueIds.length!==3||new Set(blueIds).size!==3||blueIds.some(id=>!playerSave.owned[id]))){
      openTeamScreen();
      showToast('SET YOUR 3 PLAYER LINEUP FIRST','#ffd27e');
      return;
    }
    const firstCpu=getSelected(opponentSelect);
    const redIds=selectedMode==='3v3'
      ? [firstCpu.id,...roster.filter(p=>p.id!==firstCpu.id&&!blueIds.includes(p.id)).sort(()=>Math.random()-.5).slice(0,2).map(p=>p.id)]
      : [firstCpu.id];
    userTeam=blueIds.map(id=>{
      const base=roster.find(p=>p.id===id)||roster[0];
      return makePlayer({...progressPlayerData(base),uniformSide:'home'},true);
    });
    cpuTeam=redIds.map(id=>{
      const base=roster.find(p=>p.id===id)||roster[1];
      return makePlayer({...base,uniformSide:'away'},false);
    });
    matchPlayers=[...userTeam,...cpuTeam];
    user=userTeam[0];cpu=cpuTeam[0];
    game.started=true;game.paused=false;game.finished=false;game.scoreYou=0;game.scoreCpu=0;game.clock=0;
    // Timers from a previous match use the old game clock; clear them before clock restarts at zero.
    game.aiShotCooldown=0;game.blockWindow=0;game.cameraZoom=0;game.cameraShake=0;
    game.defensiveAssist=false;game.signatureCooldown=0;game.reboundPending=false;game.reboundTime=0;game.pendingCheck=true;game.carrier='user';syncHoopTarget('user');game.ballState='held';game.shotClock=getShotClockLimit();game.ballVelocity.set(0,0,0);game.ballAngularVelocity.set(0,0,0);game.floorBounces=0;game.goalCrossed=false;
    game.passTarget=null;game.passTimer=0;game.passInterceptionAttempted=false;game.autoBlockAttempted=false;game.cpuPassCooldown=2.8;
    userTeam.forEach((player,index)=>{
      const positions=selectedMode==='3v3'?[[0,1.2],[-4.15,3.5],[4.15,3.5]]:[[0,.65],[-4.15,1.55],[4.15,1.55]];
      const point=positions[index]||[0,1.5];
      setPlayerPosition(player,point[0],point[1]);
      faceToward(player,0,selectedMode==='3v3'?-12.7:-6);
    });
    cpuTeam.forEach((player,index)=>{
      const positions=selectedMode==='3v3'?[[0,-1.2],[-4.15,-3.5],[4.15,-3.5]]:[[0,-.85],[-4.15,-1.8],[4.15,-1.8]];
      const point=positions[index]||[0,-1.8];
      setPlayerPosition(player,point[0],point[1]);
      faceToward(player,0,selectedMode==='3v3'?12.7:.65);
    });
    $('start-screen').classList.add('hidden');$('splash-screen').classList.add('hidden');$('pause-screen').classList.add('hidden');$('resume-btn').classList.remove('hidden');
    resetForCheck('user');
    if(selectedMode==='3v3')setStatus('3V3 · CHECK THE BALL','PASS TO TEAMMATES · P');
    updateScoreboard();
  }catch(error){
    console.error('[COURTSIDE] Match start failed:',error);
    game.started=false;game.paused=false;game.finished=false;game.charging=false;
    gameStartLoading=false;
    $('pause-screen').classList.add('hidden');
    $('start-screen').classList.remove('hidden');
    showToast('경기 시작 오류 · 다시 시도하세요','#ff9878');
  }finally{
    gameStartLoading=false;
    startButton.disabled=false;
    startButton.innerHTML=previousStartHtml;
  }
}
function disposePlayer(player) {
  if(player.shadow){
    scene.remove(player.shadow);
    player.shadow.geometry.dispose();
    player.shadow.material.dispose();
  }
  if(player.isRigged){
    player.mixer.stopAllAction();
    player.mixer.uncacheRoot(player.rig);
    player.ownedGeometries.forEach((geometry)=>geometry.dispose());
    player.ownedMaterials.forEach((material)=>material.dispose());
    player.ownedTextures.forEach((texture)=>texture.dispose());
    return;
  }
  const geometries=new Set();
  const materials=new Set();
  const textures=new Set();
  player.group.traverse((object)=>{
    if(object.geometry&&!geometries.has(object.geometry)){
      geometries.add(object.geometry);
      object.geometry.dispose();
    }
    const attached=Array.isArray(object.material)?object.material:(object.material?[object.material]:[]);
    for(const material of attached){
      if(materials.has(material))continue;
      materials.add(material);
      for(const value of Object.values(material)){
        if(value&&value.isTexture&&!textures.has(value)){
          textures.add(value);
          value.dispose();
        }
      }
      material.dispose();
    }
  });
}
function endGame(winner) {
  if(game.finished)return;
  game.finished=true;game.pendingCheck=true;game.charging=false;
  const won=winner==='user';
  const reward=selectedMode==='3v3'?(won?520:220):(won?360:150);
  playerSave.coins+=reward;
  playerSave.training+=won?2:1;
  playerSave.matches+=1;
  if(won)playerSave.wins+=1;
  persistPlayerSave();
  renderCollection();
  showToast((won?'VICTORY':'GAME OVER')+' · +'+reward+' COINS',won?'#ffbd76':'#c3d5e8');
  setStatus(winner==='user'?'VICTORY · FIRST TO 11':'DEFEAT · RUN IT BACK');
  setTimeout(()=>{$('pause-screen').classList.remove('hidden');$('pause-screen').querySelector('h2').textContent=winner==='user'?'YOU OWN THE COURT':'RUN IT BACK.';$('resume-btn').classList.add('hidden');},850);
}
function scored(by,points) {
  triggerScoreEffects(by,points);
  if(by==='user')game.scoreYou+=points;else game.scoreCpu+=points;
  game.lastScoreBy=by;
  showToast((by==='user'?'+':'−')+points+' POINT'+(points>1?'S':''),by==='user'?'#ffbd76':'#a7c6ff');
  const you=game.scoreYou,cpuScore=game.scoreCpu;
  updateScoreboard();
  if((you>=11||cpuScore>=11)&&Math.abs(you-cpuScore)>=2){endGame(you>cpuScore?'user':'cpu');return;}
  if(selectedMode==='3v3'){
    const restartTeam=points>0?(by==='user'?'cpu':'user'):by;
    resetForCheck(restartTeam,'inbound');
  }else resetForCheck(by);
}

function ballAtHand(player, time) {
  const side=player.dribbleHand??(player.isUser?1:-1);
  const dribble=game.ballState==='held'&&((game.carrier==='user'&&player===user)||(game.carrier==='cpu'&&player===cpu));
  const phase=getDribbleCyclePhase(time,player.isSprinting);
  const high=.5+.5*Math.cos(phase);
  const bounce=BALL_RADIUS+.018+Math.pow(high,1.12)*.57;
  const move=dribble?(player.dribbleMove||player.aiBurst):null;
  if(move?.name&&player.handL&&player.handR){
    const progress=clamp(move.elapsed/Math.max(.001,move.duration),0,1);
    const path=evaluateSpecialDribbleBall(move.name,progress,move.startHand??side);
    const fromHand=path.fromHand>0?player.handR:player.handL;
    const toHand=path.toHand>0?player.handR:player.handL;
    fromHand.updateWorldMatrix(true,false);toHand.updateWorldMatrix(true,false);
    fromHand.getWorldPosition(tmpHandFrom);toHand.getWorldPosition(tmpHandTo);
    const yaw=player.group.rotation.y||0;
    const baseY=player.group.position.y||0;
    return new THREE.Vector3(
      lerp(tmpHandFrom.x,tmpHandTo.x,path.handBlend),
      Math.max(BALL_RADIUS+.012,path.ballHeight+baseY),
      lerp(tmpHandFrom.z,tmpHandTo.z,path.handBlend)+Math.cos(yaw)*path.depthOffset
    );
  }
  const hand=side>0?player.handR:player.handL;
  if(hand){
    hand.updateWorldMatrix(true,false);
    hand.getWorldPosition(tmpVec);
    const baseY=player.group.position.y||0;
    const y=dribble?Math.max(BALL_RADIUS+.012,bounce+baseY):Math.max(.48,tmpVec.y-.12);
    return new THREE.Vector3(tmpVec.x+side*(.07+high*.025),y,tmpVec.z+(dribble?-.11:.035));
  }
  return new THREE.Vector3(player.x+side*.43,dribble?bounce:.72,player.z-(dribble?.32:.1));
}
function beginTeamPass(teamName, passer, target) {
  if(!target||!passer)return false;
  const start=ballAtHand(passer,game.clock);
  game.passStart.copy(start);
  game.ballAngularVelocity.set(-10,2.4,5.5);
  ball.position.copy(start);
  game.reboundPending=false;game.reboundTime=0;
  game.passTarget=target;
  game.passTeam=teamName;
  game.lastTouchTeam=teamName;
  game.passTimer=0;
  game.passInterceptionAttempted=false;
  game.passEnd.set(target.x,1.18,target.z);
  const passFlight=calculatePassFlight(game.passStart,game.passEnd);
  game.passDuration=passFlight.duration;
  game.passArcHeight=passFlight.arcHeight;
  game.ballState='pass';
  game.carrier=teamName;
  passer.action='pass';passer.actionTime=.24;
  setStatus('PASS IN THE AIR','MOVE TO RECEIVE · P');
  return true;
}
function passBall() {
  if(!game.started||game.paused||game.finished||game.pendingCheck||selectedMode!=='3v3'||game.carrier!=='user'||game.ballState!=='held') {
    if(selectedMode!=='3v3')showToast('PASS IS AVAILABLE IN 3V3','#ffd27e');
    return;
  }
  const options=userTeam.filter(player=>player!==user);
  if(!options.length)return;
  // Judge each receiver against every defender, not just the primary CPU handler.
  // Prefer a genuinely open teammate while keeping the target near the attacking basket.
  const defenders=cpuTeam.length?cpuTeam:[cpu];
  const target=options.map(player=>({
    player,
    score:scoreCpuPassTarget(player,defenders,{x:hoopTarget.x,z:hoopTarget.z})
  })).sort((a,b)=>b.score-a.score)[0]?.player;
  if(beginTeamPass('user',user,target)){
    triggerActionBurst('pass',user);
    showToast('FIND THE OPEN MAN!','#8de6ff');
  }
}

function resolvePassInterception(interception) {
  if(!interception?.player||game.ballState!=='pass'||!game.passTarget)return false;
  const interceptor=interception.player;
  const passingTeam=game.passTeam;
  const defendingTeam=passingTeam==='user'?'cpu':'user';
  const passer=passingTeam==='user'?user:cpu;
  const receiver=game.passTarget;
  const steal=getEffectiveStat(interceptor,'steal');
  const receiverHandle=receiver?.data?.stats?.handle??70;
  const interceptChance=clamp(.38+(steal-receiverHandle)/180,.18,.68);
  // One clean contest per pass: a failed reach cannot be farmed every animation frame.
  game.passInterceptionAttempted=true;
  if(Math.random()>=interceptChance)return false;

  if(defendingTeam==='user')user=interceptor;
  else cpu=interceptor;
  game.carrier=defendingTeam;
  syncHoopTarget(defendingTeam);
  game.lastTouchTeam=defendingTeam;
  game.ballState='held';
  game.passTarget=null;
  game.passTimer=0;
  game.passInterceptionAttempted=false;
  game.ballVelocity.set(0,0,0);
  game.ballAngularVelocity.set(0,0,0);
  game.passStart.set(0,0,0);
  game.passEnd.set(0,0,0);
  interceptor.action='dribble';
  interceptor.actionTime=.32;
  interceptor.stealCooldown=game.clock+.72;
  if(passer&&passer!==interceptor){
    passer.action='stumble';
    passer.actionTime=.28;
  }
  ball.position.copy(ballAtHand(interceptor,game.clock));
  triggerActionBurst('steal',interceptor);
  game.cameraShake=Math.max(game.cameraShake,.13);
  updateScoreboard();
  showToast(defendingTeam==='user'?'PASS INTERCEPTED!':'CPU INTERCEPTION',
    defendingTeam==='user'?'#8de6ff':'#ffad89');
  setStatus(defendingTeam==='user'?'INTERCEPTION · YOUR BALL':'CPU INTERCEPTION · DEFEND',
    defendingTeam==='user'?'STEAL THE PASS · ATTACK':'TURNOVER · GET BACK ON DEFENSE');
  return true;
}
function applyPassFlight(dt) {
  const target=game.passTarget;
  if(!target){
    game.ballState='held';game.passTarget=null;
    game.ballVelocity.set(0,0,0);game.ballAngularVelocity.set(0,0,0);
    return;
  }
  game.passTimer+=dt;
  const t=clamp(game.passTimer/game.passDuration,0,1);
  const end=game.passEnd.clone();
  const receiveHand=target.handR||target.handL;
  if(receiveHand){
    receiveHand.updateWorldMatrix(true,false);
    receiveHand.getWorldPosition(tmpVec);
    end.copy(tmpVec);
    end.y=Math.max(.98,end.y-.1);
  }
  const passPosition=interpolatePassPosition(game.passStart,end,t,game.passArcHeight||.58);
  ball.position.set(passPosition.x,passPosition.y,passPosition.z);
  ball.rotation.x+=game.ballAngularVelocity.x*dt;
  ball.rotation.y+=game.ballAngularVelocity.y*dt;
  ball.rotation.z+=game.ballAngularVelocity.z*dt;
  if(!game.passInterceptionAttempted){
    const defenders=game.passTeam==='user'?(cpuTeam.length?cpuTeam:[cpu]):(userTeam.length?userTeam:[user]);
    const interception=findPassInterceptor(defenders,ball.position,target);
    if(interception&&resolvePassInterception(interception))return;
  }
  if(t>=1){
    if(game.passTeam==='user')user=target;else cpu=target;
    game.carrier=game.passTeam;
    game.lastTouchTeam=game.passTeam;
    game.ballState='held';
    game.passTarget=null;
    game.passTimer=0;
    game.passInterceptionAttempted=false;
    game.ballVelocity.set(0,0,0);
    game.ballAngularVelocity.set(0,0,0);
    updateScoreboard();
    setStatus(game.passTeam==='user'?'CATCH · YOUR BALL':'CPU RECEIVED THE PASS');
    if(game.passTeam==='user')showToast('CATCH & GO!','#8de6ff');
  }
}
function moveSupportPlayer(player,targetX,targetZ,dt) {
  const dx=targetX-player.x,dz=targetZ-player.z,distance=Math.hypot(dx,dz);
  const sprinting=distance>1.8&&player.stamina>0;
  const endurance=player.data.stats.stamina??80;
  const stamina=advancePlayerStamina(player.stamina??100,endurance,dt,sprinting);
  player.stamina=stamina.stamina;
  const maxSpeed=(player.data.stats.speed||70)/100*TEAMMATE_MOVE_SPEED*(sprinting?1.14:1)*stamina.speedScale;
  const targetVX=distance>.12?dx/distance*maxSpeed:0,targetVZ=distance>.12?dz/distance*maxSpeed:0;
  const agilityScale=getPlayerAgilityScale(player);
  const velocity=advanceMovementVelocity(player.vx||0,player.vz||0,targetVX,targetVZ,dt,20*agilityScale,27*agilityScale);
  player.vx=velocity.x;player.vz=velocity.z;
  const speed=Math.hypot(player.vx,player.vz);
  player.isSprinting=sprinting&&speed>3.2;
  if(speed>.015)setPlayerPosition(player,player.x+player.vx*dt,player.z+player.vz*dt);
  player.moveX=clamp(player.vx/PLAYER_SPRINT_SPEED,-1,1);
  player.moveZ=clamp(player.vz/PLAYER_SPRINT_SPEED,-1,1);
  const focus=game.carrier==='user'?user:cpu;
  if(speed>.22)faceToward(player,player.x+player.vx,player.z+player.vz);
  else if(focus)faceToward(player,focus.x,focus.z);
}

/**
 * Resolve light player-to-player body contact after each movement/AI update.
 * The active ball handler keeps most of their intended route; other players yield.
 */
function resolvePlayerSpacing() {
  if(!game.started||game.finished||matchPlayers.length<2)return;
  const minDistance=.72,minDistanceSquared=minDistance*minDistance;
  for(let i=0;i<matchPlayers.length;i++){
    const a=matchPlayers[i];
    for(let j=i+1;j<matchPlayers.length;j++){
      const b=matchPlayers[j];
      const dx=a.x-b.x,dz=a.z-b.z;
      const distanceSquared=dx*dx+dz*dz;
      if(distanceSquared>=minDistanceSquared)continue;
      // Scalar separation avoids allocating temporary vectors/objects for every pair.
      const distance=Math.sqrt(distanceSquared);
      const inverseDistance=distance>1e-8?1/distance:0;
      const nx=distance>1e-8?dx*inverseDistance:1;
      const nz=distance>1e-8?dz*inverseDistance:0;
      const overlap=minDistance-distance;
      const aIsHandler=a===user||a===cpu;
      const bIsHandler=b===user||b===cpu;
      const aShare=aIsHandler&&!bIsHandler?.4:bIsHandler&&!aIsHandler?.6:.5;
      const aPush=overlap*aShare,bPush=overlap*(1-aShare);
      setPlayerPosition(a,a.x+nx*aPush,a.z+nz*aPush);
      setPlayerPosition(b,b.x-nx*bPush,b.z-nz*bPush);

      const closing=(a.vx||0)*nx+(a.vz||0)*nz-(b.vx||0)*nx-(b.vz||0)*nz;
      if(closing<0){
        const impulse=-closing*.5;
        a.vx=(a.vx||0)+nx*impulse;
        a.vz=(a.vz||0)+nz*impulse;
        b.vx=(b.vx||0)-nx*impulse;
        b.vz=(b.vz||0)-nz*impulse;
      }
    }
  }
}
const teamAiScratch={
  blueSupport:[],redSupport:[],unmarked:[],
  defensiveMatchup:{player:null,distance:Infinity,switched:false}
};
function collectSupportPlayers(team,handler,output) {
  output.length=0;
  for(const player of team)if(player!==handler)output.push(player);
  return output;
}
function moveReboundSupport(players,team,dt) {
  for(let index=0;index<players.length;index++){
    const player=players[index],side=index===0?-1:1;
    const targetX=clamp(ball.position.x+side*.78,-6.35,6.35);
    const targetZ=clamp(ball.position.z+(team==='user'?.42:-.42),-13.2,13.2);
    moveSupportPlayer(player,targetX,targetZ,dt);
    jumpForRebound(player);
    if(Math.hypot(ball.position.x-player.x,ball.position.z-player.z)<2.2)
      faceToward(player,ball.position.x,ball.position.z);
  }
}
function updateOffensiveSupport(players,handler,team,dt) {
  const attackDirection=getAttackDirection(team);
  for(let index=0;index<players.length;index++){
    const player=players[index];
    const spot=calculateOffBallSupportTarget(
      player.data.position,handler,attackDirection,game.clock,index,player.offBallTargetScratch
    );
    player.offBallRole=spot.role;
    player.offBallTargetX=spot.x;player.offBallTargetZ=spot.z;
    moveSupportPlayer(player,spot.x,spot.z,dt);
  }
}
function updateDefensiveSupport(defenders,attackers,handler,dt) {
  const unmarked=teamAiScratch.unmarked;
  unmarked.length=0;
  for(const attacker of attackers)if(attacker!==handler)unmarked.push(attacker);
  const matchupScratch=teamAiScratch.defensiveMatchup;
  for(const player of defenders){
    player.offBallRole='defense';
    const matchup=chooseDefensiveMark(
      player,unmarked,player.defensiveMarkId,2.2,matchupScratch
    );
    const mark=matchup?.player||handler;
    const markedIndex=unmarked.indexOf(mark);
    if(markedIndex>=0)unmarked.splice(markedIndex,1);
    player.defensiveMarkId=mark===handler?null:mark.data.id;
    const dx=mark.x-hoopTarget.x,dz=mark.z-hoopTarget.z,length=Math.hypot(dx,dz)||1;
    moveSupportPlayer(player,mark.x-dx/length*.82,mark.z-dz/length*.82,dt);
  }
}
function updateTeamAI(dt) {
  if(selectedMode!=='3v3'||!game.started||game.paused||game.finished||game.ballState==='pass')return;
  syncHoopTarget(game.carrier);
  const blueHasBall=game.carrier==='user'&&game.ballState==='held';
  const redHasBall=game.carrier==='cpu'&&game.ballState==='held';
  const blueSupport=collectSupportPlayers(userTeam,user,teamAiScratch.blueSupport);
  const redSupport=collectSupportPlayers(cpuTeam,cpu,teamAiScratch.redSupport);
  if(game.ballState==='loose'&&game.reboundPending){
    moveReboundSupport(blueSupport,'user',dt);
    moveReboundSupport(redSupport,'cpu',dt);
    return;
  }
  if(blueHasBall){
    updateOffensiveSupport(blueSupport,user,'user',dt);
    updateDefensiveSupport(redSupport,userTeam,user,dt);
  }else if(redHasBall){
    updateOffensiveSupport(redSupport,cpu,'cpu',dt);
    updateDefensiveSupport(blueSupport,cpuTeam,cpu,dt);
  }
}


function getEffectiveStat(player,key) {
  const base=player.data.stats[key]??70;
  return player.buffUntil>game.clock&&player.buffStat===key?Math.min(120,base+player.buffAmount):base;
}
function getEffectiveShotStat(player,isPerimeterShot=false) {
  const baseShooting=getEffectiveStat(player,'shooting');
  return isPerimeterShot
    ?Math.max(baseShooting,getEffectiveStat(player,'threePoint'))
    :baseShooting;
}
function getPlayerAgilityScale(player) {
  return calculateAgilityMovementProfile(getEffectiveStat(player,'agility')).responsivenessScale;
}
function triggerSignature() {
  if(!game.started||game.paused||game.finished||game.pendingCheck||game.carrier!=='user'||game.ballState!=='held')return;
  if(!user.signatureReady){showToast('SIGNATURE RECHARGING','#9bb0c9');return;}
  const [stat,amount]=signatureStat(user.data);
  user.buffStat=stat;user.buffAmount=amount;user.buffUntil=game.clock+7;user.signatureReady=false;user.signatureCooldown=18;
  const spec=user.data.signature;
  if(stat==='shooting'&&user.data.position!=='C'){user.skillName='signatureShot';user.skillTimer=1.2;}
  if(stat==='handle'){user.skillName='signatureHandle';user.skillTimer=1.4;}
  if(stat==='drive'){user.skillName='signatureDrive';user.skillTimer=1.5;user.vy=5.2;user.onGround=false;}
  if(stat==='defense'){user.skillName='signatureDefense';user.skillTimer=1.2;}
  showToast(spec+'!','#ffbe74');
  setStatus(spec+' ACTIVE','SIGNATURE BOOST · '+stat.toUpperCase());
}
function ballReleasePoint(player) {
  const side=player.dribbleHand>0?1:-1;
  const hand=side>0?(player.handR||player.handL):(player.handL||player.handR);
  if(hand){
    hand.updateWorldMatrix(true,false);
    hand.getWorldPosition(tmpVec);
    return new THREE.Vector3(tmpVec.x+side*.035,tmpVec.y+.055,tmpVec.z-.055);
  }
  return new THREE.Vector3(player.x+side*.34,1.82+player.group.position.y,player.z-.24);
}
function cancelShotCharge() {
  if(!game.charging)return;
  game.charging=false;
  game.chargeValue=0;
  $('shot-meter').classList.add('hidden');
  $('shot-meter').classList.remove('paint-shot');
}
function beginCharge() {
  if(!game.started||game.paused||game.finished||game.carrier!=='user'||game.ballState!=='held'||game.charging)return;
  // The first shoot input also confirms check-ball; users do not need a separate E press.
  if(game.pendingCheck&&!checkBall())return;
  game.charging=true;
  game.chargeDuration=getShotChargeDuration(user.data);
  game.chargeStart=performance.now()/1000;
  game.chargeValue=0;
  $('meter-fill').style.width='0%';
  $('meter-grade').textContent='HOLD';
  $('shot-meter').classList.remove('hidden');
}
function releaseShot(type='jump') {
  if(!game.charging||!user)return;
  game.charging=false;game.reboundPending=false;game.reboundTime=0;
  const elapsed=performance.now()/1000-game.chargeStart;
  const chargeDuration=game.chargeDuration||getShotChargeDuration(user.data);
  const power=clamp(elapsed/chargeDuration,.2,1);
  syncHoopTarget('user');
  const inPaintShot=isInPaintArea(user.x,user.z,hoopTarget);
  const timing=getShotTimingScore(power,inPaintShot);
  const defendingPlayers=selectedMode==='3v3'&&cpuTeam.length?cpuTeam:[cpu];
  const defenderDist=findNearestPlayer(defendingPlayers,user).distance;
  const contest=clamp((1.75-defenderDist)/1.75,0,1);
  const perimeterShot=isTwoPointShot(user,hoopTarget.z-getAttackDirection('user')*.65);
  const shotStat=getEffectiveShotStat(user,perimeterShot);
  const quality=clamp((shotStat/100)*.62+timing*.43-contest*.23+(type==='layup'?.12:0),.12,1);
  const accuracy=(1-quality)*.7;
  const aimErrorX=rand(-accuracy,accuracy)*.72;
  const aimErrorZ=rand(-accuracy,accuracy)*.4;
  const start=ballReleasePoint(user);
  const target=hoopTarget.clone().add(new THREE.Vector3(aimErrorX,0,aimErrorZ));
  const distance=Math.hypot(target.x-start.x,target.z-start.z);
  const flight=type==='dunk'
    ?clamp(.48+distance*.12,.62,.94)
    :type==='layup'
      ?clamp(.72+distance*.085,.82,1.12)
      :clamp(.72+distance*.07,1.0,1.66);
  const velocity=solveBallisticVelocity(start,target,flight);
  if(type==='dunk'){
    velocity.x+=(target.x-start.x)*.18;
    velocity.y+=.45;
    velocity.z-=.35;
  }
  game.ballVelocity.set(velocity.x,velocity.y,velocity.z);
  game.lastTouchTeam='user';
  game.ballAngularVelocity.set(-18,rand(-2.4,2.4),rand(-1.9,1.9));
  game.ballState='flight';game.carrier='user';game.shotResolved=false;
  game.lastBallY=start.y;game.releaseAt=game.clock;game.shotType=type;game.pendingCheck=false;
  game.floorBounces=0;game.goalCrossed=false;
  game.shotPoints=isTwoPointShot(user,hoopTarget.z-getAttackDirection('user')*.65)?2:1;
  game.shotQuality=quality;
  game.autoBlockAttempted=false;
  ball.position.copy(start);
  if(quality>.92){
    showToast('PERFECT RELEASE','#9cf0c6');
    triggerActionBurst('release',user);
    game.cameraShake=Math.max(game.cameraShake,.095);
  }
  game.cameraShake=Math.max(game.cameraShake,type==='dunk'?0.09:0.05);
  ballTrail.visible=false;ballTrailPrimed=false;ballTrailSampleElapsed=0;
  user.action=type;
  const poseDuration=type==='dunk'?.95:type==='layup'?.78:user.shotForm.duration;
  const releaseProgress=.3;
  user.shotPose={elapsed:poseDuration*releaseProgress,duration:poseDuration,form:user.shotForm,type};
  user.actionTime=poseDuration*(1-releaseProgress)+.18;
  user.vy=type==='dunk'?7.8:type==='layup'?6.4:5.8;user.onGround=false;
  faceToward(user,hoopTarget.x,hoopTarget.z);
  $('shot-meter').classList.add('hidden');
  const label=quality>.88?'완벽한 슛 타이밍':quality>.65?'좋은 슛 타이밍':'수비 압박 슛';
  $('meter-grade').textContent=label;
  setStatus(label,'슛을 놓았습니다 · 공의 궤적을 확인하세요');
}
function startDrive() {
  if(!game.started||game.paused||game.finished||game.pendingCheck||game.carrier!=='user'||game.ballState!=='held')return;
  syncHoopTarget('user');
  const dist=Math.hypot(user.x-hoopTarget.x,user.z-hoopTarget.z);
  const drive=getEffectiveStat(user,'drive');
  const burstProfile=calculateDriveBurstProfile(drive);
  const toHoop=new THREE.Vector3(hoopTarget.x-user.x,0,hoopTarget.z-user.z).normalize();
  user.driveDirectionX=toHoop.x;
  user.driveDirectionZ=toHoop.z;
  user.driveSpeedScale=burstProfile.speedScale;
  user.driveDuration=burstProfile.duration;
  user.driveTimer=burstProfile.duration;
  triggerActionBurst('drive',user);
  user.vy=5.4;user.onGround=false;user.action='drive';user.actionTime=.55;
  faceToward(user,hoopTarget.x,hoopTarget.z);
  if(dist<3.1||Math.abs(user.z-hoopTarget.z)<2.2&&Math.abs(user.x)<2.2){
    const dunk=getEffectiveStat(user,'dunk');
    const type=(dunk>86&&dist<2.6)?'dunk':'layup';
    game.charging=true;
    game.chargeDuration=getShotChargeDuration(user.data);
    game.chargeStart=performance.now()/1000-game.chargeDuration*.78;
    releaseShot(type);
  }
}
function performDribble(name, direction=0) {
  if(!game.started||game.paused||game.finished||game.pendingCheck||game.carrier!=='user'||game.ballState!=='held')return;
  if(user.skillCooldown>game.clock||user.dribbleMove){showToast('MOVE COOLDOWN','#a5b6cc');return;}
  const handle=getEffectiveStat(user,'handle');
  const startYaw=user.group.rotation.y;
  const hand=user.dribbleHand||1;
  const move=calculateSpecialDribbleMove(name,hand,direction,startYaw,handle);
  const endYaw=name==='spin'?startYaw+Math.PI:
    (name==='inout'?startYaw+hand*.42:Math.atan2(-move.dx,-move.dz));
  const yawDelta=Math.atan2(Math.sin(endYaw-startYaw),Math.cos(endYaw-startYaw));
  const duration=move.duration;
  user.dribbleMove={
    name,startHand:hand,handSwapped:false,
    startX:user.x,startZ:user.z,dx:move.dx,dz:move.dz,
    startVX:user.vx||0,startVZ:user.vz||0,
    startYaw,yawDelta,elapsed:0,duration
  };
  user.skillName=name;user.skillTimer=duration;user.skillCooldown=game.clock+.68;
  user.action='dribble';user.actionTime=duration;
  user.targetYaw=endYaw;
  game.lastAction=name;
  game.cameraShake=Math.max(game.cameraShake,name==='spin'?.064:.04);
  triggerActionBurst('dribble',user);
  const chance=clamp((handle-60)/100,0,.32);
  const defenderGap=Math.hypot(cpu.x-user.x,cpu.z-user.z);
  if(defenderGap<1.55&&Math.random()<chance){
    cpu.action='stumble';cpu.actionTime=.48;
    game.cameraShake=Math.max(game.cameraShake,.105);
    triggerActionBurst('ankle',cpu);
    showToast('ANKLE BREAK!','#ffbd76');
  }
}
function trySteal() {
  if(!game.started||game.paused||game.finished||game.pendingCheck||user.stealCooldown>game.clock)return;
  user.stealCooldown=game.clock+.75;
  if(game.carrier==='cpu'&&game.ballState==='held'){
    const d=Math.hypot(cpu.x-user.x,cpu.z-user.z);
    if(d<1.75){
      const probability=clamp(.12+(getEffectiveStat(user,'steal')-getEffectiveStat(cpu,'handle'))/180,.08,.66);
      if(Math.random()<probability){
        resetForCheck('user');triggerActionBurst('steal',user);
        showToast('STEAL! · CHECK','#7ee8bd');cpu.action='stumble';cpu.actionTime=.45;
        setStatus('STEAL · CHECK THE BALL','PRESS E TO START');
      }
      else showToast('REACH IN','#ef9c78');
    }else showToast('GET CLOSER','#b8c8dc');
  }else showToast('DEFEND THE BALL','#b8c8dc');
}
function beginReboundPlay(reason='missed',defendingTeam=null,blocker=null) {
  if(selectedMode!=='3v3')return false;
  const shootingTeam=game.carrier==='cpu'?'cpu':'user';
  game.carrier=shootingTeam;
  game.ballState='loose';
  game.reboundPending=true;
  game.reboundTime=0;
  game.pendingCheck=false;
  game.charging=false;
  game.passTarget=null;
  game.passTimer=0;
  game.goalCrossed=false;
  $('shot-meter').classList.add('hidden');
  if(blocker&&defendingTeam){
    game.lastTouchTeam=defendingTeam;
    const dx=ball.position.x-blocker.x,dz=ball.position.z-blocker.z;
    const length=Math.hypot(dx,dz)||1;
    game.ballVelocity.set(dx/length*3.7+(blocker.vx||0)*.12,3.8,dz/length*3.7+(blocker.vz||0)*.12);
    game.ballAngularVelocity.set(-11,rand(-3,3),rand(-2,2));
    game.shotType='blocked';
    game.cameraShake=Math.max(game.cameraShake,.11);
    showToast(reason==='block'?(defendingTeam==='user'?'BLOCK · REBOUND':'CPU BLOCK · REBOUND'):'REBOUND AVAILABLE',
      defendingTeam==='user'?'#7ee8bd':'#a9c8ff');
    setStatus('BLOCK · REBOUND','GET THE LOOSE BALL');
  }else{
    showToast('REBOUND AVAILABLE','#ffcf86');
    setStatus('REBOUND AVAILABLE','GET THE LOOSE BALL');
  }
  return true;
}
function registerSuccessfulBlock(defendingTeam,blocker) {
  triggerActionBurst('block',blocker);
  if(selectedMode==='3v3')beginReboundPlay('block',defendingTeam,blocker);
  else resetForCheck(defendingTeam);
  blocker.action='block';blocker.actionTime=.58;
  blocker.vy=Math.max(blocker.vy||0,5.8);blocker.onGround=false;
  if(selectedMode!=='3v3'){
    showToast(defendingTeam==='user'?'BLOCK!':'CPU BLOCK',defendingTeam==='user'?'#7ee8bd':'#a9c8ff');
    setStatus(defendingTeam==='user'?'BLOCK · CHECK BALL':'CPU BLOCK · CHECK BALL',
      defendingTeam==='user'?'YOUR POSSESSION · PRESS E':'OPPONENT POSSESSION');
  }
}
function jumpForRebound(player) {
  if(!player||!game.reboundPending||game.ballState!=='loose')return;
  const distance=Math.hypot(ball.position.x-player.x,ball.position.z-player.z);
  if(distance<1.7&&ball.position.y>1.35&&player.onGround){
    player.vy=5.65;player.onGround=false;
    player.action='block';player.actionTime=.5;
  }
}
function secureRebound(team,rebounder=null) {
  if(!game.reboundPending||selectedMode!=='3v3')return false;
  const teamPlayers=team==='user'?userTeam:cpuTeam;
  const handler=rebounder||(team==='user'?user:cpu);
  if(!handler||(teamPlayers.length&&!teamPlayers.includes(handler)))return false;
  // The teammate who actually wins the rebound becomes the controlled handler.
  if(team==='user')user=handler;
  else cpu=handler;
  game.carrier=team;syncHoopTarget(team);game.ballState='held';game.reboundPending=false;game.reboundTime=0;
  game.pendingCheck=false;game.checkTimer=0;game.charging=false;
  game.shotClock=getShotClockLimit();game.lastTouchTeam=team;
  game.ballVelocity.set(0,0,0);game.ballAngularVelocity.set(0,0,0);
  game.passTarget=null;game.passTimer=0;game.passInterceptionAttempted=false;game.goalCrossed=false;game.floorBounces=0;
  for(const player of matchPlayers){
    player.dribbleMove=null;player.aiBurst=null;
    if(player.action==='block'){player.action='idle';player.actionTime=0;}
  }
  handler.action='block';handler.actionTime=.36;
  ball.position.copy(ballAtHand(handler,game.clock));
  $('check-hint')?.classList.add('hidden');
  $('shot-meter').classList.add('hidden');
  showToast(team==='user'?'REBOUND!':'CPU REBOUND',team==='user'?'#7ee8bd':'#a9c8ff');
  setStatus(team==='user'?'REBOUND · YOUR BALL':'CPU REBOUND · DEFEND',
    team==='user'?'ATTACK AGAIN · PASS OR SHOOT':'STOP THE NEXT ATTACK');
  return true;
}
function attemptReboundCollection(dt) {
  if(!game.reboundPending||selectedMode!=='3v3')return false;
  game.reboundTime+=dt;
  const candidates=[];
  const teamRosters=[['user',userTeam,user],['cpu',cpuTeam,cpu]];
  for(const entry of teamRosters){
    const team=entry[0], players=entry[1], fallback=entry[2];
    const rebounders=players.length?players:[fallback];
    for(const player of rebounders){
      if(!player)continue;
      const rebound=clamp(player.data.stats.rebound||70,40,120);
      const distance=Math.hypot(ball.position.x-player.x,ball.position.z-player.z);
      const reachHeight=1.52+(player.jumpHeight||0)+rebound*.006;
      const verticalGap=Math.max(0,ball.position.y-reachHeight);
      const reachRadius=1.02+rebound*.0018;
      if(distance<=reachRadius&&verticalGap<=.9){
        candidates.push({team,player,score:distance+verticalGap*.55-rebound*.0025});
      }
    }
  }
  if(candidates.length){
    candidates.sort((a,b)=>a.score-b.score);
    return secureRebound(candidates[0].team,candidates[0].player);
  }
  if(game.reboundTime>=6){
    const nearest=[];
    const teamRosters=[['user',userTeam,user],['cpu',cpuTeam,cpu]];
    for(const entry of teamRosters){
      const team=entry[0],players=entry[1],fallback=entry[2];
      for(const player of (players.length?players:[fallback])){
        if(player)nearest.push({
          team,player,distance:Math.hypot(ball.position.x-player.x,ball.position.z-player.z)
        });
      }
    }
    nearest.sort((a,b)=>a.distance-b.distance);
    return nearest.length?secureRebound(nearest[0].team,nearest[0].player):false;
  }
  return false;
}

function tryBlock() {
  if(!game.started||game.paused||game.finished||game.blockWindow>game.clock||user.blockCooldown>game.clock)return;
  user.blockCooldown=game.clock+1.3;user.vy=5.8;user.onGround=false;user.action='block';user.actionTime=.52;
  const opponentShot=game.carrier==='cpu'&&game.ballState==='flight';
  if(opponentShot){
    const defenderDistance=Math.hypot(cpu.x-user.x,cpu.z-user.z);
    if(defenderDistance<1.7&&isBlockInRange(user,ball.position)){
      const blockStat=getEffectiveStat(user,'block');
      const shooterStat=getEffectiveStat(cpu,'shooting');
      const blockChance=clamp(.16+(blockStat-shooterStat)/300,.08,.32);
      if(Math.random()<blockChance){
        registerSuccessfulBlock('user',user);
        return;
      }
      showToast('BLOCK CONTEST','#efc18a');
    }else showToast('TOO FAR','#c3d0df');
  }else if(game.ballState==='flight'&&game.carrier==='user'){
    showToast('SHOT IN THE AIR','#b8c8dc');
  }
}
function checkBall() {
  if(!game.started||game.paused||game.finished||!game.pendingCheck||game.carrier!=='user')return false;
  game.carrier='user';syncHoopTarget('user');game.ballState='held';game.pendingCheck=false;game.checkTimer=0;
  game.shotClock=getShotClockLimit();game.charging=false;game.ballVelocity.set(0,0,0);game.ballAngularVelocity.set(0,0,0);
  game.passTarget=null;game.passTimer=0;
  user.vx=0;user.vz=0;user.moveX=0;user.moveZ=0;user.dribbleMove=null;user.aiBurst=null;
  ball.position.copy(ballAtHand(user,game.clock));
  $('shot-meter').classList.add('hidden');
  $('check-hint')?.classList.add('hidden');
  setStatus('LIVE BALL · ATTACK','CREATE SPACE · SHOOT OR DRIVE');
  showToast('CHECK!','#ffbe74');return true;
}

function findNearestPlayer(players,point) {
  let best=null,distance=Infinity;
  for(const player of players){
    const d=Math.hypot(player.x-point.x,player.z-point.z);
    if(d<distance){best=player;distance=d;}
  }
  return {player:best,distance};
}
function startCpuDribble(name,direction=0) {
  if(cpu.aiMoveCooldown>game.clock||cpu.aiBurst)return false;
  const hand=cpu.dribbleHand||-1;
  const move=calculateSpecialDribbleMove(name,hand,direction,cpu.group.rotation.y,cpu.data.stats.handle||70);
  const duration=move.duration*.88,scale=.82;
  const endYaw=name==='spin'?cpu.group.rotation.y+Math.PI:Math.atan2(-(move.dx*scale),-(move.dz*scale));
  cpu.aiBurst={
    name,startHand:hand,handSwapped:false,
    startX:cpu.x,startZ:cpu.z,dx:move.dx*scale,dz:move.dz*scale,
    startVX:cpu.vx||0,startVZ:cpu.vz||0,
    startYaw:cpu.group.rotation.y,
    yawDelta:Math.atan2(Math.sin(endYaw-cpu.group.rotation.y),Math.cos(endYaw-cpu.group.rotation.y)),
    elapsed:0,duration
  };
  cpu.aiMoveCooldown=game.clock+2.15;cpu.action='dribble';cpu.actionTime=duration;
  cpu.skillName=name;cpu.targetYaw=endYaw;cpu.isSprinting=false;
  cpu.aiBurst.startHand=hand;cpu.aiBurst.handSwapped=false;
  triggerActionBurst('dribble',cpu);
  return true;
}
function advanceCpuBurst(dt) {
  const move=cpu?.aiBurst;
  if(!move)return false;
  move.elapsed=Math.min(move.duration,move.elapsed+dt);
  const t=clamp(move.elapsed/move.duration,0,1),eased=1-(1-t)*(1-t);
  if(t>=.5&&!move.handSwapped){
    cpu.dribbleHand=-(move.startHand||-1);move.handSwapped=true;
  }
  const arc=evaluateMovementArc(move.startX,move.startZ,move.dx,move.dz,
    move.startVX||0,move.startVZ||0,t,move.duration);
  setPlayerPosition(cpu,arc.x,arc.z);
  cpu.vx=arc.vx;cpu.vz=arc.vz;
  cpu.moveX=clamp(cpu.vx/PLAYER_SPRINT_SPEED,-1,1);
  cpu.moveZ=clamp(cpu.vz/PLAYER_SPRINT_SPEED,-1,1);
  cpu.targetYaw=move.startYaw+move.yawDelta*eased;
  if(t>=1)cpu.aiBurst=null;
  return true;
}
function launchCpuShot(type='jump',pressure=0) {
  syncHoopTarget('cpu');
  const perimeterShot=isTwoPointShot(cpu,hoopTarget.z-getAttackDirection('cpu')*.65);
  const shooting=getEffectiveShotStat(cpu,perimeterShot);
  applyShotGatherPose(cpu,.9);
  cpu.group.updateWorldMatrix(true,true);
  const start=ballReleasePoint(cpu);
  const quality=clamp(shooting/100*.72+(1-pressure)*.22+(type==='layup'?.08:0),.2,.98);
  const spread=clamp(.235-(shooting/100)*.12+pressure*.18,.045,.34);
  const target=hoopTarget.clone().add(new THREE.Vector3(rand(-spread,spread),0,rand(-spread*.5,spread*.5)));
  const distance=Math.hypot(target.x-start.x,target.z-start.z);
  const flight=type==='dunk'?clamp(.5+distance*.1,.62,.94):
    type==='layup'?clamp(.7+distance*.075,.8,1.12):clamp(.72+distance*.07,1,1.62);
  const velocity=solveBallisticVelocity(start,target,flight);
  if(type==='dunk'){velocity.x+=(target.x-start.x)*.18;velocity.y+=.4;velocity.z-=.2;}
  game.ballVelocity.set(velocity.x,velocity.y,velocity.z);
  game.reboundPending=false;game.reboundTime=0;
  game.lastTouchTeam='cpu';game.ballAngularVelocity.set(-17.5,rand(-2.1,2.1),rand(-1.8,1.8));
  game.ballState='flight';game.carrier='cpu';game.goalCrossed=false;game.floorBounces=0;
  game.lastBallY=start.y;game.releaseAt=game.clock;game.shotType=type;
  game.shotQuality=quality;game.shotPoints=isTwoPointShot(cpu,hoopTarget.z-getAttackDirection('cpu')*.65)?2:1;
  game.autoBlockAttempted=false;ball.position.copy(start);
  if(type==='dunk'||type==='layup')triggerActionBurst('drive',cpu);
  const form=cpu.shotForm||getPlayerShotForm(cpu.data.name,cpu.data.position,cpu.data.stats);
  const poseDuration=type==='dunk'?.95:type==='layup'?.78:form.duration;
  cpu.shotPose={elapsed:poseDuration*.3,duration:poseDuration,form,type};
  cpu.action=type==='jump'?'shoot':type;cpu.actionTime=poseDuration*.7+.18;
  cpu.vy=type==='dunk'?7.5:type==='layup'?6.1:5.6;cpu.onGround=false;
  game.blockWindow=game.clock+.24;
  game.aiShotCooldown=game.clock+clamp(3.1-(shooting-70)*.012+pressure*.7,2.25,4.2);
  setStatus('CONTEST THE SHOT','READ THE RELEASE · TIME YOUR BLOCK · G');
}
function cpuThink(dt) {
  if(!game.started||game.paused||game.finished||!user||!cpu)return;
  syncHoopTarget(game.carrier);
  if(game.pendingCheck&&game.carrier==='cpu'){
    game.checkTimer=(game.checkTimer||0)+dt;
    if(game.checkTimer>.75){game.pendingCheck=false;game.shotClock=getShotClockLimit();$('check-hint')?.classList.add('hidden');setStatus('LIVE BALL · DEFEND','STAY IN FRONT · CONTEST');}
    return;
  }
  if(advanceCpuBurst(dt))return;
  const cpuHasBall=game.carrier==='cpu'&&game.ballState==='held'&&!game.pendingCheck;
  const userHasBall=game.carrier==='user'&&game.ballState==='held'&&!game.pendingCheck;
  let targetX=cpu.x,targetZ=cpu.z;

  if(userHasBall){
    const spot=calculateCpuDefenseTarget(user,hoopTarget,.1);
    targetX=spot.x;targetZ=spot.z;faceToward(cpu,user.x,user.z);
    const distance=Math.hypot(cpu.x-user.x,cpu.z-user.z);
    if(distance<1.02&&cpu.stealCooldown<game.clock&&Math.random()<dt*.3){
      cpu.stealCooldown=game.clock+1.25;
      const stealChance=clamp(.065+(getEffectiveStat(cpu,'steal')-getEffectiveStat(user,'handle'))/260,.04,.24);
      if(Math.random()<stealChance){
        resetForCheck('cpu');triggerActionBurst('steal',cpu);
        showToast('CPU STEAL · CHECK','#ffa16f');
        setStatus('CPU STEAL · CHECK','REGAIN POSSESSION');return;
      }
    }
  }else if(cpuHasBall){
    const defenders=userTeam.length?userTeam:[user];
    const nearest=findNearestPlayer(defenders,cpu);
    const defenderDistance=nearest.distance;
    const distanceToHoop=Math.hypot(cpu.x-hoopTarget.x,cpu.z-hoopTarget.z);
    let bestPassPlayer=null,bestPassScore=-Infinity;
    if(selectedMode==='3v3'&&game.clock>=game.cpuPassCooldown){
      for(const teammate of cpuTeam){
        if(teammate===cpu)continue;
        const score=scoreCpuPassTarget(teammate,defenders,{x:hoopTarget.x,z:hoopTarget.z});
        if(score>bestPassScore){
          bestPassScore=score;
          bestPassPlayer=teammate;
        }
      }
    }
    const intent=chooseCpuOffenseIntent({
      distanceToHoop,defenderDistance,shooting:getEffectiveStat(cpu,'shooting'),
      drive:getEffectiveStat(cpu,'drive'),handle:getEffectiveStat(cpu,'handle'),
      dunk:getEffectiveStat(cpu,'dunk'),shotClock:game.shotClock,
      openPassScore:bestPassScore,
      threeVThree:selectedMode==='3v3',dribbleReady:cpu.aiMoveCooldown<=game.clock
    });
    if(intent==='pass'&&bestPassPlayer&&game.clock>=game.cpuPassCooldown){
      game.cpuPassCooldown=game.clock+2.4;beginTeamPass('cpu',cpu,bestPassPlayer);return;
    }
    if((intent==='shoot'||intent==='layup'||intent==='dunk')&&game.aiShotCooldown<=game.clock){
      launchCpuShot(intent==='shoot'?'jump':intent,clamp((1.6-defenderDistance)/1.6,0,1));return;
    }
    if(intent==='dribble'&&cpu.aiMoveCooldown<=game.clock){
      const direction=cpu.x>=nearest.player.x?1:-1;
      const moveName=chooseCpuDribbleMove(getEffectiveStat(cpu,'handle'),Math.random());
      if(startCpuDribble(moveName,direction))return;
    }
    if(!cpu.aiLaneChoice||game.clock>=cpu.aiLaneUntil){
      cpu.aiLaneChoice=chooseAttackLane(cpu,defenders,hoopTarget);
      cpu.aiLaneUntil=game.clock+1.05;
    }
    targetX=cpu.aiLaneChoice.x;targetZ=cpu.aiLaneChoice.z;
    if(intent==='drive'&&distanceToHoop<3.1){
      targetX=lerp(cpu.x,0,dt*2.4);targetZ=lerp(cpu.z,hoopTarget.z-getAttackDirection('cpu')*5.15,dt*2.4);
    }
    faceToward(cpu,hoopTarget.x,hoopTarget.z);
  }else if(game.ballState==='flight'||(game.ballState==='loose'&&game.reboundPending)){
    targetX=ball.position.x+game.ballVelocity.x*.18;targetZ=ball.position.z+game.ballVelocity.z*.18;
    faceToward(cpu,ball.position.x,ball.position.z);
    if(game.ballState==='loose')jumpForRebound(cpu);
  }

  if(game.ballState==='flight'&&game.clock-game.releaseAt<.28&&!game.autoBlockAttempted){
    const shootingTeam=game.carrier==='user'?'user':'cpu';
    const defendingTeam=shootingTeam==='user'?'cpu':'user';
    // In 3v3, off-ball defenders may help contest the release. In 1v1 the
    // user-controlled defender remains manual, preserving the original input feel.
    const defenders=defendingTeam==='cpu'
      ? (cpuTeam.length?cpuTeam:[cpu])
      : userTeam.filter(player=>player!==user);
    const shooter=shootingTeam==='user'?user:cpu;
    const candidate=findBestBlocker(defenders,shooter,ball.position,game.clock,1.65);
    const blocker=candidate?.player;
    if(blocker){
      // Mark the shot as challenged only after a defender can physically reach the ball.
      game.autoBlockAttempted=true;
      blocker.aiBlockCooldown=game.clock+1.38;
      const blockRead=clamp(.14+(getEffectiveStat(blocker,'block')-getEffectiveStat(shooter,'shooting'))/300,.08,.32);
      blocker.action='block';blocker.actionTime=.52;blocker.vy=5.8;blocker.onGround=false;
      if(Math.random()<blockRead){
        registerSuccessfulBlock(defendingTeam,blocker);
        return;
      }
    }
  }

  const dx=targetX-cpu.x,dz=targetZ-cpu.z,d=Math.hypot(dx,dz);
  const defensePace=userHasBall?.92:cpuHasBall?1.08:1.15;
  const sprinting=d>1.35&&(cpu.stamina??100)>0;
  const cpuStamina=advancePlayerStamina(cpu.stamina??100,cpu.data.stats.stamina??80,dt,sprinting);
  cpu.stamina=cpuStamina.stamina;
  const max=cpu.data.stats.speed/100*CPU_MOVE_SPEED*defensePace*cpuStamina.speedScale;
  const targetVX=d>.025?dx/d*max:0,targetVZ=d>.025?dz/d*max:0;
  const agilityScale=getPlayerAgilityScale(cpu);
  const velocity=advanceMovementVelocity(cpu.vx||0,cpu.vz||0,targetVX,targetVZ,dt,23*agilityScale,29*agilityScale);
  cpu.vx=velocity.x;cpu.vz=velocity.z;
  const currentSpeed=Math.hypot(cpu.vx,cpu.vz);
  if(currentSpeed>.015)setPlayerPosition(cpu,cpu.x+cpu.vx*dt,cpu.z+cpu.vz*dt);
  cpu.moveX=clamp(cpu.vx/PLAYER_SPRINT_SPEED,-1,1);
  cpu.moveZ=clamp(cpu.vz/PLAYER_SPRINT_SPEED,-1,1);
  cpu.isSprinting=sprinting&&currentSpeed>3.2;
}


const makeRotationTrack=(node,axis,times,values)=>new THREE.NumberKeyframeTrack('.'+node+'.rotation['+axis+']',times,values);
const makePoseClip=(name,duration,poses)=>new THREE.AnimationClip(
  name,duration,
  Object.entries(poses).flatMap(([target,axes])=>Object.entries(axes).map(([axis,values])=>{
    const times=values.length===5?[0,duration*.25,duration*.5,duration*.75,duration]:values.length===3?[0,duration*.5,duration]:[0,duration];
    return makeRotationTrack(target,axis,times,values);
  }))
);
const PROCEDURAL_PLAYER_ANIMATIONS={
  idle:makePoseClip('idle',2,{
    armL:{x:[-.025,-.04,-.025,-.01,-.025]},armR:{x:[.02,.035,.02,.005,.02]},
    legL:{x:[0,.012,0,-.012,0]},legR:{x:[0,-.012,0,.012,0]},
    torso:{x:[0,.012,0,-.01,0],z:[-.008,.008,-.008,.008,-.008]}
  }),
  run:makePoseClip('run',.72,{
    legL:{x:[.56,0,-.56,0,.56]},legR:{x:[-.56,0,.56,0,-.56]},
    kneeL:{x:[.12,.62,.12,0,.12]},kneeR:{x:[0,.12,.62,.12,0]},
    armL:{x:[-.58,-.12,.58,.12,-.58]},armR:{x:[.58,.12,-.58,-.12,.58]},
    elbowL:{x:[-.08,-.16,-.08,.04,-.08]},elbowR:{x:[-.08,.04,-.08,-.16,-.08]},
    torso:{x:[-.04,-.08,-.04,.015,-.04],z:[-.035,0,.035,0,-.035]}
  }),
  dribble:makePoseClip('dribble',.56,{
    armR:{x:[-.32,-.48,-.78,-.48,-.32]},elbowR:{x:[.12,.28,.48,.28,.12]},
    armL:{x:[-.18,-.22,-.18,-.1,-.18]},torso:{x:[-.04,-.08,-.1,-.06,-.04]}
  }),
  cross:makePoseClip('cross',.42,{
    armL:{x:[-.18,-.72,-.42,-.14,-.18],z:[0,.42,.55,.12,0]},
    armR:{x:[-.25,-.6,-.82,-.42,-.25],z:[0,-.32,-.5,-.15,0]},
    elbowL:{x:[.05,.4,.55,.2,.05]},elbowR:{x:[.05,.3,.45,.18,.05]},
    torso:{x:[0,-.05,-.12,-.05,0],z:[0,.1,.16,.08,0]}
  }),
  legs:makePoseClip('legs',.48,{
    armR:{x:[-.2,-.42,-.65,-.42,-.2]},armL:{x:[-.2,-.62,-.75,-.48,-.2]},
    elbowL:{x:[.05,.28,.35,.18,.05]},elbowR:{x:[.05,.22,.3,.14,.05]},
    legL:{x:[0,.18,.25,.08,0]},legR:{x:[0,-.15,-.22,-.06,0]},
    torso:{x:[0,-.08,-.12,-.04,0]}
  }),
  behind:makePoseClip('behind',.45,{
    armR:{x:[-.2,-.55,-.68,-.42,-.2],z:[0,-.2,-.45,-.2,0]},
    armL:{x:[-.18,-.62,-.38,-.12,-.18],z:[0,.3,.55,.2,0]},
    torso:{x:[0,-.08,-.12,-.04,0],z:[0,-.1,-.18,-.08,0]}
  }),
  spin:makePoseClip('spin',.62,{
    armL:{x:[-.18,-.5,-.72,-.4,-.18]},armR:{x:[-.18,-.55,-.72,-.38,-.18]},
    legL:{x:[0,.25,-.12,-.18,0]},legR:{x:[0,-.18,.12,.25,0]},
    torso:{x:[0,-.05,-.12,-.05,0],z:[0,.14,.24,.12,0]}
  }),
  inout:makePoseClip('inout',.42,{
    armR:{x:[-.22,-.68,-.32,-.12,-.22],z:[0,-.15,.18,.08,0]},
    armL:{x:[-.18,-.3,-.18,-.1,-.18]},torso:{x:[0,-.08,-.04,.02,0]}
  }),
  reverse:makePoseClip('reverse',.48,{
    armR:{x:[-.18,-.52,-.72,-.36,-.18]},armL:{x:[-.18,-.45,-.7,-.34,-.18]},
    legL:{x:[0,-.12,.2,.12,0]},legR:{x:[0,.2,-.12,-.1,0]},
    torso:{x:[0,-.1,-.14,-.04,0],z:[0,-.12,-.18,-.08,0]}
  }),
  screen:makePoseClip('screen',1.1,{
    armL:{x:[-.28,-.32,-.32,-.32,-.28],z:[.24,.31,.31,.31,.24]},
    armR:{x:[-.28,-.32,-.32,-.32,-.28],z:[-.24,-.31,-.31,-.31,-.24]},
    elbowL:{x:[.12,.18,.18,.18,.12]},elbowR:{x:[.12,.18,.18,.18,.12]},
    legL:{x:[0,.12,.12,.12,0],z:[0,.08,.08,.08,0]},
    legR:{x:[0,.12,.12,.12,0],z:[0,-.08,-.08,-.08,0]},
    torso:{x:[-.04,-.06,-.06,-.06,-.04],z:[0,.015,.015,.015,0]}
  }),
  drive:makePoseClip('drive',.52,{
    armL:{x:[-.3,-.85,-.36,-.12,-.3]},armR:{x:[.25,-.3,-.72,-.2,.25]},
    torso:{x:[-.08,-.18,-.2,-.12,-.08]},legL:{x:[.25,.45,-.05,-.25,.25]},legR:{x:[-.25,-.05,.45,.25,-.25]}
  }),
  shoot:makePoseClip('shoot',.74,{
    armR:{x:[-.12,-1.2,-2.18],z:[0,.04,.08]},elbowR:{x:[.1,-.32,-.22]},
    armL:{x:[-.12,-.9,-1.62],z:[0,-.08,-.12]},elbowL:{x:[.08,-.18,-.28]},
    torso:{x:[0,-.12,-.08]},legL:{x:[0,-.1,-.04]},legR:{x:[0,-.08,-.04]}
  }),
  layup:makePoseClip('layup',.66,{
    armR:{x:[-.12,-1.2,-2.28],z:[0,-.12,-.16]},armL:{x:[-.12,-.7,-1.05]},
    elbowR:{x:[.08,-.28,-.18]},torso:{x:[0,-.16,-.14]},legL:{x:[0,.28,.08]},legR:{x:[0,-.18,-.04]}
  }),
  dunk:makePoseClip('dunk',.95,{
    armR:{x:[-.1,-1.8,-2.85],z:[0,.02,.06]},armL:{x:[-.1,-1.6,-2.62],z:[0,-.04,-.08]},
    elbowR:{x:[.08,-.24,-.08]},elbowL:{x:[.08,-.2,-.08]},
    torso:{x:[0,-.16,-.18]},legL:{x:[0,.24,-.12]},legR:{x:[0,-.18,.16]}
  }),
  block:makePoseClip('block',.58,{
    armL:{x:[-.1,-1.3,-2.72],z:[0,-.08,-.12]},armR:{x:[-.1,-1.3,-2.72],z:[0,.08,.12]},
    elbowL:{x:[.08,-.22,-.12]},elbowR:{x:[.08,-.22,-.12]},torso:{x:[0,-.08,-.04]}
  }),
  stumble:makePoseClip('stumble',.5,{
    armL:{x:[-.1,-.65,-.8],z:[0,.5,.75]},armR:{x:[-.1,-.4,-.35],z:[0,-.35,-.75]},
    torso:{x:[0,-.04,.02],z:[0,.18,.28]},legL:{x:[0,-.15,.2]},legR:{x:[0,.2,-.12]}
  })
};

const playerPoseEuler=new THREE.Euler();
const playerPoseDelta=new THREE.Quaternion();
const runPoseEuler=new THREE.Euler();
const runPoseDelta=new THREE.Quaternion();
const DEFENSIVE_BLOCK_POSE=Object.freeze({
  upperarmR:116,lowerarmR:24,upperarmL:116,lowerarmL:24,
  spine:-8,pelvis:12,thighL:19,thighR:19,calfL:25,calfR:25
});
function applyPoseJoint(player,rigName,fallbackName,x=0,y=0,z=0) {
  if(!Number.isFinite(x)||!Number.isFinite(y)||!Number.isFinite(z))return;
  if(player.isRigged&&player.dribbleBones&&player.dribbleRest){
    const bone=player.dribbleBones[rigName],rest=player.dribbleRest[rigName];
    if(!bone||!rest)return;
    playerPoseEuler.set(
      THREE.MathUtils.degToRad(x),
      THREE.MathUtils.degToRad(y),
      THREE.MathUtils.degToRad(z),
      'XYZ'
    );
    playerPoseDelta.setFromEuler(playerPoseEuler);
    bone.quaternion.copy(rest).multiply(playerPoseDelta);
    return;
  }
  const bone=fallbackName?player[fallbackName]:null;
  if(bone?.rotation)bone.rotation.set(
    THREE.MathUtils.degToRad(x),
    THREE.MathUtils.degToRad(y),
    THREE.MathUtils.degToRad(z)
  );
}
function applyPlayerPose(player,pose) {
  applyPoseJoint(player,'upperarm_r','armR',pose.upperarmR,0,pose.armRZ||0);
  applyPoseJoint(player,'lowerarm_r','elbowR',pose.lowerarmR,0,pose.elbowRZ||0);
  applyPoseJoint(player,'hand_r','handR',pose.handR||0,0,pose.handRZ||0);
  applyPoseJoint(player,'upperarm_l','armL',pose.upperarmL,0,pose.armLZ||0);
  applyPoseJoint(player,'lowerarm_l','elbowL',pose.lowerarmL,0,pose.elbowLZ||0);
  applyPoseJoint(player,'hand_l','handL',pose.handL||0,0,pose.handLZ||0);
  applyPoseJoint(player,'spine_02','torso',pose.spine||0,0,pose.spineZ||0);
  applyPoseJoint(player,'pelvis',null,pose.pelvis||0);
  applyPoseJoint(player,'thigh_l','legL',pose.thighL||0);
  applyPoseJoint(player,'thigh_r','legR',pose.thighR||0);
  applyPoseJoint(player,'calf_l','kneeL',pose.calfL||0);
  applyPoseJoint(player,'calf_r','kneeR',pose.calfR||0);
}
function applyShotGatherPose(player,progress) {
  const form=player.shotForm||getPlayerShotForm(player.data.name,player.data.position,player.data.stats);
  applyPlayerPose(player,evaluateShotGatherPose(form,progress));
}
function applyIndividualShotPose(player,progress,form,type='jump') {
  applyPlayerPose(player,evaluateFinishPose(type,form,progress));
}
function applyBallHandlingPose(player,time,moving,special=false) {
  const side=player.dribbleHand>0?1:-1;
  const phase=getDribbleCyclePhase(time,player.isSprinting);
  const pose=evaluateDribblePose(phase,side,moving,false);
  if(special){
    // Keep the upper-body move while limiting hip swing and bending the knees naturally backward.
    applyPoseJoint(player,'pelvis',null,pose.pelvis);
    applyPoseJoint(player,'thigh_l','legL',clamp(pose.thighL*.78,-24,24));
    applyPoseJoint(player,'thigh_r','legR',clamp(pose.thighR*.78,-24,24));
    applyPoseJoint(player,'calf_l','kneeL',-clamp(Math.abs(pose.calfL)*.72,0,22));
    applyPoseJoint(player,'calf_r','kneeR',-clamp(Math.abs(pose.calfR)*.72,0,22));
    return;
  }
  applyPlayerPose(player,pose);
}


function applyPlayerRunStyle(player,time,isBallHandler=false) {
  const profile=player.motionProfile;
  if(!profile)return;
  const speed=Math.hypot(player.vx||0,player.vz||0);
  const intensity=clamp(.78+speed/(PLAYER_SPRINT_SPEED*2.4),.78,1.18);
  const pose=evaluateRunPose(profile,time*profile.cadence,player.isSprinting);
  const stride=.78*intensity,arms=1.22*intensity;
  const hipL=clamp(pose.thighL*stride,-32,32);
  const hipR=clamp(pose.thighR*stride,-32,32);
  const kneeL=clamp(Math.abs(pose.calfL)*stride*.48,0,22);
  const kneeR=clamp(Math.abs(pose.calfR)*stride*.48,0,22);
  const setRigBone=(name,x=0,y=0,z=0)=>{
    const bone=player.dribbleBones?.[name];
    const rest=player.dribbleRest?.[name];
    if(!bone||!rest)return;
    runPoseEuler.set(THREE.MathUtils.degToRad(x),THREE.MathUtils.degToRad(y),THREE.MathUtils.degToRad(z),'XYZ');
    runPoseDelta.setFromEuler(runPoseEuler);
    bone.quaternion.copy(rest).multiply(runPoseDelta);
  };
  if(player.isRigged){
    setRigBone('thigh_l',hipL);
    setRigBone('thigh_r',hipR);
    setRigBone('calf_l',-kneeL);
    setRigBone('calf_r',-kneeR);
    setRigBone('foot_l',kneeL*.34);
    setRigBone('foot_r',kneeR*.34);
    if(!isBallHandler){
      setRigBone('upperarm_l',pose.upperarmL*arms,0,-profile.armSwing*.1);
      setRigBone('upperarm_r',pose.upperarmR*arms,0,profile.armSwing*.1);
      setRigBone('lowerarm_l',pose.upperarmL*-.18*arms);
      setRigBone('lowerarm_r',pose.upperarmR*-.18*arms);
      setRigBone('spine_02',pose.spineX*1.12,0,pose.spineZ*1.16);
      setRigBone('spine_03',pose.spineX*.3,0,pose.spineZ*.58);
      setRigBone('pelvis',0,0,pose.pelvisZ*1.15);
    }
    return;
  }
  const rad=THREE.MathUtils.degToRad;
  if(player.legL)player.legL.rotation.x=rad(hipL);
  if(player.legR)player.legR.rotation.x=rad(hipR);
  if(player.kneeL)player.kneeL.rotation.x=rad(-kneeL);
  if(player.kneeR)player.kneeR.rotation.x=rad(-kneeR);
  if(!isBallHandler){
    if(player.armL)player.armL.rotation.x=rad(pose.upperarmL*arms);
    if(player.armR)player.armR.rotation.x=rad(pose.upperarmR*arms);
    if(player.torso){player.torso.rotation.x=rad(pose.spineX);player.torso.rotation.z=rad(pose.spineZ);}
  }
}

function animatePlayer(player,dt,time) {
  const moving=Math.hypot(player.moveX,player.moveZ)>.04;
  const onOffense=game.started&&selectedMode==='3v3'&&game.ballState==='held'&&
    ((player.isUser&&game.carrier==='user')||(!player.isUser&&game.carrier==='cpu'));
  const atScreenSpot=onOffense&&player.offBallRole==='screen'&&
    Math.hypot((player.offBallTargetX??player.x)-player.x,(player.offBallTargetZ??player.z)-player.z)<.42;
  let desired=player.actionTime>0?player.action:(moving?'run':atScreenSpot?'screen':'idle');
  if(desired==='jump')desired='shoot';
  if(desired==='dribble'){
    const move=player.skillName;
    desired=['cross','legs','behind','spin','inout','reverse'].includes(move)?move:'dribble';
  }
  const specialMoves=['cross','legs','behind','spin','inout','reverse'];
  const isSpecialDribble=specialMoves.includes(desired);
  const clipLibrary=player.animations||PROCEDURAL_PLAYER_ANIMATIONS;
  if(!clipLibrary[desired])desired=moving?'run':'idle';
  const transitionTime=isSpecialDribble?.09:['shoot','layup','dunk'].includes(desired)?.13:.18;
  if(desired!==player.currentAnimation){
    const next=player.mixer.clipAction(clipLibrary[desired]);
    next.reset();
    if(['idle','run','dribble','screen'].includes(desired))next.setLoop(THREE.LoopRepeat,Infinity);
    else{next.setLoop(THREE.LoopOnce,1);next.clampWhenFinished=true;}
    // Signature moves need a short blend so their planted footwork is not washed out.
    next.fadeIn(transitionTime).play();
    if(player.currentAnimationAction)player.currentAnimationAction.fadeOut(transitionTime);
    player.currentAnimationAction=next;
    player.currentAnimation=desired;
  }
  if(player.actionTime>0)player.actionTime=Math.max(0,player.actionTime-dt);
  else if(player.action!=='idle')player.action='idle';
  if(player.currentAnimationAction&&isSpecialDribble){
    const move=player.dribbleMove||player.aiBurst;
    const clipDuration=clipLibrary[desired]?.duration||move?.duration||1;
    if(move?.duration>0)player.currentAnimationAction.timeScale=clipDuration/move.duration;
  }
  if(player.currentAnimationAction&&desired==='run'){
    const cadence=player.motionProfile?.cadence||11.2;
    const speed=Math.hypot(player.vx||0,player.vz||0);
    const targetRate=(.72+clamp(speed/(PLAYER_SPRINT_SPEED*.82),0,1)*.66)*(cadence/11.2);
    player.runAnimationRate=lerp(player.runAnimationRate||.9,targetRate,1-Math.exp(-dt*9));
    player.currentAnimationAction.timeScale=player.runAnimationRate;
  }
  player.mixer.update(dt);
  const isBallHandler=game.started&&game.ballState==='held'&&(
    (game.carrier==='user'&&player===user)||(game.carrier==='cpu'&&player===cpu)
  );
  if(moving&&desired==='run')applyPlayerRunStyle(player,time,isBallHandler);
  // Do not layer the generic dribble pose over a signature clip: it erases the move's
  // crossover, spin, behind-the-back and planted-leg animation every rendered frame.
  if(isBallHandler&&['run','idle','drive'].includes(desired))applyBallHandlingPose(player,time,moving);
  if(desired==='block')applyPlayerPose(player,DEFENSIVE_BLOCK_POSE);
  if(player===user&&game.charging)applyShotGatherPose(player,game.chargeValue);
  else if(player.shotPose){
    player.shotPose.elapsed=Math.min(player.shotPose.duration,player.shotPose.elapsed+dt);
    applyIndividualShotPose(player,player.shotPose.elapsed/player.shotPose.duration,player.shotPose.form,player.shotPose.type);
    if(player.shotPose.elapsed>=player.shotPose.duration)player.shotPose=null;
  }
  if(Number.isFinite(player.targetYaw)){
    const yawDelta=Math.atan2(Math.sin(player.targetYaw-player.group.rotation.y),Math.cos(player.targetYaw-player.group.rotation.y));
    const turnRate=isSpecialDribble?15.2:(moving?10.8:7.4);
  const turnBlend=1-Math.exp(-dt*turnRate);
    player.group.rotation.y+=yawDelta*turnBlend;
  }
  // A subtle whole-body lean makes acceleration and direction changes readable.
  const facing=player.group.rotation.y;
  const forwardSpeed=player.vx*(-Math.sin(facing))+player.vz*(-Math.cos(facing));
  const lateralSpeed=player.vx*Math.cos(facing)+player.vz*(-Math.sin(facing));
  const leanBlend=1-Math.exp(-dt*8.5);
  const targetLeanX=clamp(forwardSpeed*.017,-.14,.14);
  const targetLeanZ=clamp(-lateralSpeed*.021,-.15,.15);
  player.group.rotation.x=lerp(player.group.rotation.x||0,targetLeanX,leanBlend);
  player.group.rotation.z=lerp(player.group.rotation.z||0,targetLeanZ,leanBlend);
  const jump=advanceJumpMotion(player.jumpHeight||0,player.vy||0,dt,16.5);
  player.jumpHeight=jump.height;
  player.vy=jump.velocity;
  player.onGround=jump.onGround;
  const gaitRate=player.motionProfile?.cadence||11.2;
  const gaitBob=player.onGround&&moving?Math.abs(Math.sin(time*gaitRate))*(player.motionProfile?.bounce||.03)*(player.isSprinting?1.52:1.28):0;
  player.group.position.y=player.jumpHeight+gaitBob;
  if(player.shadow){
    player.shadow.position.set(player.x,.025,player.z);
    const lift=clamp(player.jumpHeight/1.7,0,1);
    player.shadow.material.opacity=.28*(1-lift*.66);
    player.shadow.scale.set(1.18+lift*.32,.78+lift*.22,1);
  }
  if(player.skillTimer>0)player.skillTimer=Math.max(0,player.skillTimer-dt);
  if(player.signatureCooldown>0)player.signatureCooldown=Math.max(0,player.signatureCooldown-dt);
  if(player.signatureCooldown<=0)player.signatureReady=true;
}
function finishMissedShot(){
  if(selectedMode==='3v3'){
    if(game.ballState==='flight'){
      game.ballState='loose';
      if(ball.position.y>BALL_RADIUS)game.ballVelocity.y=Math.min(game.ballVelocity.y,-1.4);
    }
    return beginReboundPlay('missed');
  }
  const nextTeam=game.carrier==='user'?'cpu':'user';
  resetForCheck(nextTeam);
  showToast('MISSED SHOT · CHECK BALL',nextTeam==='user'?'#ffbd76':'#a9c8ff');
  setStatus('MISSED SHOT · CHECK BALL',nextTeam==='user'?'YOUR POSSESSION · PRESS E':'OPPONENT POSSESSION');
  return true;
}
function stepBallPhysics(dt) {
  const previousState=game.ballState;
  const boardDirection=syncHoopTarget(game.carrier);
  ballPhysicsOptions.courtHalfLength=selectedMode==='3v3'?14.15:BALL_PHYSICS.courtHalfLength;
  ballPhysicsOptions.boardDirection=boardDirection;
  ballPhysicsOptions.boardFrontZ=selectedMode==='3v3'?hoopTarget.z+boardDirection*.225:BALL_PHYSICS.boardFrontZ;
  const result=simulateBallPhysicsFrame({
    position:ball.position,
    velocity:game.ballVelocity,
    angularVelocity:game.ballAngularVelocity,
    state:game.ballState,
    goalCrossed:game.goalCrossed,
    floorBounces:game.floorBounces,
    rim:hoopTarget
  },Math.min(dt,.05),ballPhysicsOptions);
  const missedShot=previousState==='flight'&&result.state==='loose';
  ball.position.set(result.position.x,result.position.y,result.position.z);
  game.ballVelocity.set(result.velocity.x,result.velocity.y,result.velocity.z);
  game.ballAngularVelocity.set(result.angularVelocity.x,result.angularVelocity.y,result.angularVelocity.z);
  game.ballState=result.state;
  game.goalCrossed=result.goalCrossed;
  game.floorBounces=result.floorBounces;
  ball.rotation.x+=game.ballAngularVelocity.x*dt;
  ball.rotation.y+=game.ballAngularVelocity.y*dt;
  ball.rotation.z+=game.ballAngularVelocity.z*dt;
  if(result.events.outOfBounds){
    const restartTeam=getOutOfBoundsRestartTeam(game.lastTouchTeam);
    resetForCheck(restartTeam,selectedMode==='3v3'?'inbound':'center');
    showToast('OUT OF BOUNDS · '+(restartTeam==='user'?'YOUR BALL':'CPU BALL'),restartTeam==='user'?'#ffbd76':'#a9c8ff');
    setStatus('OUT OF BOUNDS · CHECK',restartTeam==='user'?'YOUR BALL · PRESS E TO CHECK':'DEFEND THE CHECK');
    return true;
  }
  if(result.events.scored){
    scored(game.carrier==='user'?'user':'cpu',game.shotPoints||1);
    return true;
  }
  if(missedShot)return finishMissedShot();
  return false;
}
function updateShot(dt) {
  if(game.ballState==='pass'){applyPassFlight(dt);return;}
  if(game.ballState==='flight'||game.ballState==='loose'){
    if(stepBallPhysics(dt))return;
    // Safety net for a shot that never triggers a score, floor, or boundary event.
    if(game.ballState==='flight'&&game.clock-game.releaseAt>2.75){
      finishMissedShot();
      return;
    }
    if(game.ballState==='loose'&&game.reboundPending)attemptReboundCollection(dt);
  }else if(game.ballState==='held'&&game.carrier){
    const player=game.carrier==='user'?user:cpu;
    if(player){
      const p=ballAtHand(player,game.clock);
      ball.position.copy(p);
      ball.rotation.set(game.clock*8.5,game.clock*3.2,game.clock*6.5);
    }
  }
}
function updateMovement(dt) {
  if(!game.started||game.paused||game.finished||!user)return;
  const input=resolvePlayerMovementInput(keys,mobileMove);
  // A directional press confirms the user's check-ball and immediately moves.
  if(game.pendingCheck){
    if(game.carrier==='user'&&game.ballState==='held'&&input.magnitude>.04)checkBall();
    else return;
  }
  const active=game.carrier==='user'&&game.ballState==='held';
  if(active&&user.dribbleMove){
    const move=user.dribbleMove;
    move.elapsed=Math.min(move.duration,move.elapsed+dt);
    const t=clamp(move.elapsed/move.duration,0,1);
    const eased=1-(1-t)*(1-t);
    if(t>=.5&&!move.handSwapped){
      user.dribbleHand=-(move.startHand||user.dribbleHand||1);
      move.handSwapped=true;
    }
    const arc=evaluateMovementArc(move.startX,move.startZ,move.dx,move.dz,
      move.startVX||0,move.startVZ||0,t,move.duration);
    setPlayerPosition(user,arc.x,arc.z);
    user.vx=arc.vx;user.vz=arc.vz;
    user.moveX=clamp(user.vx/PLAYER_SPRINT_SPEED,-1,1);
    user.moveZ=clamp(user.vz/PLAYER_SPRINT_SPEED,-1,1);
    user.targetYaw=move.startYaw+move.yawDelta*eased;
    user.isSprinting=false;
    if(t>=1)user.dribbleMove=null;
    return;
  }
  let dx=0,dz=0;
  if(active){dx=input.x;dz=input.z;}
  else if(game.defensiveAssist&&game.carrier==='cpu'&&game.ballState==='held'){
    const targetX=cpu.x*.22,targetZ=cpu.z+1.05;
    const autoX=targetX-user.x,autoZ=targetZ-user.z,autoD=Math.hypot(autoX,autoZ)||1;
    dx=autoX/autoD+input.x*.5;dz=autoZ/autoD+input.z*.5;
    faceToward(user,cpu.x,cpu.z);
  }else if(game.carrier==='cpu'&&game.ballState==='held'){dx=input.x;dz=input.z;}
  else if(game.ballState==='flight'||game.ballState==='pass'||game.ballState==='loose'){
    dx=input.x;dz=input.z;
  }
  const d=Math.hypot(dx,dz);
  if(d>1){dx/=d;dz/=d;}
  const sprint=(keys.has(keyBindings.sprint)||sprintHeld)&&d>.04&&user.stamina>0;
  user.isSprinting=sprint;
  const endurance=user.data.stats.stamina??80;
  const stamina=advancePlayerStamina(user.stamina,endurance,dt,sprint);
  user.stamina=stamina.stamina;
  const speed=user.data.stats.speed/100*(sprint?PLAYER_SPRINT_SPEED:PLAYER_MOVE_SPEED);
  const tired=stamina.speedScale;
  let targetVX=d>.04?dx*speed*tired:0,targetVZ=d>.04?dz*speed*tired:0;
  const driveActive=user.driveTimer>0;
  if(driveActive){
    const driveDuration=Math.max(.01,user.driveDuration||.32);
    const burst=clamp(user.driveTimer/driveDuration,0,1);
    const burstSpeed=DRIVE_BURST_SPEED*clamp(user.driveSpeedScale||1,.9,1.12)*tired;
    targetVX=lerp(targetVX,(user.driveDirectionX||0)*burstSpeed,burst);
    targetVZ=lerp(targetVZ,(user.driveDirectionZ||0)*burstSpeed,burst);
    user.driveTimer=Math.max(0,user.driveTimer-dt);
    if(user.driveTimer<=0){
      user.driveSpeedScale=1;
      user.driveDuration=.32;
    }
  }
  const agilityScale=getPlayerAgilityScale(user);
  const velocity=advanceMovementVelocity(user.vx||0,user.vz||0,targetVX,targetVZ,dt,
    (driveActive?29:22)*agilityScale,30*agilityScale);
  user.vx=velocity.x;user.vz=velocity.z;
  const currentSpeed=Math.hypot(user.vx,user.vz);
  if(currentSpeed>.015)setPlayerPosition(user,user.x+user.vx*dt,user.z+user.vz*dt);
  const animationSpeed=sprint?PLAYER_SPRINT_SPEED:PLAYER_MOVE_SPEED;
  user.moveX=clamp(user.vx/animationSpeed,-1,1);
  user.moveZ=clamp(user.vz/animationSpeed,-1,1);
  user.isSprinting=sprint||currentSpeed>4.45;
  if(currentSpeed>.2&&active)faceToward(user,user.x+user.vx,user.z+user.vz);
  else if(currentSpeed>.2&&(game.ballState==='flight'||game.ballState==='loose'))faceToward(user,ball.position.x,ball.position.z);
  if(game.ballState==='loose'&&game.reboundPending)jumpForRebound(user);
}
const keys=new Set();
const mobileMove={x:0,y:0};
const movementKeyAliases={w:'KeyW',a:'KeyA',s:'KeyS',d:'KeyD'};
function trackMovementKey(event,pressed){
  const code=['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(event.code)
    ?event.code:movementKeyAliases[String(event.key||'').toLowerCase()];
  if(!code)return;
  if(pressed)keys.add(code);else keys.delete(code);
}
// Capture before focused controls can consume keyboard events.
window.addEventListener('keydown',(event)=>trackMovementKey(event,true),true);
window.addEventListener('keyup',(event)=>trackMovementKey(event,false),true);
let sprintHeld=false;

const defaultBindings={...DEFAULT_KEY_BINDINGS};
const bindingStorageKey='courtside-1v1-keybinds-v1';
let keyBindings=normalizeKeyBindings();
let activeBinding=null;
let pendingDribble=null;
let settingsReturnPaused=false;
try{
  const saved=JSON.parse(localStorage.getItem(bindingStorageKey)||'null');
  keyBindings=normalizeKeyBindings(saved);
}catch{
  keyBindings=normalizeKeyBindings();
}
const keyDisplay=(code)=>{
  const labels={Space:'스페이스',Escape:'ESC',ShiftLeft:'왼쪽 SHIFT',ShiftRight:'오른쪽 SHIFT',ControlLeft:'CTRL',ControlRight:'오른쪽 CTRL',ArrowLeft:'←',ArrowRight:'→',ArrowUp:'↑',ArrowDown:'↓',Enter:'ENTER',Tab:'TAB'};
  return labels[code]||code.replace(/^Key/,'').replace(/^Digit/,'');
};
function saveBindings(){
  keyBindings=normalizeKeyBindings(keyBindings);
  try{localStorage.setItem(bindingStorageKey,JSON.stringify(keyBindings));}catch{}
  updateBindingUI();
}
function updateBindingUI(){
  document.querySelectorAll('.bind-button').forEach((button)=>{
    const binding=button.dataset.bind;
    button.textContent=keyDisplay(keyBindings[binding]);
    button.classList.toggle('waiting',activeBinding===binding);
  });
  const actionLabels={shoot:'shoot',drive:'drive',steal:'steal',block:'block',signature:'signature',pass:'pass'};
  Object.entries(actionLabels).forEach(([binding,actionName])=>{
    const label=document.querySelector('[data-action="'+actionName+'"] .action-key');
    if(label)label.textContent=keyDisplay(keyBindings[binding]);
  });
  document.querySelectorAll('.sprint-action .action-key').forEach(label=>label.textContent=keyDisplay(keyBindings.sprint));
  const prompt=$('binding-prompt');
  if(prompt)prompt.textContent=activeBinding?'키를 눌러 '+activeBinding.toUpperCase()+' 조작을 지정하세요 · ESC 취소':'변경할 키를 누르면 바로 저장됩니다.';
}
function openSettings(){
  settingsReturnPaused=game.paused;
  if(game.started&&!game.finished)game.paused=true;
  $('settings-screen').classList.remove('hidden');
  updateBindingUI();
}
function closeSettings(){
  $('settings-screen').classList.add('hidden');
  activeBinding=null;
  updateBindingUI();
  if(game.started&&!game.finished&&!settingsReturnPaused)game.paused=false;
}
$('settings-btn').addEventListener('click',openSettings);
$('prestart-settings-btn').addEventListener('click',openSettings);
$('close-settings').addEventListener('click',closeSettings);
$('reset-bindings').addEventListener('click',()=>{
  keyBindings={...defaultBindings};activeBinding=null;saveBindings();showToast('DEFAULT KEYS RESTORED','#ffbd76');
});
document.querySelectorAll('.bind-button').forEach((button)=>{
  button.addEventListener('click',()=>{
    activeBinding=button.dataset.bind;
    updateBindingUI();
  });
});
updateBindingUI();

function runSingleDribble(direction){
  if(direction==='left')performDribble('cross',-1);
  else if(direction==='right')performDribble('cross',1);
  else if(direction==='up')performDribble('legs');
  else if(direction==='down')performDribble('behind');
}
function flushPendingDribble(){pendingDribble=null;}
function handleShiftDirection(code){
  const direction=code==='ArrowLeft'?'left':code==='ArrowRight'?'right':code==='ArrowUp'?'up':'down';
  pendingDribble=null;
  runSingleDribble(direction);
}
function updateCamera(dt) {
  if(!user)return;
  const ballInAir=game.started&&game.ballState==='flight';
  const ballInPass=game.started&&game.ballState==='pass';
  const ballInView=ballInAir||ballInPass;
  const wideMode=selectedMode==='3v3';

  // 3v3 uses a calm broadcast-style frame. Keep the camera on one fixed side of
  // the court: never orbit around a player's facing direction when possession
  // changes. Frame the current handler and lightly bias toward the live ball.
  if(wideMode){
    const handler=game.carrier==='cpu'&&cpu?cpu:user;
    const targets=getStableThreeVThreeCameraTargets({
      focusX:handler?.x??0,
      focusZ:handler?.z??0,
      ballX:ball.position.x,
      ballZ:ball.position.z,
      ballInView,
      aspect:camera.aspect
    });
    const blend=1-Math.exp(-Math.min(dt,.05)*targets.smoothing);
    camera.position.x=lerp(camera.position.x,targets.positionX,blend);
    camera.position.y=lerp(camera.position.y,targets.positionY,blend);
    camera.position.z=lerp(camera.position.z,targets.positionZ,blend);
    game.cameraAimX=dampCameraValue(game.cameraAimX,targets.lookX,dt,targets.smoothing);
    game.cameraAimZ=dampCameraValue(game.cameraAimZ,targets.lookZ,dt,targets.smoothing);
    camera.fov=dampCameraValue(camera.fov,targets.fov,dt,2.0);
    camera.updateProjectionMatrix();
    game.cameraZoom=dampCameraValue(game.cameraZoom,0,dt,2.0);
    const shake=game.cameraShake*targets.shakeScale;
    game.cameraShake=dampCameraValue(game.cameraShake,0,dt,7.0);
    camera.position.x+=Math.sin(game.elapsed*12)*shake;
    camera.position.y+=Math.cos(game.elapsed*10)*shake*.35;
    camera.lookAt(game.cameraAimX,targets.lookY,game.cameraAimZ);
    return;
  }

  const closeFinish=game.started&&(
    (['dunk','layup','shoot','jump'].includes(user.action)&&user.actionTime>.18)||
    (['dunk','layup','shoot'].includes(cpu.action)&&cpu.actionTime>.18)
  );
  const activeDribble=game.started&&user.dribbleMove&&user.dribbleMove.elapsed<user.dribbleMove.duration*.72;
  const activeDrive=game.started&&user.action==='drive'&&user.actionTime>.08;
  const cameraX=user.x*.22+(activeDribble?(user.vx||0)*.035:0)+(ballInAir?(ball.position.x-user.x)*.42:ballInPass?(ball.position.x-user.x)*.5:0);
  const zoomTarget=ballInAir?1.12:closeFinish?1.28:activeDribble?.42:activeDrive?.58:ballInPass?.16:0;
  const shotPunch=ballInAir?1.06:closeFinish?0.5:game.charging?0.22:activeDribble?.19:activeDrive?.22:ballInPass?.08:0;
  game.cameraZoom=lerp(game.cameraZoom,zoomTarget+shotPunch,1-Math.exp(-dt*6.4));
  const cameraDistance=(closeFinish?11.15:ballInAir?12.05:activeDribble?11.55:activeDrive?11.65:ballInPass?12.35:12.15)-1.05-game.cameraZoom*1.02;
  const cameraY=(closeFinish?6.0:ballInAir?6.35:activeDribble?5.48:activeDrive?5.58:ballInPass?6.2:5.55)-.22-game.cameraZoom*.3;
  const targetFov=ballInAir?34.5:closeFinish?36:activeDribble?36.8:activeDrive?37.2:ballInPass?40:39;
  const nextFov=lerp(camera.fov,targetFov,1-Math.exp(-dt*4.6));
  if(Math.abs(nextFov-camera.fov)>.015){camera.fov=nextFov;camera.updateProjectionMatrix();}
  const cameraBlend=1-Math.exp(-dt*4.8);
  camera.position.x=lerp(camera.position.x,cameraX,cameraBlend);
  camera.position.z=lerp(camera.position.z,cameraDistance,cameraBlend);
  camera.position.y=lerp(camera.position.y,cameraY,cameraBlend);
  const lookX=ballInAir||ballInPass?lerp(user.x*.15,ball.position.x,ballInAir?.4:.34):activeDribble||activeDrive?user.x*.24:user.x*.15;
  const lookY=ballInAir||ballInPass?lerp(1.28,ball.position.y,ballInAir?.34:.24):activeDribble||activeDrive?1.36:1.28;
  const lookZ=ballInView?lerp(-2.05,ball.position.z,ballInAir?.38:.32):-2.05;
  const shake=game.cameraShake;
  game.cameraShake=lerp(game.cameraShake,0,1-Math.exp(-dt*8.5));
  camera.position.x+=Math.sin(game.elapsed*48)*shake;
  camera.position.y+=Math.cos(game.elapsed*39)*shake*.45;
  camera.lookAt(lerp(0,lookX,.6),lookY,lookZ);
}
function clearGameplayInput(){
  keys.clear();
  sprintHeld=false;
  mobileMove.x=0;mobileMove.y=0;
  const knob=$('stick-knob');
  if(knob)knob.style.transform='translate(0,0)';
  document.querySelectorAll('[data-sprint]').forEach(button=>button.classList.remove('is-running'));
}
const frameStageFailures=new Map();
let lastFrameRecoveryToastAt=0;
function runFrameStage(name,task) {
  try{
    task();
    frameStageFailures.delete(name);
    return true;
  }catch(error){
    const failures=(frameStageFailures.get(name)||0)+1;
    frameStageFailures.set(name,failures);
    if(failures===1||failures%120===0){
      console.error('[COURTSIDE] Frame recovered after gameplay error; continuing match:',name,error);
    }
    const now=performance.now();
    if(game.started&&!game.finished&&now-lastFrameRecoveryToastAt>3500){
      lastFrameRecoveryToastAt=now;
      try{showToast('일부 동작을 복구하며 경기를 계속합니다.','#ffd27e');}catch{}
    }
    return false;
  }
}
let scoreboardRefreshElapsed=0;
const SCOREBOARD_REFRESH_INTERVAL=.08;
function updateFrame(now) {
  // Keep scheduling even when an individual simulation or visual stage fails.
  requestAnimationFrame(updateFrame);
  const frameNow=Number.isFinite(now)?now:performance.now();
  const rawDt=(frameNow-lastFrame)/1000;
  const dt=clamp(Number.isFinite(rawDt)?rawDt:0,0,.035);
  lastFrame=frameNow;
  try{
    if(game.started&&!game.paused&&!game.finished){
      runFrameStage('game-clock',()=>{
        game.clock+=dt;game.elapsed+=dt;
        if(!game.pendingCheck){
          game.shotClock-=dt;
          if(game.shotClock<=0){
            game.shotClock=0;
            showToast('SHOT CLOCK VIOLATION','#ff8b64');
            scored(game.carrier==='user'?'cpu':'user',0);
          }
        }
      });
      runFrameStage('user-movement',()=>updateMovement(dt));
      runFrameStage('cpu-ai',()=>cpuThink(dt));
      runFrameStage('team-ai',()=>updateTeamAI(dt));
      runFrameStage('player-spacing',resolvePlayerSpacing);
      if(game.charging){
        runFrameStage('shot-meter',()=>{
          const chargeDuration=game.chargeDuration||getShotChargeDuration(user.data);
          game.chargeValue=clamp((performance.now()/1000-game.chargeStart)/chargeDuration,0,1);
          $('meter-fill').style.width=(game.chargeValue*100)+'%';
          syncHoopTarget('user');
          const inPaintShot=isInPaintArea(user.x,user.z,hoopTarget);
          $('shot-meter').classList.toggle('paint-shot',inPaintShot);
          $('meter-grade').textContent=isGoodShotTiming(game.chargeValue,inPaintShot)
            ?'최적 타이밍':inPaintShot?'페인트존 · 타이밍 조절':'누르고 있기';
        });
      }
      for(const player of matchPlayers){
        runFrameStage('animation:'+player.data.id,()=>animatePlayer(player,dt,game.clock));
      }
      runFrameStage('ball-and-score-physics',()=>updateShot(dt));
      runFrameStage('toast-timer',()=>{
        if(game.toastTimer>0){game.toastTimer-=dt;if(game.toastTimer<=0)$('toast').classList.add('hidden');}
      });
      scoreboardRefreshElapsed+=dt;
      if(scoreboardRefreshElapsed>=SCOREBOARD_REFRESH_INTERVAL){
        scoreboardRefreshElapsed%=SCOREBOARD_REFRESH_INTERVAL;
        runFrameStage('scoreboard',updateScoreboard);
      }
    }
    if(user&&cpu)runFrameStage('camera',()=>updateCamera(dt));
    runFrameStage('court-effects',()=>updateCourtEffects(dt));
    runFrameStage('ball-trail',()=>updateBallTrail(dt));
    runFrameStage('score-particles',()=>updateScoreParticles(dt));
    runFrameStage('action-burst',()=>updateActionBurst(dt));
    const postProcessed=runFrameStage('post-processing',()=>composer.render());
    if(!postProcessed)runFrameStage('fallback-render',()=>renderer.render(scene,camera));
  }catch(error){
    // Last-resort recovery: keep the render loop alive and never force a pause.
    console.error('[COURTSIDE] Frame recovered after gameplay error; continuing match:',error);
    try{renderer.render(scene,camera);}catch(renderError){
      console.error('[COURTSIDE] Fallback render failed:',renderError);
    }
  }
}
function pauseGame() {
  if(!game.started||game.finished)return;
  const nextPaused=!game.paused;
  if(nextPaused===game.paused)return;
  game.paused=nextPaused;
  clearGameplayInput();
  if(game.paused){
    // Never leave a frozen charge meter or held movement state behind the pause overlay.
    game.charging=false;
    game.chargeValue=0;
    $('shot-meter').classList.add('hidden');
  }
  $('pause-screen').classList.toggle('hidden',!game.paused);
  $('resume-btn').classList.remove('hidden');
}
$('enter-game-btn').addEventListener('click',()=>{
  $('splash-screen').classList.add('hidden');
  $('start-screen').classList.remove('hidden');
});
$('start-btn').addEventListener('click',startGame);
$('pause-btn').addEventListener('click',()=>{pauseGame();$('pause-btn').blur();});
$('menu-btn').addEventListener('click',()=>{
  game.paused=true;
  $('pause-screen').classList.add('hidden');
  $('splash-screen').classList.add('hidden');
  $('start-screen').classList.remove('hidden');
});
$('resume-btn').addEventListener('click',()=>{
  clearGameplayInput();
  game.paused=false;
  $('pause-screen').classList.add('hidden');
  $('resume-btn').blur();
});
$('restart-btn').addEventListener('click',()=>{
  clearGameplayInput();
  game.paused=false;
  game.charging=false;
  game.chargeValue=0;
  $('shot-meter').classList.add('hidden');
  $('pause-screen').classList.add('hidden');
  startGame();
});
function action(name,phase='tap') {
  if(name==='shoot'){if(phase==='down')beginCharge();else if(phase==='up')releaseShot();return;}
  if(game.pendingCheck&&game.carrier==='user'&&['drive','cross','legs','behind','spin','inout','reverse','signature','pass'].includes(name))checkBall();
  if(name==='drive'){if(game.pendingCheck)checkBall();else startDrive();}
  if(name==='cross')performDribble('cross');
  if(name==='legs')performDribble('legs');
  if(name==='behind')performDribble('behind');
  if(name==='spin')performDribble('spin');
  if(name==='inout')performDribble('inout');
  if(name==='reverse')performDribble('reverse');
  if(name==='steal')trySteal();
  if(name==='block')tryBlock();
  if(name==='assist'){game.defensiveAssist=!game.defensiveAssist;showToast('DEFENSE ASSIST '+(game.defensiveAssist?'ON':'OFF'));}
  if(name==='signature')triggerSignature();
  if(name==='pass')passBall();
  if(name==='check')checkBall();
}
function blurFocusedControl(){
  const active=document.activeElement;
  if(active&&active!==document.body&&active!==document.documentElement&&typeof active.blur==='function')active.blur();
}
document.querySelectorAll('[data-action]').forEach((btn)=>{
  const name=btn.dataset.action;
  if(name==='shoot'){
    btn.addEventListener('pointerdown',(e)=>{
      e.preventDefault();
      // Prevent a previously focused pause/menu button from keeping keyboard activation.
      blurFocusedControl();
      if(btn.setPointerCapture&&e.pointerId!==undefined)btn.setPointerCapture(e.pointerId);
      action(name,'down');
    });
    btn.addEventListener('pointerup',()=>{
      action(name,'up');
      btn.blur();
    });
    ['pointercancel','lostpointercapture'].forEach(ev=>btn.addEventListener(ev,()=>{
      cancelShotCharge();
      btn.blur();
    }));
  }else btn.addEventListener('click',()=>{
    action(name);
    btn.blur();
  });
});
document.querySelectorAll('[data-sprint]').forEach((button)=>{
  const start=(event)=>{
    event.preventDefault();
    blurFocusedControl();
    sprintHeld=true;
    button.classList.add('is-running');
    if(button.setPointerCapture&&event.pointerId!==undefined)button.setPointerCapture(event.pointerId);
  };
  const stop=()=>{
    sprintHeld=false;
    button.classList.remove('is-running');
  };
  button.addEventListener('pointerdown',start);
  button.addEventListener('pointerup',stop);
  button.addEventListener('pointercancel',stop);
  button.addEventListener('lostpointercapture',stop);
});
window.addEventListener('keydown',(e)=>{
  if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();
  if(e.repeat)return;

  if(activeBinding){
    if(e.code==='Escape'){
      activeBinding=null;updateBindingUI();return;
    }
    if(e.code.startsWith('Arrow')||e.code.startsWith('Shift'))return;
    const conflict=Object.entries(keyBindings).find(([name,code])=>name!==activeBinding&&code===e.code);
    if(conflict){showToast('KEY ALREADY IN USE','#ef9c78');return;}
    keyBindings[activeBinding]=e.code;
    activeBinding=null;saveBindings();showToast('KEY BINDING SAVED','#7ee8bd');
    return;
  }

  const shiftHeld=e.shiftKey||keys.has('ShiftLeft')||keys.has('ShiftRight');
  if(e.code.startsWith('Arrow')&&shiftHeld){
    handleShiftDirection(e.code);return;
  }

  keys.add(e.code);
  if(e.code===keyBindings.shoot)beginCharge();
  if(e.code===keyBindings.drive)action('drive');
  if(e.code===keyBindings.steal)trySteal();
  if(e.code===keyBindings.block)tryBlock();
  if(e.code===keyBindings.assist)action('assist');
  if(e.code===keyBindings.signature)triggerSignature();
  if(e.code===keyBindings.pass)passBall();
  if(e.code==='KeyZ')performDribble('spin');
  if(e.code==='KeyX')performDribble('inout');
  if(e.code==='KeyC')performDribble('reverse');
  // Pause is deliberately fixed to L. Ignore obsolete/localStorage pause bindings.
  if(isPauseShortcut(e)){
    e.preventDefault();
    pauseGame();
    return;
  }
});
window.addEventListener('keyup',(e)=>{
  keys.delete(e.code);
  if(e.code===keyBindings.shoot)releaseShot();
  if((e.code==='ShiftLeft'||e.code==='ShiftRight')&&pendingDribble)flushPendingDribble();
});
window.addEventListener('blur',()=>{
  clearGameplayInput();
  document.querySelectorAll('[data-sprint]').forEach(button=>button.classList.remove('is-running'));
  // Losing window focus is not a deliberate shot release; cancel the charge safely.
  cancelShotCharge();
  if(pendingDribble)flushPendingDribble();
});
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){
    clearGameplayInput();
    cancelShotCharge();
  }
});

const mobileStick=$('mobile-stick');
const knob=$('stick-knob');
let stickPointer=null;
mobileStick.addEventListener('pointerdown',(e)=>{stickPointer=e.pointerId;mobileStick.setPointerCapture(e.pointerId);updateStick(e);});
mobileStick.addEventListener('pointermove',(e)=>{if(stickPointer===e.pointerId)updateStick(e);});
function updateStick(e){
  const r=mobileStick.getBoundingClientRect();const cx=r.left+r.width/2,cy=r.top+r.height/2;
  const dx=e.clientX-cx,dy=e.clientY-cy;const len=Math.hypot(dx,dy);const max=r.width*.34;
  const nx=len>max?dx/len*max:dx,ny=len>max?dy/len*max:dy;
  knob.style.transform='translate('+nx+'px,'+ny+'px)';
  mobileMove.x=nx/max;mobileMove.y=ny/max;
}
function endStick(e){if(stickPointer===e.pointerId){stickPointer=null;mobileMove.x=0;mobileMove.y=0;knob.style.transform='translate(0,0)';}}
mobileStick.addEventListener('pointerup',endStick);
mobileStick.addEventListener('pointercancel',endStick);

window.addEventListener('resize',()=>{
  camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
  renderer.setPixelRatio(renderPixelRatio());renderer.setSize(innerWidth,innerHeight);
  composer.setPixelRatio(renderPixelRatio());composer.setSize(innerWidth,innerHeight);
  renderer.shadowMap.enabled=innerWidth>=760;
  keyLight.castShadow=innerWidth>=760;
  bloomPass.enabled=innerWidth>=1000;
  bloomPass.strength=innerWidth<1000?.04:.10;
});

setStatus('CHOOSE YOUR PLAYER','SELECT YOUR PLAYER · TIP OFF');
updateScoreboard();

// Bootstrap the render + simulation loop once after scene and input setup.
let lastFrame=performance.now();
requestAnimationFrame(updateFrame);
