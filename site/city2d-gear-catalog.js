// Fictional open-world loadout catalog. Real-world firearm names label
// recognizable game models only. Super-run (超级跑) stays a separate owner
// mobility item and is never rewritten by this catalog.
export const AMMO_BULLET='子弹';
export const AMMO_PELLET='4.5mm 气枪弹';
export const AMMO_762x39='7.62×39mm 子弹';
export const AMMO_556x45='5.56×45mm 子弹';
export const AMMO_9MM='9mm 子弹';
export const AMMO_45ACP='.45 ACP 子弹';
export const AMMO_50AE='.50 AE 子弹';
export const AMMO_57MM='5.7mm 子弹';
export const AMMO_12GAUGE='12号霰弹';
export const AMMO_338='.338 狙击子弹';
export const AMMO_762x51='7.62×51mm 狙击子弹';
export const AMMO_40MM='40mm 榴弹';
export const AMMO_RPG='RPG 火箭弹';
export const AMMO_125MM='125mm 坦克炮弹';
export const AMMO_120MM='120mm 坦克炮弹';
export const WANTED_IMMUNITY_ID='wanted-immunity-badge';

const firearmAmmoByClass=Object.freeze({
 airgun:AMMO_PELLET,rifle:AMMO_556x45,pistol:AMMO_9MM,shotgun:AMMO_12GAUGE,
 smg:AMMO_9MM,sniper:AMMO_338,lmg:AMMO_556x45,launcher:AMMO_40MM,tank:AMMO_120MM
});

const firearm=(id,name,category,cls,extra={})=>({
 id,name,category,family:category,class:cls,kind:'firearm',
 ammo:extra.ammo??firearmAmmoByClass[cls]??AMMO_BULLET,
 range:extra.range??200,delay:extra.delay??.72,impact:extra.impact??12,
 recoil:extra.recoil??.12,flash:extra.flash??'rifle',
 pellets:extra.pellets??1,suppressed:!!extra.suppressed,
 explosive:!!extra.explosive,cost:extra.cost??480,parts:extra.parts??3,
 ...extra
});

