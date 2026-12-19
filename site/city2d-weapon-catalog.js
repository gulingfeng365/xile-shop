// Fictional open-world weapon catalog. Original 10 models stay in city2d-armory.js.
// New entries add class, casing, flash and handling data used by art, VFX and combat.

export const weaponFilters=['全部','制式','土制','手枪','冲锋枪','步枪','霰弹枪','狙击','机枪','发射器','投掷','近战'];

export const extraWeapons={
 'pistol-9mm':{name:'战术手枪 9mm',family:'手枪',kind:'firearm',class:'pistol',cost:280,parts:2,range:168,delay:.38,impact:8,casing:'brass-pistol',flash:'pistol',pellets:1,suppressed:false},
 'desert-eagle':{name:'沙漠之鹰',family:'手枪',kind:'firearm',class:'pistol',cost:410,parts:3,range:176,delay:.52,impact:12,casing:'brass-pistol',flash:'pistol',pellets:1,suppressed:false},
 mp5:{name:'MP5',family:'冲锋枪',kind:'firearm',class:'smg',cost:540,parts:4,range:174,delay:.22,impact:7,casing:'brass-pistol',flash:'smg',pellets:1,suppressed:false},
 vector:{name:'Vector 消音',family:'冲锋枪',kind:'firearm',class:'smg',cost:610,parts:4,range:166,delay:.2,impact:7,casing:'brass-pistol',flash:'suppressed',pellets:1,suppressed:true},
 ak47:{name:'AK-47',family:'步枪',kind:'firearm',class:'rifle',cost:760,parts:5,range:228,delay:.28,impact:11,casing:'brass-rifle',flash:'rifle',pellets:1,suppressed:false},
 m4a1:{name:'M4A1',family:'步枪',kind:'firearm',class:'rifle',cost:790,parts:5,range:232,delay:.24,impact:10,casing:'brass-rifle',flash:'rifle',pellets:1,suppressed:false},
 scar:{name:'SCAR',family:'步枪',kind:'firearm',class:'rifle',cost:840,parts:6,range:236,delay:.3,impact:12,casing:'brass-rifle',flash:'rifle',pellets:1,suppressed:false},
 m870:{name:'M870',family:'霰弹枪',kind:'firearm',class:'shotgun',cost:520,parts:4,range:118,delay:.72,impact:14,casing:'hull-red',flash:'shotgun',pellets:6,suppressed:false},
 spas12:{name:'SPAS-12',family:'霰弹枪',kind:'firearm',class:'shotgun',cost:640,parts:5,range:126,delay:.64,impact:13,casing:'hull-green',flash:'shotgun',pellets:7,suppressed:false},
 awm:{name:'AWM',family:'狙击',kind:'firearm',class:'sniper',cost:980,parts:7,range:286,delay:1.05,impact:16,casing:'brass-rifle',flash:'rifle',pellets:1,suppressed:false,optic:true},
 svd:{name:'SVD',family:'狙击',kind:'firearm',class:'sniper',cost:920,parts:6,range:274,delay:.92,impact:15,casing:'brass-rifle',flash:'rifle',pellets:1,suppressed:false,optic:true},
 m249:{name:'M249',family:'机枪',kind:'firearm',class:'lmg',cost:1100,parts:8,range:238,delay:.16,impact:9,casing:'brass-rifle',flash:'lmg',pellets:1,suppressed:false},
 mgl:{name:'MGL',family:'发射器',kind:'firearm',class:'launcher',cost:1240,parts:8,range:198,delay:1.1,impact:18,casing:null,flash:'launcher',pellets:1,explosive:true,blast:54},
 rpg7:{name:'RPG-7',family:'发射器',kind:'firearm',class:'launcher',cost:1380,parts:9,range:210,delay:1.25,impact:22,casing:null,flash:'launcher',pellets:1,explosive:true,blast:68},
 frag:{name:'破片手雷',family:'投掷',kind:'throwable',class:'frag',cost:160,parts:2,range:92,delay:.9,impact:16,flash:null,explosive:true,blast:48},
 smoke:{name:'烟雾弹',family:'投掷',kind:'throwable',class:'smoke',cost:90,parts:1,range:96,delay:.7,impact:0,flash:null,smoke:true,blast:62},
 flashbang:{name:'闪光弹',family:'投掷',kind:'throwable',class:'flashbang',cost:110,parts:1,range:94,delay:.7,impact:1,flash:null,daze:true,blast:50},
 molotov:{name:'燃烧瓶',family:'投掷',kind:'throwable',class:'incendiary',cost:130,parts:2,range:88,delay:.85,impact:8,flash:null,incendiary:true,blast:44},
 knife:{name:'战术匕首',family:'近战',kind:'melee',class:'knife',cost:70,parts:1,range:34,delay:.32,impact:7,flash:null},
 baton:{name:'伸缩警棍',family:'近战',kind:'melee',class:'baton',cost:85,parts:1,range:38,delay:.36,impact:6,flash:null},
 katana:{name:'武士刀',family:'近战',kind:'melee',class:'katana',cost:240,parts:3,range:46,delay:.48,impact:11,flash:null},
 crowbar:{name:'撬棍',family:'近战',kind:'melee',class:'crowbar',cost:95,parts:1,range:40,delay:.42,impact:8,flash:null}
};

export const legacyWeaponMeta={
 comet:{kind:'firearm',class:'pistol',casing:'brass-pistol',flash:'pistol',pellets:1},
 flare:{kind:'firearm',class:'pistol',casing:'brass-pistol',flash:'pistol',pellets:1},
 shuttle:{kind:'firearm',class:'smg',casing:'brass-pistol',flash:'smg',pellets:1},
 osprey:{kind:'firearm',class:'rifle',casing:'brass-rifle',flash:'rifle',pellets:1},
 owl:{kind:'firearm',class:'sniper',casing:'brass-rifle',flash:'rifle',pellets:1,optic:true},
 meteor:{kind:'firearm',class:'shotgun',casing:'hull-red',flash:'shotgun',pellets:5},
 rivet:{kind:'firearm',class:'pistol',casing:'brass-pistol',flash:'pistol',pellets:1},
 elm:{kind:'firearm',class:'rifle',casing:'brass-rifle',flash:'rifle',pellets:1},
 copper:{kind:'firearm',class:'pistol',casing:'brass-pistol',flash:'pistol',pellets:1},
 ferry:{kind:'firearm',class:'shotgun',casing:'hull-green',flash:'shotgun',pellets:5}
};

export function weaponSpec(models,model){
 const spec=models?.[model];
 if(!spec)return null;
 const extra=legacyWeaponMeta[model]||{};
 return {kind:'firearm',class:'pistol',pellets:1,suppressed:false,explosive:false,...extra,...spec};
}

export function fireCooldownMs(spec){
 const delay=Number(spec?.delay);
 if(!Number.isFinite(delay)||delay<=0)return 220;
 // Original delay values were authored as fractions of the 50s law clock.
 // Convert to a playable recovery window while keeping a short action lock.
 return Math.max(160,Math.round(delay*1000));
}

export function fireReachLimit(spec){
 return Math.max(240,Number(spec?.range)||0)+.001;
}
