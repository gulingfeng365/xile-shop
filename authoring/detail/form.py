import numpy as np
def shape(v,mat):
    """Rest coordinates in glTF metres. Abrupt masks would split UV seams."""
    x,y,z=v.copy().T
    a=abs(x)
    def fade(t):
        u=np.clip(t,0,1)
        return u*u*(3-2*u)
    def bell(t):return np.exp(-t*t)
    if mat not in (1,2):
        head=fade((y-1.53)/.09)
        v[:,0]-=.035*x*head
        v[:,2]-=.035*(z-.05)*head
        v[:,1]+=.009*head
        v[:,0]+=.054*x*bell((y-1.545)/.046)*fade((.12-a)/.035)
    if mat!=1:return
    shoulder=bell((y-1.46)/.104)*fade((a-.076)/.12)*fade((.38-a)/.16)
    waist=bell((y-1.086)/.135)*fade((.28-a)/.08)
    sleeve=fade((a-.26)/.12)
    cuff=bell((a-.51)/.037)
    fold=.004*np.sin(101*y+22*x+6*np.sin(8*z))*bell((y-1.026)/.103)
    pleat=.0038*np.sin(128*a+37*y-17*z)*sleeve
    v[:,0]+=np.sign(x)*(.012*shoulder-.011*waist+fold)
    v[:,1]+=.009*shoulder+.013*bell((y-.922)/.066)*fade((.27-a)/.06)
    v[:,2]+=(z+.015)*(.065*shoulder-.048*waist)+np.tanh(26*z)*fold
    for k in (1,2):
        center=(1.46-.84*(a-.2)) if k==1 else (.025+.48*(a-.2))
        v[:,k]+=(v[:,k]-center)*(pleat*9-.057*cuff)

if __name__=='__main__':
    import bpy,sys,os
    obj=bpy.data.objects['WalkerSkin']
    obj.shape_key_add(name='Basis')
    key=obj.shape_key_add(name='Field jacket fit')
    for i in range(len(obj.data.materials)):
        ids=sorted({j for p in obj.data.polygons if p.material_index==i for j in p.vertices})
        xyz=np.array([obj.data.vertices[j].co[:] for j in ids])
        v=xyz[:,[0,2,1]].copy();v[:,2]*=-1
        shape(v,i)
        for j,(x,y,z) in zip(ids,v):key.data[j].co=(x,-z,y)
    key.value=1
    bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(sys.argv[-1]),compress=True)
