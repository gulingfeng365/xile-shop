// Offline candidate only. The archive stores ordered delta values, not unit IDs.
import {crc32, gzipSync, gunzipSync} from 'node:zlib';

const kinds=['sofa','bed','table','chair','lamp','plant','tv'];
const keys=['floor','paper','ceiling','labels','items','walls'];
const maxBytes=16*1024*1024;
const utf8=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true});
const uuid=/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;
function check(ok){if(!ok)throw new Error('Invalid BUILD archive')}
function integer(n,max){check(Number.isInteger(n)&&n>=0&&n<=max);return n}
function record(o){return o!==null&&typeof o==='object'&&!Array.isArray(o)}

export function pack(values){
  check(Array.isArray(values)&&values.length<=1000);
  const out=[66,68,1];
  function uint(n){
    integer(n,0xffffffff);
    while(n>=128){out.push(128|(n&127));n>>>=7}
    out.push(n);
  }
  function string(s){
    check(typeof s==='string'&&s.isWellFormed());
    const bytes=Buffer.from(s);
    uint(bytes.length);
    out.push(...bytes);
  }
  function point(n){
    check(Number.isInteger(n)&&n>=-2147483648&&n<=2147483647);
    uint(((n<<1)^(n>>31))>>>0);
  }
  uint(values.length);
  for(const d of values){
    if(d===null){out.push(0);continue}
    check(record(d)&&d.v===1&&Object.keys(d).every(k=>k==='v'||keys.includes(k)));
    const mask=keys.reduce((m,k,i)=>m|(Number(Object.hasOwn(d,k))<<i),0);
    check(mask!==0);
    out.push(mask);
    for(const key of keys){
      if(!Object.hasOwn(d,key))continue;
      const value=d[key];
      if(key==='labels'){
        check(record(value));
        const labels=Object.entries(value);
        check(labels.length>0&&labels.length<=100);
        uint(labels.length);
        for(const [k,v] of labels){
          check(/^\d{1,3}_\d{1,3}$/.test(k)&&typeof v==='string'&&v.length<=24);
          string(k);string(v);
        }
      }else if(key==='items'||key==='walls'){
        check(Array.isArray(value)&&value.length>0&&value.length<=110);
        uint(value.length);
        const seen=new Set();
        for(const row of value){
          check(Array.isArray(row)&&(row.length===1||row.length===6));
          const id=row[0];
          check(typeof id==='string'&&/^[a-zA-Z0-9_-]{1,48}$/.test(id)&&!seen.has(id));
          seen.add(id);
          if(uuid.test(id))out.push(0,...Buffer.from(id.replaceAll('-',''),'hex'));
          else string(id);
          if(row.length===1){out.push(0);continue}
          if(key==='items'){
            const [,kind,x,y,r,stored]=row;
            const code=kinds.indexOf(kind)+1;
            check(code>0&&typeof stored==='boolean');
            out.push(code|(integer(r,3)<<3)|(Number(stored)<<5));
            point(x);point(y);
          }else{
            const [,x,y,length,vertical,door]=row;
            check(typeof vertical==='boolean'&&length>=8);
            check(door===null||(door>=38&&door<=length-38));
            out.push(1|(Number(vertical)<<1)|(Number(door!==null)<<2));
            point(x);point(y);uint(integer(length,780));if(door!==null)uint(door);
          }
        }
      }else out.push(integer(value,3));
    }
    check(out.length<=maxBytes-4);
  }
  const bytes=Buffer.from(out);
  const checksum=Buffer.alloc(4);
  checksum.writeUInt32LE(crc32(bytes));
  return Buffer.concat([bytes,checksum]);
}

export function unpack(bytes){
  check(Buffer.isBuffer(bytes)&&bytes.length>=8&&bytes.length<=maxBytes);
  const body=bytes.subarray(0,-4);
  check(crc32(body)===bytes.readUInt32LE(body.length));
  let pos=0;
  function byte(){check(pos<body.length);return body[pos++]}
  function read(n){check(pos+n<=body.length);pos+=n;return body.subarray(pos-n,pos)}
  function uint(max=0xffffffff){
    let result=0;
    for(let factor=1;factor<=2**28;factor*=128){
      const b=byte();
      result+=(b&127)*factor;
      if(b<128)return integer(result,max);
    }
    check(false);
  }
  function point(){const n=uint();return (n>>>1)^-(n&1)}
  function string(){return utf8.decode(read(uint(96)))}
  function id(){
    const n=uint(48);
    if(n)return utf8.decode(read(n));
    const hex=read(16).toString('hex');
    return [hex.slice(0,8),hex.slice(8,12),hex.slice(12,16),hex.slice(16,20),hex.slice(20)].join('-');
  }
  check(byte()===66&&byte()===68&&byte()===1);
  const values=Array.from({length:uint(1000)},()=>{
    const mask=byte();
    if(!mask)return null;
    const d={v:1};
    keys.forEach((k,i)=>{
      if(!(mask&(1<<i)))return;
      if(k==='labels'){
        d.labels=Object.fromEntries(Array.from({length:uint(100)},()=>[string(),string()]));
      }else if(k==='items'||k==='walls'){
        d[k]=Array.from({length:uint(110)},()=>{
          const key=id(),flags=byte();
          if(!flags)return [key];
          if(k==='items')return [key,kinds[(flags&7)-1],point(),point(),(flags>>3)&3,!!(flags&32)];
          return [key,point(),point(),uint(780),!!(flags&2),flags&4?uint():null];
        });
      }else d[k]=byte();
    });
    return d;
  });
  // Canonical re-encoding also detects reserved bits, duplicate labels and overlong varints.
  check(pos===body.length&&pack(values).equals(bytes));
  return values;
}

export const archive=values=>gzipSync(pack(values),{level:6});
export function extract(bytes){
  check(Buffer.isBuffer(bytes)&&bytes.length<=maxBytes+65536);
  return unpack(gunzipSync(bytes,{maxOutputLength:maxBytes}));
}
