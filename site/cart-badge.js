(() => {
 'use strict';
 const key='xile-shop-cart-v1';
 function refresh(){
   let count=0;
   try{
     const rows=JSON.parse(localStorage.getItem(key)||'[]');
     if(Array.isArray(rows))count=rows.reduce((n,row)=>n+(Number.isInteger(row?.quantity)&&row.quantity>0&&row.quantity<=20?row.quantity:0),0);
   }catch{}
   const label=count>0?'购物车，'+count+' 件商品':'购物车，空';
   for(const badge of document.querySelectorAll('[data-xile-cart-count]')){
     badge.textContent=count>99?'99+':String(count);
     badge.hidden=count===0;
     badge.closest('a')?.setAttribute('aria-label',label);
   }
 }
 refresh();
 addEventListener('xile:cart-updated',refresh);
 addEventListener('pageshow',refresh);
 addEventListener('storage',e=>{if(e.key===key||e.key===null)refresh();});
})();
