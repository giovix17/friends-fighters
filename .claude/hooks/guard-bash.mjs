// PreToolUse for Bash. A text-based safety net, not a sandbox. Denials are checked before questions.
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { decide, git, input, isAsset, isSecret, isSensitive, preexisting, repoPath, root, typecheck } from './lib.mjs';
import { RESTRICTED_AGENTS, violation } from './readonly-bash.mjs';
import { canonical } from './shell.mjs';

const data = input();
const raw = data.tool_input?.command ?? '';
const restricted = RESTRICTED_AGENTS[data.agent_type];
const refusal = restricted ? violation(restricted, raw) : '';
if (refusal) decide('deny', refusal);

const cwd = root(data);
const { text, opaque } = canonical(raw);
const command = text.replace(/\bgit(?:\s+(?:-C|-c)\s+\S+|\s+--no-pager|\s+--(?:git-dir|work-tree)=\S+)+/g, 'git');
const segments = command.split(/&&|\|\||[;|\n]/).map((s) => s.trim()).filter(Boolean);

// Options may sit between a tool and its subcommand: `bare` is each command without them, so that
// `git -P push` and `gh pr -R o/r merge` read like `git push` and `gh pr merge`.
const VALUE_OPTIONS = {
  git: ['-C', '-c', '--git-dir', '--work-tree', '--namespace', '--config-env'], gh: ['-R', '--repo'],
  wrangler: ['-c', '--config', '-e', '--env', '--cwd'], vercel: ['--cwd', '--token', '--scope', '-t', '-S', '-A', '--local-config'],
  netlify: ['--site', '--auth'], npm: ['--prefix', '-w', '--workspace'], pnpm: ['-C', '--dir', '--filter'], yarn: ['--cwd'],
};
function withoutOptions(segment) {
  const words = segment.split(/\s+/);
  const at = words.findIndex((w) => Object.hasOwn(VALUE_OPTIONS, w.replace(/@[^/]*$/, '')));
  if (at < 0) return segment;
  const tool = words[at].replace(/@[^/]*$/, '');
  const valued = VALUE_OPTIONS[tool];
  // Package managers accept options anywhere and gh takes -R anywhere. Elsewhere only the options
  // before the subcommand go: later ones (--staged, --check) change what the command does.
  const anywhere = ['npm', 'pnpm', 'yarn'].includes(tool);
  const kept = words.slice(0, at + 1);
  let subcommand = false;
  for (let i = at + 1; i < words.length; i++) {
    const repoFlag = tool === 'gh' && valued.includes(words[i]);
    if (words[i].startsWith('-') && (anywhere || !subcommand || repoFlag)) { if (valued.includes(words[i])) i++; }
    else { kept.push(words[i]); subcommand = true; }
  }
  return kept.join(' ');
}
const bare = segments.map(withoutOptions);
const has = (pattern) => pattern.test(command) || bare.some((s) => pattern.test(s));
const branch = () => { try { return git(cwd, 'branch', '--show-current').trim(); } catch { return ''; } };

/** Paths a segment writes, moves or removes. */
function targets(segment) {
  const redirected = [...segment.matchAll(/>>?\s*([^\s<>&|]+)/g)].map((m) => m[1]).filter((t) => t !== '/dev/null');
  const words = segment.replace(/\d?>>?\s*\S+|<\s*\S+/g, ' ').split(/\s+/).filter((w) => w && !w.startsWith('-'));
  let written = [];
  if (/(^|\s)(rm|mv|tee|truncate|unlink|shred|mogrify|dd)(\s|$)/.test(segment) || /(^|\s)(sed|perl)(?=\s).*\s(-\w*i|--in-place)/.test(segment)) written = words.slice(1);
  else if (/(^|\s)(cp|rsync|install|convert|magick|ffmpeg)\s/.test(segment) && !/\bnpm\s+install\b/.test(segment)) written = words.slice(-1);
  else if (/(^|\s)cwebp\s/.test(segment)) written = [segment.match(/\s-o\s+(\S+)/)?.[1]].filter(Boolean);
  // Downloads and git can write a file named by an option.
  if (/(^|\s)curl\s/.test(segment)) written.push(...[...segment.matchAll(/\s(?:-[a-zA-Z]*o|--output)[\s=]*([^\s-]\S*)/g)].map((m) => m[1]));
  if (/(^|\s)wget\s/.test(segment)) written.push(...[...segment.matchAll(/\s(?:-[a-zA-Z]*O|--output-document)[\s=]*([^\s-]\S*)/g)].map((m) => m[1]));
  if (/(^|\s)git\s/.test(segment)) written.push(...[...segment.matchAll(/\s--output[\s=]+(\S+)/g)].map((m) => m[1]));
  return [...written, ...redirected].map((t) => repoPath(cwd, t.replace(/^of=/, '')));
}
const written = segments.flatMap(targets);

