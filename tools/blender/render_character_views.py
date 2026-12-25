import bpy, math, os
from mathutils import Vector

ROOT=os.path.abspath(os.path.join(os.path.dirname(__file__),'..','..'))
ASSETS=os.path.join(ROOT,'public','assets')
OUT=os.path.join(ROOT,'test-results','renders')
os.makedirs(OUT,exist_ok=True)

def clear_scene():
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete(use_global=False)

for filename in ('giovanni.glb','big-antonio.glb'):
    path=os.path.join(ASSETS,filename)
    if not os.path.isfile(path): raise FileNotFoundError(path)
    clear_scene()
    bpy.ops.import_scene.gltf(filepath=path)
    bpy.context.scene.render.engine='BLENDER_EEVEE_NEXT'
    scene=bpy.context.scene
    scene.render.resolution_x=900
    scene.render.resolution_y=900
    scene.render.resolution_percentage=100
    scene.render.image_settings.file_format='PNG'
    scene.render.film_transparent=False
    scene.world.color=(0.12,0.12,0.12)
    meshes=[o for o in scene.objects if o.type=='MESH']
    if not meshes: raise RuntimeError(f'{filename}: no mesh')
    bounds=[o.matrix_world @ Vector(corner) for o in meshes for corner in o.bound_box]
    minv=Vector((min(v.x for v in bounds),min(v.y for v in bounds),min(v.z for v in bounds)))
    maxv=Vector((max(v.x for v in bounds),max(v.y for v in bounds),max(v.z for v in bounds)))
    center=(minv+maxv)*0.5
    height=maxv.z-minv.z
    def area(name,loc,power,size):
        data=bpy.data.lights.new(name,'AREA'); data.energy=power; data.shape='DISK'; data.size=size
        obj=bpy.data.objects.new(name,data); scene.collection.objects.link(obj); obj.location=loc
        obj.rotation_euler=(Vector(center)-obj.location).to_track_quat('-Z','Y').to_euler()
    area('Key',(3,-5,4),900,5); area('Fill',(-4,-3,2.5),500,4); area('Rim',(1,3,3.5),1000,3)
    cam_data=bpy.data.cameras.new('AssetReviewCamera'); cam=bpy.data.objects.new('AssetReviewCamera',cam_data); scene.collection.objects.link(cam); scene.camera=cam
    cam.data.type='ORTHO'; cam.data.ortho_scale=height*1.35
    for view,offset in [('front',(0,-height*3,0)),('three-quarter',(height*2,-height*2.7,0)),('profile',(height*3,0,0))]:
        cam.location=center+Vector(offset)+Vector((0,0,height*.05))
        cam.rotation_euler=(center-cam.location).to_track_quat('-Z','Y').to_euler()
        scene.render.filepath=os.path.join(OUT,f'{filename[:-4]}-{view}.png')
        bpy.ops.render.render(write_still=True)
print('Rendered 6 character review images to',OUT)