export const firearms=Object.freeze({
 ak47:firearm('ak47','AK-47','步枪','rifle',{ammo:AMMO_762x39,range:228,delay:.68,impact:16,flash:'rifle',recoil:.16,cost:920,parts:7}),
 m4a1s:firearm('m4a1s','M4A1-S','步枪','rifle',{ammo:AMMO_556x45,range:232,delay:.64,impact:15,flash:'rifle',suppressed:true,recoil:.11,cost:980,parts:7}),
 m4a4:firearm('m4a4','M4A4','步枪','rifle',{ammo:AMMO_556x45,range:226,delay:.62,impact:15,flash:'rifle',recoil:.13,cost:940,parts:7}),
 famas:firearm('famas','FAMAS','步枪','rifle',{ammo:AMMO_556x45,range:214,delay:.58,impact:14,flash:'rifle',recoil:.14,cost:900,parts:6}),
 aug:firearm('aug','AUG','步枪','rifle',{ammo:AMMO_556x45,range:236,delay:.66,impact:15,flash:'rifle',recoil:.12,cost:960,parts:7}),
 scarl:firearm('scarl','SCAR-L','步枪','rifle',{ammo:AMMO_556x45,range:230,delay:.67,impact:16,flash:'rifle',recoil:.15,cost:990,parts:7}),
 galil:firearm('galil','Galil AR','步枪','rifle',{ammo:AMMO_762x39,range:220,delay:.7,impact:15,flash:'rifle',recoil:.15,cost:880,parts:6}),

 glock18:firearm('glock18','Glock-18','手枪','pistol',{ammo:AMMO_9MM,range:168,delay:.42,impact:10,flash:'pistol',recoil:.08,cost:320,parts:2}),
 usps:firearm('usps','USP-S','手枪','pistol',{ammo:AMMO_45ACP,range:176,delay:.48,impact:11,flash:'pistol',suppressed:true,recoil:.07,cost:380,parts:3}),
 deagle:firearm('deagle','Desert Eagle','手枪','pistol',{ammo:AMMO_50AE,range:188,delay:.78,impact:18,flash:'pistol',recoil:.22,cost:640,parts:4}),
 p250:firearm('p250','P250','手枪','pistol',{ammo:AMMO_9MM,range:170,delay:.46,impact:11,flash:'pistol',recoil:.09,cost:340,parts:2}),
 fiveseven:firearm('fiveseven','Five-SeveN','手枪','pistol',{ammo:AMMO_57MM,range:182,delay:.44,impact:12,flash:'pistol',recoil:.08,cost:420,parts:3}),

 nova:firearm('nova','Nova','霰弹枪','shotgun',{ammo:AMMO_12GAUGE,range:142,delay:1.05,impact:18,flash:'shotgun',pellets:7,recoil:.24,cost:720,parts:5}),
 xm1014:firearm('xm1014','XM1014','霰弹枪','shotgun',{ammo:AMMO_12GAUGE,range:148,delay:.82,impact:16,flash:'shotgun',pellets:6,recoil:.2,cost:860,parts:6}),
 mag7:firearm('mag7','MAG-7','霰弹枪','shotgun',{ammo:AMMO_12GAUGE,range:136,delay:.9,impact:17,flash:'shotgun',pellets:6,recoil:.22,cost:780,parts:5}),
 sawedoff:firearm('sawedoff','Sawed-Off','霰弹枪','shotgun',{ammo:AMMO_12GAUGE,range:118,delay:.96,impact:19,flash:'shotgun',pellets:8,recoil:.28,cost:540,parts:4}),
 spas12:firearm('spas12','SPAS-12','霰弹枪','shotgun',{ammo:AMMO_12GAUGE,range:150,delay:.88,impact:17,flash:'shotgun',pellets:7,recoil:.21,cost:840,parts:6}),

 mp9:firearm('mp9','MP9','冲锋枪','smg',{ammo:AMMO_9MM,range:176,delay:.38,impact:9,flash:'smg',recoil:.07,cost:560,parts:4}),
 mp5sd:firearm('mp5sd','MP5-SD','冲锋枪','smg',{ammo:AMMO_9MM,range:184,delay:.4,impact:10,flash:'smg',suppressed:true,recoil:.06,cost:640,parts:5}),
 mac10:firearm('mac10','MAC-10','冲锋枪','smg',{ammo:AMMO_45ACP,range:158,delay:.32,impact:8,flash:'smg',recoil:.09,cost:520,parts:4}),
 ump45:firearm('ump45','UMP-45','冲锋枪','smg',{ammo:AMMO_45ACP,range:180,delay:.46,impact:11,flash:'smg',recoil:.1,cost:600,parts:4}),
 p90:firearm('p90','P90','冲锋枪','smg',{ammo:AMMO_57MM,range:188,delay:.36,impact:10,flash:'smg',recoil:.08,cost:700,parts:5}),
 vector:firearm('vector','Vector','冲锋枪','smg',{ammo:AMMO_45ACP,range:174,delay:.34,impact:9,flash:'smg',recoil:.07,cost:680,parts:5}),

 awp:firearm('awp','AWP','狙击枪','sniper',{ammo:AMMO_338,range:280,delay:1.45,impact:28,flash:'sniper',recoil:.32,cost:1800,parts:8}),
 ssg08:firearm('ssg08','SSG 08','狙击枪','sniper',{ammo:AMMO_338,range:268,delay:1.22,impact:24,flash:'sniper',recoil:.26,cost:1400,parts:7}),
 scar20:firearm('scar20','SCAR-20','狙击枪','sniper',{ammo:AMMO_762x51,range:260,delay:.92,impact:20,flash:'sniper',recoil:.2,cost:1600,parts:8}),
 g3sg1:firearm('g3sg1','G3SG1','狙击枪','sniper',{ammo:AMMO_762x51,range:258,delay:.9,impact:20,flash:'sniper',recoil:.21,cost:1580,parts:8}),
 svd:firearm('svd','SVD','狙击枪','sniper',{ammo:AMMO_762x51,range:264,delay:1.05,impact:22,flash:'sniper',recoil:.24,cost:1500,parts:7}),

 crosman1377:firearm('crosman1377','Crosman 1377','气枪','airgun',{ammo:AMMO_PELLET,range:150,delay:.7,impact:4,flash:'airgun',recoil:.03,cost:90,parts:1}),
 gamoswarm:firearm('gamoswarm','Gamo Swarm','气枪','airgun',{ammo:AMMO_PELLET,range:156,delay:.66,impact:4,flash:'airgun',recoil:.03,cost:110,parts:1}),
 marauder:firearm('marauder','Benjamin Marauder','气枪','airgun',{ammo:AMMO_PELLET,range:168,delay:.74,impact:5,flash:'airgun',recoil:.04,cost:160,parts:2}),
 umarexglock:firearm('umarexglock','Umarex Glock 17 Gen4 BB','气枪','airgun',{ammo:AMMO_PELLET,range:132,delay:.4,impact:3,flash:'airgun',recoil:.02,cost:80,parts:1}),
 redryder:firearm('redryder','Daisy Red Ryder','气枪','airgun',{ammo:AMMO_PELLET,range:144,delay:.8,impact:3,flash:'airgun',recoil:.02,cost:70,parts:1}),

 m249:firearm('m249','M249','机枪','lmg',{ammo:AMMO_556x45,range:220,delay:.28,impact:12,flash:'lmg',recoil:.14,cost:1600,parts:8}),
 negev:firearm('negev','Negev','机枪','lmg',{ammo:AMMO_556x45,range:216,delay:.26,impact:12,flash:'lmg',recoil:.15,cost:1680,parts:8}),
 pkm:firearm('pkm','PKM','机枪','lmg',{ammo:AMMO_762x39,range:224,delay:.3,impact:13,flash:'lmg',recoil:.16,cost:1720,parts:8}),
 mg42:firearm('mg42','MG42','机枪','lmg',{ammo:AMMO_762x51,range:218,delay:.22,impact:12,flash:'lmg',recoil:.17,cost:1760,parts:8}),
 rpk:firearm('rpk','RPK','机枪','lmg',{ammo:AMMO_762x39,range:226,delay:.32,impact:13,flash:'lmg',recoil:.15,cost:1540,parts:7}),

 mgl:firearm('mgl','MGL','重型装备','launcher',{ammo:AMMO_40MM,range:210,delay:1.2,impact:22,flash:'launcher',explosive:true,recoil:.26,cost:2100,parts:8}),
 rpg7:firearm('rpg7','RPG-7','重型装备','launcher',{ammo:AMMO_RPG,range:240,delay:1.6,impact:30,flash:'launcher',explosive:true,recoil:.34,cost:2600,parts:9}),
 at4:firearm('at4','AT4','重型装备','launcher',{ammo:AMMO_RPG,range:236,delay:1.7,impact:28,flash:'launcher',explosive:true,recoil:.33,cost:2500,parts:9}),
 m79:firearm('m79','M79','重型装备','launcher',{ammo:AMMO_40MM,range:200,delay:1.25,impact:22,flash:'launcher',explosive:true,recoil:.27,cost:1900,parts:7})
});

