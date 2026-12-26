"""Generate the four M45 street fronts, using Three.js world metres."""
import json
import math
from pathlib import Path
import sys

import bpy
from mathutils import Vector

# name, x / z from geometry.js, width, depth, height, frame, stone, canopy
SITES = [
    ('Post', -7.70,-1.10,5.40,4.35,3.95, 3,0,True),
    ('Archive',-7.80,16.7,6.15,5.80,5.95, 4,0,False),
    ('Telecom',7.70,-1.05,5.45,4.40,4.40,10,11,True),
    ('Civic',7.70,16.90,6.30,5.80,6.05,10,11,False),
]
STONE, METAL, GLASS = range(3)
SHINY={5,6,7,10}


def make_materials(path):
    image=bpy.data.images.load(str(path.resolve()))
    image.pack()
    result=[]
    for name,rough,metal in [('LimestoneAndOak',.80,.0),('BrushedMetal',.34,.59),
                             ('OuterGlazing',.16,.11)]:
        mat=bpy.data.materials.new(name)
        mat.use_nodes=True
        mat.use_backface_culling=True
        nodes=mat.node_tree.nodes
        shader=nodes.get('Principled BSDF')
        shader.inputs['Roughness'].default_value=rough
        shader.inputs['Metallic'].default_value=metal
        if name=='OuterGlazing':
            shader.inputs['Base Color'].default_value=(.12,.255,.284,1)
            shader.inputs['Alpha'].default_value=.105
            mat.surface_render_method='BLENDED'
        else:
            tex=nodes.new('ShaderNodeTexImage')
            tex.image=image
            tex.location=(-540,305)
            mat.node_tree.links.new(tex.outputs[0],shader.inputs['Base Color'])
        result.append(mat)
    return result


