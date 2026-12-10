"""Build realistic rigged people with MPFB2 (MakeHuman for Blender, CC0 assets) and export them as GLB for the engine.

    python3 process3d/tools/make_people.py [name ...]

Needs: the MPFB2 source (git clone --depth 1 https://github.com/makehumancommunity/mpfb2 $MPFB_SRC/..) and the
MakeHuman CC0 asset packs unzipped into $MH_DATA (makehuman_system_assets, skins01, hair01, shirts01, pants01, shoes01).
Writes process3d/ph/people/<name>.glb with the Mixamo skeleton, so the engine's walker() can drive it with Mixamo clips.
"""
import os, sys
MPFB_SRC = os.environ.get("MPFB_SRC", "/home/user/makehumancommunity/mpfb2/src")
MH_DATA = os.environ.get("MH_DATA", "/home/user/mh_data")
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "ph", "people")

# macro sliders are 0..1 (gender 0 = female, 1 = male; age 0.5 = 25 y)
PEOPLE = {
    "Maya": dict(macro=dict(gender=0.0, age=0.52, muscle=0.55, weight=0.5, height=0.5, proportions=0.6,
                            african=0.15, asian=0.05, caucasian=0.8),
                 skin="skins/young_caucasian_female/young_caucasian_female.mhmat",
                 eyes="eyes/materials/brown.mhmat", eyebrows="eyebrow010", eyelashes="eyelashes02",
                 hair="ponytail01",
                 clothes=["toigo_basic_tucked_t-shirt", "cortu_cargo_pants", "toigo_ankle_boots_female"]),
    "Leo": dict(macro=dict(gender=1.0, age=0.55, muscle=0.6, weight=0.55, height=0.55, proportions=0.6,
                           african=0.6, asian=0.0, caucasian=0.4),
                skin="skins/young_african_male/young_african_male.mhmat",
                eyes="eyes/materials/brownlight.mhmat", eyebrows="eyebrow001", eyelashes="eyelashes01",
                hair="short02",
                clothes=["male_worksuit01", "toigo_ankle_boots_male"]),
}


def find(sub, ext):
    """first file with this extension under MH_DATA/sub (asset folders hold one .mhclo / .mhmat each)"""
    base = os.path.join(MH_DATA, sub)
    if os.path.isfile(base): return base
    for root, _, files in os.walk(base):
        for f in sorted(files):
            if f.endswith(ext): return os.path.join(root, f)
    raise FileNotFoundError(f"{sub} ({ext}) not under {MH_DATA}")


def hide_skin_under_clothes(body, reach=0.03):
    """delete body vertices that sit just under clothing, so skin cannot poke through when the limbs bend"""
    import bpy, bmesh
    from mathutils.bvhtree import BVHTree
    dg = bpy.context.evaluated_depsgraph_get()
    cloth = [o for o in bpy.data.objects if o.type == "MESH" and o is not body and o.parent is not None
             and not any(k in o.name.lower() for k in ("eye", "brow", "lash", "hair", "ponytail", "short0", "low-poly"))]
    trees = [BVHTree.FromObject(o, dg) for o in cloth]
    bm = bmesh.new(); bm.from_mesh(body.data)
    inv = body.matrix_world
    kill = [v for v in bm.verts if any(t.find_nearest(inv @ v.co, reach)[0] is not None for t in trees)]
    bmesh.ops.delete(bm, geom=kill, context="VERTS"); bm.to_mesh(body.data); bm.free()
    print("hid", len(kill), "skin vertices under", [o.name for o in cloth])


def build(name, spec):
    import bpy
    from mpfb.services.humanservice import HumanService
    from mpfb.services.targetservice import TargetService
    bpy.ops.wm.read_factory_settings(use_empty=True)
    macro = TargetService.get_default_macro_info_dict()
    for k, v in spec["macro"].items():
        if k in macro: macro[k] = v
        elif k in macro.get("race", {}): macro["race"][k] = v
    body = HumanService.create_human(macro_detail_dict=macro)
    HumanService.set_character_skin(find(spec["skin"], ".mhmat"), body, skin_type="MAKESKIN", material_instances=False)
    HumanService.add_builtin_rig(body, "mixamo", import_weights=True)   # rig first, so the clothes inherit its weights
    for kind, key in (("Eyes", "eyes/low-poly"), ("Eyebrows", "eyebrows/" + spec["eyebrows"]),
                      ("Eyelashes", "eyelashes/" + spec["eyelashes"]), ("Hair", "hair/" + spec["hair"])):
        HumanService.add_mhclo_asset(find(key, ".mhclo"), body, asset_type=kind, subdiv_levels=0, material_type="MAKESKIN")
    for c in spec["clothes"]:
        HumanService.add_mhclo_asset(find("clothes/" + c, ".mhclo"), body, asset_type="Clothes", subdiv_levels=0, material_type="MAKESKIN")
    # bake the targets and drop helper geometry so the GLB is light
    for o in list(bpy.data.objects):
        if o.type != "MESH": continue
        bpy.context.view_layer.objects.active = o
        if o.data.shape_keys:
            o.active_shape_key_index = 0
            with bpy.context.temp_override(object=o, active_object=o, selected_objects=[o]):
                print("keys", o.name, bpy.ops.object.shape_key_remove(all=True, apply_mix=True))
        for m in list(o.modifiers):
            if m.type in ("MASK", "SUBSURF"):
                with bpy.context.temp_override(object=o, active_object=o, selected_objects=[o]):
                    r = bpy.ops.object.modifier_apply(modifier=m.name)
                print("apply", o.name, m.name, r)
    hide_skin_under_clothes(body)
    os.makedirs(OUT, exist_ok=True)
    path = os.path.abspath(os.path.join(OUT, f"{name}.glb"))
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", export_skins=True, export_morph=False,
                              export_animations=False, export_apply=False, export_image_format="JPEG",
                              export_jpeg_quality=85, use_visible=False)
    print("wrote", path, os.path.getsize(path) // 1024, "KB")


if __name__ == "__main__":
    import bpy, addon_utils, importlib
    # MPFB is a Blender extension: link it into the user extension repo and enable it there
    ext = bpy.utils.user_resource('EXTENSIONS', path='user_default', create=True)
    link = os.path.join(ext, 'mpfb')
    if not os.path.exists(link): os.symlink(os.path.join(MPFB_SRC, 'mpfb'), link)
    bpy.ops.extensions.repo_refresh_all() if hasattr(bpy.ops, 'extensions') else None
    addon_utils.enable('bl_ext.user_default.mpfb', default_set=True, handle_error=None)
    sys.modules['mpfb'] = importlib.import_module('bl_ext.user_default.mpfb')
    for sub in ('services', 'services.humanservice', 'services.targetservice', 'services.locationservice'):
        sys.modules['mpfb.' + sub] = importlib.import_module('bl_ext.user_default.mpfb.' + sub)
    from mpfb.services.locationservice import LocationService
    LocationService._user_data = MH_DATA   # MakeHuman asset packs live here
    names = [a for a in sys.argv[1:] if a in PEOPLE] or list(PEOPLE)
    for n in names: build(n, PEOPLE[n])
