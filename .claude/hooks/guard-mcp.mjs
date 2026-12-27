// PreToolUse for connector tools that can deploy, merge, write to the remote or change variables.
import { decide, input } from './lib.mjs';

const data = input();
const tool = data.tool_name ?? '';
if (/create_or_update_file|push_files|delete_file/.test(tool)) decide('ask', `${tool} scrive sul repository remoto.`);
if (/create_deployment|trigger_deploy|deploy-services-updater|import-claude-.*-from-url|request_promote|request_rollback|rolling_release|assign_alias|merge_pull_request|approve_blueprint|update_environment_variables|create_project_env|edit_project_env/.test(tool))
  decide('deny', `${tool}: deploy, merge e variabili d’ambiente li gestisce il proprietario.`);

// Hosting connectors: reading passes, anything that may change something is confirmed.
const name = tool.split('__').pop();
if (name === 'execute') {
  // Cloudflare's code runner runs arbitrary JavaScript, so only one narrow shape counts as reading:
  // every use of `cloudflare` is a request whose literal object starts with method GET, and nothing
  // in the code could rewrite or rebuild that request.
  const code = String(data.tool_input?.code ?? '');
  const count = (pattern) => (code.match(pattern) ?? []).length;
  const reads = count(/\bcloudflare\.request(<[^>()]*>)?\(\s*\{\s*method\s*:\s*(["'])GET\2\s*[,}]/g);
  const indirect = /\.\.\.|\[[^\]]*\]\s*:|\]\s*\(|\bmethod\s*=|\b(globalThis|self|this|eval|Function|Reflect|Object|with|import)\b|\\u/;
  if (reads && count(/\bcloudflare\b/g) === reads && count(/\bmethod\b/g) === reads && !indirect.test(code)) process.exit(0);
} else if (/(^(get|list|search|read|query|describe|count|find|aggregate)_|[-_]reader$|^(docs|search|whoami|workers_diagram)$)/.test(name) && !/^get_access_to/.test(name)) {
  process.exit(0);
}
decide('ask', `${tool} può modificare risorse remote.`);