// --- Never allowed
if (has(/\b(wrangler(@\S+)?\s+(deploy|publish|rollback|delete|preview|versions\s+(deploy|upload)|pages\s+deploy)|cf\s+previews\s+deploy|netlify(@\S+)?\s+deploy|vercel(@\S+)?\s+(deploy|promote|rollback|redeploy|--prod)|npm\s+run\s+deploy)\b/)
  || has(/(^|\s)(npm|pnpm|yarn)\s+(run(-script)?\s+)?deploy(\s|$)/)
  // A bare `vercel`, with or without options, deploys.
  || segments.some((s) => /(^|\s)vercel(@\S+)?(\s|$)/.test(s) && !/\s(--version|-v|--help|-h)(\s|$)/.test(s)
    && (/\s--prod\b/.test(s) || /^(npx\s+(-\S+\s+)*)?vercel(@\S+)?$/.test(withoutOptions(s)))))
  decide('deny', 'Deploy non consentito da Claude Code.');
// The owner lets Claude merge pull requests (28/12/2026). Merging past the protections (--admin), arming
// auto-merge and merging branches without a pull request stay the owner's.
const pullMerge = /\brepos\/[^/\s'"]+\/[^/\s'"]+\/pulls\/\d+\/merge(?=['"\s]|$)/;
const forbiddenMerge = (s) => (/\bgh\s+pr\s+merge\b/.test(withoutOptions(s)) && /\s--(admin|auto)\b/.test(s))
  // Only the path of a pull request is set aside: anything else that merges, in the same call, still counts.
  || (/(^|\s)gh\s+api\s/.test(withoutOptions(s)) && /\/(merge|merges|auto_merge)\b/.test(s.replace(pullMerge, '')));
if (segments.some(forbiddenMerge))
  decide('deny', 'Questo merge lo fa il proprietario: solo il merge di una PR, senza --admin né --auto.');
// Options are read from the full command, the subcommand from the one without them.
const pushes = segments.flatMap((s, i) => (/(^|\s)git\s+(push|send-pack)\b/.test(bare[i]) ? [s] : []));
if (pushes.some((p) => /(\s|:|\+|(refs\/)?heads\/)main(\s|:|$)|\s--(all|mirror|branches)\b/.test(p)) || (pushes.length && branch() === 'main'))
  decide('deny', 'Push che può raggiungere main: non consentito.');
if (has(/\bgit\s+merge\b(?!-)/) && (branch() === 'main' || has(/\bgit\s+(checkout|switch)\s+main\b/)))
  decide('deny', 'Merge su main non consentito.');
if (written.some(isAsset) || has(/\bfind\b[^;&|]*(public\/assets|assets-source|\.webp)[^;&|]*(-delete|-exec)\b/))
  decide('deny', 'Il comando modificherebbe asset originali.');
if (written.some(isSecret) || has(/\b(wrangler\s+secret|vercel\s+env\s+(add|rm|remove|update)|gh\s+(secret|variable)\s+(set|delete|remove))\b/))
  decide('deny', 'Segreti e variabili d’ambiente li modifica solo il proprietario.');

// --- Writes through the GitHub API or gh subcommands, which would sidestep the git rules above
// Short flags may be grouped (-iX) and may carry their value attached (-ftitle=x).
const method = (s, names) => new RegExp(`\\s(-[a-zA-Z]*X|--method|--request)[\\s=]*['"]?(${names})\\b`, 'i').test(s);
const apiCalls = segments.filter((s, i) => /(^|\s)gh\s+api\s/.test(bare[i]));
// GraphQL posts even to read: only mutations (or a query we cannot see) are writes.
const graphql = apiCalls.filter((s) => /\s\/?graphql(\s|$)/.test(s));
if (graphql.some((s) => /query=\S*\$/.test(s)))
  decide('ask', 'Query GraphQL costruita da una variabile: non si può controllare.');
if (graphql.length && /mergePullRequest|enablePullRequestAutoMerge|mergeBranch|updateRefs?\b|deleteRef|createCommitOnBranch|deleteRepository/.test(raw))
  decide('deny', 'Merge e modifiche ai branch tramite GraphQL: non consentiti.');
