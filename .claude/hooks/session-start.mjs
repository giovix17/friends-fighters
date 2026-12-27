// Records files that were already modified, so later changes to them need confirmation.
import { input, preexisting, root } from './lib.mjs';

const data = input();
const { files, created } = preexisting(root(data), data.session_id);
if (created && files.length) {
  const shown = files.slice(0, 10).join(', ');
  console.log(`File con modifiche non committate (${files.length}), da preservare: ${shown}${files.length > 10 ? ', …' : ''}`);
}
