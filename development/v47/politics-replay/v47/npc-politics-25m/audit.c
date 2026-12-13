// Independent, fixed-date C reconstruction of CIV38's political roll ONLY.
// No worker, network, SQL, account input, or supplied ticket/outcome. No TS/JS dependencies.
#include <stdint.h>
#include <stdbool.h>
#include <stdio.h>
#include <stdlib.h>
#include <assert.h>
#include <string.h>
#include <math.h>
#include <openssl/evp.h>
#include <time.h>
#include <sys/resource.h>
typedef uint32_t u;
enum {TARGET=25000000, WIDTH=250000, LIMIT=40000000, R=16777216};
static u salt(const char *s){
  unsigned char out[32]; if(!EVP_Digest(s,strlen(s),out,NULL,EVP_sha256(),NULL))abort();
  return ((u)out[0]<<24)|((u)out[1]<<16)|((u)out[2]<<8)|out[3];
}
static u mix(u x){x^=x>>16;x*=0x7feb352du;x^=x>>15;x*=0x846ca68bu;return x^(x>>16);}
static double rng(u k,u i){return ldexp((double)mix(k+0x9e3779b9u*i),-32);}
static int years(u p,u h,int pos,int slot){
  // Jan 1 2026 → Dec 13 2026 local. Natal February clamps have no effect on either boundary.
  int orig,shift=(int)(rng(p,2)*9)-4;
  if(pos==0)orig=19+(int)(rng(p,2)*70);
  else if(pos==1)orig=23+(int)(rng(h,1)*59)+(slot?shift:0);
  else{
    int a=25+(int)(rng(h,1)*40);
    orig=slot<2 ? a+(slot?shift:0) : (int)(rng(p,2)*(a>=50?29:a-21));
  }
  int m=(int)(rng(p,3)*12)+1;
  int d=1+(int)(rng(p,4)*31);
  return orig+(!(m==1&&d==1) && !(m==12&&d>13));
}
static double clamp(double x,double a,double b){return x<a?a:(x>b?b:x);}
typedef struct {u n[5];EVP_MD_CTX *md;} Acc;
static void clear(Acc *a){memset(a,0,sizeof *a);a->md=EVP_MD_CTX_new();if(!EVP_DigestInit_ex(a->md,EVP_sha256(),NULL))abort();}
static void add(Acc *a,int vote,unsigned char *buf){
 if(a->md&&!EVP_DigestUpdate(a->md,buf,12))abort();
 a->n[vote+3]++;
}
static void emit(Acc *a,char code,u start,u end){
 printf("%c %u %u",code,start,end);
 for(int j=0;j<5;j++)printf(" %u",a->n[j]);
 if(a->md){
   unsigned char d[32];if(!EVP_DigestFinal_ex(a->md,d,NULL))abort();
   putchar(' ');for(int j=0;j<32;j++)printf("%02x",d[j]);
   EVP_MD_CTX_free(a->md);a->md=NULL;
 }
 putchar('\n');
}
static double now(){struct timespec t;clock_gettime(CLOCK_MONOTONIC,&t);return t.tv_sec*1000.0+t.tv_nsec/1000000.0;}
#ifdef ROOTS
static EVP_MD_CTX *elig,*voteLog;
static u nextLo=0,prevPN=0,firstMember=0,bins[5];
static void printRoot(EVP_MD_CTX *ctx){
  unsigned char h[32];if(!EVP_DigestFinal_ex(ctx,h,NULL))abort();
  putchar(' ');for(int j=0;j<32;j++)printf("%02x",h[j]);
}
static void appendPolitical(u rank,u pn,u district,unsigned char bytes[12],int vote){
 const u span=50000;
 if(pn<=prevPN||rank>=TARGET)abort();
 if(rank%span==0){
   memset(bins,0,sizeof bins);firstMember=pn;nextLo=prevPN;
   if(!EVP_DigestInit_ex(elig,EVP_sha256(),NULL)||!EVP_DigestInit_ex(voteLog,EVP_sha256(),NULL))abort();
 }
 prevPN=pn;
 unsigned char e[]={bytes[0],bytes[1],bytes[2],bytes[3],bytes[5],district,bytes[4],vote!=-3};
 if(!EVP_DigestUpdate(elig,e,sizeof e))abort();
 if(vote!=-3){
    if(!EVP_DigestUpdate(voteLog,bytes,4)||!EVP_DigestUpdate(voteLog,bytes+6,5))abort();
 }
 bins[vote+3]++;
 if((rank+1)%span==0){
   printf("P %u %u %u %u %u %u",rank/span,rank+1-span,rank+1,nextLo,pn,firstMember);
   for(int j=0;j<5;j++){printf(" %u",bins[j]);}
   printRoot(elig);printRoot(voteLog);putchar('\n');
 }
}
#endif
int main(void){
#ifdef ROOTS
 elig=EVP_MD_CTX_new();voteLog=EVP_MD_CTX_new();
#endif
 const double start=now();
 const u population=salt("c38-census-1|xile-v1");
 const u turn=salt("[\"npc-civic-1\",\"xile-stream-25m-01\",\"silver-01\",\"turnout\"]");
 const u spoil=salt("[\"npc-civic-1\",\"xile-stream-25m-01\",\"silver-01\",\"invalid\"]");
 const u choose=salt("[\"npc-civic-1\",\"xile-stream-25m-01\",\"silver-01\",\"choice\"]");
 static const int heads[10]={0,1,1,3,3,3,6,6,6,6};
 Acc batch,districts[8],stations[128]={0};clear(&batch);
 for(int d=0;d<8;d++)clear(&districts[d]);
 u who=0,n=0,first=1;
 while(n<TARGET){
   if(who>=LIMIT)return 2;
   u i=who++,p=mix(i^population);double level=rng(p,6);
   if(level>=.04&&level<.70){
     int pos=heads[i%10],slot=i%10-pos;
     u home=mix((i-slot)^population^0x5246b35du);
     u district=(u)(rng(home,2)*8),station=district*16+(u)(rng(home,3)*16);
     int age=years(p,home,pos,slot);
     double service=.25+.5*rng(p,11),satisfaction=.23+.5*rng(p,12)+.24*(service-.5);
     double trust=.13+.65*rng(p,13)+.21*satisfaction;
     double z=clamp(rng(p,14)+rng(p,15)-1+.3*(service-.5),-1,1);
     int party=rng(p,16)<.31?-1:(int)clamp(floor((z+1)*2+rng(p,17)-.5),0,3);
     double part=clamp(.14+.5*rng(p,18)+.20*trust+.07*clamp((age-18)/25.,0,1)+.07*fabs(z),.04,.975);
     int bp=(int)floor(part*10000+.5),pref=(int)floor(z*100+.5);
     int vote=-3;
     if(age>=18){
       uint64_t t=mix(who^turn)>>8,b=mix(who^spoil)>>8,c=mix(who^choose)>>8;
       if(t*10000>=(uint64_t)bp*R)vote=-2;
       else if(b*10000<60ull*R)vote=-1;
       else vote=c*220<(uint64_t)(110+pref)*R?0:1;
     }
     unsigned char bytes[12]={who,who>>8,who>>16,who>>24,station,age,bp,bp>>8,pref,party,vote,1};
#ifdef ROOTS
     appendPolitical(n,who,district,bytes,vote);
#endif
     add(&batch,vote,bytes);add(&districts[district],vote,bytes);add(&stations[station],vote,bytes);
     n++;
   }
   if(who%WIDTH==0||n==TARGET){
     emit(&batch,'B',first,who);first=who+1;
     if(n<TARGET)clear(&batch);
   }
 }
 for(int d=0;d<8;d++)emit(&districts[d],'D',d,d);
 for(int s=0;s<128;s++)emit(&stations[s],'S',s,s);
#ifdef ROOTS
 if(prevPN!=who||n%50000!=0)return 1;
 EVP_MD_CTX_free(elig);EVP_MD_CTX_free(voteLog);
#endif
 fflush(stdout);
 struct rusage r;getrusage(RUSAGE_SELF,&r);
 double cpu=(r.ru_utime.tv_sec+r.ru_stime.tv_sec)*1000.0+(r.ru_utime.tv_usec+r.ru_stime.tv_usec)/1000.0;
 fprintf(stderr,"{\"visited\":%u,\"political\":%u,\"wallMs\":%.3f,\"cpuMs\":%.3f,\"maxRssKiB\":%ld}\n",who,n,now()-start,cpu,r.ru_maxrss);
 return 0;
}
