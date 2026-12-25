import bpy, math, os
from mathutils import Vector
from math import radians

OUT=os.path.abspath(os.path.join(os.path.dirname(__file__),'..','..','public','assets'))
os.makedirs(OUT,exist_ok=True)

def clear():
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete(use_global=False)
    for datablocks in (bpy.data.meshes,bpy.data.curves,bpy.data.materials,bpy.data.armatures,bpy.data.actions):
        for block in list(datablocks):
            if block.users==0: datablocks.remove(block)

def mat(name,color,rough=.72,metal=0):
    m=bpy.data.materials.new(name); m.diffuse_color=(*color,1); m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF'); p.inputs['Base Color'].default_value=(*color,1); p.inputs['Roughness'].default_value=rough; p.inputs['Metallic'].default_value=metal
    return m

def finish(obj,name,material,bevel=0):
    obj.name=name; obj.data.materials.append(material)
    if bevel and obj.type=='MESH':
        mod=obj.modifiers.new('Soft tailored edges','BEVEL'); mod.width=bevel; mod.segments=3
        obj.modifiers.new('Weighted corner normals','WEIGHTED_NORMAL')
    return obj

def ellipsoid(name,loc,scale,material):
    # Icosphere subdivision produces a more even sculptable surface than the old UV sphere.
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3,radius=1,location=loc)
    o=bpy.context.object; o.scale=scale; bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    smooth=o.modifiers.new('Organic surface smoothing','SUBSURF'); smooth.levels=1
    bpy.ops.object.modifier_apply(modifier=smooth.name)
    for face in o.data.polygons: face.use_smooth=True
    return finish(o,name,material)

def cube(name,loc,scale,material,bevel=.035):
    bpy.ops.mesh.primitive_cube_add(size=1,location=loc); o=bpy.context.object; o.dimensions=scale
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    return finish(o,name,material,bevel)

def rod(name,a,b,r,material,r2=None):
    # Smooth, rounded swept tube: replaces the old faceted cone limbs and straps.
    a=Vector(a); b=Vector(b); axis=(b-a).normalized()
    helper=Vector((0,1,0)) if abs(axis.dot(Vector((0,1,0))))<.92 else Vector((1,0,0))
    u=axis.cross(helper).normalized(); v=axis.cross(u).normalized()
    start=r if r2 is None else r2
    profile=[(.015,.10),(.055,.72),(.16,1.0),(.84,1.0),(.945,.72),(.985,.10)]
    segments=24; verts=[]; faces=[]
    for t,factor in profile:
        center=a.lerp(b,t); radius=start+(r-start)*t
        for i in range(segments):
            angle=2*math.pi*i/segments
            p=center+u*(math.cos(angle)*radius*factor)+v*(math.sin(angle)*radius*factor)
            verts.append(tuple(p))
    for ring in range(len(profile)-1):
        for i in range(segments):
            x=ring*segments+i; y=ring*segments+(i+1)%segments
            faces.append((x,y,y+segments,x+segments))
    faces.append(tuple(range(segments-1,-1,-1)))
    base=(len(profile)-1)*segments
    faces.append(tuple(base+i for i in range(segments)))
    mesh=bpy.data.meshes.new(name+' smooth swept mesh'); mesh.from_pydata(verts,[],faces); mesh.materials.append(material)
    obj=bpy.data.objects.new(name,mesh); bpy.context.collection.objects.link(obj)
    for poly in mesh.polygons: poly.use_smooth=True
    sub=obj.modifiers.new('Rounded tube surface','SUBSURF'); sub.levels=1
    return obj

def torus(name,loc,major,minor,material,rot=(0,0,0)):
    bpy.ops.mesh.primitive_torus_add(major_radius=major,minor_radius=minor,major_segments=24,minor_segments=8,location=loc,rotation=rot)
    return finish(bpy.context.object,name,material)

