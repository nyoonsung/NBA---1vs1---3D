const TEAM_KITS = {
  gsw:{city:'GOLDEN STATE',name:'WARRIORS',abbr:'GSW',jerseyColor:0x1d428a,shortsColor:0x17366f,trimColor:0xffc72c,sockColor:0x1d428a,shoeColor:0xf0f2f5,shoeAccentColor:0x1d428a,soleColor:0xcbd2dc},
  okc:{city:'OKLAHOMA CITY',name:'THUNDER',abbr:'OKC',jerseyColor:0x007ac1,shortsColor:0x082b55,trimColor:0xef3b24,sockColor:0x082b55,shoeColor:0xf2f3f6,shoeAccentColor:0x007ac1,soleColor:0xcbd2dc},
  lal:{city:'LOS ANGELES',name:'LAKERS',abbr:'LAL',jerseyColor:0x552583,shortsColor:0x3a185f,trimColor:0xfdb927,sockColor:0x552583,shoeColor:0xf5f0e5,shoeAccentColor:0xfdb927,soleColor:0xcbd2dc},
  dal:{city:'DALLAS',name:'MAVERICKS',abbr:'DAL',jerseyColor:0x00538c,shortsColor:0x002b5e,trimColor:0xb8c4ca,sockColor:0x00538c,shoeColor:0xf0f2f5,shoeAccentColor:0x00538c,soleColor:0xcbd2dc},
  cle:{city:'CLEVELAND',name:'CAVALIERS',abbr:'CLE',jerseyColor:0x6f263d,shortsColor:0x4a1628,trimColor:0xffb81c,sockColor:0x6f263d,shoeColor:0xf3f0ea,shoeAccentColor:0x6f263d,soleColor:0xcbd2dc},
  lac:{city:'LOS ANGELES',name:'CLIPPERS',abbr:'LAC',jerseyColor:0x1d428a,shortsColor:0x102b5c,trimColor:0xc8102e,sockColor:0x1d428a,shoeColor:0xf1f3f6,shoeAccentColor:0xc8102e,soleColor:0xcbd2dc},
  chi:{city:'CHICAGO',name:'BULLS',abbr:'CHI',jerseyColor:0xce1141,shortsColor:0x171717,trimColor:0xffffff,sockColor:0xce1141,shoeColor:0x171717,shoeAccentColor:0xce1141,soleColor:0xcbd2dc},
  den:{city:'DENVER',name:'NUGGETS',abbr:'DEN',jerseyColor:0x0e2240,shortsColor:0x092044,trimColor:0xfec524,sockColor:0x0e2240,shoeColor:0xf0f2f5,shoeAccentColor:0x0e2240,soleColor:0xcbd2dc},
  mia:{city:'MIAMI',name:'HEAT',abbr:'MIA',jerseyColor:0x98002e,shortsColor:0x151515,trimColor:0xf9a01b,sockColor:0x98002e,shoeColor:0x181818,shoeAccentColor:0xf9a01b,soleColor:0xcbd2dc},
  sas:{city:'SAN ANTONIO',name:'SPURS',abbr:'SAS',jerseyColor:0x25282a,shortsColor:0x17191a,trimColor:0xc4ced4,sockColor:0x25282a,shoeColor:0xf0f2f5,shoeAccentColor:0x25282a,soleColor:0xcbd2dc},
  pho:{city:'PHOENIX',name:'SUNS',abbr:'PHX',jerseyColor:0x1d1160,shortsColor:0x171044,trimColor:0xe56020,sockColor:0x1d1160,shoeColor:0xf2f0eb,shoeAccentColor:0xe56020,soleColor:0xcbd2dc},
  min:{city:'MINNESOTA',name:'TIMBERWOLVES',abbr:'MIN',jerseyColor:0x0c2340,shortsColor:0x071a30,trimColor:0x78be20,sockColor:0x0c2340,shoeColor:0xf1f3f6,shoeAccentColor:0x236192,soleColor:0xcbd2dc},
  sac:{city:'SACRAMENTO',name:'KINGS',abbr:'SAC',jerseyColor:0x5a2d81,shortsColor:0x241c36,trimColor:0xc4ced4,sockColor:0x5a2d81,shoeColor:0xf2f3f5,shoeAccentColor:0x5a2d81,soleColor:0xcbd2dc},
  bos:{city:'BOSTON',name:'CELTICS',abbr:'BOS',jerseyColor:0x007a33,shortsColor:0x005927,trimColor:0xffffff,sockColor:0x007a33,shoeColor:0xf3f1eb,shoeAccentColor:0x007a33,soleColor:0xcbd2dc},
  phi:{city:'PHILADELPHIA',name:'76ERS',abbr:'PHI',jerseyColor:0x006bb6,shortsColor:0x09335e,trimColor:0xed174c,sockColor:0x006bb6,shoeColor:0xf3f4f6,shoeAccentColor:0xed174c,soleColor:0xcbd2dc},
  uta:{city:'UTAH',name:'JAZZ',abbr:'UTA',jerseyColor:0x002b5c,shortsColor:0x081e40,trimColor:0xf9a01b,sockColor:0x002b5c,shoeColor:0xf3f4f6,shoeAccentColor:0x00a6a6,soleColor:0xcbd2dc},
  hou:{city:'HOUSTON',name:'ROCKETS',abbr:'HOU',jerseyColor:0xce1141,shortsColor:0x171717,trimColor:0xffffff,sockColor:0xce1141,shoeColor:0xf1f2f4,shoeAccentColor:0xce1141,soleColor:0xcbd2dc},
  mem:{city:'MEMPHIS',name:'GRIZZLIES',abbr:'MEM',jerseyColor:0x5d76a9,shortsColor:0x24375c,trimColor:0xfdbb30,sockColor:0x5d76a9,shoeColor:0xf2f3f5,shoeAccentColor:0x5d76a9,soleColor:0xcbd2dc},
  nop:{city:'NEW ORLEANS',name:'PELICANS',abbr:'NOP',jerseyColor:0x0c2340,shortsColor:0x07192d,trimColor:0xb4975a,sockColor:0x0c2340,shoeColor:0xf2f3f4,shoeAccentColor:0xc8102e,soleColor:0xcbd2dc},
  det:{city:'DETROIT',name:'PISTONS',abbr:'DET',jerseyColor:0x1d42ba,shortsColor:0xc8102e,trimColor:0xffffff,sockColor:0x1d42ba,shoeColor:0xf2f3f5,shoeAccentColor:0xc8102e,soleColor:0xcbd2dc},
  cha:{city:'CHARLOTTE',name:'HORNETS',abbr:'CHA',jerseyColor:0x1d1160,shortsColor:0x102e54,trimColor:0x00a6a6,sockColor:0x1d1160,shoeColor:0xf3f4f6,shoeAccentColor:0x00a6a6,soleColor:0xcbd2dc},
  nyk:{city:'NEW YORK',name:'KNICKS',abbr:'NYK',jerseyColor:0x006bb6,shortsColor:0x123a70,trimColor:0xf58426,sockColor:0x006bb6,shoeColor:0xf2f3f4,shoeAccentColor:0xf58426,soleColor:0xcbd2dc},
  tor:{city:'TORONTO',name:'RAPTORS',abbr:'TOR',jerseyColor:0xce1141,shortsColor:0x171717,trimColor:0xffffff,sockColor:0xce1141,shoeColor:0xf3f3f3,shoeAccentColor:0xce1141,soleColor:0xcbd2dc},
  atl:{city:'ATLANTA',name:'HAWKS',abbr:'ATL',jerseyColor:0xc8102e,shortsColor:0x851020,trimColor:0xfdb927,sockColor:0xc8102e,shoeColor:0xf3f2ee,shoeAccentColor:0xc8102e,soleColor:0xcbd2dc},
  was:{city:'WASHINGTON',name:'WIZARDS',abbr:'WAS',jerseyColor:0x002b5c,shortsColor:0x071e42,trimColor:0xe31837,sockColor:0x002b5c,shoeColor:0xf3f4f6,shoeAccentColor:0xe31837,soleColor:0xcbd2dc}
};

