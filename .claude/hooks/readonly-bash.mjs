// Shell limits for restricted agents, applied by guard-bash.mjs according to the calling agent.
export const RESTRICTED_AGENTS = { 'senior-code-reviewer': 'review', 'qa-engineer': 'qa' };

const inspect = /^(cd|ls|wc|head|tail|cat|grep|rg|git (status|diff|log|show|blame|ls-files|rev-parse)|git branch --show-current$|gh pr (view|diff|checks)|gh api)(\s|$)/;
const test = /^(npx tsc --noEmit|npm test|npx vitest run|npm run (build|test:e2e)|npx playwright test)(\s|$)/;

/** Returns why the command is refused in "review" or "qa" mode, or '' when it is allowed. */
export function violation(mode, command) {
  // Quoted text is data, except when it is a quoted flag.
  const bare = command
    .replace(/'([^']*)'|"((?:[^"\\$`]|\\.)*)"/g, (_, single, double) => ((single ?? double).startsWith('-') ? (single ?? double) : 'Q'))
    .replace(/2>&1|[12]?>\s*\/dev\/null/g, '');
  const permitted = (part) => {
    if (inspect.test(part)) return !(part.startsWith('gh api') && /\s(-[XfF]|--(method|input|field|raw-field))/.test(part));
    return mode === 'qa' && test.test(part) && !/\s(-u(\s|$)|--update|--noEmit[\s=]+false)/.test(part);
  };
  const parts = bare.split(/&&|\|\||[;|\n&]/).map((part) => part.trim()).filter(Boolean);
  if (!/[<>`]|\$\(|\s--(output|ext-diff|pre)(=|\s|$)/.test(bare) && parts.every(permitted)) return '';
  return mode === 'qa'
    ? 'qa-engineer: ammessi solo ispezione e test. Descrivi la modifica nel risultato.'
    : 'Revisione in sola lettura: ammessa solo ispezione (git, grep, gh pr).';
}
