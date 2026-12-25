import json, os, struct
ROOT=os.path.abspath(os.path.join(os.path.dirname(__file__),'..','..'))
ASSETS=os.path.join(ROOT,'public','assets')
out={'schemaVersion':2,'characters':[]}
for cid,label,height in [('giovanni','Giovanni',1.72),('big-antonio','Big Antonio',1.80)]:
    path=os.path.join(ASSETS,cid+'.glb')
    data=open(path,'rb').read()
    magic,version,length=struct.unpack('<4sII',data[:12])
    if magic!=b'glTF' or version!=2 or length!=len(data): raise RuntimeError(f'{cid}: invalid GLB header')
    n,kind=struct.unpack('<I4s',data[12:20])
    if kind!=b'JSON': raise RuntimeError(f'{cid}: missing JSON chunk')
    doc=json.loads(data[20:20+n].decode('utf-8').rstrip(' \x00'))
    accessors=doc.get('accessors',[])
    mesh_nodes=[node for node in doc.get('nodes',[]) if 'mesh' in node]
    triangles=0
    morphs=set()
    for node in mesh_nodes:
        mesh=doc['meshes'][node['mesh']]
        for primitive in mesh.get('primitives',[]):
            accessor=accessors[primitive['indices']] if 'indices' in primitive else accessors[primitive['attributes']['POSITION']]
            count=accessor['count']
            triangles += count//3
            if primitive.get('targets'):
                names=mesh.get('extras',{}).get('targetNames',[])
                morphs.update(names)
    animations=sorted(a.get('name','') for a in doc.get('animations',[]))
    costumes=sorted({node.get('name','').split('_')[1].split('_')[0] for node in doc.get('nodes',[]) if node.get('name','').startswith('costume_')})
    entry={'id':cid,'displayName':label,'model':f'/assets/{cid}.glb','targetHeightMeters':height,
           'meshCount':len(mesh_nodes),'triangles':triangles,'costumes':costumes,
           'animations':animations,'morphTargets':sorted(morphs),'status':'generated-glb'}
    out['characters'].append(entry)
    print(f"{cid}: {len(mesh_nodes)} meshes, {triangles} triangles, costumes={costumes}, clips={animations}, morphs={sorted(morphs)}")
    if len(mesh_nodes)>30 or triangles>30000: raise RuntimeError(f'{cid}: web geometry budget exceeded')
    required={'Idle','Walk','Punch','Kick','Hit','Super'}
    if not required.issubset(set(animations)): raise RuntimeError(f'{cid}: missing clips {sorted(required-set(animations))}')
    expected_extra='Smirk' if cid=='giovanni' else 'Laugh'
    required_morphs={'Neutral','Angry','Hit',expected_extra}
    if not required_morphs.issubset(morphs): raise RuntimeError(f'{cid}: missing facial morph targets {sorted(required_morphs-morphs)}')
    wrong_extra='Laugh' if cid=='giovanni' else 'Smirk'
    if wrong_extra in morphs: raise RuntimeError(f'{cid}: unexpected facial morph target {wrong_extra}')
    required_costumes={'chef','casual','barba_lunga','streetwear'} if cid=='giovanni' else {'classico','chef','vacanza'}
    if not required_costumes.issubset(set(costumes)): raise RuntimeError(f'{cid}: missing costumes {sorted(required_costumes-set(costumes))}')
with open(os.path.join(ASSETS,'manifest.json'),'w') as f: json.dump(out,f,indent=2,ensure_ascii=False); f.write('\n')
