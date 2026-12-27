// Turns a shell command into the text of what it would actually run, so that rules ignore plain data.
// Quoted text stays one word, output-only commands lose their arguments, and code that is executed
// indirectly (bash -c, eval, $(...), heredocs into a shell, node -e) is still inspected.

const DATA = new Set(['echo', 'printf', 'grep', 'egrep', 'fgrep', 'rg', 'cat', 'head', 'tail', 'wc', 'ls', 'jq', 'which', 'type', 'true', 'false', 'test', '[']);
const SHELLS = new Set(['bash', 'sh', 'zsh', 'dash', 'ksh']);
// Flags that take inline code, grouped forms (-pe, -Ic) and --eval=code included.
const CODE_FLAG = { node: /^(-[a-z]*[ep][a-z]*|--eval|--print)(=|$)/, python: /^-[A-Za-z]*c$/, python3: /^-[A-Za-z]*c$/, perl: /^-[A-Za-z]*[eE]$/, ruby: /^-e$/, deno: /^eval$/, bun: /^(-e|--eval)(=|$)/, awk: /^$/ };
const interpreter = (name) => name.replace(/^(python)\d(\.\d+)?$/, '$13');

/** Command substitutions inside text the shell expands, such as an unquoted heredoc body. */
function substitutions(text) {
  const found = [...text.matchAll(/`([^`]*)`/g)].map((m) => m[1]);
  for (let at = text.indexOf('$('); at >= 0; at = text.indexOf('$(', at + 2)) {
    let depth = 1, i = at + 2;
    for (; i < text.length && depth; i++) depth += text[i] === '(' ? 1 : text[i] === ')' ? -1 : 0;
    found.push(text.slice(at + 2, depth ? text.length : i - 1));
  }
  return found;
}
const RUNNERS = new Set(['ssh', 'su', 'watch', 'parallel', 'flock', 'trap', 'script', 'tmux', 'screen', 'docker', 'concurrently']);
const PREFIX = new Set(['sudo', 'command', 'exec', 'nohup', 'time', 'nice', 'stdbuf', 'env', 'builtin', 'busybox', '!', '{', '}', 'if', 'then', 'else', 'elif', 'do', 'while', 'until']);

/** Splits into simple commands. Returns null when the quoting cannot be followed. */
function parse(source) {
  const commands = [];
  const nested = [];
  let words = [], redirects = [], heredocs = [], pending = [];
  let word = null, dynamic = false, redirect = null, piped = false, quoted = false;
  const endWord = () => {
    if (word === null) return;
    if (redirect === '<<') pending.push({ tag: word, into: heredocs, quoted });
    else if (redirect) redirects.push({ op: redirect, target: word });
    else words.push({ value: word, dynamic });
    word = null; dynamic = false; redirect = null; quoted = false;
  };
  const endCommand = (nextPiped = false) => {
    endWord();
    // A line break right after a pipe must not forget that the next command reads from it.
    if (!words.length && !redirects.length) { piped = piped || nextPiped; return; }
    commands.push({ words, redirects, heredocs, piped });
    words = []; redirects = []; heredocs = []; piped = nextPiped;
  };
  const add = (text) => { word = (word ?? '') + text; };
  /** Index of the parenthesis closing a "$(" whose body starts at `from`. */
  const closing = (from) => {
    const tags = [];
    for (let i = from, depth = 1, quote = ''; i < source.length; i++) {
      const c = source[i];
      // Heredoc bodies are data: an apostrophe in a commit message does not open a quote.
      const heredoc = !quote && c === '<' && source[i - 1] !== '<' && /^<<(?!<)-?[ \t]*(["']?)([A-Za-z_]\w*)\1/.exec(source.slice(i, i + 80));
      if (heredoc) { tags.push(heredoc[2]); i += heredoc[0].length - 1; }
      else if (!quote && c === '\n' && tags.length) {
        for (const tag of tags.splice(0)) {
          const end = new RegExp(`\\n[ \\t]*${tag}[ \\t]*(?=\\n|\\)|$)`).exec(source.slice(i));
          if (!end) return -1;
          i += end.index + end[0].length;
        }
        i--;
      }
      else if (c === '\\') i++;
      else if (quote) { if (c === quote) quote = ''; }
      else if (c === "'" || c === '"') quote = c;
      else if (c === '(') depth++;
      else if (c === ')' && --depth === 0) return i;
    }
    return -1;
  };
  /** Consumes $(...) or `...` at i, returns the new index or -1. */
  const substitution = (i) => {
    const tick = source[i] === '`';
    const end = tick ? source.indexOf('`', i + 1) : closing(i + 2);
    if (end < 0) return -1;
    nested.push(source.slice(i + (tick ? 1 : 2), end));
    add('$SUB'); dynamic = true;
    return end;
  };

  for (let i = 0; i < source.length; i++) {
    const c = source[i];
    // $'…' has its own escapes and ((…)) is arithmetic: neither is followed, so both count as opaque.
    if ((c === '$' && source[i + 1] === "'") || (c === '(' && source[i + 1] === '(')) return null;
    if (c === '\\') { if (source[i + 1] !== '\n') add(source[i + 1] ?? ''); i++; quoted = true; }
    else if (c === "'") {
      quoted = true;
      const end = source.indexOf("'", i + 1);
      if (end < 0) return null;
      add(source.slice(i + 1, end)); i = end;
    } else if (c === '"') {
      quoted = true;
      add('');
      for (i++; i < source.length && source[i] !== '"'; i++) {
        if (source[i] === '\\' && '"\\$`\n'.includes(source[i + 1])) add(source[++i]);
        else if (source[i] === '`' || (source[i] === '$' && source[i + 1] === '(')) { i = substitution(i); if (i < 0) return null; }
        else { if (source[i] === '$') dynamic = true; add(source[i]); }
      }
      if (i >= source.length) return null;
    } else if (c === '`' || (c === '$' && source[i + 1] === '(')) { i = substitution(i); if (i < 0) return null; }
    else if (c === '#' && word === null) { while (i + 1 < source.length && source[i + 1] !== '\n') i++; }
    else if (c === ' ' || c === '\t') endWord();
    else if (c === '\n') {
      endCommand();
      for (const { tag, into, quoted: literal } of pending) {
        const body = [];
        let at = i + 1;
        while (at < source.length) {
          let next = source.indexOf('\n', at);
          if (next < 0) next = source.length;
          const line = source.slice(at, next);
          at = next + 1;
          if (line.trim() === tag) break;
          body.push(line);
        }
        into.push(body.join('\n'));
        if (!literal) nested.push(...substitutions(body.join('\n')));
        i = at - 2;
      }
      pending = [];
    } else if (c === '>' || c === '<' || (c === '&' && source[i + 1] === '>')) {
      if (word !== null && /^\d+$/.test(word)) word = null; else endWord();
      let op = c;
      while ('<>&|-'.includes(source[i + 1] ?? ' ')) op += source[++i];
      if (/^\d*>&$|^<&$/.test(op) && /[\d-]/.test(source[i + 1] ?? '')) { i++; continue; }
      redirect = op.startsWith('<<<') ? '<<<' : op.startsWith('<<') ? '<<' : op.includes('>') ? '>' : '<';
    } else if (';&|()'.includes(c)) {
      const pipe = c === '|' && source[i + 1] !== '|';
      if (source[i + 1] === c && c !== '(' && c !== ')') i++;
      endCommand(pipe);
    } else { if (c === '$') dynamic = true; add(c); }
  }
  endCommand();
  return { commands, nested };
}

