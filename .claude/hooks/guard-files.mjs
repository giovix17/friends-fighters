// PreToolUse for Edit/Write/NotebookEdit.
import { decide, input, isAsset, isSecret, isSensitive, preexisting, repoPath, root } from './lib.mjs';

const data = input();
const target = data.tool_input?.file_path ?? data.tool_input?.notebook_path;
if (!target) process.exit(0);
const cwd = root(data);
const file = repoPath(cwd, target);

if (isAsset(file)) decide('deny', `${file} è un asset originale. Lo sostituisce solo il proprietario.`);
if (isSecret(file)) decide('deny', `${file} contiene segreti o variabili d’ambiente. Lo modifica solo il proprietario.`);
if (isSensitive(file)) decide('ask', `${file} riguarda CI, deploy o le protezioni di Claude Code.`);
if (preexisting(cwd, data.session_id).files.includes(file)) decide('ask', `${file} ha modifiche non committate precedenti a questa sessione.`);
