"""Loft products in metres. Local Y up, +Z faces the purchaser."""
import math as m
import numpy as np


class Batch:
    def __init__(self, sku):
        self.sku=sku
        self.pos=[]
        self.uv=[]
        self.colors=[]
        self.faces=[]

    def vertex(self,xyz,uv,shade=1):
        self.pos.append(xyz)
        self.uv.append(((self.sku*512+uv[0])/2048,uv[1]/1024))
        self.colors.append(shade)
        return len(self.pos)-1

    def patch(self,rows):
        for low,high in zip(rows,rows[1:]):
            for a,b,c,d in zip(low,low[1:],high[1:],high):
                self.faces.extend([(a,b,c),(a,c,d)])

    def cap(self,ring,y,swatch,up=True):
        # New hard edge at the rolled top or base.
        uv=(32+swatch*64,704)
        mid=self.vertex((0,y,0),uv)
        ids=[self.vertex(self.pos[n],uv) for n in ring]
        for a,b in zip(ids,ids[1:]+ids[:1]):
            self.faces.append((mid,a,b) if up else (mid,b,a))

    def spin(self,profile,sides,uvmode):
        rows=[]
        for y,r,t,s in profile:
            row=[]
            for k in range(sides+1):
                u=k/sides
                a=(u-.5)*m.tau
                # Put the seam on the back. Centre the main panel within 110 degrees.
                if uvmode=='label':
                    v=abs(u-.5)
                    x=min(v,.177)*899+max(0,v-.177)*258
                    uv=(256+m.copysign(x,u-.5),t)
                elif uvmode=='knurl':
                    uv=(12+u*488,t)
                else:
                    uv=(32+64*t,704)
                row.append(self.vertex((r*m.sin(a),y,r*m.cos(a)),uv,s))
            rows.append(row)
        self.patch(rows)
        return rows

    def carton(self):
        # Square dairy pack with chamfered vertical seams and gable ridge.
        rings=[(0,.049,.042,633,.52),(.003,.051,.044,623,.88),(.013,.051,.044,594,1),
               (.185,.051,.044,15,1),(.187,.0505,.0435,10,.95)]
        def corners(w,d):
            c=.0025
            return [(-w+c,d),(w-c,d),(w,d-c),(w,-d+c),(w-c,-d),(-w+c,-d),(-w,-d+c),(-w,d-c)]
        bottom=[]
        for j in range(8):
            rows=[]
            for h,w,d,y,s in rings:
                points=corners(w,d)
                px=[(98,414),(414,419),(419,505),(505,506),(504,421),(91,96),(6,93),(93,98)][j]
                row=[]
                for q in range(2):
                    x,z=points[(j+q)%8]
                    row.append(self.vertex((x,h,z),(px[q],y),s*(1 if j%2==0 else .88)))
                if h==0:bottom.append(row[0])
                rows.append(row)
            self.patch(rows)
        self.cap(bottom,0,1,False)
        # Interlocking triangular end flaps follow the actual chamfered rim.
        def face(pts,swatch,shade=1):
            idx=[self.vertex(p,(32+64*swatch,704),shade) for p in pts]
            for b,c in zip(idx[1:],idx[2:]):self.faces.append((idx[0],b,c))
        base=[(x,.187,z) for x,z in corners(.0505,.0435)]
        seam=[(-.048,.226,.0018),(.048,.226,.0018),(.048,.226,-.0018),(-.048,.226,-.0018)]
        for i,j in [(0,0),(4,2)]:
            face([base[i],base[i+1],seam[j+1],seam[j]],2)
        for i,j in [(1,1),(5,3)]:
            z=(j+1)%4
            fold=(.033 if j==1 else -.033,.198,0)
            panel=[base[i],base[i+1],base[i+2],base[(i+3)%8],seam[z],seam[j]]
            for k,cur in enumerate(panel):
                face([cur,panel[(k+1)%6],fold],0,.74 if k in (1,4) else 1)
        for i,pt in enumerate(seam):
            q=seam[(i+1)%4]
            face([pt,q,(q[0],.238,q[2]),(pt[0],.238,pt[2])],1)
        face([(x,.238,z) for x,y,z in seam],0)

    def tin(self):
        rows=self.spin([(0,.055,3,.5),(.002,.058,3,.84),(.005,.058,3,1),(.006,.056,7,.85)],20,'trim')
        self.cap(rows[0][:-1],0,7,False)
        self.spin([(.006,.056,628,.61),(.013,.056,605,.97),(.137,.056,22,1),(.143,.056,10,.74)],20,'label')
        rims=self.spin([(.143,.056,7,.65),(.144,.058,3,1),(.147,.058,3,.96),(.148,.057,1,1),
                        (.159,.057,1,1),(.161,.058,3,1),(.164,.058,3,.95),(.165,.055,3,1),
                        (.165,.050,3,.95),(.163,.048,3,.79)],20,'trim')
        self.cap(rims[-1][:-1],.163,3)

    def juice(self):
        p=self.spin([(0,.041,7,.62),(.003,.046,4,.86),(.011,.048,4,1),(.016,.047,4,.92),
                     (.020,.048,4,1),(.027,.048,4,1),(.030,.046,4,.9),(.034,.046,4,1)],20,'trim')
        self.cap(p[0][:-1],0,7,False)
        self.spin([(.034,.046,627,.89),(.037,.0467,612,1),(.140,.0467,24,1),(.143,.046,8,.94)],20,'label')
        self.spin([(.143,.046,4,.8),(.147,.0485,4,1),(.154,.0485,4,1),(.157,.0475,4,.91),(.161,.048,4,.97),
                   (.172,.047,4,1),(.183,.043,4,1),(.202,.025,4,1),(.209,.022,4,.96),(.213,.021,4,.93),
                   (.214,.024,6,.83),(.216,.024,6,.87),(.217,.021,4,.82),(.220,.021,5,.8),
                   (.221,.023,5,.86),(.224,.023,5,.86),(.225,.022,7,.69),(.226,.023,5,.9)],20,'trim')
        self.spin([(.226,.023,873,.91),(.244,.023,798,1)],20,'knurl')
        p=self.spin([(.244,.023,5,1),(.246,.0215,5,1),(.246,.019,5,.95)],20,'trim')
        self.cap(p[-1][:-1],.246,5)

    def pouch(self):
        # Gusseted base, fill bulge, shoulder wrinkles, narrow crimp and tear notch.
        rings=[(0,.055,.032,634,.51),(.006,.060,.038,613,.8),(.017,.063,.039,590,.98),
               (.056,.065,.041,487,1),(.124,.064,.040,282,1),(.165,.064,.031,161,.98),
               (.181,.066,.015,116,.93),(.193,.069,.004,76,1),(.197,.069,.003,62,.84),
               (.199,.067,.0025,58,1),(.201,.069,.0025,50,.87),(.216,.069,.002,6,1)]
        rows=[]
        for j,(h,w,d,y,s) in enumerate(rings):
            row=[]
            for k in range(21):
                a=(k/20-.5)*m.tau
                def soft(x):return m.copysign(abs(x)**.57,x)
                u=soft(m.sin(a))
                v=soft(m.cos(a))
                bellows=.8 if k in (5,15) and j<8 else 1
                wrinkle=.0028*m.sin(10*u+15*h)*m.cos(74*h) if 0<j<8 else 0
                pos=(w*u*bellows,h,(d+wrinkle)*v)
                x=256+151*u if 5<=k<=15 else 254+240*u
                row.append(self.vertex(pos,(x,y),s*(1+5*wrinkle)))
            rows.append(row)
        self.patch(rows)
        self.cap(rows[0][:-1],0,7,False)
        self.cap(rows[-1][:-1],.216,0)
