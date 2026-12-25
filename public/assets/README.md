# Character sprite assets

Friends Fighters uses a 2.5D rendering pipeline: the kitchen, lighting, camera and collision world remain 3D, while fighters are transparent high-resolution 2D sprites.

## Sprite contract

Each fighter has eight pose textures, stored as vector SVG at 512 × 768 (transparent background):

- `sprites/giovanni/{idle,walk,punch,kick,special,hit,knockdown,victory}.svg`
- `sprites/big-antonio/{idle,walk,punch,kick,special,hit,knockdown,victory}.svg`

Optional PNG overrides can be placed in a costume-specific folder (`sprites/{fighter}/{costume}/{pose}.png`) or beside the shared SVG files. The loader prefers costume-specific art, then shared art, and finally a deterministic Canvas fallback so the game never blocks on a missing texture.

## Runtime

- Three.js `Sprite` + transparent `SpriteMaterial`; no fighter GLB is loaded.
- Ground shadows remain 3D meshes on the kitchen floor.
- Rapier/arena collision integration is independent from the visual sprite layer.
- Pose transitions are driven by combat states; hitstop and impact VFX remain in the arena renderer.

Blender character generation and GLB inspection/render workflows have been retired. Do not add GLB dependencies to the fighter runtime.
