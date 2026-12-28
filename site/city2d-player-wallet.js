// Only a private overview contains a website wallet. Never reuse the last
// actor's balance for a different session, command response or preview.
export function playerWalletLabel(view){
 if(view?.readOnly!==true||view.preview!==false)return '';
 const {balance,welcome}=view.wallet??{};
 if(!Number.isSafeInteger(balance)||balance<0)return '官网钱包待核实 · ';
 const issued=Number.isSafeInteger(welcome)&&welcome>0?'（注册时获 '+welcome+' 元）':'';
 return '官网钱包 '+balance+' 元'+issued+' · ';
}