def build(kind):
    clear(); g=kind=='giovanni'
    skin=mat('Skin warm peach',(.62,.36,.25),.88); skinlight=mat('Skin highlights',(.75,.49,.36),.88)
    shirt=mat('Chef jacket ivory' if g else 'Polo burgundy',(.91,.89,.83) if g else (.34,.045,.085),.78)
    dark=mat('Apron charcoal' if g else 'Trouser navy',(.055,.06,.075) if g else (.075,.10,.16),.88)
    trouser=mat('Chef trousers',(.08,.085,.10),.9); white=mat('Sneaker ivory',(.86,.84,.79),.7)
    beard=mat('Dark beard' if g else 'White beard',(.12,.075,.055) if g else (.78,.76,.70),.96)
    hair=mat('Shaved scalp' if g else 'Silver hair',(.25,.16,.12) if g else (.82,.81,.77),.9)
    glasses=mat('Black frames' if g else 'Blue frames',(.025,.03,.04) if g else (.025,.19,.52),.28,.25)
    gold=mat('Brass details',(.68,.48,.22),.34,.6); metal=mat('Steel',(.58,.64,.68),.3,.7)
    beige=mat('Suspender leather',(.58,.44,.25),.8)
    # Unified tailored torso surface: a continuous, smooth silhouette rather than stacked primitive blobs.
    def torso_surface():
        if g:
            # Compact athletic chef: defined shoulders, tapered waist and chest.
            profile=[(.88,.31,.23),(.94,.38,.27),(1.04,.39,.27),(1.18,.40,.27),(1.34,.43,.28),(1.49,.47,.29),(1.64,.49,.28),(1.76,.43,.25),(1.86,.31,.21),(1.94,.20,.17)]
        else:
            # Big Antonio: broad shoulders, deep barrel chest and unmistakable rounded belly.
            profile=[(.84,.43,.31),(.91,.52,.37),(1.02,.61,.43),(1.14,.68,.48),(1.27,.71,.50),(1.39,.69,.48),(1.52,.65,.43),(1.66,.65,.39),(1.78,.57,.34),(1.89,.38,.25),(1.96,.23,.18)]
        verts=[]; faces=[]; segments=48
        for z,rx,ry in profile:
            for i in range(segments):
                a=2*math.pi*i/segments
                verts.append((rx*math.cos(a),ry*math.sin(a),z))
        for ring in range(len(profile)-1):
            for i in range(segments):
                a=ring*segments+i; b=ring*segments+(i+1)%segments
                faces.append((a,b,b+segments,a+segments))
        faces.append(tuple(range(segments-1,-1,-1)))
        start=(len(profile)-1)*segments
        faces.append(tuple(start+i for i in range(segments)))
        mesh=bpy.data.meshes.new('Anatomical torso surface'); mesh.from_pydata(verts,[],faces); mesh.materials.append(shirt)
        obj=bpy.data.objects.new('Continuous tailored torso',mesh); bpy.context.collection.objects.link(obj)
        for poly in mesh.polygons: poly.use_smooth=True
        sub=obj.modifiers.new('Silhouette refinement','SUBSURF'); sub.levels=2
        return obj
    torso_surface()
    # Legs, cuff hems, white sneakers
    for side in (-1,1):
        x=side*(.20 if g else .29)
        rod('Trousers',(x,0,.24),(x,0,.99),.15 if g else .21,trouser,.19 if g else .25)
        ellipsoid('Sneaker',(x,.11,.13),(.19,.29,.12),white)
        cube('Shoe sole',(x,.12,.055),(.34,.48,.055),metal,.018)
        for n in range(3): cube('Shoe lace',(x,.28-n*.07,.205),(.13,.018,.012),metal,.004)
    # Jacket sleeves / polo sleeves and articulated arms
    for side in (-1,1):
        shoulder=(side*(.43 if g else .57),0,1.66); elbow=(side*(.62 if g else .83),.015,1.36); wrist=(side*(.68 if g else .94),.09,1.10)
        rod('Short sleeve',shoulder,elbow,.145 if g else .19,shirt,.16 if g else .21)
        rod('Forearm',elbow,wrist,.105 if g else .145,skin,.13 if g else .17)
        ellipsoid('Palm',(wrist[0],wrist[1]+.015,1.04),(.12,.105,.115),skinlight)
        for finger in range(4):
            fx=wrist[0]+(finger-1.5)*.047
            top=1.005-abs(finger-1.5)*.012
            rod('Finger',(fx,wrist[1]+.075,top),(fx,wrist[1]+.105,top-.075),.022,skin,.018)
            ellipsoid('Knuckle',(fx,wrist[1]+.077,top),(.026,.025,.024),skinlight)
        thumb_x=wrist[0] + (-.13 if side<0 else .13)
        rod('Thumb',(wrist[0],wrist[1]+.015,1.06),(thumb_x,wrist[1]+.075,1.015),.035,skin,.025)
    # Neck, head, ears, scalp, facial hair
    rod('Neck',(0,0,1.78),(0,0,2.0),.14,skin)
    # Custom ring-built head: broad cranium, cheek transition and tapered jaw.
    head_rings=[(1.98,.17,.18),(2.03,.23,.22),(2.10,.28,.25),(2.20,.315,.275),(2.32,.33,.285),(2.43,.31,.27),(2.52,.26,.23),(2.58,.16,.15)]
    hv=[]; hf=[]; seg=48
    for z,rx,ry in head_rings:
        for i in range(seg):
            a=2*math.pi*i/seg
            hv.append((rx*math.cos(a),.015+ry*math.sin(a),z))
    for ring in range(len(head_rings)-1):
        for i in range(seg):
            a=ring*seg+i; b=ring*seg+(i+1)%seg
            hf.append((a,b,b+seg,a+seg))
    hf.append(tuple(range(seg-1,-1,-1))); base=(len(head_rings)-1)*seg
    hf.append(tuple(base+i for i in range(seg)))
    hm=bpy.data.meshes.new('Sculpted head topology'); hm.from_pydata(hv,[],hf); hm.materials.append(skin)
    ho=bpy.data.objects.new('Sculpted head',hm); bpy.context.collection.objects.link(ho)
    for poly in hm.polygons: poly.use_smooth=True
    hs=ho.modifiers.new('Head surface refinement','SUBSURF'); hs.levels=2
    # Exportable facial morph targets (glTF blend shapes).
    bpy.context.view_layer.objects.active=ho
    ho.select_set(True)
    bpy.ops.object.shape_key_add(from_mix=False)  # Basis
    neutral=ho.shape_key_add(name='Neutral')
    angry=ho.shape_key_add(name='Angry')
    hit=ho.shape_key_add(name='Hit')
    extra=ho.shape_key_add(name='Smirk' if g else 'Laugh')
    for i,v in enumerate(ho.data.vertices):
        co=v.co
        # Subtle brow/jaw expression offsets, localized to the upper/lower face.
        if co.z > 2.26 and abs(co.x) < .24:
            angry.data[i].co.y -= .018
            angry.data[i].co.z -= .012
        if co.z < 2.16:
            hit.data[i].co.y += .025
            hit.data[i].co.z -= .012
        if co.z < 2.18:
            extra.data[i].co.z += (.022 if co.z < 2.12 else .008)
    ho.select_set(False)
    for side in (-1,1): ellipsoid('Ear',(side*.33,0,2.19),(.075,.105,.12),skinlight)
    if g:
        ellipsoid('Shaved crown',(0,-.015,2.48),(.30,.26,.10),skin)
        ellipsoid('Full dark beard',(0,.16,2.00),(.285,.20,.25),beard)
        for side in (-1,1):
            ellipsoid('Beard cheek',(side*.19,.12,2.10),(.12,.14,.17),beard)
        ellipsoid('Moustache',(0,.29,2.17),(.20,.075,.065),beard)
        for side in (-1,1): torus('Silver hoop earring',(side*.37,.02,2.05),.055,.012,metal,(radians(90),0,0))
    else:
        ellipsoid('Silver crown',(0,-.02,2.48),(.32,.27,.11),hair)
        for side in (-1,1):
            ellipsoid('White side hair',(side*.29,-.01,2.25),(.10,.22,.21),hair)
            for i in range(3): ellipsoid('Hair tuft',(side*(.27+i*.018),-.015,2.34-i*.055),(.055,.10,.09),hair)
        ellipsoid('Full white beard',(0,.16,2.02),(.31,.20,.28),beard)
        for side in (-1,1): ellipsoid('Beard cheek',(side*.20,.12,2.13),(.13,.14,.18),beard)
        ellipsoid('White moustache',(0,.29,2.17),(.22,.075,.07),beard)
    # Facial planes, eyes, brows, rectangular prescription glasses
    ellipsoid('Nose bridge',(0,.285,2.225),(.043,.075,.105),skin)
    ellipsoid('Nose tip',(0,.345,2.185),(.068,.065,.052),skinlight)
    for side in (-1,1): ellipsoid('Nostril',(side*.035,.385,2.165),(.018,.012,.012),mat('Nostril shadow',(.20,.10,.075),.95))
    ellipsoid('Upper lip',(0,.326,2.105),(.105,.026,.025),beard)
    ellipsoid('Lower lip',(0,.319,2.078),(.075,.018,.018),skinlight)
    for side in (-1,1):
        ellipsoid('Ear inner fold',(side*.355,.065,2.19),(.018,.035,.065),skin)
    for side in (-1,1):
        ellipsoid('Eye socket',(side*.13,.274,2.255),(.073,.035,.052),skin)
        ellipsoid('Eye white',(side*.13,.304,2.255),(.052,.026,.032),mat('Eye ivory',(.93,.90,.83),.35))
        ellipsoid('Iris',(side*.13,.328,2.255),(.022,.012,.025),mat('Iris warm brown',(.22,.12,.07),.28))
        ellipsoid('Pupil',(side*.13,.337,2.255),(.010,.008,.016),mat('Pupil',(.012,.01,.009),.2))
        ellipsoid('Eye catchlight',(side*.13-.006,.344,2.266),(.006,.004,.006),mat('Catchlight',(1,1,1),.15))
        rod('Upper eyelid',(side*.19,.315,2.274),(side*.075,.315,2.284),.012,skinlight)
        cube('Eyebrow',(side*.13,.30,2.315),(.15,.04,.045),beard,.014)
        cube('Glasses rim',(side*.135,.315,2.245),(.205,.045,.145),glasses,.025)
        cube('Lens',(side*.135,.341,2.245),(.16,.012,.105),mat('Lens tint',(.18,.28,.36),.18,.08),.01)
        cube('Glasses temple',(side*.29,.12,2.25),(.20,.025,.03),glasses,.01)
    cube('Glasses bridge',(0,.34,2.245),(.075,.035,.035),glasses,.01)
    # Outfit details
    if g:
        cube('Apron bib',(0,.255,1.39),(.60,.075,.66),dark,.025)
        cube('Apron skirt',(0,.23,1.02),(.66,.09,.22),dark,.025)
        for side in (-1,1): rod('Apron strap',(side*.22,.20,1.75),(side*.24,.25,1.10),.045,dark)
        rod('Crossed utensil left',(-.08,.305,1.42),(.04,.305,1.57),.014,metal)
        rod('Crossed utensil right',(.08,.307,1.42),(-.04,.307,1.57),.014,metal)
        for z in (1.51,1.64,1.77):
            for x in (-.11,.11): ellipsoid('Jacket button',(x,.35,z),(.022,.014,.022),gold)
        cube('Apron pocket',(0,.31,1.20),(.27,.025,.16),dark,.012)
    else:
        # Distinct tan suspenders and visible back strap.
        for side in (-1,1): rod('Leather suspender',(side*.27,.29,1.86),(side*.31,.29,1.00),.055,beige)
        rod('Rear suspender',(0,-.30,1.86),(0,-.30,1.02),.05,beige)
        cube('Belt',(0,.02,.98),(1.05,.10,.12),dark,.018)
        cube('Brass buckle',(0,.085,.98),(.16,.025,.12),gold,.012)
        cube('Polo placket',(0,.36,1.61),(.05,.025,.26),beige,.008)
        for z in (1.53,1.62,1.71): ellipsoid('Polo button',(.025,.38,z),(.018,.012,.018),gold)
        cube('Trouser pocket left',(-.34,.23,.78),(.20,.025,.16),dark,.015)
        cube('Trouser pocket right',(.34,.23,.78),(.20,.025,.16),dark,.015)
    # Armature and vertex groups
    bpy.ops.object.select_all(action='DESELECT')
    meshes=[o for o in bpy.context.scene.objects if o.type=='MESH']
    bpy.ops.object.armature_add(enter_editmode=True, location=(0,0,0))
    rig=bpy.context.object; rig.name='Giovanni_Rig' if g else 'Big_Antonio_Rig'; arm=rig.data; arm.name=rig.name
    eb=arm.edit_bones; root=eb[0]; root.name='Root'; root.head=(0,0,0); root.tail=(0,0,.35)
    specs=[
      ('Hips','Root',(0,0,.90),(0,0,1.15)),('Spine','Hips',(0,0,1.10),(0,0,1.48)),
      ('Chest','Spine',(0,0,1.48),(0,0,1.78)),('Neck','Chest',(0,0,1.78),(0,0,2.02)),
      ('Head','Neck',(0,0,2.02),(0,0,2.48)),
      ('UpperArm.L','Chest',(-.42,0,1.65),(-.66,0,1.38)),('Forearm.L','UpperArm.L',(-.66,0,1.38),(-.72,.08,1.08)),
      ('UpperArm.R','Chest',(.42,0,1.65),(.66,0,1.38)),('Forearm.R','UpperArm.R',(.66,0,1.38),(.72,.08,1.08)),
      ('Thigh.L','Hips',(-.20,0,.92),(-.20,0,.48)),('Shin.L','Thigh.L',(-.20,0,.48),(-.20,0,.12)),
      ('Thigh.R','Hips',(.20,0,.92),(.20,0,.48)),('Shin.R','Thigh.R',(.20,0,.48),(.20,0,.12))]
    bones={'Root':root}
    for name,parent,head,tail in specs:
        b=eb.new(name); b.head=head; b.tail=tail; b.parent=eb.get(parent); bones[name]=b
        if parent not in ('Root','Hips'): b.use_connect=False
    bpy.ops.object.mode_set(mode='OBJECT')
    # Add a dedicated hand socket for the signature pan prop.
    bpy.ops.object.mode_set(mode='EDIT')
    hand=eb.new('hand_R'); hand.head=(.72,.08,1.08); hand.tail=(.78,.13,1.02); hand.parent=eb.get('Forearm.R')
    bpy.ops.object.mode_set(mode='OBJECT')
    # A small steel pan is a real skinned prop, attached to the right hand socket.
    pan=ellipsoid('Ragù pan bowl',(.77,.12,1.00),(.17,.035,.17),metal)
    pan.rotation_euler[0]=radians(90)
    pan.parent=rig
    pan_mod=pan.modifiers.new('Pan hand attachment','ARMATURE'); pan_mod.object=rig
    pan.vertex_groups.new(name='hand_R').add(list(range(len(pan.data.vertices))),1.0,'REPLACE')
    pan_handle=rod('Ragù pan handle',(.77,.12,1.00),(.96,.12,1.00),.035,metal)
    pan_handle.parent=rig
    pan_handle_mod=pan_handle.modifiers.new('Pan handle attachment','ARMATURE'); pan_handle_mod.object=rig
    pan_handle.vertex_groups.new(name='hand_R').add(list(range(len(pan_handle.data.vertices))),1.0,'REPLACE')
    # Build true modular outfits: one multi-material mesh per costume variant.
    # Each box is deliberately low-poly; all boxes of a variant are joined into one skinned node.
    def modular_costume(name, specs):
        verts=[]; faces=[]; face_mats=[]; materials=[]
        for center, size, material in specs:
            if material not in materials: materials.append(material)
            mi=materials.index(material)
            cx,cy,cz=center; sx,sy,sz=(v/2 for v in size)
            base=len(verts)
            verts.extend([(cx-sx,cy-sy,cz-sz),(cx+sx,cy-sy,cz-sz),(cx+sx,cy+sy,cz-sz),(cx-sx,cy+sy,cz-sz),
                          (cx-sx,cy-sy,cz+sz),(cx+sx,cy-sy,cz+sz),(cx+sx,cy+sy,cz+sz),(cx-sx,cy+sy,cz+sz)])
            for face in ((0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)):
                faces.append(tuple(base+k for k in face)); face_mats.append(mi)
        mesh=bpy.data.meshes.new(name+' multi-material outfit'); mesh.from_pydata(verts,[],faces)
        for material in materials: mesh.materials.append(material)
        obj=bpy.data.objects.new('costume_'+name,mesh); bpy.context.collection.objects.link(obj)
        for poly,mi in zip(mesh.polygons,face_mats): poly.material_index=mi
        obj.parent=rig
        modifier=obj.modifiers.new('Costume armature skin','ARMATURE'); modifier.object=rig
        groups={n:obj.vertex_groups.new(name=n) for n in ('Hips','Spine','Chest','Head','Thigh.L','Thigh.R')}
        for vertex in mesh.vertices:
            z=vertex.co.z; x=vertex.co.x
            if z>2.25: group='Head'
            elif z<.95: group='Thigh.L' if x<0 else 'Thigh.R'
            elif z<1.15: group='Hips'
            elif z<1.45: group='Spine'
            else: group='Chest'
            groups[group].add([vertex.index],1.0,'REPLACE')
        meshes.append(obj)
        return obj

    # Shared garment palette for modular variants.
    burgundy=mat('Costume polo burgundy',(.34,.045,.085),.78)
    navy=mat('Costume trousers navy',(.055,.075,.13),.88)
    leather=mat('Costume suspender tan',(.58,.44,.25),.8)
    chefwhite=mat('Costume chef white',(.92,.91,.86),.82)
    apronblack=mat('Costume apron black',(.035,.04,.05),.9)
    redprint=mat('Costume vacation red',(.72,.055,.09),.78)
    beigecloth=mat('Costume vacation beige',(.68,.53,.34),.9)
    casualdark=mat('Costume casual charcoal',(.055,.065,.085),.9)
    hoodie=mat('Costume streetwear graphite',(.075,.085,.11),.88)
    sneaker=mat('Costume sneaker',(.83,.82,.77),.72)
    # Torso, lower garment, footwear; extra pieces remain part of the same mesh node.
    if g:
        modular_costume('chef',[((0,.0,1.43),(.94,.58,.90),chefwhite),((-.22,0,.58),(.30,.46,.78),apronblack),((.22,0,.58),(.30,.46,.78),apronblack),((0,.31,1.31),(.62,.08,.72),apronblack),((-.20,.04,.12),(.42,.52,.18),sneaker),((.20,.04,.12),(.42,.52,.18),sneaker)])
        modular_costume('casual',[((0,0,1.43),(.96,.59,.91),casualdark),((-.22,0,.58),(.31,.47,.78),casualdark),((.22,0,.58),(.31,.47,.78),casualdark),((-.20,.04,.12),(.42,.52,.18),sneaker),((.20,.04,.12),(.42,.52,.18),sneaker)])
        modular_costume('barba_lunga',[((0,0,1.43),(.98,.61,.94),hoodie),((-.22,0,.58),(.32,.48,.78),casualdark),((.22,0,.58),(.32,.48,.78),casualdark),((0,.0,2.52),(.46,.48,.12),casualdark),((-.20,.04,.12),(.42,.52,.18),sneaker),((.20,.04,.12),(.42,.52,.18),sneaker)])
        modular_costume('streetwear',[((0,0,1.43),(1.0,.62,.94),hoodie),((-.22,0,.58),(.34,.49,.80),casualdark),((.22,0,.58),(.34,.49,.80),casualdark),((0,-.25,1.95),(.52,.18,.42),hoodie),((-.20,.04,.12),(.44,.55,.20),sneaker),((.20,.04,.12),(.44,.55,.20),sneaker)])
    else:
        modular_costume('classico',[((0,0,1.43),(1.22,.92,.92),burgundy),((-.29,.0,1.57),(.14,.08,.88),leather),((.29,.0,1.57),(.14,.08,.88),leather),((-.29,.0,.58),(.42,.55,.78),navy),((.29,.0,.58),(.42,.55,.78),navy)])
        modular_costume('chef',[((0,0,1.43),(1.22,.92,.92),chefwhite),((-.29,.0,.58),(.42,.55,.78),navy),((.29,.0,.58),(.42,.55,.78),navy),((0,.48,1.32),(.82,.08,.75),chefwhite)])
        modular_costume('vacanza',[((0,0,1.43),(1.24,.94,.92),redprint),((-.29,.0,.58),(.48,.58,.54),beigecloth),((.29,.0,.58),(.48,.58,.54),beigecloth),((0,0,2.56),(.52,.52,.13),beigecloth),((-.29,.05,.12),(.48,.55,.18),sneaker),((.29,.05,.12),(.48,.55,.18),sneaker)])

    # Bind every separate mesh part to the rig with smooth height/side-aware weights.
    for obj in meshes:
        obj.parent=rig
        arm_mod=obj.modifiers.new('Character skin','ARMATURE'); arm_mod.object=rig
        names=['Root','Hips','Spine','Chest','Neck','Head','UpperArm.L','Forearm.L','UpperArm.R','Forearm.R','Thigh.L','Shin.L','Thigh.R','Shin.R']
        for n in names:
            if n not in obj.vertex_groups: obj.vertex_groups.new(name=n)
        # Smooth multi-bone weights from Gaussian distance fields along bone segments.
        segments={
          'Hips':((0,0,.78),(0,0,1.12)), 'Spine':((0,0,1.02),(0,0,1.48)),
          'Chest':((0,0,1.40),(0,0,1.82)), 'Neck':((0,0,1.78),(0,0,2.06)),
          'Head':((0,0,2.02),(0,0,2.58)),
          'UpperArm.L':((-.42,0,1.65),(-.66,0,1.38)), 'Forearm.L':((-.66,0,1.38),(-.72,.08,1.08)),
          'UpperArm.R':((.42,0,1.65),(.66,0,1.38)), 'Forearm.R':((.66,0,1.38),(.72,.08,1.08)),
          'Thigh.L':((-.20,0,.92),(-.20,0,.48)), 'Shin.L':((-.20,0,.48),(-.20,0,.12)),
          'Thigh.R':((.20,0,.92),(.20,0,.48)), 'Shin.R':((.20,0,.48),(.20,0,.12))}
        widths={'Head':.20,'Neck':.20,'Chest':.34,'Spine':.32,'Hips':.26,
                'UpperArm.L':.23,'Forearm.L':.20,'UpperArm.R':.23,'Forearm.R':.20,
                'Thigh.L':.24,'Shin.L':.22,'Thigh.R':.24,'Shin.R':.22}
        for v in obj.data.vertices:
            world=obj.matrix_world @ v.co
            z=world.z; x=world.x
            if obj.name in ('Ragù pan bowl','Ragù pan handle'):
                obj.vertex_groups['hand_R'].add([v.index],1.0,'REPLACE')
                continue
            scores={}
            for bone,(pa,pb) in segments.items():
                a=Vector(pa); b=Vector(pb); ab=b-a
                t=max(0.0,min(1.0,(world-a).dot(ab)/max(ab.length_squared,1e-8)))
                distance=(world-(a+ab*t)).length
                # Wider influence near joints yields smooth blends at elbows, shoulders and knees.
                scores[bone]=math.exp(-((distance/widths[bone])**2)*1.15)
            total=sum(scores.values()) or 1.0
            for bone,score in scores.items():
                weight=score/total
                if weight>.015: obj.vertex_groups[bone].add([v.index],weight,'REPLACE')
            if z>2.0: n='Head'
            elif z>1.78: n='Neck'
            elif z<.16: n='Shin.L' if x<0 else 'Shin.R'
            elif z<.48: n='Shin.L' if x<0 else 'Shin.R'
            elif z<.96: n='Thigh.L' if x<0 else 'Thigh.R'
            elif abs(x)>(.48 if g else .63) and z>1.08: n='Forearm.L' if x<0 else 'Forearm.R'
            elif abs(x)>(.38 if g else .52) and z>1.28: n='UpperArm.L' if x<0 else 'UpperArm.R'
            elif z>1.46: n='Chest'
            else: n='Spine'
            # Keep normalized multi-bone weights; do not overwrite the smooth blend.
    # Actions: readable looping clips and attacks with keyed body language.
    bpy.ops.object.select_all(action='DESELECT')
    rig.select_set(True)
    bpy.context.view_layer.objects.active=rig
    def action(name,frames,pose_fn):
        bpy.context.scene.frame_start=1; bpy.context.scene.frame_end=max(frames)
        bpy.ops.object.mode_set(mode='POSE') if rig.mode!='POSE' else None
        rig.animation_data_create()
        act_new=bpy.data.actions.new(name)
        rig.animation_data.action=act_new
        for pb in rig.pose.bones: pb.rotation_mode='XYZ'
        for frame in frames:
            bpy.context.scene.frame_set(frame)
            pose_fn(frame)
            for pb in rig.pose.bones:
                pb.keyframe_insert(data_path='rotation_euler',frame=frame,group=pb.name)
        bpy.ops.object.mode_set(mode='OBJECT')
        act=rig.animation_data.action; act.name=name
        # Blender 5.x stores action curves in layered channel bags; default keyframe interpolation is valid.
        track=rig.animation_data.nla_tracks.new(); track.name=name
        track.strips.new(name,1,act)
        rig.animation_data.action=None
        return act
    actions=[]
    def idle(f):
        t=f/12*math.tau
        rig.pose.bones['Chest'].rotation_euler.x=.025*math.sin(t)
        rig.pose.bones['Head'].rotation_euler.z=.025*math.sin(t*.5)
    actions.append(action('Idle',[1,7,13],idle))
    def walk(f):
        t=(f-1)/8*math.tau
        for n,sgn in [('Thigh.L',1),('Thigh.R',-1),('UpperArm.L',-1),('UpperArm.R',1)]:
            rig.pose.bones[n].rotation_euler.x=.34*math.sin(t)*sgn
    actions.append(action('Walk',[1,3,5,7,9],walk))
    def punch(f):
        a={1:0,3:-.25,5:.95,7:-.2,9:0}.get(f,0)
        rig.pose.bones['Chest'].rotation_euler.z=-a*.25
        rig.pose.bones['UpperArm.R'].rotation_euler.x=-a
        rig.pose.bones['Forearm.R'].rotation_euler.x=-a*.35
    actions.append(action('Punch',[1,3,5,7,9],punch))
    def kick(f):
        a={1:0,3:-.2,5:.85,7:-.15,9:0}.get(f,0)
        rig.pose.bones['Thigh.R'].rotation_euler.x=-a
        rig.pose.bones['Shin.R'].rotation_euler.x=a*.35
        rig.pose.bones['Chest'].rotation_euler.x=a*.12
    actions.append(action('Kick',[1,3,5,7,9],kick))
    def special(f):
        a={1:0,3:-.35,5:1.0,7:.2,9:0}.get(f,0)
        rig.pose.bones['Chest'].rotation_euler.x=-a*.35
        rig.pose.bones['UpperArm.L'].rotation_euler.x=-a*.65
        rig.pose.bones['UpperArm.R'].rotation_euler.x=-a
        rig.pose.bones['Head'].rotation_euler.x=a*.12
    actions.append(action('Special',[1,3,5,7,9],special))
    def super_move(f):
        # Dedicated 15-frame signature: anticipation, explosive release, heavy recovery.
        load={1:0,3:-.28,5:-.62,7:.92,9:1.12,11:.42,13:0,15:0}.get(f,0)
        rig.pose.bones['Chest'].rotation_euler.x = (-load*.58 if not g else load*.30)
        rig.pose.bones['Chest'].rotation_euler.z = (load*.32 if g else -load*.22)
        rig.pose.bones['Head'].rotation_euler.x = load*.10
        rig.pose.bones['UpperArm.R'].rotation_euler.x = (-load*1.25 if g else -load*.38)
        rig.pose.bones['Forearm.R'].rotation_euler.x = (-load*.72 if g else -load*.18)
        if not g:
            rig.pose.bones['UpperArm.L'].rotation_euler.x = -load*.82
    actions.append(action('Super',[1,3,5,7,9,11,13,15],super_move))
    def hit(f):
        a={1:0,3:.45,5:-.2,7:0}.get(f,0)
        rig.pose.bones['Chest'].rotation_euler.x=a
        rig.pose.bones['Head'].rotation_euler.x=-a*.5
    actions.append(action('Hit',[1,3,5,7],hit))
    def victory(f):
        a={1:0,4:-.65,8:-.65,12:0}.get(f,0)
        rig.pose.bones['UpperArm.L'].rotation_euler.x=a
        rig.pose.bones['UpperArm.R'].rotation_euler.x=a
        rig.pose.bones['Chest'].rotation_euler.x=-.12 if f in (4,8) else 0
    actions.append(action('Victory',[1,4,8,12],victory))
    # Geometry optimization: decimate dense source pieces, preserve smooth polygons,
    # then join parts sharing the same material signature. Keep the morph head isolated.
    bpy.ops.object.mode_set(mode='OBJECT') if rig.mode!='OBJECT' else None
    bpy.ops.object.select_all(action='DESELECT')
    merge_groups={}
    merge_groups={}
    modular_meshes=[]
    for obj in meshes:
        if obj.name=='Sculpted head' or obj.data.shape_keys: continue
        if obj.type!='MESH': continue
        for poly in obj.data.polygons: poly.use_smooth=True
        # Keep each modular outfit as its own independently switchable glTF node.
        if obj.name.startswith('costume_'):
            modular_meshes.append(obj)
            continue
        dec=obj.modifiers.new('Web budget decimation','DECIMATE')
        dec.ratio=0.22
        bpy.context.view_layer.objects.active=obj
        try: bpy.ops.object.modifier_apply(modifier=dec.name)
        except Exception: obj.modifiers.remove(dec)
        # Bucket equivalent materials by rendered shader signature, not generated suffix.
        material=obj.data.materials[0] if obj.data.materials else None
        if material and material.use_nodes and material.node_tree:
            shader=material.node_tree.nodes.get('Principled BSDF')
            color=tuple(round(float(c),3) for c in shader.inputs['Base Color'].default_value[:3]) if shader else tuple(round(float(c),3) for c in material.diffuse_color[:3])
            rough=round(float(shader.inputs['Roughness'].default_value),3) if shader else 0.7
            metallic=round(float(shader.inputs['Metallic'].default_value),3) if shader else 0.0
        else:
            color=tuple(round(float(c),3) for c in material.diffuse_color[:3]) if material else (0,0,0)
            rough=0.7; metallic=0.0
        key=(color,rough,metallic)
        merge_groups.setdefault(key,[]).append(obj)
    optimized=list(modular_meshes)
    for key,objects in merge_groups.items():
        if len(objects)==1: optimized.extend(objects); continue
        bpy.ops.object.select_all(action='DESELECT')
        for obj in objects: obj.select_set(True)
        bpy.context.view_layer.objects.active=objects[0]
        bpy.ops.object.join()
        joined=bpy.context.object
        joined.name='Merged material slot '+str(len(optimized))
        for poly in joined.data.polygons: poly.use_smooth=True
        optimized.append(joined)
    # Joining removes original Blender objects; never dereference stale RNA handles.
    head=bpy.data.objects.get('Sculpted head')
    meshes=([head] if head is not None else [])+optimized+[pan,pan_handle]
    # Export one GLB with mesh, armature and named actions; each action becomes a glTF animation.
    bpy.ops.object.select_all(action='DESELECT')
    for o in meshes+[rig]: o.select_set(True)
    bpy.context.view_layer.objects.active=rig
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT,kind+'.glb'),export_format='GLB',use_selection=True,export_animations=True,export_nla_strips=True,export_skins=True,export_morph=True)
    print('EXPORTED',kind)

for character in ('giovanni','big-antonio'): build(character)