const ammoPack=(id,name,cost=40,pack=90)=>({id,name,category:'弹药',kind:'ammo',ammo:name,pack,cost});
export const ammunition=Object.freeze({
 'ammo-762x39':ammoPack('ammo-762x39',AMMO_762x39,48),
 'ammo-556x45':ammoPack('ammo-556x45',AMMO_556x45,46),
 'ammo-9mm':ammoPack('ammo-9mm',AMMO_9MM,28),
 'ammo-45acp':ammoPack('ammo-45acp',AMMO_45ACP,32),
 'ammo-50ae':ammoPack('ammo-50ae',AMMO_50AE,54),
 'ammo-57mm':ammoPack('ammo-57mm',AMMO_57MM,36),
 'ammo-12gauge':ammoPack('ammo-12gauge',AMMO_12GAUGE,42),
 'ammo-338':ammoPack('ammo-338',AMMO_338,72),
 'ammo-762x51':ammoPack('ammo-762x51',AMMO_762x51,64),
 'ammo-45air':ammoPack('ammo-45air',AMMO_PELLET,16),
 'ammo-40mm':ammoPack('ammo-40mm',AMMO_40MM,120,6),
 'ammo-rpg':ammoPack('ammo-rpg',AMMO_RPG,180,3),
 'ammo-125mm':ammoPack('ammo-125mm',AMMO_125MM,260,5),
 'ammo-120mm':ammoPack('ammo-120mm',AMMO_120MM,250,5)
});

