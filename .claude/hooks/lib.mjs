import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';

export const input = () => JSON.parse(readFileSync(0, 'utf8') || '{}');
export const root = (data) => process.env.CLAUDE_PROJECT_DIR || data.cwd || process.cwd();
export const git = (cwd, ...args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 32 * 1024 * 1024 });
/** Repository-relative path with forward slashes; starts with ".." when outside. */
export const repoPath = (cwd, target) => relative(cwd, resolve(cwd, target)).split(sep).join('/');

export const isAsset = (file) => !file.startsWith('..') && (/(^|\/)assets-source(\/|$)|(^|\/)public\/assets(\/.*\.(webp|png|jpe?g|gif|svg|mp3|wav|ogg))?$/i.test(file) || /\.webp$/i.test(file));
export const isSecret = (file) => /(^|\/)(\.env($|\.(?!example$))|\.dev\.vars|[^/]+\.(pem|key)$)/.test(file);
export const isSensitive = (file) => /(^|\/)\.github\/workflows(\/|$)|(^|\/)(wrangler\.(jsonc?|toml)|vercel\.json|\.npmrc)$|(^|\/)\.claude\/(hooks(\/|$)|settings[^/]*\.json$)/.test(file);

export function decide(permissionDecision, permissionDecisionReason) {
  console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision, permissionDecisionReason } }));
  process.exit(0);
}

/**
 * Files with uncommitted changes when this session was first seen. Taken at SessionStart,
 * or on the first guarded call if that did not run.
 */
export function preexisting(cwd, session = 'default') {
  const gitDir = resolve(cwd, git(cwd, 'rev-parse', '--git-dir').trim());
  const path = join(gitDir, `claude-preexisting-${String(session).replace(/[^\w-]/g, '')}.json`);
  if (existsSync(path)) return { files: JSON.parse(readFileSync(path, 'utf8')), created: false };
  const entries = git(cwd, 'status', '--porcelain', '-z', '-uall').split('\0').filter(Boolean);
  const files = [];
  for (let i = 0; i < entries.length; i++) {
    files.push(entries[i].slice(3));
    if (/^[RC]/.test(entries[i])) files.push(entries[++i]); // renames add the old path
  }
  writeFileSync(path, JSON.stringify(files));
  return { files, created: true };
}

/** Runs both type checks; returns the first error lines, or '' when clean. */
export function typecheck(cwd) {
  const tsc = join(cwd, 'node_modules', 'typescript', 'bin', 'tsc');
  for (const args of [['--noEmit'], ['--noEmit', '-p', 'tsconfig.server.json']]) {
    try {
      execFileSync(process.execPath, [tsc, ...args], { cwd, encoding: 'utf8', stdio: 'pipe' });
    } catch (error) {
      return `${error.stdout || error.message}`.trim().split('\n').slice(0, 15).join('\n');
    }
  }
  return '';
}
