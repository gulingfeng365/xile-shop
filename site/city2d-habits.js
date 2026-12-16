import {illegalGoods} from './city2d-law.js';

export const habits={game:{name:'掌机猜拳',limit:600,gain:10,physical:0},coffee:{name:'餐后咖啡',limit:120,gain:20,physical:0},
 ...Object.fromEntries(Object.entries(illegalGoods).map(([key,{name}],i)=>[key,{name,limit:[30,20,10][i],gain:10,physical:4+2*i}]))};
