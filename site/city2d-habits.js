import {illegalGoods} from './city2d-law.js';

export const habits={tobacco:{name:'烟瘾',limit:40,physical:2},console:{name:'电子游戏',limit:600,gain:1,physical:0},coffee:{name:'餐后咖啡',limit:120,gain:20,physical:0},
 ...Object.fromEntries(Object.entries(illegalGoods).map(([key,{name}],i)=>[key,{name,limit:[30,20,10][i],gain:10,physical:4+2*i}]))};

// 3×3 lights. Every level starts from an explicit combination of legal moves.
export function flip(mask,move){
 for(let n=0;n<9;n++){
  if(Math.abs(n%3-move%3)+Math.abs(Math.floor(n/3)-Math.floor(move/3))<=1)mask^=1<<n;
 }
 return mask
}
export function lights(level){
 let mask=0;
 for(let i=0;i<Math.min(8,level+2);i++)mask=flip(mask,(level+i*5)%9);
 return mask
}
