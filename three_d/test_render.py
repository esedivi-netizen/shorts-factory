import bpy, math, time, sys
import os
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MH=os.path.join(ROOT,"assets/makehuman/makehuman/data/3dobjs/base.obj")
HDRI=os.path.join(ROOT,"assets/bg/castle_zavelstein_cellar.jpg")
OUT=os.path.join(ROOT,"out/test_3d.png")
os.makedirs(os.path.dirname(OUT),exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.wm.obj_import(filepath=MH, use_split_groups=True)
objs=list(bpy.context.scene.objects)
for o in objs:  # drop helper/joint geometry, keep the body
    if o.name.lower().startswith(("helper","joint")): bpy.data.objects.remove(o, do_unlink=True)
body=[o for o in bpy.context.scene.objects if o.type=="MESH"]
for o in body:
    bpy.context.view_layer.objects.active=o; o.select_set(True)
bpy.ops.object.join(); human=bpy.context.active_object
bpy.ops.object.shade_smooth()
mod=human.modifiers.new("sub","SUBSURF"); mod.levels=1; mod.render_levels=1
# skin: principled BSDF with subsurface
m=bpy.data.materials.new("skin"); m.use_nodes=True
p=m.node_tree.nodes["Principled BSDF"]
p.inputs["Base Color"].default_value=(0.80,0.58,0.46,1)
p.inputs["Subsurface Weight"].default_value=0.25
p.inputs["Subsurface Radius"].default_value=(1.0,0.35,0.2)
p.inputs["Roughness"].default_value=0.45
human.data.materials.clear(); human.data.materials.append(m)
# world lit by the real 360 photo of the cellar
w=bpy.data.worlds.new("w"); bpy.context.scene.world=w; w.use_nodes=True
env=w.node_tree.nodes.new("ShaderNodeTexEnvironment"); env.image=bpy.data.images.load(HDRI)
w.node_tree.links.new(env.outputs["Color"], w.node_tree.nodes["Background"].inputs["Color"])
w.node_tree.nodes["Background"].inputs["Strength"].default_value=1.4
# camera: head-and-shoulders, vertical
zs=[ (human.matrix_world @ v.co).z for v in human.data.vertices]; top=max(zs)
cam=bpy.data.cameras.new("c"); cam.lens=85; co=bpy.data.objects.new("cam",cam); bpy.context.scene.collection.objects.link(co)
co.location=(0,-(top*0.55+3.2), top-1.2); co.rotation_euler=(math.radians(90),0,0)
bpy.context.scene.camera=co
cam.dof.use_dof=True; cam.dof.focus_distance=abs(co.location.y); cam.dof.aperture_fstop=2.0
sc=bpy.context.scene; sc.render.engine="CYCLES"; sc.cycles.samples=48
# use an NVIDIA GPU when there is one (Kaggle / Colab), otherwise the CPU
sc.cycles.device="CPU"
try:
    prefs=bpy.context.preferences.addons["cycles"].preferences
    for backend in ("OPTIX","CUDA"):
        try:
            prefs.compute_device_type=backend; prefs.get_devices()
            gpus=[d for d in prefs.devices if d.type==backend]
            if gpus:
                for d in prefs.devices: d.use = d.type==backend
                sc.cycles.device="GPU"; print("rendering on", backend, [d.name for d in gpus]); break
        except TypeError: pass
except Exception as e: print("GPU setup skipped:", e)
sc.cycles.use_denoising=True; RES=float(os.environ.get("RES","0.5"))
sc.render.resolution_x=int(1080*RES); sc.render.resolution_y=int(1920*RES)
sc.render.filepath=OUT
t=time.time(); bpy.ops.render.render(write_still=True); print("render seconds", round(time.time()-t,1), "height", round(top,2))
