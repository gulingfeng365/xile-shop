// Exact theoretical generated CID collision audit. No identity list or temporary CID file.
#include <openssl/sha.h>
#include <array>
#include <vector>
#include <algorithm>
#include <cstdint>
#include <cstdio>
#include <cstring>
#include <iostream>
#include <string>
#include <sstream>
#include <unordered_map>
#include <chrono>
#include <sys/resource.h>
using Digest=std::array<unsigned char,32>;
constexpr uint32_t N=25000000;
const char* prefix="[\"world63-pop-formal-generated-cid-v1\",\"world63-pop-index-v1:national-initial-world.formal.v2:1802479753842:";
bool parseHex(const std::string&s,Digest&d){if(s.size()!=64)return false;for(size_t i=0;i<32;i++){unsigned x=0;for(size_t j=0;j<2;j++){char c=s[2*i+j];unsigned n=c>='0'&&c<='9'?c-'0':c>='a'&&c<='f'?c-'a'+10:255;if(n>15)return false;x=x*16+n;}d[i]=x;}return true;}
Digest cid(uint32_t n){char msg[192];int len=std::snprintf(msg,sizeof msg,"%s%08u\"]",prefix,n);Digest d{};SHA256(reinterpret_cast<unsigned char*>(msg),len,d.data());return d;}
uint64_t pref(const Digest&d){uint64_t n=0;for(int i=0;i<8;i++)n=(n<<8)|d[i];return n;}
std::string hex(const Digest&d){static const char* h="0123456789abcdef";std::string s;for(auto b:d){s.push_back(h[b>>4]);s.push_back(h[b&15]);}return s;}
struct __attribute__((packed)) Rec{uint64_t p;uint32_t ordinal;};static_assert(sizeof(Rec)==12);
struct Existing{std::string kind;uint32_t ordinal;Digest digest;bool seen=false;};
int main(){
 auto start=std::chrono::steady_clock::now();std::string line;std::unordered_multimap<uint64_t,Existing> existing;uint32_t samples=0,badSamples=0;
 while(std::getline(std::cin,line)){if(line=="END")break;std::istringstream is(line);char k;uint32_t ord;std::string type,raw;Digest d{};is>>k;if(k=='S'){is>>ord>>raw;if(!parseHex(raw,d)||ord<1||ord>N)return 2;samples++;badSamples+=cid(ord)!=d;}else if(k=='E'){is>>type>>ord>>raw;if(!parseHex(raw,d)||ord>N)return 2;existing.emplace(pref(d),Existing{type,ord,d});}else return 2;}
 if(samples<1000||badSamples)return 3;
 std::array<std::vector<Rec>,256> shards;for(auto&v:shards)v.reserve(101000);SHA256_CTX aggregate;SHA256_Init(&aggregate);uint32_t expected=0,conflicts=0;
 for(uint32_t o=1;o<=N;o++){const auto d=cid(o);SHA256_Update(&aggregate,d.data(),d.size());const uint64_t p=pref(d);shards[d[0]].push_back({p,o});auto r=existing.equal_range(p);for(auto it=r.first;it!=r.second;++it){auto&e=it->second;if(e.digest!=d)continue;e.seen=true;if((e.kind=="member"||e.kind=="alias")&&e.ordinal==o)expected++;else conflicts++;}}
 uint64_t count=0,dups=0,prefixGroups=0,prefixCandidates=0;size_t minShard=N,maxShard=0;
 for(auto&v:shards){count+=v.size();minShard=std::min(minShard,v.size());maxShard=std::max(maxShard,v.size());std::sort(v.begin(),v.end(),[](const Rec&a,const Rec&b){return a.p<b.p;});
  for(size_t i=0,j;i<v.size();i=j){j=i+1;while(j<v.size()&&v[j].p==v[i].p)j++;if(j-i>1){prefixGroups++;prefixCandidates+=j-i;std::vector<Digest> full;for(size_t k=i;k<j;k++)full.push_back(cid(v[k].ordinal));std::sort(full.begin(),full.end());for(size_t k=1;k<full.size();k++)if(full[k]==full[k-1])dups++;}}
  std::vector<Rec>().swap(v);
 }
 uint32_t missingExpected=0;for(auto&x:existing)if((x.second.kind=="member"||x.second.kind=="alias")&&!x.second.seen)missingExpected++;
 Digest rolling{};SHA256_Final(rolling.data(),&aggregate);struct rusage ru{};getrusage(RUSAGE_SELF,&ru);
 auto ms=std::chrono::duration_cast<std::chrono::milliseconds>(std::chrono::steady_clock::now()-start).count();
 std::cout<<"{\"generated\":"<<count<<",\"duplicateFullSha256\":"<<dups<<",\"prefixCollisionGroups\":"<<prefixGroups<<",\"prefixCandidatesRehashed\":"<<prefixCandidates<<",\"shards\":256,\"minShard\":"<<minShard<<",\"maxShard\":"<<maxShard<<",\"exactRuntimeSamples\":"<<samples<<",\"sampleMismatches\":"<<badSamples<<",\"existingNamespaceRows\":"<<existing.size()<<",\"expectedExistingMatches\":"<<expected<<",\"unexpectedExistingCollisions\":"<<conflicts<<",\"missingExpectedExisting\":"<<missingExpected<<",\"aggregateOrdinalSha256\":\""<<hex(rolling)<<"\",\"maxRssKiB\":"<<ru.ru_maxrss<<",\"elapsedMs\":"<<ms<<",\"writes\":0}"<<std::endl;
 return count!=N||dups||conflicts||missingExpected?1:0;
}