export const throwables=Object.freeze({
 frag:{id:'frag',name:'破片手雷',category:'投掷物',kind:'throwable',class:'explosive',ammo:null,range:120,delay:1.1,impact:26,flash:'none',explosive:true,cost:180},
 smoke:{id:'smoke',name:'烟雾弹',category:'投掷物',kind:'throwable',class:'smoke',ammo:null,range:120,delay:1.0,impact:0,flash:'none',cost:90},
 flashbang:{id:'flashbang',name:'闪光弹',category:'投掷物',kind:'throwable',class:'flashbang',ammo:null,range:120,delay:1.0,impact:4,flash:'none',cost:110},
 molotov:{id:'molotov',name:'燃烧瓶',category:'投掷物',kind:'throwable',class:'incendiary',ammo:null,range:110,delay:1.15,impact:14,flash:'none',cost:140}
});

export const melee=Object.freeze({
 fists:{id:'fists',name:'空手',category:'近战',kind:'melee',class:'fist',range:28,delay:.42,impact:0,flash:'none'},
 knife:{id:'knife',name:'战术匕首',category:'近战',kind:'melee',class:'melee',range:32,delay:.4,impact:18,flash:'none',cost:80},
 baton:{id:'baton',name:'伸缩警棍',category:'近战',kind:'melee',class:'melee',range:36,delay:.48,impact:16,flash:'none',cost:70},
 katana:{id:'katana',name:'武士刀',category:'近战',kind:'melee',class:'melee',range:40,delay:.62,impact:24,flash:'none',cost:260},
 crowbar:{id:'crowbar',name:'撬棍',category:'近战',kind:'melee',class:'melee',range:34,delay:.55,impact:20,flash:'none',cost:60}
});

const armor=(id,name,slot,level,max)=>({id,name,category:slot==='head'?'头盔':'防弹衣',kind:'armor',slot,level,max,durability:max,cost:80*level});
export const armorTiers=Object.freeze({
 'helmet-lv1':armor('helmet-lv1','防弹头盔 Lv1','head',1,10),
 'helmet-lv2':armor('helmet-lv2','防弹头盔 Lv2','head',2,16),
 'helmet-lv3':armor('helmet-lv3','防弹头盔 Lv3','head',3,22),
 'helmet-lv4':armor('helmet-lv4','防弹头盔 Lv4','head',4,28),
 'helmet-lv5':armor('helmet-lv5','防弹头盔 Lv5','head',5,34),
 'vest-lv1':armor('vest-lv1','战术防弹衣 Lv1','torso',1,12),
 'vest-lv2':armor('vest-lv2','战术防弹衣 Lv2','torso',2,18),
 'vest-lv3':armor('vest-lv3','战术防弹衣 Lv3','torso',3,24),
 'vest-lv4':armor('vest-lv4','战术防弹衣 Lv4','torso',4,30),
 'vest-lv5':armor('vest-lv5','战术防弹衣 Lv5','torso',5,36)
});

export const defense=Object.freeze({
 riotshield:{id:'riotshield',name:'防暴盾',category:'防御',kind:'shield',slot:'shield',max:20,durability:20,cost:220},
 shieldplate:{id:'shieldplate',name:'护盾修复板',category:'防御',kind:'consumable',restore:'shield',amount:18,cost:60},
 shieldbattery:{id:'shieldbattery',name:'护盾电池',category:'防御',kind:'consumable',restore:'shield',amount:28,cost:90},
 [WANTED_IMMUNITY_ID]:{id:WANTED_IMMUNITY_ID,name:'免通缉徽章',category:'防御',kind:'immunity',effect:'wanted-immunity',cost:640}
});

