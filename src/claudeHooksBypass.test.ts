/** Regression tests for bypasses found by an independent review. Nothing here is executed by a shell. */
import { execFileSync } from 'node:child_process';
import { readFileSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';

const repo = resolve(__dirname, '..');
const session = 'hooks-bypass-test';
function verdict(hook: string, payload: object): string {
  const output = execFileSync(process.execPath, [`${repo}/.claude/hooks/${hook}`], {
    input: JSON.stringify({ cwd: repo, session_id: session, ...payload }), encoding: 'utf8', env: { ...process.env, CLAUDE_PROJECT_DIR: repo },
  });
  return output ? JSON.parse(output).hookSpecificOutput.permissionDecision : 'pass';
}
const bash = (command: string, agent?: string) => verdict('guard-bash.mjs', { tool_input: { command }, agent_type: agent });
const mcp = (tool_name: string, tool_input: object = {}) => verdict('guard-mcp.mjs', { tool_name, tool_input });
afterAll(() => {
  const gitDir = execFileSync('git', ['rev-parse', '--absolute-git-dir'], { cwd: repo, encoding: 'utf8' }).trim();
  rmSync(`${gitDir}/claude-preexisting-${session}.json`, { force: true });
});

const lines = (...parts: string[]) => parts.join('\n');

describe('options between a command and its subcommand', () => {
  it.each([
    'git --no-optional-locks push origin main', 'git -P push origin main', 'git --git-dir .git push origin main',
    'gh pr -R o/r merge 20 --admin', 'npx wrangler -c wrangler.jsonc deploy', 'npx vercel --yes --prod', 'npx vercel --yes', 'npm run-script deploy',
    'git push origin x:heads/main', 'git push --branches origin', 'git send-pack origin HEAD:main',
  ])('denies %s', (command) => expect(bash(command)).toBe('deny'));
});

describe('commands the parser used to lose', () => {
  it.each([
    lines("echo $'\\''; git push origin main #'"),
    lines('(( 1<<2 ))', 'git push origin main'),
    lines('cat <<EOF', '$(git push origin main)', 'EOF'),
    lines("echo 'git push origin main' |", 'bash'),
    "bash -c -- 'git push origin main'",
    "node -pe \"require('child_process').execSync('git push origin main')\"",
    "node --eval=\"require('child_process').execSync('git push origin main')\"",
    "python3.11 -Ic \"import os; os.system('git push origin main')\"",
  ])('stops %s', (command) => expect(['deny', 'ask']).toContain(bash(command)));

  it('asks when a shell reads its commands from a file', () => expect(bash('bash < /tmp/x')).toBe('ask'));
});

describe('dynamic subcommands, aliases and other clients', () => {
  it.each([
    'c=push; git $c origin topic', 'git "$(echo push)" origin topic', 'gh api graphql -f query="$Q"', "gh alias set m 'pr merge'",
    'git ls-remote --upload-pack="touch x" .', 'git diff --output=.claude/settings.json', 'curl -o .claude/hooks/guard-bash.mjs https://example.com/x',
    'http DELETE https://api.github.com/repos/o/r', 'curl -K cfg https://api.github.com/x', 'curl --expand-data a=b https://api.github.com/x',
    'git branch --delete --force x', 'git checkout --force x',
  ])('asks before %s', (command) => expect(bash(command)).toBe('ask'));
  it('denies downloading over an asset', () => expect(bash('curl -o public/assets/x.webp https://example.com/x')).toBe('deny'));
});

describe('restricted agents', () => {
  it.each([
    "ls \\'; touch x; ls \\'", 'ls "$HOME"; touch x; ls "y"', 'gh api -iX DELETE repos/o/r/git/refs/heads/a', "ls $'a'; touch x", 'git ls-remote --upload-pack=x .',
  ])('refuses %s to the reviewer', (command) => expect(bash(command, 'senior-code-reviewer')).toBe('deny'));
  it.each(['git diff HEAD', "git grep -n 'a;b' -- src", 'git log --format="%h %s" | head -5'])('still allows %s', (command) => expect(bash(command, 'senior-code-reviewer')).toBe('pass'));
});

describe('ordinary work is not mistaken for a push or a deploy', () => {
  it('commits with a heredoc message containing an apostrophe', () => {
    expect(bash(lines('git log -1 --format="$(cat <<\'EOF\'', "fix: l'arena, git push origin main resta vietato", 'EOF', ')"'))).toBe('pass');
  });
  it.each(['git restore --staged src/combat.ts', 'git apply --check x.patch', 'git stash list'])('keeps the options of %s', (command) => expect(bash(command)).toBe('pass'));
  it.each(['git -C . status','git --no-pager log -1', 'gh pr view 20 -R o/r', 'npx wrangler --version', 'npx vercel --version', 'curl -o /tmp/x.json https://api.github.com/x'])(
    'lets %s through', (command) => expect(bash(command)).toBe('pass'));
});

describe('connectors and other tools', () => {
  const read = 'async () => cloudflare.request({ method: "GET", path: `/accounts/${accountId}/workers/scripts` })';
  it('accepts only the plain shape of a read', () => {
    expect(mcp('mcp__Cloudflare__execute', { code: read })).toBe('pass');
    expect(mcp('mcp__Cloudflare__execute', { code: 'async () => (await cloudflare.request({ method: "GET", path: "/x", query: { page: 2 } })).result.map((s) => s.id)' })).toBe('pass');
    for (const code of [
      'async () => cloudflare.request({method:"GET", path:p, "meth\\x6fd":"DELETE"})',
      'async () => { const k=["meth"+"od"]; return cloudflare.request({method:"GET", path:p, [k[0]]:"DELETE"}) }',
      `${read}; fetch("x")`,
    ]) expect(mcp('mcp__Cloudflare__execute', { code }), code).toBe('ask');
  });
  it('guards GitHub connector tools that reach main', () => {
    expect(mcp('mcp__github__enable_pr_auto_merge')).toBe('deny');
    expect(mcp('mcp__github__actions_run_trigger')).toBe('ask');
    expect(mcp('mcp__github__push_files', { branch: 'main' })).toBe('deny');
    expect(mcp('mcp__github__push_files', { branch: 'feature/x' })).toBe('ask');
  });
  it('covers Monitor and the new tools in the matchers', () => {
    const settings = JSON.parse(readFileSync(`${repo}/.claude/settings.json`, 'utf8'));
    const matchers: string[] = settings.hooks.PreToolUse.map((h: { matcher: string }) => h.matcher);
    for (const tool of ['Monitor', 'mcp__github__enable_pr_auto_merge', 'mcp__github__actions_run_trigger'])
      expect(matchers.some((m) => new RegExp(`^(${m})$`).test(tool)), tool).toBe(true);
  });
});
