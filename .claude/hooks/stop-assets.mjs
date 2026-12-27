// Stop: detects asset changes that no PreToolUse rule could see, such as a script writing files.
import { git, input, isAsset, preexisting, root } from './lib.mjs';

const data = input();
if (data.stop_hook_active) process.exit(0);
const cwd = root(data);
const before = new Set(preexisting(cwd, data.session_id).files);
const changed = git(cwd, 'status', '--porcelain', '-uall', '--', 'public/assets', 'assets-source')
  .split('\n').filter(Boolean).map((line) => line.slice(3)).filter((f) => isAsset(f) && !before.has(f));
if (changed.length)
  console.log(JSON.stringify({ decision: 'block', reason: `Asset originali cambiati: ${changed.slice(0, 8).join(', ')}. Non ripristinarli senza autorizzazione: avvisa l’utente.` }));