const PLAYER_TEAMS = {
  'Stephen Curry':'gsw','Shai Gilgeous-Alexander':'okc','Luka Dončić':'lal','Kyrie Irving':'dal',
  'James Harden':'cle','Chris Paul':'lac','Derrick Rose':'chi','Russell Westbrook':'okc',
  'Jamal Murray':'den','Lonzo Ball':'chi','Dwyane Wade':'mia','Manu Ginóbili':'sas',
  'Klay Thompson':'dal','Devin Booker':'pho','Anthony Edwards':'min','Zach LaVine':'sac',
  'DeMar DeRozan':'den','Ray Allen':'bos','Dennis Schröder':'cha','Seth Curry':'gsw',
  'Jordan Clarkson':'uta','LeBron James':'phi','Kevin Durant':'hou','Kawhi Leonard':'tor',
  'Jayson Tatum':'bos','Paul George':'bos','Jaylen Brown':'phi','Jimmy Butler':'gsw',
  'Paul Pierce':'bos','Andrew Wiggins':'mia','Mikal Bridges':'nyk','Dillon Brooks':'pho',
  'Gordon Hayward':'cha','Giannis Antetokounmpo':'mia','Karl Malone':'uta',
  'Dirk Nowitzki':'dal','Jaren Jackson Jr.':'mem','Zion Williamson':'nop',
  'Blake Griffin':'lac','Dennis Rodman':'chi','Lauri Markkanen':'uta',
  'Draymond Green':'gsw','Kyle Anderson':'min','Jonathan Kuminga':'gsw',
  'Victor Wembanyama':'sas','Nikola Jokić':'den','Joel Embiid':'phi',
  'Anthony Davis':'was','Hakeem Olajuwon':'hou','Pau Gasol':'lal',
  'Bam Adebayo':'mia','Ben Wallace':'det','Clint Capela':'atl',
  'Jusuf Nurkić':'uta','Steven Adams':'hou'
};

