"""The star tree of the web sky: one rooted trunk, limbs that end inside the crown, blossom and stars that sit on it."""
import bpy, bmesh, math, random
from mathutils import Vector, noise

def build(name='StarTree'):
    rng = random.Random(11); V = Vector
    lin = lambda h: tuple((c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4) for c in (int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)))
    mix = lambda a, b, t: tuple(x + (y - x) * max(0, min(1, t)) for x, y in zip(a, b))
    bark = [lin(h) for h in ('#7a4660', '#b9776f')]; crown = [lin(h) for h in ('#a765b4', '#f08fbd', '#ffc9de')]; gold = [lin(h) for h in ('#ffb84a', '#ffe68c')]
    bm = bmesh.new(); col = bm.verts.layers.float_color.new('Col')
    def limb(points, radii, sides, flare=0):
        # Smooth the path, then sweep a ring along it.
        P, R = [], []
        for i in range(len(points) - 1):
            a, b, c, d = points[max(0, i - 1)], points[i], points[i + 1], points[min(len(points) - 1, i + 2)]
            for k in range(5):
                t = k / 5; P.append(.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3)); R.append(radii[i] + (radii[i + 1] - radii[i]) * t)
        P.append(points[-1]); R.append(radii[-1]); rings = []; side = V((1, 0, 0))
        for i, p in enumerate(P):
            along = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized(); side = (side - along * side.dot(along)).normalized(); up = along.cross(side); ring = []
            for s in range(sides):
                a = s / sides * math.tau; root = flare * math.exp(-max(0, p.z) * 9) * (.55 + .45 * math.cos(a * 5)) if flare else 0
                v = bm.verts.new(p + (side * math.cos(a) + up * math.sin(a)) * (R[i] * (1 + .10 * math.sin(a * 3 + i * .5)) + root)); v[col] = (*mix(bark[0], bark[1], .25 + .3 * p.z + .35 * math.cos(a * 3 + i * .5)), 1); ring.append(v)
            rings.append(ring)
        for a, b in zip(rings, rings[1:]):
            for s in range(sides): bm.faces.new((a[s], a[(s + 1) % sides], b[(s + 1) % sides], b[s])).smooth = True
        bm.faces.new(rings[-1]); bm.faces.new(rings[0][::-1])
    fork = V((.03, .02, 1.02))
    limb([V((0, 0, -.22)), V((0, 0, .05)), V((-.07, .02, .45)), V((.02, .03, .80)), fork, V((.06, 0, 1.42)), V((.02, 0, 1.85))], [.15, .125, .098, .090, .085, .062, .03], 14, .13)
    lobes = [((.02, 0, 1.98), .50, 4), ((-.40, .06, 1.62), .37, 4), ((.43, .02, 1.66), .38, 4), ((.04, -.36, 1.62), .36, 4), ((-.02, .38, 1.68), .37, 4), ((-.26, -.24, 2.02), .31, 3), ((.30, -.20, 2.08), .30, 3), ((.24, .28, 2.10), .30, 3), ((-.24, .26, 2.06), .30, 3), ((.60, -.22, 1.52), .22, 3), ((-.58, -.16, 1.50), .21, 3), ((-.42, .36, 1.50), .21, 3), ((.36, .38, 1.50), .22, 3)]
    for at, r, _ in lobes[1:5]:
        end = V(at); start = V((-.01, .025, .70 + rng.random() * .2)); limb([start, start.lerp(end, .45) + V((0, 0, -.05)), end], [.060, .046, .022], 8)
    shell = []  # points on the outside of the crown, with their normals
    for n, (at, r, fine) in enumerate(lobes):
        at = V(at); made = bmesh.ops.create_icosphere(bm, subdivisions=fine, radius=1)['verts']
        for v in made:
            d = v.co.normalized(); bump = 1 + .16 * noise.noise(d * 2.1 + V((n * 7, 0, 0))) + .07 * noise.noise(d * 5 + V((0, n * 5, 0))); p = at + V((d.x, d.y, d.z * .86)) * r * bump
            v.co = p; t = (p.z - 1.25) / 1.2 + .28 * d.z + .10 * noise.noise(p * 6); v[col] = (*(mix(crown[0], crown[1], t * 2.1) if t < .48 else mix(crown[1], crown[2], (t - .48) * 1.7)), 1)
            if all((p - V(b)).length > s * 1.02 for m, (b, s, _) in enumerate(lobes) if m != n): shell.append((p, d, r * r / len(made)))
        for f in {f for v in made for f in v.link_faces}: f.smooth = True
    # Blossom: small cupped petals standing out of the crown so its edge is never a bare ball.
    for p, d, _ in rng.choices(shell, [w for *_, w in shell], k=520):
        a = d.orthogonal().normalized(); a = (a * math.cos(k := rng.random() * 6.28) + d.cross(a) * math.sin(k)); b = d.cross(a); s = rng.uniform(.040, .070); p = p + (a + b) * rng.uniform(-.03, .03)
        tip = mix(crown[1], crown[2], rng.uniform(.3, 1.1)); vs = [bm.verts.new(p + a * s * x + b * s * y + d * s * z) for x, y, z in ((0, 0, -.3), (.5, .42, .25), (1.1, .52, .6), (1.6, .26, .85), (1.6, -.26, .85), (1.1, -.52, .6), (.5, -.42, .25), (1.0, 0, .38))]
        for v in vs: v[col] = (*tip, 1)
        for q in range(7): bm.faces.new((vs[q], vs[(q + 1) % 7], vs[7])).smooth = True
    # Stars: half sunk in the blossom, facing outwards, spread evenly.
    chosen = []
    for p, d, _ in sorted(shell, key=lambda _: rng.random()):
        if len(chosen) < 34 and d.z > -.45 and all((p - q).length > .24 for q, _ in chosen): chosen.append((p, d))
    for p, d in chosen:
        up = (V((0, 0, 1)) - d * d.z); up = up.normalized() if up.length > .1 else V((1, 0, 0)); side = up.cross(d); s = rng.uniform(.060, .088); c = p + d * .035; spin = rng.uniform(-.4, .4)
        rim = [bm.verts.new(c + (side * math.sin(a) + up * math.cos(a)) * s * (1 if i % 2 == 0 else .48)) for i in range(10) for a in [i / 10 * math.tau + spin]]; front, back = bm.verts.new(c + d * s * .38), bm.verts.new(c - d * s * .38)
        for v in rim: v[col] = (*gold[0], 1)
        for v in (front, back): v[col] = (*gold[1], 1)
        for i in range(10): bm.faces.new((rim[(i + 1) % 10], rim[i], front)); bm.faces.new((rim[i], rim[(i + 1) % 10], back))
    bmesh.ops.recalc_face_normals(bm, faces=[f for f in bm.faces if len(f.verts) > 3])
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); me.color_attributes.active_color_index = me.color_attributes.render_color_index = 0
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); return o

