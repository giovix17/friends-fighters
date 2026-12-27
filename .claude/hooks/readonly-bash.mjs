// Shell limits for restricted agents, applied by guard-bash.mjs according to the calling agent.
export const RESTRICTED_AGENTS = { 'senior-code-reviewer': 'review', 'qa-engineer': 'qa' };

const inspect = /^(cd|ls|wc|head|tail|cat|grep|rg|git (status|diff|log|show|blame|ls-files|rev-parse|grep)|git branch --show-current$|gh pr (view|diff|checks)|gh api)(\s|$)/;
const test = /^(npx tsc --noEmit|npm test|npx vitest run|npm run (build|test:e2e)|npx playwright test)(\s|$)/;

/**
 * The command with quoted and escaped text replaced by Q, following the shell's quoting rules so
 * that a stray quote cannot turn a command into data. Quoted flags are kept. Null when unsure.
 */
function unquoted(command) {
  let out = '';
  for (let i = 0; i < command.length; i++) {
    const c = command[i];
    if (c === '\\') { out += 'Q'; i++; }
    else if (c === '$' && command[i + 1] === "'") return null;
    else if (c === "'" || c === '"') {
      let text = '';
      for (i++; i < command.length && command[i] !== c; i++) {
        if (c === '"' && command[i] === '\\') text += command[++i] ?? '';
        else if (c === '"' && (command[i] === '`' || (command[i] === '$' && command[i + 1] === '('))) return null;
        else text += command[i];
      }
      if (i >= command.length) return null;
      out += text.startsWith('-') ? text : 'Q';
    } else out += c;
  }
  return out;
}

/** Returns why the command is refused in "review" or "qa" mode, or '' when it is allowed. */
export function violation(mode, command) {
  const bare = unquoted(command)?.replace(/2>&1|[12]?>\s*\/dev\/null/g, '');
  const permitted = (part) => {
    if (inspect.test(part)) return !(part.startsWith('gh api') && /\s(-[a-zA-Z]*[XfF]|--(method|input|field|raw-field))/.test(part));
    return mode === 'qa' && test.test(part) && !/\s(-u(\s|$)|--update|--noEmit[\s=]+false)/.test(part);
  };
  const parts = bare?.split(/&&|\|\||[;|\n&]/).map((part) => part.trim()).filter(Boolean);
  if (parts && !/[<>`]|\$\(|\s--(output|ext-diff|pre|upload-pack|receive-pack|exec|open-files-in-pager)(=|\s|$)|\sgrep\s(.*\s)?-O/.test(bare) && parts.every(permitted)) return '';
  return mode === 'qa'
    ? 'qa-engineer: ammessi solo ispezione e test. Descrivi la modifica nel risultato.'
    : 'Revisione in sola lettura: ammessa solo ispezione (git, grep, gh pr).';
}
