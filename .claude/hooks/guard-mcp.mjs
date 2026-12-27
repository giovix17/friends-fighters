// PreToolUse for connector tools that can deploy, merge, write to the remote or change variables.
import { decide, input } from './lib.mjs';

const data = input();
const tool = data.tool_name ?? '';
if (/create_or_update_file|push_files|delete_file/.test(tool)) {
  // Without a branch these write to the default one.
  const target = String(data.tool_input?.branch ?? 'main').replace(/^refs\/heads\//, '');
  if (target === 'main') decide('deny', `${tool}: non si scrive su main.`);
  decide('ask', `${tool} scrive sul repository remoto.`);
}
if (/enable_pr_auto_merge/.test(tool)) decide('deny', `${tool}: il merge lo fa il proprietario.`);
if (/actions_run_trigger/.test(tool)) decide('ask', `${tool} avvia un workflow, che può pubblicare.`);
if (/create_deployment|trigger_deploy|deploy-services-updater|import-claude-.*-from-url|request_promote|request_rollback|rolling_release|assign_alias|merge_pull_request|approve_blueprint|update_environment_variables|create_project_env|edit_project_env/.test(tool))
  decide('deny', `${tool}: deploy, merge e variabili d’ambiente li gestisce il proprietario.`);

// Hosting connectors: reading passes, anything that may change something is confirmed.
const name = tool.split('__').pop();
if (name === 'execute') {
  // Cloudflare's code runner runs arbitrary JavaScript. Looking for tricks cannot work, so only a
  // whole program of one fixed shape counts as reading; everything else is confirmed.
  const text = String.raw`(?:"[^"\\]*"|'[^'\\]*'|\`(?:[^\`\\$]|\$\{\w+\})*\`)`;
  const value = String.raw`(?:${text}|\d+|true|false)`;
  const query = String.raw`\{(?:\s*\w+\s*:\s*${value}\s*,?)*\s*\}`;
  const request = String.raw`cloudflare\.request\(\s*\{\s*method\s*:\s*(?:"GET"|'GET')\s*,\s*path\s*:\s*${text}(?:\s*,\s*query\s*:\s*${query})?\s*,?\s*\}\s*\)`;
  const pick = String.raw`(?:\.result(?:\.\w+)*(?:\.map\(\s*\(?\s*(\w+)\s*\)?\s*=>\s*\1(?:\.\w+)*\s*\))?)?`;
  const reading = new RegExp(String.raw`^\s*async\s*\(\s*\)\s*=>\s*(?:${request}|\(\s*await\s+${request}\s*\)${pick})\s*;?\s*$`);
  if (reading.test(String(data.tool_input?.code ?? ''))) process.exit(0);
} else if (/(^(get|list|search|read|query|describe|count|find|aggregate)_|[-_]reader$|^(docs|search|whoami|workers_diagram)$)/.test(name) && !/^get_access_to/.test(name)) {
  process.exit(0);
}
decide('ask', `${tool} può modificare risorse remote.`);
