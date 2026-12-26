"""X and gameplay Z in metres. Height is the legacy tree height."""
BENCHES = [(-3.57, 9.80), (3.53, 13.22)]
PLANTERS = [(-3.74, 4.38), (3.74, 4.38), (-3.74, 14.20)]
TREES = [(-4.18, -4, 3.70), (4.25, -4.50, 4.55),
         (-4.27, 1.66, 3.25), (4.21, 1.62, 3.10),
         (-4.32, 9.25, 3.70), (4.38, 9.30, 4.10)]

# The west bench is close to the last west tree. Separate low grilles before
# fitting the bench boxes, to select the right furniture in Blender.
def landmark(x, height, z):
    for i, (u, v, _) in enumerate(TREES):
        if height < .07 and (x-u)**2 + (z-v)**2 < .311**2:
            return 'Grille_%02d' % (i+1)
    for i, (u, v) in enumerate(PLANTERS):
        if (x-u)**2 + (z-v)**2 < .39**2:
            return 'Planter_%02d' % (i+1)
    for i, (u, v) in enumerate(BENCHES):
        if abs(x-u) < .96 and abs(z-v) < .49:
            return 'Bench_%02d' % (i+1)
    raise ValueError((x, height, z))