export const support=Object.freeze({
 nvg:{id:'nvg',name:'夜视仪',category:'侦察',kind:'optic',effect:'nvg',cost:240},
 thermal:{id:'thermal',name:'热成像镜',category:'侦察',kind:'optic',effect:'thermal',cost:320},
 binoculars:{id:'binoculars',name:'望远镜',category:'侦察',kind:'optic',effect:'zoom',cost:80},
 minidrone:{id:'minidrone',name:'侦察微型无人机',category:'侦察',kind:'recon',effect:'radar',cost:280},
 ghillie:{id:'ghillie',name:'吉利伪装披风',category:'侦察',kind:'stealth',effect:'cloak',cost:200},
 sprintboots:{id:'sprintboots',name:'战术疾奔跑鞋',category:'机动',kind:'mobility',effect:'sprint',cost:160},
 grapple:{id:'grapple',name:'抓钩索降',category:'机动',kind:'mobility',effect:'zip',cost:220},
 jetpack:{id:'jetpack',name:'喷气背包',category:'机动',kind:'mobility',effect:'burst',cost:360},
 tacpack:{id:'tacpack',name:'战术背包',category:'支援',kind:'support',effect:'slots',cost:140},
 medkit:{id:'medkit',name:'医疗包',category:'支援',kind:'consumable',restore:'hp',amount:35,cost:70},
 adrenaline:{id:'adrenaline',name:'肾上腺素针',category:'支援',kind:'consumable',restore:'hp',amount:18,stamina:25,speed:1.18,cost:95},
 repairkit:{id:'repairkit',name:'载具维修套件',category:'支援',kind:'consumable',restore:'vehicle',amount:40,cost:85},
 superwalk:{id:'superwalk',name:'超级跑',category:'机动',kind:'legacy-mobility',effect:'super-walk',compat:true}
});

const tank=(id,name,extra={})=>({
 id,name,category:'装甲车辆',kind:'vehicle',class:'tank',cannon:true,
 ammo:extra.ammo,range:extra.range,delay:extra.delay??1.85,impact:extra.impact??32,
 flash:'launcher',explosive:true,buildingsIntact:true,maxDurability:extra.maxDurability,
 armor:extra.armor,collisionScale:extra.collisionScale,mobility:extra.mobility??1,
 stealth:!!extra.stealth,cost:extra.cost,garageStyle:extra.garageStyle,parts:extra.parts??12
});

export const armoredVehicles=Object.freeze({
 'pt91-twardy':tank('pt91-twardy','PT-91 Twardy',{ammo:AMMO_125MM,range:300,delay:1.92,impact:34,maxDurability:420,armor:2.4,collisionScale:.22,cost:1280000,garageStyle:'v-pt91twardy'}),
 'leopard-2pl':tank('leopard-2pl','Leopard 2PL',{ammo:AMMO_120MM,range:310,delay:1.88,impact:35,maxDurability:460,armor:2.55,collisionScale:.2,cost:1480000,garageStyle:'v-leopard2pl'}),
 'pl-01':tank('pl-01','PL-01',{ammo:AMMO_120MM,range:295,delay:1.7,impact:31,maxDurability:360,armor:2.1,collisionScale:.24,mobility:1.28,stealth:true,cost:1180000,garageStyle:'v-pl01'}),
 'armored-suv':{id:'armored-suv',name:'装甲SUV',category:'装甲车辆',kind:'vehicle',maxDurability:160,armor:1.45,collisionScale:.62,cost:428000,garageStyle:'v-armoredsuv'},
 'tactical-apc':{id:'tactical-apc',name:'战术装甲运兵车',category:'装甲车辆',kind:'vehicle',maxDurability:220,armor:1.8,collisionScale:.48,cost:868000,garageStyle:'v-tacticalapc'},
 'armored-truck':{id:'armored-truck',name:'装甲巡逻卡车',category:'装甲车辆',kind:'vehicle',maxDurability:190,armor:1.6,collisionScale:.55,cost:598000,garageStyle:'v-armoredtruck'}
});

export const catalogItems=Object.freeze({
 ...firearms,...ammunition,...throwables,...melee,...armorTiers,...defense,...support,...armoredVehicles
});

export const catalogCategories=Object.freeze([
 '步枪','手枪','霰弹枪','冲锋枪','狙击枪','气枪','机枪','投掷物','重型装备',
 '近战','头盔','防弹衣','防御','侦察','机动','支援','弹药','装甲车辆'
]);