const CURRY_LIKE_GUARDS = new Set([
  'Stephen Curry','Chris Paul','Kyrie Irving','Jamal Murray','Lonzo Ball',
  'Klay Thompson','Devin Booker','Ray Allen','Dennis Schröder','Seth Curry',
  'Jordan Clarkson','Mikal Bridges'
]);

const PLAYER_GEAR = {
  'Stephen Curry':{armSleeve:'none',wristbands:'right',sockHeight:.27},
  'Shai Gilgeous-Alexander':{armSleeve:'none',wristbands:'left',sockHeight:.3},
  'Luka Dončić':{armSleeve:'none',wristbands:'none',sockHeight:.26},
  'Kyrie Irving':{armSleeve:'right',wristbands:'both',sockHeight:.28},
  'James Harden':{armSleeve:'right',wristbands:'left',sockHeight:.3},
  'Derrick Rose':{armSleeve:'left',wristbands:'both',sockHeight:.27},
  'Russell Westbrook':{armSleeve:'none',wristbands:'both',sockHeight:.28,headband:true},
  'Dwyane Wade':{armSleeve:'left',wristbands:'right',sockHeight:.27},
  'Klay Thompson':{armSleeve:'none',wristbands:'none',sockHeight:.25},
  'Devin Booker':{armSleeve:'none',wristbands:'left',sockHeight:.27},
  'Anthony Edwards':{armSleeve:'none',wristbands:'both',sockHeight:.28},
  'Zach LaVine':{armSleeve:'none',wristbands:'left',sockHeight:.27},
  'Ray Allen':{armSleeve:'none',wristbands:'none',sockHeight:.25},
  'LeBron James':{armSleeve:'left',wristbands:'both',sockHeight:.3,headband:true},
  'Kevin Durant':{armSleeve:'right',wristbands:'left',sockHeight:.3},
  'Kawhi Leonard':{armSleeve:'none',wristbands:'both',sockHeight:.29},
  'Jayson Tatum':{armSleeve:'none',wristbands:'left',sockHeight:.29},
  'Jaylen Brown':{armSleeve:'none',wristbands:'both',sockHeight:.28},
  'Jimmy Butler':{armSleeve:'left',wristbands:'right',sockHeight:.3},
  'Mikal Bridges':{armSleeve:'left',wristbands:'right',sockHeight:.3},
  'Giannis Antetokounmpo':{armSleeve:'none',wristbands:'both',sockHeight:.3},
  'Draymond Green':{armSleeve:'none',wristbands:'both',sockHeight:.28},
  'Victor Wembanyama':{armSleeve:'none',wristbands:'left',sockHeight:.32},
  'Nikola Jokić':{armSleeve:'none',wristbands:'none',sockHeight:.26},
  'Joel Embiid':{armSleeve:'none',wristbands:'both',sockHeight:.3},
  'Anthony Davis':{armSleeve:'none',wristbands:'left',sockHeight:.3},
  'Clint Capela':{armSleeve:'none',wristbands:'none',sockHeight:.3},
  'Steven Adams':{armSleeve:'none',wristbands:'none',sockHeight:.28}
};

