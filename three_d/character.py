"""Realistic 3D characters from free MakeHuman (CC0) data, rendered with Blender.

    python3 three_d/character.py keeper neutral out/keeper.png

Builds a human from the MakeHuman base mesh (body-shape targets, posed arms,
fitted eyes, teeth), adds skin with pores and colour variation, strand hair and
eyebrows, period clothing and facial expressions (MakeHuman expression units as
shape keys), then lights it with a real Poly Haven 360 location and renders.
Uses an NVIDIA GPU when one is available.
"""
import os, sys, math, time
import numpy as np
import bpy

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MH = os.path.join(ROOT, "assets/makehuman/makehuman/data")

# ----------------------------------------------------------------- presets
CHARACTERS = {
    "keeper": dict(gender=1.0, age=48, muscle=0.5, weight=0.65, race="caucasian",
                   skin=(0.78, 0.55, 0.44), hair=(0.16, 0.10, 0.055), hair_style="periwig",
                   coat=(0.07, 0.12, 0.08), cravat=True, buttons=(0.75, 0.55, 0.2), stubble=0.6,
                   location="castle_zavelstein_cellar", yaw=0, warm=True),
    "king": dict(gender=1.0, age=45, muscle=0.5, weight=0.5, race="caucasian",
                 skin=(0.8, 0.58, 0.47), hair=(0.03, 0.025, 0.022), hair_style="periwig",
                 coat=(0.45, 0.03, 0.05), cravat=True, buttons=(0.85, 0.65, 0.2), stubble=0.0,
                 location="old_hall", yaw=0, warm=False),
    "you": dict(gender=1.0, age=24, muscle=0.5, weight=0.45, race="caucasian",
                skin=(0.8, 0.6, 0.5), hair=(0.09, 0.06, 0.04), hair_style="short",
                coat=(0.75, 0.22, 0.03), cravat=False, buttons=None, stubble=0.15,
                location="comfy_cafe", yaw=120, warm=False),
}

# mood -> expression-unit weights (MakeHuman target names without side)
MOODS = {
    "neutral": {},
    "talk": {"mouth-open": 0.45},
    "shock": {"mouth-open": 0.8, "eye-*-opened-up": 0.8, "eyebrows-*-up": 1.0},
    "annoyed": {"eye-*-slit": 0.55, "eyebrows-*-down": 0.5, "mouth-depression": 0.4},
    "proud": {"mouth-corner-puller": 0.6, "eye-*-slit": 0.25, "eyebrows-*-extern-up": 0.4},
    "angry": {"eyebrows-*-down": 1.0, "mouth-open": 0.5, "mouth-retraction": 0.5, "nose-compression": 0.5},
    "disgust": {"nose-compression": 0.8, "mouth-upward-retraction": 0.6, "eye-*-slit": 0.4, "eyebrows-*-down": 0.4},
    "blink": {"eye-*-closure": 1.0},
}


# ----------------------------------------------------------------- mesh data
def parse_obj(path):
    V, VT, F = [], [], []
    group = None
    for line in open(path):
        if line.startswith("v "):
            V.append([float(x) for x in line.split()[1:4]])
        elif line.startswith("vt "):
            VT.append([float(x) for x in line.split()[1:3]])
        elif line.startswith("g "):
            group = line.split()[1]
        elif line.startswith("f "):
            parts = [p.split("/") for p in line.split()[1:]]
            F.append((group, [int(p[0]) - 1 for p in parts],
                      [int(p[1]) - 1 if len(p) > 1 and p[1] else -1 for p in parts]))
    return np.array(V), np.array(VT) if VT else np.zeros((0, 2)), F


def load_target(path):
    idx, d = [], []
    for line in open(path):
        if line[:1].isdigit():
            p = line.split()
            idx.append(int(p[0]))
            d.append([float(p[1]), float(p[2]), float(p[3])])
    return np.array(idx, int), np.array(d)


def add_target(V, path, w):
    if w <= 0 or not os.path.exists(path):
        return
    i, d = load_target(path)
    if len(i):
        V[i] += d * w


