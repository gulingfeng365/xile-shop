// Exact existing C38 indexed draw, extracted without changing legacy exports or signed encodings.
export function wordPair(key){
 const base=new Uint32Array(16),work=new Uint32Array(16),view=new DataView(key.buffer,key.byteOffset,key.byteLength);
 base.set([0x61707865,0x3320646e,0x79622d32,0x6b206574]);
 for(let i=0;i<8;i++)base[4+i]=view.getUint32(i*4,true);
 const rot=(n,b)=>(n<<b)|(n>>>(32-b));
 function quarter(a,b,c,d){
  work[a]+=work[b];work[d]=rot(work[d]^work[a],16);
  work[c]+=work[d];work[b]=rot(work[b]^work[c],12);
  work[a]+=work[b];work[d]=rot(work[d]^work[a],8);
  work[c]+=work[d];work[b]=rot(work[b]^work[c],7);
 }
 let previous=-1;
 return ordinal=>{
  const index=ordinal-1,block=index>>>3,word=(index&7)*2;
  if(block!==previous){
   base[12]=block;work.set(base);
   for(let r=0;r<10;r++){
    quarter(0,4,8,12);quarter(1,5,9,13);quarter(2,6,10,14);quarter(3,7,11,15);
    quarter(0,5,10,15);quarter(1,6,11,12);quarter(2,7,8,13);quarter(3,4,9,14);
   }
   for(let j=0;j<16;j++)work[j]+=base[j];
   previous=block;
  }
  return [work[word],work[word+1]];
 };
}