class Building:
    """u runs right, y up and d outward from each wall. Front and return are right-handed."""
    def __init__(self,spec):
        self.name,self.x,self.z,self.width,self.depth,self.height,self.trim,self.pale,self.awning=spec
        self.front=self.z-self.depth/2
        self.heritage=self.x<0
        self.accent=5 if self.heritage else 7
        self.side=False
        self.verts=[]
        self.faces=[]
        self.uvs=[]
        self.slots=[]
        self.dimensions=[]
        self.openings=[]

    def installed_depth(self,d):
        # Preserve all anchors (d=0) and the glass plane. Only the Civic
        # street return needs a shallow reveal beside the tree at (4.30,14.90).
        if self.side and self.name=='Civic' and d>=.049:
            return .049+.25*(d-.049)
        return d

    def point(self,u,y,d):
        d=self.installed_depth(d)
        if self.side:
            s=1 if self.x>0 else -1
            x,z=self.x-s*(self.width/2+d),-self.z+s*u
        else:
            x,z=self.x+u,-self.front+d
        return (x,-z,y) # glTF export converts Blender Z-up to Three.js Y-up

    def face(self,points,cell,along=False):
        # Each polygon has an independent UV island with a 9 px gutter.
        idx=len(self.verts)
        self.verts.extend(self.point(*p) for p in points)
        self.faces.append(tuple(range(idx,idx+len(points))))
        self.slots.append(GLASS if cell<0 else METAL if cell in SHINY else STONE)
        r,c=divmod(max(cell,0),4)
        lo,hi=.038,.962
        uv=[(lo,lo),(hi,lo),(hi,hi),(lo,hi)]
        if len(points)!=4:
            n=len(points)
            uv=[(.50+.44*math.cos(i*math.tau/n),.50+.44*math.sin(i*math.tau/n)) for i in range(n)]
        if along:uv=[(t,s) for s,t in uv]
        self.uvs.extend(((c+s)*.25,1-(r+1-t)*.25) for s,t in uv)

    def box(self,a,b,y,h,start,end,cell,bevel=0):
        assert b>a and h>y and end>start and start>.047 and y>=.028,(a,b,y,h,start,end)
        bevel=min(bevel,(b-a)*.4,(h-y)*.4,(end-start)*.8)
        self.dimensions.append([self.side,a,b,y,h,self.installed_depth(start),self.installed_depth(end)])
        def ring(d,inset=0):
            return [(a+inset,y+inset,d),(b-inset,y+inset,d),
                    (b-inset,h-inset,d),(a+inset,h-inset,d)]
        back=ring(start)
        mid=ring(end-bevel)
        front=ring(end,bevel)
        self.face(back[::-1],cell,b-a>h-y)
        self.face(front,cell,b-a>h-y)
        for i in range(4):
            j=(i+1)%4
            self.face([back[i],back[j],mid[j],mid[i]],cell)
            if bevel:self.face([mid[i],mid[j],front[j],front[i]],cell)

    def rod(self,start,end,radius,cell,segments=10):
        a,b=Vector(start),Vector(end)
        tangent=(b-a).normalized()
        x=tangent.orthogonal().normalized()
        y=tangent.cross(x)
        profile=[radius*(x*math.cos(i*math.tau/segments)+y*math.sin(i*math.tau/segments))
                 for i in range(segments)]
        p=[a+v for v in profile]
        q=[b+v for v in profile]
        self.face(p[::-1],cell)
        self.face(q,cell)
        for i in range(segments):
            j=(i+1)%segments
            self.face([p[i],p[j],q[j],q[i]],cell)

    def transom(self,c,a,b,base,high):
        # Fine, raised glazing bars. Bronze diamonds for the two brick buildings.
        B=self.box
        for sign in (-1,1):
            m=(c+(b if sign>0 else a))*.5
            mid=(base+high)/2
            if self.heritage:
                pts=[(m,base,.074),(m+.086,mid,.074),
                     (m,high,.074),(m-.086,mid,.074)]
                for v0,v1 in zip(pts,pts[1:]+pts[:1]):
                    self.rod(v0,v1,.0078,self.accent,6)
                B(m-.082,m+.082,mid-.004,mid+.004,.068,.08,self.accent)
                B(m-.014,m+.014,mid-.013,mid+.013,.080,.086,self.accent,.004)
            else:
                B(m-.009,m+.009,base,high,.061,.083,7,.002)
                B(m-.055,m+.055,base+.032,base+.045,.083,.093,7)

    def pull(self,c):
        B=self.box
        # Flush backplate hides the old painted pull even in grazing views.
        B(c-.038,c+.038,.793,1.373,.050,.063,6,.004)
        B(c-.033,c+.033,.799,1.367,.063,.071,self.accent,.003)
        B(c-.029,c+.029,.805,1.361,.071,.075,self.trim,.002)
        for y in (.833,1.333):
            self.rod((c,y,.075),(c,y,.078),.008,self.accent)
        for y in (.90,1.265):
            self.rod((c,y,.075),(c,y,.086),.029,self.accent,14)
            self.rod((c,y,.086),(c,y,.137),.011,6)
        self.rod((c,.866,.137),(c,1.299,.137),.018,self.accent,16)
        for y in (.872,.914,1.251,1.293):
            self.rod((c,y-.005,.137),(c,y+.005,.137),.0205,6,14)
        for y in (.861,1.299):
            self.rod((c,y,.137),(c,y+.005,.137),.014,self.accent)

    def opening(self,c,w,role):
        entry=role=='entry'
        low,high=(.135,2.43) if entry else (.64,2.39) if self.side else (.69,2.35)
        a,b=c-w*.5,c+w*.5
        # The easternmost Civic window abuts the existing Help Desk, whose
        # front extends 410 mm farther out. Stop all reveals before its wall.
        if self.name=='Civic' and role=='window' and c>0:
            b=2.336
            w=b-a
        B=self.box
        self.openings.append(dict(role=role,center=self.point(c,0,0),width=w,low=low,high=high))
        top=2.033 if entry else 1.982
        # Glazing is outside the M45 canvas bay (47 mm) and behind the new stop.
        g=.049
        self.face([(a,low+.018,g),(b,low+.018,g),(b,high,g),(a,high,g)],-1)
        for start,end in [(a-.064,a+.022),(b-.022,b+.064)]:
            B(start,end,low+(.024 if entry else .018),high+.012,.056,.136,self.trim,.007)
            B(start+.014,end-.014,low+.027,high-.002,.136,.148,self.trim,.005)
            pin=start+.024 if start<c else end-.024
            B(pin-.004,pin+.004,low+.036,high-.02,.148,.152,self.accent)
        B(a-.069,b+.069,high+.012,high+.086,.056,.144,self.trim,.006)
        B(a-.079,b+.079,high+.086,high+.114,.063,.166,self.pale,.004)
        B(a+.022,b-.022,high-.034,high+.012,.056,.112,self.trim,.004)
        B(a+.022,b-.022,top,top+.044,.056,.101,self.trim,.004)
        B(a+.025,b-.025,top+.003,top+.011,.101,.107,self.accent)
        B(c-.021,c+.021,top+.044,high-.034,.054,.100,self.trim,.003)
        self.transom(c,a,b,top+.044,high-.034)
        if entry:
            # The M45 placard remains legible between the four actual rails.
            t=c-w*.259
            B(t-.187,t+.187,1.163,1.181,.054,.082,self.trim,.003)
            B(t-.187,t+.187,1.345,1.363,.054,.082,self.trim,.003)
            for sign in (-1,1):
                u=t+sign*.179
                B(u-.008,u+.008,1.181,1.345,.054,.082,self.trim,.002)
                self.rod((t+sign*.121,1.363,.061),(t,1.483,.061),.004,self.accent,8)
                h=c+sign*(w/2+.025)
                for y in [.503,1.781]:
                    self.rod((h,y,.165),(h,y+.103,.165),.017,6,10)
                    self.rod((h,y+.045,.165),(h,y+.058,.165),.018,self.accent)
            self.rod((t,1.483,.051),(t,1.483,.073),.011,self.accent)
            self.rod((c+.112,.716,.051),(c+.112,.716,.070),.029,self.accent,16)
            self.rod((c+.112,.716,.070),(c+.112,.716,.074),.019,6,14)
            B(c+.103,c+.121,.713,.719,.074,.077,self.accent)
            B(a+.022,b-.022,low+.024,.245,.059,.098,self.trim,.004)
            for sign in (-1,1):
                x=c+sign*w*.25
                B(x-w*.25+.024,x+w*.25-.024,.251,.364,.062,.088,self.accent,.006)
                B(x-w*.25+.026,x+w*.25-.026,.365,.394,.059,.094,self.trim,.003)
                self.pull(c+sign*.108)
                B(c+sign*.012-.011,c+sign*.012+.011,.245,top,.054,.105,self.trim,.002)
            B(a-.077,b+.077,.049,low+.024,.085,.185,1,.008)
            B(a-.064,b+.064,low+.008,low+.021,.185,.191,self.accent)
        else:
            B(c-.025,c+.025,low+.045,top,.054,.108,self.trim,.004)
            B(c-.005,c+.005,low+.059,top-.005,.108,.112,self.accent)
            B(a+.022,b-.022,low+.018,low+.045,.056,.126,self.trim,.003)
            B(a-.094,b+.094,low-.081,low+.018,.085,.192,self.pale,.008)
            B(a-.097,b+.097,low-.094,low-.081,.082,.173,1,.003)
            B(a-.08,b+.08,low-.136,low-.094,.067,.146,self.trim,.005)
            # Recessed timber or enamel panels below the display, clear of the sill.
            floor=.184 if self.side else .169
            B(a-.062,b+.062,.055,floor-.014,.059,.128,1,.004)
            B(a-.062,b+.062,floor-.014,floor,.057,.137,self.pale,.002)
            span=(w+.124)/3
            for j in range(3):
                u=a-.062+span*j
                B(u+.003,u+span-.003,floor,low-.141,.058,.103,self.trim,.007)
                B(u+.034,u+span-.034,floor+.032,low-.175,.103,.114,
                  3 if self.heritage else 9,.009)
                B(u+.053,u+span-.053,low-.209,low-.202,.114,.117,self.accent)

    def clerestory(self,c,w,y,h):
        B=self.box
        a,b=c-w/2,c+w/2
        # Glazed headlight with an inset blind, in front of the old upper-floor paint.
        B(a+.005,b-.005,y+.025,h,.052,.054,2)
        for k in (a,b-.051):
            B(k,k+.051,y+.025,h,.059,.105,self.trim,.004)
        B(a-.012,b+.012,h,h+.06,.058,.122,self.pale,.005)
        B(a-.052,b+.052,y-.063,y+.025,.058,.151,self.pale,.005)
        B(c-.019,c+.019,y+.025,h-.184,.055,.092,self.trim,.003)
        B(c-.019,c+.019,h-.161,h,.055,.092,self.trim,.003)
        B(a+.051,b-.051,h-.184,h-.161,.054,.089,self.trim,.002)
        if self.heritage:
            B(c-.067,c+.067,h-.028,h+.08,.122,.161,self.pale,.006)

    def pier(self,x,high):
        B=self.box
        B(x-.069,x+.069,.405,high-.115,.064,.125,self.pale,.005)
        B(x-.028,x+.028,.468,high-.178,.125,.131,1,.002)
        B(x-.022,x+.022,.476,high-.186,.131,.138,self.pale,.002)
        for y,h,half,d in [(.053,.224,.105,.159),(.277,.084,.093,.151),
                           (.361,.044,.102,.169),(high-.115,.062,.09,.149),
                           (high-.053,.053,.107,.174)]:
            half=min(half,.081) if self.side else half
            B(x-half,x+half,y,y+h,.063,d,self.pale,.006)

    def valance(self):
        B=self.box
        span=(self.width-.22)/11
        for i in range(11):
            a=-self.width*.5+.11+i*span
            cell=(12 if i%2 else 13) if self.heritage else (15 if i%2 else 14)
            # Scallops meet the hem of the existing canvas at y=2.57.
            path=[(a,2.575,.725)]
            path.extend((a+span*j/10,2.554-.057*math.sin(j*math.pi/10),.725) for j in range(11))
            path.append((a+span,2.575,.725))
            for j in range(1,len(path)-1):
                self.face([path[0],path[j],path[j+1]],cell)
            for j in range(1,11):
                u,y,d=path[j]
                v,h,_=path[j+1]
                self.face([(u,y,d+.001),(v,h,d+.001),(v,h+.007,d+.001),(u,y+.007,d+.001)],0)
        self.rod((-.5*self.width+.11,2.617,.685),(.5*self.width-.11,2.617,.685),.023,6)
        for s in (-1,1):
            x=s*(self.width*.5-.126)
            B(x-.019,x+.019,2.303,2.409,.138,.161,6,.003)
            self.rod((x,2.356,.161),(x,2.617,.685),.018,6)
            self.rod((x,2.617,.685),(x,2.813,.105),.016,6)

    def cornice(self,w):
        B=self.box
        h=self.height
        for y,dy,reach,mat in [(h-.333,.069,.167,self.pale),(h-.264,.115,.111,self.trim),
                               (h-.149,.068,.153,self.pale),(h-.081,.045,.183,self.pale),
                               (h-.036,.052,.192,6)]:
            B(-w/2+.018,w/2-.018,y,y+dy,.064,reach,mat,.006)
        if self.heritage:
            count=round(w/.21)
            for j in range(count):
                x=-w/2+.116+(w-.232)*j/(count-1)
                B(x-.044,x+.044,h-.251,h-.149,.111,.145,self.pale,.003)
        else:
            B(-w/2+.021,w/2-.021,h-.254,h-.231,.111,.125,self.accent)

    def decorate(self):
        B=self.box
        w=self.width
        self.opening(0,1.44,'entry')
        for sign in (-1,1):
            self.opening(sign*w*.315,w*.247,'window')
            if self.name!='Civic' or sign<0:
                self.pier(sign*(w*.5-.126),2.551)
        # Three-dimensional shop sign rim stays outside the existing lettering.
        for y,h in [(2.719,.046),(3.501,.045)]:
            B(-w/2+.062,2.43 if self.name=="Civic" else w/2-.062,y,y+h,.057,.111,self.accent,.004)
        for sign in (-1,1):
            u=2.39 if self.name=="Civic" and sign>0 else sign*(w/2-.098)
            B(u-.036,u+.036,2.765,3.501,.062,.106,self.trim,.004)
        if self.awning:
            self.valance()
        else:
            B(-.943,.943,2.545,2.634,.064,.346,self.pale,.009)
            B(-.974,.974,2.634,2.68,.062,.374,6,.006)
            for s in (-1,1):
                x=s*.854
                B(x-.045,x+.045,2.411,2.545,.064,.176,self.pale,.007)
                B(x-.051,x+.051,2.499,2.545,.176,.239,self.pale,.004)
        if self.height>=5:
            for c in [-w*.315,0,w*.315]:
                self.clerestory(c,.809,3.869,4.564)
        self.cornice(w)
        self.side=True
        for sign in (-1,1):
            self.opening(sign*self.depth/4,self.depth/2-.54,'side')
        for x in (-self.depth/2+.096,0,self.depth/2-.096):
            self.pier(x,2.568)
        B(-self.depth/2+.022,self.depth/2-.022,2.568,2.627,.058,.161,self.pale,.005)
        for z in (.78,1.65,self.depth-.80):
            u=(self.depth/2-z)*(1 if self.x>0 else -1)
            self.clerestory(u,.555,self.height-1.218,self.height-.615)
        self.cornice(self.depth)

    def make(self,materials):
        data=bpy.data.meshes.new(self.name+'Details')
        data.from_pydata(self.verts,[],self.faces)
        assert not data.validate()
        for m in materials:data.materials.append(m)
        data.polygons.foreach_set('material_index',self.slots)
        layer=data.uv_layers.new(name='FacadeAtlas')
        layer.data.foreach_set('uv',[n for uv in self.uvs for n in uv])
        data.update()
        obj=bpy.data.objects.new(self.name+'FrontAndReturn',data)
        bpy.context.collection.objects.link(obj)
        return obj


def main():
    atlas,source,asset=map(Path,sys.argv[sys.argv.index('--')+1:])
    bpy.ops.wm.read_factory_settings(use_empty=True)
    mats=make_materials(atlas)
    for spec in SITES:
        part=Building(spec)
        part.decorate()
        part.make(mats)
        print(part.name,len(part.faces),len(part.openings))
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(source.resolve()),compress=True)
    bpy.ops.export_scene.gltf(filepath=str(asset.resolve()),export_format='GLB',export_yup=True,
                              export_texcoords=True,export_normals=True,export_materials='EXPORT',
                              export_animations=False,export_cameras=False,export_lights=False)


if __name__=='__main__':
    main()