def macro_shape(V, c):
    t = os.path.join(MH, "targets/macrodetails")
    g = "male" if c["gender"] >= 0.5 else "female"
    age = c["age"]
    if age <= 25:
        ages = {"young": 1.0}
    else:
        o = min(1.0, (age - 25) / (90 - 25))
        ages = {"young": 1 - o, "old": o}
    musc = {"averagemuscle": 1.0}
    wt = c["weight"]
    weights = {"maxweight": max(0, (wt - 0.5) * 2), "averageweight": 1 - abs(wt - 0.5) * 2,
               "minweight": max(0, (0.5 - wt) * 2)}
    for a, aw in ages.items():
        for m, mw in musc.items():
            for w_, ww in weights.items():
                add_target(V, os.path.join(t, f"universal-{g}-{a}-{m}-{w_}.target"), aw * mw * ww)
        add_target(V, os.path.join(t, f"{c['race']}-{g}-{a}.target"), aw)


def arms_down(V, groups_v, angle_deg=48):
    """Rotate each arm down around its shoulder joint, blended near the shoulder."""
    for side in (1, -1):
        sh = V[list(groups_v["joint-l-shoulder" if side > 0 else "joint-r-shoulder"])].mean(0)
        x = V[:, 0] * side
        w = np.clip((x - (sh[0] * side - 0.35)) / 0.7, 0, 1)
        w = w * w * (3 - 2 * w)
        w[V[:, 1] < sh[1] - 2.8] *= (V[:, 0] * side > sh[0] * side + 0.2)[V[:, 1] < sh[1] - 2.8]  # not the hips
        a = -math.radians(angle_deg) * side
        rel = V - sh
        xr = rel[:, 0] * math.cos(a) - rel[:, 1] * math.sin(a)
        yr = rel[:, 0] * math.sin(a) + rel[:, 1] * math.cos(a)
        V[:, 0] = V[:, 0] * (1 - w) + (xr + sh[0]) * w
        V[:, 1] = V[:, 1] * (1 - w) + (yr + sh[1]) * w


def fit_proxy(mhclo, V):
    """MakeHuman .mhclo: each proxy vertex = weighted base vertices + scaled offset."""
    base = os.path.dirname(mhclo)
    scales, refs, obj_file, in_verts = {}, [], None, False
    for line in open(mhclo):
        p = line.split()
        if not p or p[0].startswith("#"):
            continue
        if p[0] in ("x_scale", "y_scale", "z_scale"):
            a, b, den = int(p[1]), int(p[2]), float(p[3])
            ax = "xyz".index(p[0][0])
            scales[ax] = abs(V[a, ax] - V[b, ax]) / den
        elif p[0] == "obj_file":
            obj_file = os.path.join(base, p[1])
        elif p[0] == "verts":
            in_verts = True
        elif in_verts and len(p) == 9:
            refs.append(p)
        elif in_verts and len(p) == 1 and p[0].isdigit():
            refs.append([p[0], p[0], p[0], "1", "0", "0", "0", "0", "0"])
        elif in_verts and not p[0].lstrip("-").replace(".", "").isdigit():
            in_verts = False
    sc = np.array([scales.get(0, 1), scales.get(1, 1), scales.get(2, 1)])
    out = []
    for r in refs:
        i = [int(r[0]), int(r[1]), int(r[2])]
        w = [float(r[3]), float(r[4]), float(r[5])]
        off = np.array([float(r[6]), float(r[7]), float(r[8])]) * sc
        out.append(w[0] * V[i[0]] + w[1] * V[i[1]] + w[2] * V[i[2]] + off)
    pv, pvt, pf = parse_obj(obj_file)
    return np.array(out), pvt, pf


def to_blender(P):
    return np.stack([P[:, 0], -P[:, 2], P[:, 1]], 1)