const PLAYER_JERSEY_NAMES = {
  'Shai Gilgeous-Alexander':'GILGEOUS-ALEXANDER',
  'Dennis Schröder':'SCHRODER','Manu Ginóbili':'GINOBILI',
  'Giannis Antetokounmpo':'ANTETOKOUNMPO','Victor Wembanyama':'WEMBANYAMA',
  'Nikola Jokić':'JOKIC','Jaren Jackson Jr.':'JACKSON JR.'
};

const PLAYER_SHOT_CHARGE_SECONDS = {
  'Stephen Curry':0.70,'Shai Gilgeous-Alexander':0.84,'Luka Dončić':1.04,
  'Kyrie Irving':0.78,'James Harden':0.88,'Chris Paul':0.80,
  'Derrick Rose':0.87,'Russell Westbrook':0.94,'Jamal Murray':0.82,
  'Lonzo Ball':0.91,'Dwyane Wade':0.86,'Manu Ginóbili':0.87,
  'Klay Thompson':0.73,'Devin Booker':0.79,'Anthony Edwards':0.86,
  'Zach LaVine':0.78,'DeMar DeRozan':0.92,'Ray Allen':0.69,
  'Dennis Schröder':0.85,'Seth Curry':0.75,'Jordan Clarkson':0.83,
  'LeBron James':0.93,'Kevin Durant':0.75,'Kawhi Leonard':0.84,
  'Jayson Tatum':0.82,'Paul George':0.85,'Jaylen Brown':0.87,
  'Jimmy Butler':0.91,'Paul Pierce':0.96,'Andrew Wiggins':0.88,
  'Mikal Bridges':0.84,'Dillon Brooks':0.94,'Gordon Hayward':0.90,
  'Giannis Antetokounmpo':1.03,'Karl Malone':1.04,'Dirk Nowitzki':0.80,
  'Jaren Jackson Jr.':0.88,'Zion Williamson':1.01,'Blake Griffin':0.89,
  'Dennis Rodman':1.13,'Lauri Markkanen':0.85,'Draymond Green':0.98,
  'Kyle Anderson':1.02,'Jonathan Kuminga':0.90,'Victor Wembanyama':1.06,
  'Nikola Jokić':1.09,'Joel Embiid':0.98,'Anthony Davis':0.95,
  'Hakeem Olajuwon':0.99,'Pau Gasol':0.98,'Bam Adebayo':0.93,
  'Ben Wallace':1.17,'Clint Capela':1.13,'Jusuf Nurkić':1.08,
  'Steven Adams':1.16
};


const PLAYER_FACE_SHAPES = {
  'Stephen Curry':'oval','Shai Gilgeous-Alexander':'angular','Luka Dončić':'round',
  'Kyrie Irving':'angular','James Harden':'broad','Chris Paul':'square',
  'Derrick Rose':'angular','Russell Westbrook':'square','Jamal Murray':'oval',
  'Lonzo Ball':'long','Dwyane Wade':'square','Manu Ginóbili':'long',
  'Klay Thompson':'oval','Devin Booker':'angular','Anthony Edwards':'square',
  'Zach LaVine':'angular','DeMar DeRozan':'square','Ray Allen':'oval',
  'Dennis Schröder':'angular','Seth Curry':'oval','Jordan Clarkson':'angular',
  'LeBron James':'broad','Kevin Durant':'long','Kawhi Leonard':'square',
  'Jayson Tatum':'oval','Paul George':'angular','Jaylen Brown':'square',
  'Jimmy Butler':'square','Paul Pierce':'round','Andrew Wiggins':'oval',
  'Mikal Bridges':'long','Dillon Brooks':'square','Gordon Hayward':'oval',
  'Giannis Antetokounmpo':'long','Karl Malone':'broad','Dirk Nowitzki':'long',
  'Jaren Jackson Jr.':'long','Zion Williamson':'round','Blake Griffin':'square',
  'Dennis Rodman':'angular','Lauri Markkanen':'long','Draymond Green':'round',
  'Kyle Anderson':'long','Jonathan Kuminga':'angular','Victor Wembanyama':'long',
  'Nikola Jokić':'round','Joel Embiid':'square','Anthony Davis':'square',
  'Hakeem Olajuwon':'angular','Pau Gasol':'long','Bam Adebayo':'square',
  'Ben Wallace':'broad','Clint Capela':'long','Jusuf Nurkić':'round',
  'Steven Adams':'broad'
};

