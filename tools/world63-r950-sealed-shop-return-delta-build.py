from pathlib import Path
from hashlib import sha256
import struct,gzip,base64,json,sys
old=Path(sys.argv[1]).read_bytes();new=Path(sys.argv[2]).read_bytes();out=Path(sys.argv[3])
digest=lambda x:sha256(x).hexdigest()
assert digest(old)=='e6d7f7291f355e0d8ccda0589d66cd049a0cc2cf4c959cec8ab3d476c3afe928'
assert digest(new)=='a271fb74fc5a8f15b5b082d78f0e3a996495cdf18073450cb8bd082f6546a811'
width=30;step=4;index={}
for p in range(0,len(old)-width+1,step):
 key=old[p:p+width]
 group=index.get(key)
 if group is None:index[key]=[p]
 elif len(group)<20:group.append(p)
def match(a,b):
 maxlen=min(len(old)-a,len(new)-b);lo=width;hi=min(2*width,maxlen)
 while hi>lo and old[a:a+hi]==new[b:b+hi]:
  lo=hi;hi=min(hi*2,maxlen)
 while hi>lo:
  mid=(lo+hi+1)//2
  if old[a:a+mid]==new[b:b+mid]:lo=mid
  else:hi=mid-1
 return lo
u32=lambda n:struct.pack('>I',n)
raw=bytearray(b'XLPD1');i=0;literal=0;ops=0
def emit_lit(a,b):
 global ops
 if a<b:raw.extend(b'\x01'+u32(b-a)+new[a:b]);ops+=1
def emit_copy(a,n):
 global ops
 raw.extend(b'\x00'+u32(a)+u32(n));ops+=1
while i+width<=len(new):
 group=index.get(new[i:i+width])
 if not group:
  i+=1;continue
 at,length=max(((p,match(p,i)) for p in group),key=lambda x:x[1])
 # Extend the copy left into not-yet-emitted bytes to avoid splitting simple names.
 while i>literal and at>0 and new[i-1]==old[at-1]:
  i-=1;at-=1;length+=1
 emit_lit(literal,i);emit_copy(at,length)
 i+=length;literal=i
emit_lit(literal,len(new));raw.append(255)
# Independently reconstruct all command bounds.
r=bytearray();off=5;nops=0
while raw[off]!=255:
 tag=raw[off];off+=1;nops+=1
 a=struct.unpack_from('>I',raw,off)[0];off+=4
 if tag==0:
  n=struct.unpack_from('>I',raw,off)[0];off+=4;assert a+n<=len(old);r.extend(old[a:a+n])
 elif tag==1:
  assert off+a<=len(raw);r.extend(raw[off:off+a]);off+=a
 else:raise AssertionError(tag)
assert off+1==len(raw) and nops==ops and bytes(r)==new
z=gzip.compress(raw,compresslevel=9,mtime=0)
basis=dict(before=digest(old),after=digest(new),gzip=digest(z),oldBytes=len(old),newBytes=len(new),deltaBytes=len(z),ops=ops,expanded=len(raw))
(out/'map-delta.gz.b64').write_text(base64.b64encode(z).decode()+'\n')
(out/'connector-delta-manifest.json').write_text(json.dumps(basis,indent=2)+'\n')
print(json.dumps(basis))
