/** The Claude Code protections in .claude/hooks, exercised with simulated tool calls. Nothing is run. */
import { execFileSync } from 'node:child_process';
import { readFileSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';

const repo = resolve(__dirname, '..');
const session = 'hooks-test';

function verdict(hook: string, payload: object): string {
  const output = execFileSync(process.execPath, [`${repo}/.claude/hooks/${hook}`], {
    input: JSON.stringify({ cwd: repo, session_id: session, ...payload }),
    encoding: 'utf8',
    env: { ...process.env, CLAUDE_PROJECT_DIR: repo },
  });
  return output ? JSON.parse(output).hookSpecificOutput.permissionDecision : 'pass';
}
const bash = (command: string, agent?: string) => verdict('guard-bash.mjs', { tool_input: { command }, agent_type: agent });
const file = (path: string) => verdict('guard-files.mjs', { tool_input: { file_path: `${repo}/${path}` } });
const mcp = (tool_name: string, tool_input: object = {}) => verdict('guard-mcp.mjs', { tool_name, tool_input });

afterAll(() => {
  const gitDir = execFileSync('git', ['rev-parse', '--absolute-git-dir'], { cwd: repo, encoding: 'utf8' }).trim();
  rmSync(`${gitDir}/claude-preexisting-${session}.json`, { force: true });
});

// The owner lets Claude merge pull requests (28/12/2026). Nothing else that changes main was opened.
describe('merging', () => {
  it.each([
    'gh pr merge 20', 'gh pr merge 20 --merge', 'gh pr -R o/r merge 20',
    'gh api -X PUT repos/o/r/pulls/31/merge -f merge_method=merge -f sha=abc',
    'gh api --method PUT "repos/o/r/pulls/31/merge" -f sha=abc',
  ])('lets a pull request be merged: %s', (command) => expect(bash(command)).toBe('pass'));

  it.each([
    'gh pr merge 20 --admin', 'gh pr merge 20 --auto',
    'gh api -X POST repos/o/r/merges -f base=main -f head=x',
    'gh api -X POST repos/o/r/merge-upstream -f branch=main',
    'gh api -X PUT repos/o/r/pulls/31/ccr/auto_merge -f merge_method=squash',
    "gh api -X POST repos/o/r/merges -f base=main -f head=x -f note='repos/o/r/pulls/1/merge'",
    'gh api -X PUT repos/o/r/pulls/$n/merge',
    'git checkout main && git merge topic', 'git push origin HEAD:main',
  ])('still denies %s', (command) => expect(bash(command)).toBe('deny'));

  it('keeps asking before other writes through the API', () => {
    expect(bash('gh api -X PUT repos/o/r/pulls/31/merge -f sha=a && gh api -X POST repos/o/r/issues/1/comments -f body=hi')).toBe('ask');
    expect(bash('gh api -X PATCH repos/o/r/pulls/31 -f state=closed')).toBe('ask');
  });
});

describe('shell guard', () => {
  it.each([
    'git push origin HEAD:main', 'npx wrangler deploy', 'npx vercel --prod',
    'gh repo delete o/r --yes', 'gh api -X DELETE repos/o/r',
    'gh api -X PATCH repos/o/r/git/refs/heads/main -f sha=abc',
    'gh api -X PUT repos/o/r/contents/a.txt -f branch=main -f content=x',
    'gh api -X PUT repos/o/r/contents/a.txt -f content=x',
    'echo x > public/assets/sprites/a.webp',
  ])('denies %s', (command) => expect(bash(command)).toBe('deny'));

  it.each([
    'gh api -X DELETE repos/o/r/git/refs/heads/feature/x', 'gh api repos/o/r/git/refs -f ref=refs/heads/y -f sha=abc',
    'gh api --method POST repos/o/r/issues/1/comments -f body=hi', 'gh release create v1',
    'curl -X POST https://api.cloudflare.com/client/v4/x', 'git reset --hard HEAD~1',
  ])('asks before %s', (command) => expect(bash(command)).toBe('ask'));

  it.each([
    'gh api repos/o/r/pulls', 'gh api -X GET search/code -f q=x', 'git status --short',
    'npm test', 'echo "git push origin main"', 'curl https://api.github.com/repos/o/r',
  ])('lets %s through', (command) => expect(bash(command)).toBe('pass'));

  // Bypasses found by the independent review.
  it.each([
    'gh api repos/o/r/git/refs -fref=refs/heads/main -fsha=abc',
    'gh api repos/o/r -X DELETE',
    "gh api -X DELETE -H 'Accept: x' repos/o/r",
    "gh api graphql -f query='mutation{mergePullRequest(input:{pullRequestId:\"X\"}){clientMutationId}}'",
  ])('denies the variant %s', (command) => expect(bash(command)).toBe('deny'));
  it.each([
    'curl -sX DELETE https://api.cloudflare.com/client/v4/zones/Z/dns_records/R',
    "curl --json '{\"a\":1}' https://api.vercel.com/v9/projects",
    "curl -d'{\"a\":1}' https://api.github.com/repos/o/r/issues",
    'gh api repos/o/r/issues -ftitle=x',
    "gh api graphql -f query='mutation{addStar(input:{starrableId:\"X\"}){clientMutationId}}'",
  ])('asks before the variant %s', (command) => expect(bash(command)).toBe('ask'));
  it.each([
    'curl -s -f https://api.github.com/repos/o/r', 'curl -D h.txt https://api.github.com/x', "gh api graphql -f query='query{viewer{login}}'",
  ])('does not mistake %s for a write', (command) => expect(bash(command)).toBe('pass'));

  it('keeps the reviewer read only',() => expect(bash('git commit -m x', 'senior-code-reviewer')).toBe('deny'));
});

describe('file guard', () => {
  it('protects assets, secrets and its own rules', () => {
    expect(file('public/assets/sprites/a.webp')).toBe('deny');
    expect(file('.env')).toBe('deny');
    expect(file('.claude/hooks/guard-bash.mjs')).toBe('ask');
    expect(file('wrangler.jsonc')).toBe('ask');
  });
});

describe('tooling kept for this project', () => {
  const settings = JSON.parse(readFileSync(`${repo}/.claude/settings.json`, 'utf8'));
  it('never switches off what the project needs', () => {
    for (const plugin of ['cloudflare', 'superpowers', 'claude-security', 'frontend-design'])
      expect(settings.enabledPlugins[`${plugin}@synced`], plugin).not.toBe(false);
    for (const server of ['Cloudflare', 'claude-code-remote', 'claude-artifacts', 'github'])
      expect(settings.permissions.deny, server).not.toContain(`mcp__${server}`);
  });
  it('keeps the file protections', () => {
    for (const rule of ['Read(./.env)', 'Read(./.env.local)']) expect(settings.permissions.deny).toContain(rule);
  });
});

describe('connector guard', () => {
  it('is wired to every hosting connector', () => {
    const settings = JSON.parse(readFileSync(`${repo}/.claude/settings.json`, 'utf8'));
    const matcher = new RegExp(`^(${settings.hooks.PreToolUse.find((h: { matcher: string }) => h.matcher.startsWith('mcp__')).matcher})$`);
    for (const tool of ['mcp__Cloudflare__execute', 'mcp__Netlify__netlify-project-services-updater', 'mcp__Render__create_web_service', 'mcp__Vercel__delete_drive', 'mcp__github__merge_pull_request'])
      expect(matcher.test(tool), tool).toBe(true);
  });
  it('lets reading pass', () => {
    expect(mcp('mcp__Cloudflare__execute', { code: 'async () => cloudflare.request({ method: "GET", path: "/x" })' })).toBe('pass');
    for (const tool of ['mcp__Vercel__list_projects', 'mcp__Render__get_service', 'mcp__Netlify__netlify-team-services-reader', 'mcp__Cloudflare__docs'])
      expect(mcp(tool), tool).toBe('pass');
  });
  it('asks before anything that may write', () => {
    for (const code of ['cloudflare.request({ method: "DELETE", path: "/x" })', 'cloudflare.request({ method: verb, path: "/x" })', 'cloudflare.request(options)',
      'cloudflare.request({ method: "GET", path: "/a" }); cloudflare.request({ ["meth" + "od"]: "DELETE" })'])
      expect(mcp('mcp__Cloudflare__execute', { code }), code).toBe('ask');
    for (const tool of ['mcp__Vercel__delete_drive', 'mcp__Vercel__get_access_to_vercel_url', 'mcp__Render__create_web_service', 'mcp__Netlify__netlify-project-services-updater'])
      expect(mcp(tool), tool).toBe('ask');
  });
  it('is not fooled by a GET that is rewritten later, and covers plugin servers', () => {
    for (const code of [
      'const o = {method:"GET", path:p}; o.method = "DELETE"; return cloudflare.request(o)',
      'cloudflare.request({method:"GET", path:p, ["meth"+"od"]:"DELETE"})',
      'const r = cloudflare.request; await cloudflare.request({method:"GET",path:a}); return r({["meth"+"od"]:"DELETE",path:p})',
      'cloudflare.request({method:"GET", ...extra})',
    ]) expect(mcp('mcp__Cloudflare__execute', { code }), code).toBe('ask');
    expect(mcp('mcp__plugin_cloudflare_cloudflare__execute', { code: 'cloudflare.request(o)' })).toBe('ask');
    const settings = JSON.parse(readFileSync(`${repo}/.claude/settings.json`, 'utf8'));
    const matcher = new RegExp(`^(${settings.hooks.PreToolUse.find((h: { matcher: string }) => h.matcher.startsWith('mcp__')).matcher})$`);
    expect(matcher.test('mcp__plugin_cloudflare_cloudflare__execute')).toBe(true);
  });
  it('still denies deploys and variables',() => {
    expect(mcp('mcp__Vercel__create_deployment')).toBe('deny');
    expect(mcp('mcp__Render__update_environment_variables')).toBe('deny');
  });
});