const FACE_SHAPE_PROFILES = {
  oval:{width:.98,height:1.02,depth:.96,jaw:.96,eyeSpacing:.99,browWidth:.98,browTilt:0,noseWidth:.96},
  angular:{width:.94,height:1.04,depth:.93,jaw:.92,eyeSpacing:.97,browWidth:1.02,browTilt:-.03,noseWidth:.94},
  round:{width:1.02,height:.99,depth:.98,jaw:.99,eyeSpacing:1.02,browWidth:.99,browTilt:0,noseWidth:1.00},
  square:{width:1.00,height:1.00,depth:.96,jaw:1.00,eyeSpacing:.99,browWidth:1.04,browTilt:-.016,noseWidth:.99},
  long:{width:.92,height:1.08,depth:.93,jaw:.92,eyeSpacing:.99,browWidth:.95,browTilt:.016,noseWidth:.94},
  broad:{width:1.04,height:1.00,depth:.98,jaw:1.04,eyeSpacing:1.02,browWidth:1.06,browTilt:-.01,noseWidth:1.03}
};

export function getPlayerFaceProfile(playerName) {
  const shape=PLAYER_FACE_SHAPES[playerName]||'oval';
  return {shape,...FACE_SHAPE_PROFILES[shape]};
}

const clamp=(value,min,max)=>Math.max(min,Math.min(max,value));

export function getPlayerGearProfile(playerName) {
  return {armSleeve:'none',wristbands:'none',sockHeight:.28,...(PLAYER_GEAR[playerName]||{})};
}

export function applyPlayerAppearance(playerName,baseLook) {
  const teamId=PLAYER_TEAMS[playerName]||'gsw';
  const curryFit=CURRY_LIKE_GUARDS.has(playerName);
  return {
    ...baseLook,...getPlayerGearProfile(playerName),teamId,curryFit,
    // Preserve the individual body type instead of flattening an entire guard group.
    build:baseLook.build||'athletic',
    faceProfile:getPlayerFaceProfile(playerName),
    jerseyName:PLAYER_JERSEY_NAMES[playerName]||playerName.split(' ').at(-1).toUpperCase()
  };
}

export function getTeamBrand(teamId) {
  return TEAM_KITS[teamId]||TEAM_KITS.gsw;
}

const MATCH_UNIFORM_KITS=Object.freeze({
  home:Object.freeze({
    jerseyColor:0x1765ad,shortsColor:0x102d50,trimColor:0xf4d58b,
    sockColor:0x173c6b,shoeColor:0xf2f2ed,shoeAccentColor:0x1765ad,soleColor:0xcbd2dc
  }),
  away:Object.freeze({
    jerseyColor:0xc63648,shortsColor:0x651f31,trimColor:0xf5eee8,
    sockColor:0x962a3d,shoeColor:0xf2f2ed,shoeAccentColor:0xc63648,soleColor:0xcbd2dc
  })
});

export function getPlayerUniformPalette(look,isUser=false,position='PG',fallbackColors={}) {
  const matchKit=MATCH_UNIFORM_KITS[look?.uniformSide];
  const kit=matchKit||getTeamBrand(look.teamId);
  return {
    jerseyColor:kit.jerseyColor,shortsColor:kit.shortsColor,trimColor:kit.trimColor,
    sockColor:kit.sockColor,shoeColor:kit.shoeColor,shoeAccentColor:kit.shoeAccentColor,
    soleColor:kit.soleColor
  };
}

export function getShotChargeDuration(playerData) {
  if(!playerData||typeof playerData!=='object')throw new TypeError('Player data is required');
  const personalized=PLAYER_SHOT_CHARGE_SECONDS[playerData.name];
  if(personalized)return personalized;
  const shooting=clamp(playerData.stats?.shooting??70,35,100);
  const handle=clamp(playerData.stats?.handle??65,35,100);
  const positionDelay={PG:-.025,SG:0,SF:.035,PF:.075,C:.11}[playerData.position]??0;
  return clamp(1.19-(shooting-70)*.006-(handle-65)*.0025+positionDelay,.68,1.22);
}

export const playerTeamAssignments=PLAYER_TEAMS;
export const playerShotChargeSeconds=PLAYER_SHOT_CHARGE_SECONDS;
export const playerFaceShapeAssignments=PLAYER_FACE_SHAPES;