def make_mesh(name, V, VT, faces, mat_for_face=None):
    used = sorted({i for _, f, _ in faces for i in f})
    remap = {v: k for k, v in enumerate(used)}
    me = bpy.data.meshes.new(name)
    me.from_pydata(to_blender(V[used]).tolist(), [], [[remap[i] for i in f] for _, f, _ in faces])
    if len(VT):
        uv = me.uv_layers.new(name="UVMap")
        k = 0
        for _, f, t in faces:
            for ti in t:
                uv.data[k].uv = VT[ti] if ti >= 0 else (0, 0)
                k += 1
    if mat_for_face:
        for poly, (g, _, _) in zip(me.polygons, faces):
            poly.material_index = mat_for_face(g)
    for p in me.polygons:
        p.use_smooth = True
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    return ob, used


# ----------------------------------------------------------------- materials
def node_mat(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    return m, m.node_tree.nodes, m.node_tree.links, m.node_tree.nodes["Principled BSDF"]


def skin_material(col, stubble):
    m, N, L, p = node_mat("skin")
    attr = N.new("ShaderNodeAttribute"); attr.attribute_name = "tint"
    mix = N.new("ShaderNodeMix"); mix.data_type = "RGBA"; mix.blend_type = "MULTIPLY"
    mix.inputs["Factor"].default_value = 1.0
    mix.inputs[6].default_value = (*col, 1)
    L.new(attr.outputs["Color"], mix.inputs[7])
    noise = N.new("ShaderNodeTexNoise"); noise.inputs["Scale"].default_value = 3.0
    mv = N.new("ShaderNodeMix"); mv.data_type = "RGBA"; mv.blend_type = "MULTIPLY"
    mv.inputs["Factor"].default_value = 0.12
    L.new(mix.outputs[2], mv.inputs[6]); L.new(noise.outputs["Color"], mv.inputs[7])
    L.new(mv.outputs[2], p.inputs["Base Color"])
    p.inputs["Subsurface Weight"].default_value = 0.22
    p.inputs["Subsurface Radius"].default_value = (1.0, 0.4, 0.25)
    p.inputs["Subsurface Scale"].default_value = 0.04
    p.inputs["Specular IOR Level"].default_value = 0.45
    pores = N.new("ShaderNodeTexNoise"); pores.inputs["Scale"].default_value = 260.0
    pores.inputs["Detail"].default_value = 4.0
    rough = N.new("ShaderNodeMapRange"); rough.inputs["To Min"].default_value = 0.38
    rough.inputs["To Max"].default_value = 0.62
    L.new(pores.outputs["Fac"], rough.inputs["Value"]); L.new(rough.outputs["Result"], p.inputs["Roughness"])
    bump = N.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.18
    bump.inputs["Distance"].default_value = 0.002
    L.new(pores.outputs["Fac"], bump.inputs["Height"]); L.new(bump.outputs["Normal"], p.inputs["Normal"])
    return m


def simple_mat(name, col, rough=0.5, sss=0.0, metallic=0.0, bump_scale=0.0, bump=0.0):
    m, N, L, p = node_mat(name)
    p.inputs["Base Color"].default_value = (*col, 1)
    p.inputs["Roughness"].default_value = rough
    p.inputs["Metallic"].default_value = metallic
    if sss:
        p.inputs["Subsurface Weight"].default_value = sss
        p.inputs["Subsurface Scale"].default_value = 0.02
    if bump:
        tex = N.new("ShaderNodeTexWave") if bump_scale < 0 else N.new("ShaderNodeTexNoise")
        tex.inputs["Scale"].default_value = abs(bump_scale)
        b = N.new("ShaderNodeBump"); b.inputs["Strength"].default_value = bump
        L.new(tex.outputs["Fac"], b.inputs["Height"]); L.new(b.outputs["Normal"], p.inputs["Normal"])
    return m


def hair_material(col):
    m = bpy.data.materials.new("hair"); m.use_nodes = True
    N, L = m.node_tree.nodes, m.node_tree.links
    N.remove(N["Principled BSDF"])
    h = N.new("ShaderNodeBsdfHairPrincipled")
    h.parametrization = "COLOR"
    h.inputs["Color"].default_value = (*col, 1)
    h.inputs["Roughness"].default_value = 0.35
    h.inputs["Radial Roughness"].default_value = 0.6
    L.new(h.outputs[0], N["Material Output"].inputs["Surface"])
    return m


def eye_material():
    m, N, L, p = node_mat("eye")
    tex = N.new("ShaderNodeTexImage")
    tex.image = bpy.data.images.load(os.path.join(MH, "eyes/materials/brown_eye.png"))
    L.new(tex.outputs["Color"], p.inputs["Base Color"])
    L.new(tex.outputs["Alpha"], p.inputs["Alpha"])
    p.inputs["Roughness"].default_value = 0.05
    p.inputs["Coat Weight"].default_value = 1.0
    p.inputs["Coat Roughness"].default_value = 0.02
    return m


# ----------------------------------------------------------------- hair
def hair_system(ob, vgroup, col, count, length, normal=1.0, align=(0, 0, 0), curl=0.0, clump=0.5,
                children=40, rough=0.02, steps=5, radius=0.0012, name="hair"):
    only = os.environ.get("HAIRSYS")
    if only and name not in only.split(","):
        return None
    mod = ob.modifiers.new(name, "PARTICLE_SYSTEM")
    psys = ob.particle_systems[-1]
    psys.vertex_group_density = vgroup
    s = psys.settings
    s.type = "HAIR"
    s.use_advanced_hair = True
    s.count = count
    s.hair_length = length
    s.hair_step = steps
    # advanced hair: strand length = |growth velocity|, so scale the direction to the wanted length
    mag = math.sqrt(normal ** 2 + sum(a * a for a in align)) or 1.0
    s.normal_factor = normal * length / mag
    s.object_align_factor = tuple(a * length / mag for a in align)
    s.child_type = "INTERPOLATED"
    s.child_percent = min(children, 20)
    s.rendered_child_count = children
    s.clump_factor = clump
    s.roughness_1 = rough
    s.roughness_endpoint = rough * 0.5
    if curl:
        s.kink = "CURL"
        s.kink_amplitude = curl
        s.kink_frequency = 6.0
    s.root_radius = radius
    s.tip_radius = radius * 0.2
    s.radius_scale = 1.0
    s.material = col
    s.display_step = 3
    s.render_step = steps
    return s


# ----------------------------------------------------------------- build
def build(name, mood="neutral"):
    c = CHARACTERS[name]
    V, VT, F = parse_obj(os.path.join(MH, "3dobjs/base.obj"))
    gv = {}
    for g, f, _ in F:
        gv.setdefault(g, set()).update(f)
    macro_shape(V, c)
    arms_down(V, gv)
    # landmarks (MakeHuman coords: y up, +z front)
    eye_l = V[list(gv["joint-l-eye"])].mean(0)
    head_top = V[list(gv["body"]), 1].max()
    neck = V[list(gv["joint-neck"])].mean(0)

    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene

    # body + teeth + tongue in one object so expressions move everything together
    keep = {"body": 0, "helper-upper-teeth": 1, "helper-lower-teeth": 1, "helper-tongue": 2}
    faces = [f for f in F if f[0] in keep]
    body, used = make_mesh(name, V, VT, faces, lambda g: keep[g])
    for m in (skin_material(c["skin"], c["stubble"]), simple_mat("teeth", (0.86, 0.82, 0.72), 0.25, 0.1),
              simple_mat("tongue", (0.6, 0.22, 0.24), 0.4, 0.3)):
        body.data.materials.append(m)
    hair_slot = len(body.data.materials) + 1
    body.data.materials.append(hair_material(c["hair"]))
    body.data.materials.append(hair_material(tuple(x * 0.35 for x in c["hair"])))

    usedV = V[used]
    # skin tint: redder cheeks / nose / ears / lips, stubble shadow on the jaw
    tint = np.ones((len(used), 3))
    def near(center, r):
        d = np.linalg.norm((usedV - center) / np.array(r), axis=1)
        return np.clip(1 - d, 0, 1)
    mi, md = load_target(os.path.join(MH, "targets/expression/units/caucasian/mouth-open.target"))
    lips_set = {v: np.linalg.norm(d) for v, d in zip(mi, md)}
    mouth_c = np.array([0, eye_l[1] - 0.72, eye_l[2] + 0.05])
    lips = np.array([1.0 if (v in lips_set and np.linalg.norm(V[v] - mouth_c) < 0.32) else 0.0 for v in used])
    cheeks = near(eye_l * [1, 1, 1] + [0.05, -0.35, -0.05], (0.3, 0.25, 0.4)) + near(eye_l * [-1, 1, 1] + [-0.05, -0.35, -0.05], (0.3, 0.25, 0.4))
    nose = near(np.array([0, eye_l[1] - 0.35, eye_l[2] + 0.35]), (0.18, 0.2, 0.3))
    red = np.clip(cheeks * 0.6 + nose * 0.5 + lips * 1.0, 0, 1)
    tint[:, 1] -= red * 0.22
    tint[:, 2] -= red * 0.22
    jaw = np.clip(near(np.array([0, eye_l[1] - 0.85, eye_l[2] - 0.1]), (0.55, 0.38, 0.6)) * 1.6, 0, 1) * (1 - lips)
    tint *= (1 - jaw[:, None] * 0.28 * c["stubble"] * np.array([1.0, 1.0, 0.85]))
    attr = body.data.color_attributes.new("tint", "FLOAT_COLOR", "POINT")
    for i, t_ in enumerate(tint):
        attr.data[i].color = (*t_, 1)

    # vertex groups for hair
    def vgroup(gname, weights):
        vg = body.vertex_groups.new(name=gname)
        for i, w in enumerate(weights):
            if w > 0.01:
                vg.add([i], float(w), "REPLACE")
    is_body = np.array([v in gv["body"] for v in used])
    head = (usedV[:, 1] > neck[1] + 0.3) & is_body
    hairline = eye_l[1] + 0.78
    scalp = head & ((usedV[:, 1] > hairline) | ((usedV[:, 2] < eye_l[2] - 0.75) & (usedV[:, 1] > eye_l[1] - 0.55))
                    | ((np.abs(usedV[:, 0]) > 0.72) & (usedV[:, 1] > eye_l[1] + 0.05) & (usedV[:, 2] < eye_l[2] - 0.35)))
    vgroup("scalp", scalp.astype(float))
    back = scalp & (usedV[:, 2] < eye_l[2] - 0.55)
    vgroup("locks", back.astype(float))
    for side, sgn in (("L", 1), ("R", -1)):
        brow = near(np.array([sgn * 0.31, eye_l[1] + 0.29, eye_l[2] + 0.12]), (0.24, 0.055, 0.2))
        vgroup(f"brow{side}", (brow > 0.15).astype(float) * (usedV[:, 2] > eye_l[2] - 0.1) * is_body)
    if c["stubble"] > 0.3:
        vgroup("beard", (jaw > 0.25).astype(float) * is_body)

    # expressions as shape keys
    body.shape_key_add(name="Basis")
    unit_dir = os.path.join(MH, f"targets/expression/units/{c['race']}")
    rev = {v: k for k, v in enumerate(used)}
    want = MOODS.get(mood, {})
    for key, w in want.items():
        names = [key.replace("*", s) for s in ("left", "right")] if "*" in key else [key]
        for n in names:
            p = os.path.join(unit_dir, n + ".target")
            if not os.path.exists(p):
                continue
            sk = body.shape_key_add(name=n, from_mix=False)
            idx, d = load_target(p)
            co = np.array([v.co for v in sk.data])
            for i, dd in zip(idx, d):
                if i in rev:
                    co[rev[i]] += [dd[0], -dd[2], dd[1]]
            for k_, v in enumerate(sk.data):
                v.co = co[k_]
            sk.value = w

    # eyes
    ev, evt, ef = fit_proxy(os.path.join(MH, "eyes/high-poly/high-poly.mhclo"), V)
    eyes, _ = make_mesh("eyes", ev, evt, ef)
    eyes.data.materials.append(eye_material())

    # hair
    if os.environ.get("NOHAIR"):
        pass
    elif c["hair_style"] == "periwig":  # 17th-century full-bottomed wig: big curls to the shoulders
        hair_system(body, "scalp", hair_slot, 3000, 0.42, normal=0.6, align=(0, 0.4, -0.45), curl=0.05, clump=0.55,
                    children=70, rough=0.03, steps=6, radius=0.0024, name="wig")
        hair_system(body, "locks", hair_slot, 900, 2.4, normal=0.5, align=(0, 0.6, -2.2), curl=0.12, clump=0.85,
                    children=60, rough=0.05, steps=7, radius=0.003, name="locks")
    else:
        hair_system(body, "scalp", hair_slot, 4000, 0.35, normal=0.6, align=(0, 0.2, 0.1), clump=0.4,
                    children=50, rough=0.01, radius=0.0016, name="short")
    for side, sgn in (("L", 1), ("R", -1)):
        hair_system(body, f"brow{side}", hair_slot + 1, 700, 0.045, normal=0.35, align=(sgn * 0.6, 0, 0.12),
                    clump=0.0, children=4, rough=0.012, steps=3, radius=0.0005, name=f"brow{side}")
    if c["stubble"] > 0.3:
        hair_system(body, "beard", hair_slot + 1, 3000, 0.025, normal=1.0, children=6, clump=0.0, rough=0.003,
                    steps=2, radius=0.0007, name="stubble")

    # clothing: coat shell made from the torso and arms, plus cravat and buttons
    shell = [f for f in F if f[0] == "body" and all(
        neck[1] - 0.12 > V[i, 1] > -0.5 and not (np.abs(V[i, 0]) > 3.0 and V[i, 1] < 2.9) for i in f[1])]
    coat, cu = make_mesh("coat", V, VT, shell)
    disp = coat.modifiers.new("off", "DISPLACE"); disp.strength = 0.11; disp.mid_level = 0
    sol = coat.modifiers.new("thick", "SOLIDIFY"); sol.thickness = 0.04
    coat.modifiers.new("smooth", "SUBSURF").levels = 1
    coat.data.materials.append(simple_mat("wool", c["coat"], 0.85, bump_scale=180, bump=0.25))
    if c["cravat"]:
        linen = simple_mat("linen", (0.93, 0.91, 0.86), 0.75, bump_scale=-22, bump=0.6)
        band = [f for f in F if f[0] == "body" and all(neck[1] + 0.25 > V[i, 1] > neck[1] - 0.45 for i in f[1])]
        stock, _ = make_mesh("stock", V, VT, band)
        d2 = stock.modifiers.new("off", "DISPLACE"); d2.strength = 0.07; d2.mid_level = 0
        stock.modifiers.new("thick", "SOLIDIFY").thickness = 0.03
        stock.data.materials.append(linen)
        bpy.ops.mesh.primitive_cone_add(vertices=24, radius1=0.3, radius2=0.12, depth=0.75,
                                        location=(0, -(neck[2] + 0.62), neck[1] - 0.72))
        cr = bpy.context.active_object
        cr.rotation_euler = (math.radians(180), 0, 0)
        cr.scale = (1.0, 0.35, 1.0)
        sub = cr.modifiers.new("s", "SUBSURF"); sub.levels = 2; sub.render_levels = 2
        cr.data.materials.append(linen)
        bpy.ops.object.shade_smooth()
    if c["buttons"]:
        front = [i for i in cu if abs(V[i, 0]) < 0.06 and V[i, 2] > 0]
        for i in sorted(front, key=lambda i: -V[i, 1])[::max(1, len(front) // 7)][1:7]:
            p_ = V[i]
            bpy.ops.mesh.primitive_uv_sphere_add(radius=0.075, location=(0, -(p_[2] + 0.17), p_[1]))
            b = bpy.context.active_object
            b.scale = (1, 0.55, 1)
            b.data.materials.append(simple_mat("brass", c["buttons"], 0.3, metallic=1.0))

    # world: the real location, plus a warm key light and a rim light
    w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True
    env = w.node_tree.nodes.new("ShaderNodeTexEnvironment")
    env.image = bpy.data.images.load(os.path.join(ROOT, "assets/bg", c["location"] + ".jpg"))
    mapping = w.node_tree.nodes.new("ShaderNodeMapping")
    texco = w.node_tree.nodes.new("ShaderNodeTexCoord")
    mapping.inputs["Rotation"].default_value[2] = math.radians(c["yaw"])
    w.node_tree.links.new(texco.outputs["Generated"], mapping.inputs["Vector"])
    w.node_tree.links.new(mapping.outputs["Vector"], env.inputs["Vector"])
    w.node_tree.links.new(env.outputs["Color"], w.node_tree.nodes["Background"].inputs["Color"])
    w.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.9
    eye_b = to_blender(eye_l[None])[0]
    def area(name_, loc, energy, color, size):
        L_ = bpy.data.lights.new(name_, "AREA"); L_.energy = energy; L_.color = color; L_.size = size
        o = bpy.data.objects.new(name_, L_); sc.collection.objects.link(o)
        o.location = loc
        d = np.array([0, 0, eye_b[2] - 0.6]) - np.array(loc)
        o.rotation_euler = (math.atan2(math.hypot(d[0], d[1]), -d[2]), 0, math.atan2(d[1], d[0]) + math.pi / 2)
    warmc = (1.0, 0.72, 0.45) if c["warm"] else (1.0, 0.92, 0.82)
    area("key", (-5, -7, eye_b[2] + 2.5), 9000, warmc, 4)
    area("fill", (6, -6, eye_b[2] - 0.5), 1500, (0.8, 0.85, 1.0), 6)
    area("rim", (3, 6, eye_b[2] + 3), 6000, warmc, 3)
    area("catch", (0.6, -9, eye_b[2] + 0.4), 350, (1, 1, 1), 0.6)

    # camera: medium close-up, vertical
    cam = bpy.data.cameras.new("cam"); cam.lens = 70
    co = bpy.data.objects.new("cam", cam); sc.collection.objects.link(co)
    target_z = eye_b[2] - 0.75
    co.location = (0.0, -14.5, target_z + 0.2)
    co.rotation_euler = (math.radians(89), 0, 0)
    sc.camera = co
    cam.dof.use_dof = True; cam.dof.focus_distance = 14.5 + eye_b[1]; cam.dof.aperture_fstop = 2.2
    return sc


def render(sc, out, res=0.5, samples=96):
    sc.render.engine = "CYCLES"
    sc.cycles.samples = samples
    sc.cycles.use_denoising = True
    sc.cycles.device = "CPU"
    try:
        prefs = bpy.context.preferences.addons["cycles"].preferences
        for backend in ("OPTIX", "CUDA"):
            try:
                prefs.compute_device_type = backend; prefs.get_devices()
                gpus = [d for d in prefs.devices if d.type == backend]
                if gpus:
                    for d in prefs.devices:
                        d.use = d.type == backend
                    sc.cycles.device = "GPU"; break
            except TypeError:
                pass
    except Exception:
        pass
    sc.render.resolution_x, sc.render.resolution_y = int(1080 * res), int(1920 * res)
    sc.view_settings.view_transform = "AgX"
    sc.view_settings.look = "AgX - Medium High Contrast"
    sc.render.filepath = out
    t = time.time()
    bpy.ops.render.render(write_still=True)
    print(f"rendered {out} on {sc.cycles.device} in {time.time() - t:.0f}s")


if __name__ == "__main__":
    who = sys.argv[1] if len(sys.argv) > 1 else "keeper"
    mood = sys.argv[2] if len(sys.argv) > 2 else "neutral"
    out = sys.argv[3] if len(sys.argv) > 3 else os.path.join(ROOT, f"out/{who}_{mood}.png")
    os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
    s = build(who, mood)
    render(s, os.path.abspath(out), float(os.environ.get("RES", "0.5")), int(os.environ.get("SAMPLES", "96")))