const flat = (text) => text.replace(/[\s;&|<>]+/g, '_');
const loose = (code) => code.replace(/["'`,()[\]{}]+/g, ' ').replace(/[ \t]+/g, ' ');

/** `text` is what rules should match; `opaque` explains what could not be inspected. */
export function canonical(source, depth = 0) {
  const parsed = depth < 4 ? parse(source) : null;
  if (!parsed) return { text: loose(source), opaque: ['comando non analizzabile'] };
  const parts = [];
  const opaque = [];
  const inspect = (code) => { const inner = canonical(code, depth + 1); parts.push(inner.text); opaque.push(...inner.opaque); };
  parsed.nested.forEach(inspect);

  for (const { words, redirects, heredocs, piped } of parsed.commands) {
    let start = 0;
    while (start < words.length) {
      const value = words[start].value;
      if (/^[A-Za-z_]\w*=/.test(value) || PREFIX.has(value)) start++;
      else if (value === 'timeout') start += 2;
      else if (value === 'xargs') { start++; while (words[start]?.value.startsWith('-')) start++; if (/(^|\/)(rm|mv|git|sh|bash)$/.test(words[start]?.value)) opaque.push('xargs con argomenti presi dall’input'); }
      else if (start && value.startsWith('-')) start++;
      else break;
    }
    const argv = words.slice(start);
    const out = redirects.filter((r) => r.op === '>').map((r) => `> ${flat(r.target)}`);
    const hereStrings = redirects.filter((r) => r.op === '<<<').map((r) => r.target);
    if (!argv.length) { if (out.length) parts.push(out.join(' ')); continue; }

    const name = argv[0].value.replace(/^.*\//, '');
    const args = argv.slice(1).map((a) => a.value);
    if (argv[0].dynamic) opaque.push('comando costruito da una variabile');

    if (SHELLS.has(name)) {
      const flag = args.findIndex((a) => /^-[a-z]*c[a-z]*$/.test(a));
      if (flag >= 0) inspect(args.slice(flag + 1).find((a) => !a.startsWith('-')) ?? '');
      else if (redirects.some((r) => r.op === '<')) opaque.push('comandi letti da un file');
      else {
        const script = args.find((a) => !a.startsWith('-'));
        [...heredocs, ...hereStrings].forEach(inspect);
        if (script) opaque.push(`esegue lo script ${flat(script)}`);
        else if (piped) { parts.push(loose(source)); opaque.push('comandi passati alla shell'); }
        else if (heredocs.length || hereStrings.length) opaque.push('comandi passati alla shell');
      }
    } else if (name === 'eval') inspect(args.join(' '));
    else if (name === 'source' || name === '.' || /\.sh$/.test(argv[0].value)) opaque.push(`esegue lo script ${flat(args[0] ?? name)}`);
    else if (interpreter(name) in CODE_FLAG) {
      const flag = args.findIndex((a) => CODE_FLAG[interpreter(name)].test(a));
      const inline = flag >= 0 && args[flag].includes('=') ? args[flag].slice(args[flag].indexOf('=') + 1) : args[flag + 1];
      const code = name === 'awk' ? args.filter((a) => !a.startsWith('-')).slice(0, 1) : flag >= 0 ? [inline ?? ''] : [];
      for (const snippet of [...code, ...heredocs, ...hereStrings]) parts.push(loose(snippet));
    }
    // These run a quoted argument as a command of its own.
    const exec = args.findIndex((a) => /^-exec(dir)?$/.test(a));
    const runs = RUNNERS.has(name) || ((name === 'npx' || name === 'npm') && args.some((a) => a === '-c' || a === '--call'));
    if (runs || exec >= 0) args.slice(runs ? 0 : exec + 1).filter((a) => /\s/.test(a)).forEach(inspect);
    if (name === 'git' && args.some((a) => /^alias\./.test(a))) opaque.push('alias git definito al volo');
    if (name === 'alias' && args.length) opaque.push('alias di shell definito al volo');

    const shown = DATA.has(name) ? [name] : [name, ...args.map((a) => (interpreter(name) in CODE_FLAG && /\s/.test(a) ? 'CODE' : flat(a)))];
    parts.push([...shown, ...out].join(' '));
  }
  // What cannot be inspected keeps the strict rule: the raw text is matched too, so it is never weaker.
  if (opaque.length && depth === 0) parts.push(loose(source));
  return { text: parts.join(' && '), opaque: [...new Set(opaque)] };
}
