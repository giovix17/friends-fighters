// PreToolUse for connector tools that can deploy, merge, write to the remote or change variables.
import { decide, input } from './lib.mjs';

const tool = input().tool_name ?? '';
if (/create_or_update_file|push_files|delete_file/.test(tool)) decide('ask', `${tool} scrive sul repository remoto.`);
decide('deny', `${tool}: deploy, merge e variabili d’ambiente li gestisce il proprietario.`);