def bush(name='Bush'):
    """A round leafy bush, 1 m wide, closed all round and sunk a little below its origin."""
    rng = random.Random(5); V = Vector; bm = bmesh.new(); col = bm.verts.layers.float_color.new('Col')
    low, mid, top = (.020, .085, .040), (.075, .235, .050), (.26, .46, .09); mix = lambda a, b, t: tuple(x + (y - x) * max(0, min(1, t)) for x, y in zip(a, b)); shell = []
    lobes = [((0, 0, .26), .33), ((-.25, .05, .17), .23), ((.26, -.04, .18), .24), ((.04, -.25, .16), .22), ((-.04, .25, .17), .22), ((.14, .12, .42), .18), ((-.15, -.08, .40), .19)]
    for n, (at, r) in enumerate(lobes):
        at = V(at); made = bmesh.ops.create_icosphere(bm, subdivisions=3, radius=1)['verts']
        for v in made:
            d = v.co.normalized(); p = at + d * r * (1 + .14 * noise.noise(d * 2.4 + V((n * 7, 0, 0)))); v.co = p; t = p.z / .55 + .15 * noise.noise(p * 9); v[col] = (*(mix(low, mid, t * 2) if t < .5 else mix(mid, top, t * 2 - 1)), 1)
            if p.z > .02 and all((p - V(b)).length > s for m, (b, s) in enumerate(lobes) if m != n): shell.append((p, d))
        for f in {f for v in made for f in v.link_faces}: f.smooth = True
    for p, d in rng.choices(shell, k=260):
        a = d.orthogonal().normalized(); k = rng.random() * 6.28; a = a * math.cos(k) + d.cross(a) * math.sin(k); b = d.cross(a); s = rng.uniform(.028, .05); tone = mix(mid, top, p.z / .5 + rng.uniform(-.2, .5))
        vs = [bm.verts.new(p + a * s * x + b * s * y + d * s * z) for x, y, z in ((0, 0, -.3), (.8, .42, .4), (1.8, 0, .9), (.8, -.42, .4), (.85, 0, .22))]
        for v in vs: v[col] = (*tone, 1)
        for q in range(4): bm.faces.new((vs[q], vs[(q + 1) % 4], vs[4])).smooth = True
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); me.color_attributes.active_color_index = me.color_attributes.render_color_index = 0
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o); return o
