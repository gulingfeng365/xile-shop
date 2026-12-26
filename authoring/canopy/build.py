"""Rebuild 29 ginkgo trees around the M45 trunk positions, in world metres."""
import json,math,random
from pathlib import Path
import numpy as np
from export import Mesh,save
from check import check,lamps

here=Path(__file__).resolve().parent
anchors=json.loads((here/'anchors.json').read_text())
buildings=json.loads((here/'blocks.json').read_text())
assert len(anchors)==30
wood=Mesh('Ginkgo_Boughs')
leaf=Mesh('Ginkgo_Sprays')
up=np.array([0.,1.,0.])
def unit(v):return v/np.linalg.norm(v)
def bearing(a):return np.array([math.cos(a),0,math.sin(a)])


def shoot(path,radii,sides,tone):
    rings=[]
    side=np.array([1.,0,0])
    t=0.
    for i,(p,r) in enumerate(zip(path,radii,strict=True)):
        tangent=unit(path[min(i+1,len(path)-1)]-path[max(0,i-1)])
        if abs(np.dot(side,tangent))>.99:side=up
        front=unit(np.cross(tangent,side))
        side=unit(np.cross(front,tangent))
        row=[]
        if i:t+=np.linalg.norm(path[i-1]-p)/1.7
        for j in range(sides+1):
            angle=j*math.tau/sides
            norm=side*math.cos(angle)+front*math.sin(angle)
            tint=tone*min(1,.54+p[1]*.9)*(.92+.08*math.sin(5*angle))
            row.append(wood.vertex(p+r*norm,norm,(j/sides,t),(tint,)*3))
        if rings:
            for j in range(sides):
                wood.quad(rings[-1][j],rings[-1][j+1],row[j+1],row[j])
        rings.append(row)
    j=wood.vertex(path[-1],tangent,(.5,.5),(.57,)*3)
    for a,b in zip(row,row[1:]):wood.triangles.append((a,b,j))


def tree(t):
    rng=random.Random(3191+t['seed'])
    rand=rng.uniform
    x,z=t['x'],t['z']
    base=np.array([x,0.,-z])
    height=t['y']/.77
    scale=t['r']
    sign=abs(x)<6 and 9<z<9.5
    head=t['y']+.34+(.20 if sign else 0.)
    spread=scale*(.78 if sign else .99)
    # The old trunk is a 150 by 180 mm post. Its corners must remain inside
    # the bark up to the top of the post. Tree grilles have a 190 mm radius.
    end=.75*height
    fork=max(2.09,end-.64)
    top=head+.57*scale
    # Narrow the flare at the civic window, retaining the trunk axis.
    civic=(x,z)==(4.30,14.9)
    shoot([base+up*y for y in (.005,.088,.31,fork,end,end+.11,top)],
          [.151 if civic else .176,.146 if civic else .162,.141,.131,.127,.080,.019],12,rand(.82,1))
    # Limit each crown in the horizontal plane before placing it near facades.
    # Keep the sign corridor open at Qingshui Street and Songying Street.
    limits=[[-3,3],[-3,3]]
    for bx,bz,w,d,h in buildings:
        for axis,(c,perp,wh,depth) in enumerate(((bx-x,z-bz,w,d),(z-bz,bx-x,d,w))):
            clear=abs(c)-wh/2
            if 0<clear<2.5 and abs(perp)<depth/2+1.10:
                margin=.26 if bx==-7.7 and bz==7.2 else .14
                if (bx,bz)==(-7.80,16.7):margin=.23
                stop=max(.115,clear-margin)
                limits[axis][int(c>0)]=math.copysign(min(abs(limits[axis][int(c>0)]),stop),c)
    if sign:limits[1][0]=-.72
    lamps_near=[]
    for lx,lz in lamps:
        delta=[lx-x,z-lz]
        if math.hypot(*delta)<1.75:
            axis=int(abs(delta[1])>abs(delta[0]))
            lamps_near.append((axis*2,math.copysign(1,delta[axis]),abs(delta[axis])-.31))
    def trim(p):
        out=p-base
        for k,(low,high) in zip((0,2),limits):
            val=out[k]
            maxlen=high if val>0 else -low
            if maxlen<2.95:
                out[k]=maxlen*math.tanh(val/maxlen)
        for k,side,span in lamps_near:
            # Constrain low limbs on the lamp side of a trunk. Taper the
            # exclusion above the lantern rather than carving a box in the crown.
            if out[k]*side>0 and out[1]<4.4:
                room=span+max(0,out[1]-3.31)**2*2.35
                out[k]=side*room*math.tanh(side*out[k]/room)
        out[1]=max(2.045,out[1])
        return out+base
    def spray(root,theta,pitch,length,shade):
        d=bearing(theta)*math.cos(pitch)+up*math.sin(pitch)
        right=bearing(theta+math.pi/2)
        tilt=rand(-1.32,1.32)
        right=right*math.cos(tilt)+np.cross(right,d)*math.sin(tilt)
        centre=root+.47*d*length
        # Smooth card lighting follows the crown as a volume.
        normal=unit(centre-base-up*(head-.31*scale)+.21*up)
        if normal[1]<0:normal=unit(normal*np.array([1,-.36,1]))
        i=rng.randrange(4)
        ids=[]
        for u,v in [(0,1),(1,1),(1,0),(0,0)]:
            local=((u-.5)*.94*right+(1-v)*d)*length
            p=trim(root+local)
            uv=((i%2+.006+.988*u)*.5,(i//2+.006+.988*v)*.5)
            color=min(1,shade*(1-.34*v))
            ids.append(leaf.vertex(p,unit(normal+.36*local),uv,(color,color,color)))
        leaf.quad(*ids)
    phase=rand(-math.pi,math.pi)
    for i in range(14):
        section=i/13
        a=phase+2.39996*i+rand(-.24,.24)
        spread_here=spread*(1-.56*section**3)*rand(.84,1.05)
        level=head+scale*(-.33+section*.97)
        root=base+up*(fork+section*(top-fork)*.93)
        knuckle=base+bearing(a-.18)*spread_here*.33+up*(root[1]*.42+level*.58)
        tip=base+bearing(a)*spread_here*.66+up*level
        shoot([root,trim(knuckle),trim(tip)],[.054-.022*section,.031,.012],6,.78)
        for j in range(3):
            theta=a+(j-1)*.87+rand(-.2,.2)
            origin=knuckle if j!=1 else tip
            point=origin+bearing(theta)*(.22*spread_here)+up*rand(.02,.18)
            shoot([trim(origin),trim(point)],[.018,.005],4,.69)
            for k in range(4):
                angle=theta+(k-1.5)*.96+rand(-.27,.27)
                pitch=rand(-.30,.54)+k*.21
                length=rand(.39,.68)*scale
                spray(point,angle,pitch,length,rand(.79,1)*(.78+.22*section))
    for j in range(8):
        spray(base+up*top,j*.785,rand(.13,1.2),rand(.38,.55)*scale,1)


# One M45 tree is hidden *inside* the north supermarket. Retain it untouched.
selected=[t for t in anchors if (t['x'],t['z'])!=(-29,24.4)]
assert len(selected)==29
for anchor in selected:tree(anchor)
for mesh in (wood,leaf):check(mesh,buildings)
save(here.parents[1]/'site/three-walk/assets/xile-canopy.glb',[wood,leaf],[[t['x'],t['z']] for t in selected])
