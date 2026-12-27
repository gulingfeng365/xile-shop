// Isolated one-day forecast. All amounts are whole game currency units.
// Pass only simulation snapshots. No accounts, persistence, clock or network.
(function (root) {
 'use strict';
 // city2d-jobs.js commodity chain. Sector 10 harvests raw grain. Its
 // administrative prerequisite is not a transferable input commodity.
 const inputs = new Map([[6,7],[7,8],[8,10],[10,null]]);
 const retail = new Set([6,10]);

 function integer(n, field, min = 0) {
  if (!Number.isSafeInteger(n) || n < min) throw new RangeError(field);
  return n;
 }
 function city(n) {
  if (integer(n,'city') >= 63) throw new RangeError('city');
  return n;
 }
 function add(row,key,n) {
  row[key] = integer(row[key] + n,key,key === 'profit' ? Number.MIN_SAFE_INTEGER : 0);
 }

 // day is the number of completed days. Only the returned state advances.
 // households: id, city (0..62), size, cash, dailyIncome, dailyExpense,
 // optional basket of {sector,quantity} in priority order.
 // firms: city, sector, open, sealed?, cash, stock, price, capacity
 // (units/day), dailyCost (fixed), unitCost (processing, excluding inputs).
 function step({day,households,firms}) {
  integer(day,'day');
  if (!Array.isArray(households) || !Array.isArray(firms)) throw new TypeError('simulation rows');
  const totals = {income:0,expenses:0,demand:0,sold:0,unmet:0,spent:0,produced:0,profit:0,
   inputSales:0,operatingCosts:0};
  const markets = new Map();
  function offers(city,sector) { return markets.get(city * 12 + sector) || []; }
  const shops = firms.map(f => {
   if (!inputs.has(f.sector)) throw new RangeError('commodity sector');
   const key = city(f.city) * 12 + f.sector;
   const row = {...f, cash:integer(f.cash,'firm cash'), stock:integer(f.stock,'stock'),
    price:integer(f.price,'price',1), capacity:integer(f.capacity ?? 0,'capacity'),
    dailyCost:integer(f.dailyCost ?? 0,'dailyCost'), unitCost:integer(f.unitCost ?? 0,'unitCost'),
    sold:0,produced:0,revenue:0,costs:0,profit:0,demand:0,inputDemand:0};
   if (f.open === true && !f.sealed) {
    if (!markets.has(key)) markets.set(key,[]);
    markets.get(key).push(row);
   }
   return row;
  });
  for (const rows of markets.values()) rows.sort((a,b) => a.price - b.price);

  function sell(f,n) {
   const amount = integer(f.price*n,'sale');
   f.stock -= n;
   add(f,'cash',amount);
   add(f,'revenue',amount);
   add(f,'sold',n);
   return amount;
  }
  const ids = new Set();
  const homes = households.map(h => {
   if (typeof h.id !== 'string' || !h.id.trim() || ids.has(h.id)) throw new Error('household id');
   ids.add(h.id);
   city(h.city);
   integer(h.size,'size',1);
   const cash = integer(integer(h.cash,'cash') + integer(h.dailyIncome,'dailyIncome'),'cash');
   const due = integer(integer(h.dailyExpense ?? 0,'dailyExpense') + integer(h.arrears ?? 0,'arrears'),'due');
   const expenses = Math.min(cash,due);
   add(totals,'income',h.dailyIncome);
   add(totals,'expenses',expenses);
   return {...h,cash:cash-expenses,expenses,arrears:due-expenses,spent:0,unmet:0,purchases:[]};
  });
  // Rotate the first buyer each day; competing shops clear cheapest stock first.
  for (let i=0; i<homes.length; i++) {
   const h = homes[(day % homes.length + i) % homes.length];
   const basket = h.basket ?? [{sector:6,quantity:h.size}];
   if (!Array.isArray(basket)) throw new TypeError('basket');
   for (const {sector,quantity} of basket) {
    if (!retail.has(sector)) throw new RangeError('retail sector');
    let left = integer(quantity,'quantity');
    add(totals,'demand',left);
    const sellers = offers(h.city,sector);
    for (const f of sellers) {
     const n = Math.min(left,f.stock,Math.floor(h.cash/f.price));
     if (n) {
      const cost = sell(f,n);
      h.cash -= cost;
      left -= n;
      h.spent += cost;
      add(f,'demand',n);
      h.purchases.push({sector,quantity:n,cost});
      add(totals,'spent',cost);
      add(totals,'sold',n);
     }
     if (!left || h.cash < f.price) break;
    }
    // Record stockouts once per market. Unaffordable demand is reported,
    // but cannot by itself commission a production run.
    let shortage = left;
    for (const f of sellers) {
     if (!shortage || h.cash < f.price) break;
     const n = Math.min(shortage,Math.max(0,f.capacity-f.demand),Math.floor(h.cash/f.price));
     add(f,'demand',n);
     shortage -= n;
    }
    h.unmet += left;
    add(totals,'unmet',left);
   }
  }

  // Cash basis like enterprise.mjs: inputs are charged at purchase.
  // Arrears are carried until paid. No borrowing or negative stocks.
  function charge(f,amount) {
   f.cash -= amount;
   add(f,'costs',amount);
  }
  for (const f of shops) {
   const due = integer(integer(f.arrears ?? 0,'firm arrears') + f.dailyCost,'fixed costs');
   const paid = Math.min(due,f.cash);
   charge(f,paid);
   f.arrears = due-paid;
   add(totals,'operatingCosts',paid);
  }
  // Suppliers use existing stock first, then produce to order. Each
  // finished unit consumes exactly one input; capacity is shared by buyers.
  function produce(f,requested) {
   let left = Math.min(requested,f.capacity-f.produced);
   if (!left || f.arrears) return;
   function finish(n) {
    const cost = integer(n*f.unitCost,'processing');
    charge(f,cost);
    add(totals,'operatingCosts',cost);
    add(f,'produced',n);
    add(f,'stock',n);
    add(totals,'produced',n);
    left -= n;
   }
   const input = inputs.get(f.sector);
   if (input === null) {
    finish(f.unitCost ? Math.min(left,Math.floor(f.cash/f.unitCost)) : left);
    return;
   }
   for (const source of offers(f.city,input)) {
    const affordable = Math.min(left,Math.floor(f.cash/integer(source.price+f.unitCost,'unit total')));
    if (!affordable) break;
    if (source.stock < affordable) produce(source,affordable-source.stock);
    const n = Math.min(affordable,source.stock);
    if (!n) continue;
    const amount = sell(source,n);
    add(source,'inputDemand',n);
    charge(f,amount);
    add(totals,'inputSales',amount);
    finish(n);
   }
  }
  // Restore tomorrow's retail shelf to today's effective household demand.
  for (const sector of retail) {
   for (const f of shops) {
    if (f.sector === sector && f.demand > f.stock) produce(f,f.demand-f.stock);
   }
  }
  for (const f of shops) {
   f.profit = f.revenue-f.costs;
   add(totals,'profit',f.profit);
  }
  return {day:integer(day+1,'day'),households:homes,firms:shops,totals,formal:false};
 }
 const api = Object.freeze({step});
 if (typeof module === 'object' && module.exports) module.exports = api;
 else root.XileEconomy = api;
})(globalThis);
