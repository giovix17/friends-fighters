// Records files that were already modified, so later changes to them need confirmation,
// and says where the last session stopped.
import { git, input, preexisting, root } from './lib.mjs';

const data = input();
try {
  const cwd = root(data);
  const branch = git(cwd, 'branch', '--show-current').trim();
  const unpushed = git(cwd, 'log', '--oneline', 'HEAD', '--not', '--remotes').split('\n').filter(Boolean);
  console.log(`Branch ${branch || '(detached)'} · commit non pubblicati: ${unpushed.length}${unpushed.length ? ` (${unpushed.slice(0, 5).join('; ')})` : ''}. Decisioni e lezioni: docs/decisions.md.`);
} catch { /* a summary is a convenience, never a reason to fail */ }
const { files, created } = preexisting(root(data), data.session_id);
if (created && files.length) {
  const shown = files.slice(0, 10).join(', ');
  console.log(`File con modifiche non committate (${files.length}), da preservare: ${shown}${files.length > 10 ? ', …' : ''}`);
}