export const legacyFirearmClass=Object.freeze({
 comet:'pistol',flare:'smg',shuttle:'pistol',osprey:'rifle',owl:'rifle',meteor:'shotgun',
 rivet:'pistol',elm:'rifle',copper:'smg',ferry:'shotgun'
});

export function catalogItem(id){
 return typeof id==='string'&&Object.hasOwn(catalogItems,id)?catalogItems[id]:null;
}
export function firearmModels(){
 return {...firearms};
}
export function weaponClassOf(model){
 if(model==null)return 'fist';
 if(legacyFirearmClass[model])return legacyFirearmClass[model];
 const item=catalogItem(model);
 if(item?.class)return item.class;
 if(['pistol','fist','unarmed','rifle','smg','shotgun','sniper','lmg','airgun','launcher','explosive','melee','incendiary','tank'].includes(model))
  return model==='unarmed'?'fist':model;
 return null;
}
export function itemsByCategory(category){
 return Object.values(catalogItems).filter(item=>item.category===category);
}
export function ammoTypeOf(model){
 const item=catalogItem(model);
 if(item?.ammo)return item.ammo;
 if(legacyFirearmClass[model])return AMMO_BULLET;
 return null;
}
export function reserveAmmo(armory,ammoType){
 if(!armory||!ammoType)return 0;
 const typed=armory.ammoByType?.[ammoType];
 if(Number.isSafeInteger(typed))return typed;
 if(ammoType===AMMO_BULLET&&Number.isSafeInteger(armory.ammo))return armory.ammo;
 return 0;
}
export function addAmmoReserve(armory,ammoType,count){
 if(!armory||!ammoType||!Number.isSafeInteger(count)||count===0)return reserveAmmo(armory,ammoType);
 armory.ammoByType??={};
 const next=Math.max(0,(reserveAmmo(armory,ammoType)||0)+count);
 armory.ammoByType[ammoType]=next;
 if(ammoType===AMMO_BULLET)armory.ammo=next;
 return next;
}
export function spendAmmoReserve(armory,ammoType,count){
 const have=reserveAmmo(armory,ammoType);
 if(have<count)return {ok:false,ammo:have};
 addAmmoReserve(armory,ammoType,-count);
 return {ok:true,ammo:reserveAmmo(armory,ammoType)};
}
export function helmetProtectsOnlyHead(){
 return Object.values(armorTiers).filter(a=>a.slot==='head').every(a=>a.slot==='head');
}
export function vestProtectsOnlyTorso(){
 return Object.values(armorTiers).filter(a=>a.slot==='torso').every(a=>a.slot==='torso');
}
export function polishTanks(){
 return ['pt91-twardy','leopard-2pl','pl-01'].map(id=>armoredVehicles[id]);
}
export function isArmoredVehicle(id){
 return !!armoredVehicles[id];
}
export function catalogOwnershipLabel(spec,armory,actor){
 if(!spec)return '';
 if(spec.kind==='ammo')return reserveAmmo(armory,spec.ammo)>0?' · 有库存':' · 无库存';
 if(spec.kind==='immunity'){
  if(armory?.gear?.worn?.immunity===spec.id)return ' · 已装备';
  if(Number(armory?.gear?.owned?.[spec.id]||0)>0)return ' · 已拥有';
  return '';
 }
 if(spec.kind==='armor'||spec.id==='riotshield'){
  const worn=spec.slot==='shield'||spec.id==='riotshield'
   ?actor?.vitals?.riotShield?.key===spec.id
   :actor?.vitals?.armor?.[spec.slot]?.key===spec.id;
  if(worn)return ' · 已装备';
  if(Number(armory?.gear?.owned?.[spec.id]||0)>0)return ' · 已拥有';
  return '';
 }
 if(spec.kind==='vehicle'){
  if(Number(armory?.gear?.owned?.[spec.id]||0)>0)return ' · 已拥有';
  return '';
 }
 if(armory?.selected===spec.id)return ' · 已装备';
 if(armory?.items?.[spec.id]||Number(armory?.gear?.owned?.[spec.id]||0)>0)return ' · 已拥有';
 return '';
}
