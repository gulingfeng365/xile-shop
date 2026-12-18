"""Local edits in glTF rest metres. Shared across Blender and the runtime export."""
import numpy as np


def bell(x):
    return np.exp(-x*x)


def smooth(x):
    t = np.clip(x, 0, 1)
    return t*t*(3-2*t)


def sculpt(points, material):
    p = np.asarray(points, dtype=float).copy()
    x, y, z = p.copy().T
    a = abs(x)
    if material == 2:  # keep the entire shoe and ground sampling unchanged
        return p
    if material == 1:
        # Shoulder seam sits across two UV islands. Use the same field for the
        # front, back and sleeve and taper off before the elbow and the wrist.
        outer = smooth((a-.09)/.13) * smooth((.38-a)/.15)
        shoulder = bell((y-1.465)/.09)*outer
        torso = smooth((.254-a)/.062)
        seam = bell((a-.182)/.025)*bell((y-1.475)/.06)
        waist = bell((y-1.104)/.115)*torso
        volume = bell((y-1.299)/.123)*torso
        collar = bell((y-1.515)/.084)*smooth((.155-a)/.05)
        gather = bell((y-.998)/.07)*torso
        pleat = np.sin(37*x+68*y-13*z+.3)*gather
        p[:,0] -= .004*np.tanh(x/.025)*collar
        p[:,0] += np.tanh(x/.074)*(.005*shoulder-.009*waist+.002*volume+.0035*pleat)
        p[:,1] += -.009*shoulder-.003*seam+.008*collar+.01*gather
        p[:,2] += (z-.025)*(.056*volume-.046*waist+.05*shoulder+.045*collar)
        p[:,2] += np.tanh((z-.025)*20)*(.003*pleat-.002*seam)
        arm = smooth((a-.24)/.095)
        crease = .055*np.sin(115*a-26*y+18*z)*bell((a-.395)/.067)
        loosen = (.026+crease-.06*bell((a-.528)/.032))*arm
        p[:,1] += (y-(1.45-.84*(a-.2)))*loosen
        p[:,2] += (z-(.023+.48*(a-.2)))*loosen
        # Retain the back armhole hinge. At the peak of each swing this
        # small transition between chest and humerus is almost edge-on.
        armhole = smooth((.081-abs(a-.222))/.055)
        armhole *= smooth((.106-abs(y-1.351))/.072)*smooth((.016-z)/.072)
        return p+(np.column_stack((x,y,z))-p)*armhole[:,None]

    # Move the eyelids, eyeballs, lashes, brows and skin together.
    head = smooth((y-1.54)/.105)
    front = smooth((z-.078)/.049)
    chin = bell((y-1.563)/.045)*front
    jaw = bell((y-1.6)/.04)*smooth((z-.033)/.064)
    mouth = bell((y-1.604)/.019)*front
    cheek = bell((a-.043)/.02)*bell((y-1.652)/.028)*front
    neck = bell((y-1.547)/.049)*smooth((.103-a)/.025)*smooth((.113-z)/.025)
    eye = bell((a-.032)/.017)*bell((y-1.682)/.013)*front
    nose = bell(a/.013)*bell((y-1.648)/.022)*front
    p[:,0] += x*(.02*head+.03*jaw+.009*cheek-.04*neck+.016*mouth*bell(a/.033))
    p[:,1] += .007*chin+.004*jaw+.0025*mouth*bell((a-.024)/.012)
    p[:,1] -= (y-1.605)*.16*mouth*bell(a/.03)
    p[:,1] += .043*(y-1.682)*eye-.003*head
    # Slightly unequal arches and a shallow brow, with lids following the globe.
    brow = bell((y-1.697)/.009)*bell((a-.031)/.024)*front
    p[:,1] += .00125*np.tanh(x/.025)*brow-.00065*eye
    p[:,2] += .0021*brow-.00155*eye
    p[:,0] -= np.tanh(x/.007)*.05*(a-.032)*eye
    # Taper the helix at the top and bring the lobes closer to the jaw.
    ear = smooth((a-.069)/.015)*bell((y-1.665)/.041)*bell((z-.063)/.044)
    p[:,0] -= np.tanh(x/.007)*ear*(.0032+.0017*bell((y-1.687)/.009))
    p[:,1] += ear*(1.665-y)*.089
    p[:,2] += .0018*ear*np.tanh((y-1.662)/.013)
    p[:,2] += .0018*cheek+.0018*nose+.0037*chin-.0026*mouth*bell(a/.032)
    p[:,2] -= .009*head*smooth((y-1.69)/.065)*front + (z-.03)*.055*neck
    if material == 3:
        # Lift the part, sweep the front to one side and taper the nape.
        crest = smooth((y-1.702)/.099)
        comb = (bell((x+.022)/.054)+.25)*smooth((z-.012)/.088)
        fringe = front * smooth((y-1.717)/.039) * smooth((1.814-y)/.032)
        part = bell((x-.029+.13*(z-.1))/.009)
        p[:,0] += -.009*crest*comb+.035*x*crest
        p[:,1] += .011*crest*comb-.005*part*crest-.021*fringe*bell((x+.014)/.055)
        # Break up the ruler-straight front edge without displacing the scalp.
        wisps = fringe*smooth((1.79-y)/.032)
        p[:,1] += (.00062*np.sin(380*x+14*z)+.0004*np.sin(718*x-12*z))*wisps
        p[:,2] += .018*fringe+.006*comb*crest-.003*part*fringe
    # Bring the standing silhouette closer to 7.3 heads. Taper the adjustment
    # behind the jaw so the neck remains seated in the original skeleton.
    weight = smooth((y-1.512)/.073)
    p[:,0] *= 1-.021*weight
    p[:,1] -= .043*(p[:,1]-1.691)*weight
    p[:,2] -= .021*(p[:,2]-.064)*weight
    return p


def sculpt_normals(points, normals, material):
    # Inverse-transpose Jacobian retains custom seam normals on soft skin and
    # alpha cards. No face averaging across eyelids or the jacket lapel.
    eps = 1e-5
    p = points.astype(float)
    columns = [(sculpt(p+d, material)-sculpt(p-d, material))/(2*eps)
               for d in eps*np.eye(3)]
    jacobian_t = np.stack(columns, axis=1)
    result = np.linalg.solve(jacobian_t, normals[..., None]).squeeze(-1)
    return result/np.maximum(np.linalg.norm(result, axis=1, keepdims=True), 1e-12)
