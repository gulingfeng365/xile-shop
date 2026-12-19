// Wearable and utility gear. 超级跑 stays owner-gated and is listed only for save compatibility.
export const gearSlots=['head','torso','offhand','face','body','feet','back','utility'];

export const gearCatalog={
 'helmet-1':{name:'防弹头盔 Lv1',family:'防护',slot:'head',level:1,cost:180,parts:2,armor:{key:'helmet-1',max:18,durability:18,slot:'head'}},
 'helmet-2':{name:'防弹头盔 Lv2',family:'防护',slot:'head',level:2,cost:320,parts:3,armor:{key:'helmet-2',max:28,durability:28,slot:'head'}},
 'helmet-3':{name:'防弹头盔 Lv3',family:'防护',slot:'head',level:3,cost:480,parts:4,armor:{key:'helmet-3',max:40,durability:40,slot:'head'}},
 'vest-1':{name:'战术背心 Lv1',family:'防护',slot:'torso',level:1,cost:210,parts:2,armor:{key:'vest-1',max:20,durability:20,slot:'torso'}},
 'vest-2':{name:'战术背心 Lv2',family:'防护',slot:'torso',level:2,cost:360,parts:3,armor:{key:'vest-2',max:32,durability:32,slot:'torso'}},
 'vest-3':{name:'战术背心 Lv3',family:'防护',slot:'torso',level:3,cost:540,parts:5,armor:{key:'vest-3',max:46,durability:46,slot:'torso'}},
 'riot-shield':{name:'防暴盾',family:'防护',slot:'offhand',cost:260,parts:3,block:'front',armor:{key:'riot-shield',max:36,durability:36,slot:'torso'}},
 nvg:{name:'夜视仪',family:'侦察',slot:'face',cost:290,parts:3,effect:'nvg'},
 thermal:{name:'热成像仪',family:'侦察',slot:'face',cost:340,parts:3,effect:'thermal'},
 binoculars:{name:'望远镜',family:'侦察',slot:'face',cost:150,parts:2,effect:'binoculars'},
 drone:{name:'侦察无人机',family:'侦察',slot:'utility',cost:420,parts:4,effect:'radar'},
 ghillie:{name:'吉利伪装服',family:'侦察',slot:'body',cost:310,parts:3,effect:'stealth'},
 'sprint-boots':{name:'战术疾跑靴',family:'机动',slot:'feet',cost:170,parts:2,effect:'sprint'},
 grapple:{name:'抓钩索降',family:'机动',slot:'utility',cost:280,parts:3,effect:'grapple'},
 jetpack:{name:'推进背包',family:'机动',slot:'back',cost:460,parts:5,effect:'jetpack'},
 'tactical-backpack':{name:'战术背包',family:'机动',slot:'back',cost:190,parts:2,effect:'capacity',capacity:4},
 medkit:{name:'急救包',family:'补给',slot:'consumable',cost:80,parts:1,effect:'heal',heal:28,charges:2},
 adrenaline:{name:'肾上腺素',family:'补给',slot:'consumable',cost:95,parts:1,effect:'stamina',stamina:24,charges:2},
 'repair-kit':{name:'载具维修包',family:'补给',slot:'consumable',cost:120,parts:2,effect:'repair',repair:22,charges:2},
 'super-walk':{name:'超级跑',family:'机动',slot:'feet',cost:0,parts:0,effect:'super-walk',ownerOnly:true,existing:true}
};

export const gearFilters=['全部','防护','侦察','机动','补给'];

export function emptyGearSave(){
 return {owned:{},equipped:{},charges:{},durability:{}};
}

export function readGearSave(armory){
 const raw=armory?.gear;
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return emptyGearSave();
 return {
  owned:raw.owned&&typeof raw.owned==='object'&&!Array.isArray(raw.owned)?{...raw.owned}:{},
  equipped:raw.equipped&&typeof raw.equipped==='object'&&!Array.isArray(raw.equipped)?{...raw.equipped}:{},
  charges:raw.charges&&typeof raw.charges==='object'&&!Array.isArray(raw.charges)?{...raw.charges}:{},
  durability:raw.durability&&typeof raw.durability==='object'&&!Array.isArray(raw.durability)?{...raw.durability}:{}
 };
}

export function equippedGear(armory){
 const save=readGearSave(armory);
 return Object.values(save.equipped).filter(id=>gearCatalog[id]&&save.owned[id]);
}

export function gearEffectActive(armory,effect){
 return equippedGear(armory).some(id=>gearCatalog[id]?.effect===effect);
}

export function carryCapacityBonus(armory){
 return equippedGear(armory).reduce((sum,id)=>sum+(gearCatalog[id]?.capacity||0),0);
}

export function armorPiecesFromGear(armory){
 const save=readGearSave(armory),armor={};
 for(const id of Object.values(save.equipped)){
  const spec=gearCatalog[id],piece=spec?.armor;
  if(!piece||!save.owned[id])continue;
  const durability=Number.isFinite(save.durability[id])?save.durability[id]:piece.durability;
  armor[piece.slot]={key:piece.key,max:piece.max,durability:Math.max(0,Math.min(piece.max,durability)),slot:piece.slot};
 }
 return armor;
}