if (graphql.length && (/\bmutation\b|query=@|\s--input\b/.test(raw)))
  decide('ask', 'Scrive sul repository remoto tramite GraphQL.');
// Merging a pull request needs no confirmation: the merge rule above has already judged it.
const mergesPull = (s) => pullMerge.test(s) && method(s, 'PUT');
const apiWrites = apiCalls.filter((s) => !graphql.includes(s) && !mergesPull(s) && (method(s, 'POST|PUT|PATCH|DELETE')
  || (/\s(-[a-zA-Z]*[fF]|--field|--raw-field|--input)/.test(s) && !method(s, 'GET'))));
if (has(/\bgh\s+repo\s+delete\b/) || apiWrites.some((s) => method(s, 'DELETE') && /(^|\s)['"]?\/?repos\/[^/\s'"]+\/[^/\s'"]+['"]?(\s|$)/.test(s)))
  decide('deny', 'Cancellazione del repository: non consentita.');
if (apiWrites.some((s) => /refs\/heads\/main\b|\bbranch=['"]?main\b/.test(s) || (/\/contents\//.test(s) && !/\bbranch=/.test(s))))
  decide('deny', 'Scrittura su main tramite API: non consentita.');

// --- Commit checks
if (has(/\bgit\s+commit\b/)) {
  if (has(/\bgit\s+add\b/)) decide('deny', 'Esegui git add e git commit separatamente, così i controlli vedono i file in stage.');
  if (branch() === 'main') decide('deny', 'Non si fa commit su main.');
  const all = has(/\bgit\s+commit\b[^;&|]*\s(-[b-ln-z]*a[a-z]*|--all)(\s|$)/);
  const range = all ? ['HEAD'] : ['--cached'];
  const files = git(cwd, 'diff', '--name-only', '--diff-filter=d', ...range).split('\n').filter(Boolean);
  const artifacts = files.filter((f) => /^(test-results|playwright-report|blob-report|dist|coverage|node_modules)\/|\.(log|tmp|swp|orig|rej|patch|tgz|tar\.gz)$|(^|\/)\.DS_Store$|^(?!public\/).*\.(png|jpe?g|webm|mp4)$/i.test(f));
  if (artifacts.length) decide('deny', `File temporanei o artefatti in stage (toglili con git restore --staged): ${artifacts.slice(0, 8).join(', ')}`);
  const secretFiles = files.filter(isSecret);
  if (secretFiles.length) decide('deny', `File di segreti in stage: ${secretFiles.join(', ')}`);
  const added = git(cwd, 'diff', '-U0', ...range).split('\n').filter((l) => l.startsWith('+')).join('\n');
  if (/AKIA[0-9A-Z]{16}|gh[pousr]_[A-Za-z0-9]{30,}|github_pat_\w{20,}|sk-[A-Za-z0-9_-]{30,}|-----BEGIN [A-Z ]*PRIVATE KEY/.test(added))
    decide('deny', 'Il diff contiene quello che sembra un segreto.');
  if (/^\+(<{7}|>{7}) /m.test(added)) decide('deny', 'Il diff contiene marcatori di conflitto.');
  if (files.some((f) => /\.tsx?$|^tsconfig|^package\.json$/.test(f))) {
    const errors = typecheck(cwd);
    if (errors) decide('deny', `Controllo tipi fallito, commit fermato:\n${errors}`);
  }
  if (files.some(isAsset)) decide('ask', `Il commit modifica asset: ${files.filter(isAsset).join(', ')}`);
}

// --- Needs confirmation
const destructive = /\bgit\s+(reset\s+[^;&|]*--(hard|merge|keep)|checkout\s+[^;&|]*(--\s|\.(\s|$)|-f\b|-B\b)|switch\s+[^;&|]*(-f\b|-C\b|--discard-changes|--force)|restore\b(?![^;&|]*--staged)|restore\b[^;&|]*--worktree|clean\s+[^;&|]*(-\w*f|--force)|stash\b(?!\s+(list|show))|branch\s+[^;&|]*-[DMf]\b|tag\s+-d\b|rebase\b|commit\s+[^;&|]*--amend|rm\b|apply\b(?![^;&|]*--check)|update-ref|worktree\s+remove|filter-branch|filter-repo|reflog\s+expire|gc\s+[^;&|]*--prune)/;
if (bare.some((s) => /(^|\s)(git|gh)\s+\S*\$/.test(s)))
  decide('ask', 'Il sottocomando è costruito da una variabile: non si può controllare.');
if (has(/\bgh\s+alias\s+(set|import)\b/)) decide('ask', 'Definisce un alias di gh, che può nascondere altri comandi.');
if (segments.some((s) => /(^|\s)git\s/.test(s) && /\s--(upload-pack|receive-pack|exec)([\s=]|$)/.test(s)))
  decide('ask', 'Git eseguirebbe un programma indicato dall’opzione.');
if (segments.some((s) => /(^|\s)git\s+(branch\b(?=.*\s(--delete|--force)\b)|checkout\b(?=.*\s--force\b))/.test(s) || /(^|\s)git\s+send-pack\b/.test(s)))
  decide('ask', 'Comando git che può far perdere lavoro o scrivere sul remoto.');
if (has(destructive) ||segments.some((s) => /^git\s+checkout\s/.test(s) && s.split(/\s+/).slice(2).some((w) => !w.startsWith('-') && existsSync(resolve(cwd, w)))))
  decide('ask', 'Comando git che può far perdere lavoro non committato o riscrivere la storia.');
if (pushes.length)
  decide('ask', pushes.some((p) => /\s(--force\S*|-f|--delete|-d)\b|\s[+:]\S/.test(p))
    ? 'Force push o cancellazione di un branch remoto.'
    : 'Un push crea un’anteprima Vercel e può avviare una build Cloudflare.');
if (has(/\bgh\s+workflow\s+run\b/)) decide('ask', 'Avvia un workflow, che può pubblicare.');
if (apiWrites.length) decide('ask', 'Scrive sul repository remoto tramite API.');
if (has(/\bgh\s+(repo\s+(edit|rename|archive|create|sync)|release\s+(create|delete|edit|upload)|pr\s+(create|close|edit|ready))\b/))
  decide('ask', 'Modifica il repository remoto.');
if (segments.some((s) => /(^|\s)(curl|wget)\s/.test(s) && /api\.(github|cloudflare|vercel|netlify|render)\.com/.test(s)
  && (method(s, 'POST|PUT|PATCH|DELETE') || /\s(-[a-zA-Z]*[dFT]|--data|--form|--json|--post-data|--post-file|--body-data|--upload-file)/.test(s))))
  decide('ask', 'Scrive su un servizio remoto.');
if (segments.some((s) => /api\.(github|cloudflare|vercel|netlify|render)\.com/.test(s)
  && ((/(^|\s)(http|https|xh|curlie)\s/.test(s) && /\s(POST|PUT|PATCH|DELETE)(\s|$)|\s[\w-]+:?=/i.test(s))
    || (/(^|\s)curl\s/.test(s) && /\s(-[a-zA-Z]*K|--config|--expand-\S+)/.test(s)))))
  decide('ask', 'Richiesta remota il cui effetto non si può controllare.');
if (has(/\brm\s+(-\w*\s+)*-\w*[rRf]|\bfind\b[^;&|]*-delete\b/)) decide('ask', 'Cancellazione ricorsiva o forzata.');
if (written.some(isSensitive)) decide('ask', 'Il comando modifica CI, deploy o le protezioni di Claude Code.');
const { files: dirty } = preexisting(cwd, data.session_id);
const touched = dirty.filter((f) => written.some((t) => t === f || f.startsWith(`${t}/`)));
if (touched.length) decide('ask', `Sovrascrive modifiche non committate: ${touched.slice(0, 5).join(', ')}`);
if (dirty.length && has(/\bgit\s+(add\s+[^;&|]*(-A\b|--all\b|-u\b|\.(\s|$))|commit\s+[^;&|]*(\s-[b-ln-z]*a[a-z]*|--all)(\s|$))/))
  decide('ask', 'Includerebbe anche modifiche che c’erano prima di questa sessione. Aggiungi i file per nome.');
if (has(/\bgit\s+add\s+[^;&|]*(-f\b|--force)/)) decide('ask', 'Forza l’aggiunta di file ignorati.');
if (has(/\b(npm\s+(install|i|add)|pnpm\s+add|yarn\s+add)\s+(-\S+\s+)*[@a-z]/i))
  decide('ask', 'Aggiunge o aggiorna una dipendenza: serve autorizzazione.');
if (opaque.length) decide('ask', `Non è possibile controllare cosa eseguirà: ${opaque.join(', ')}.`);
