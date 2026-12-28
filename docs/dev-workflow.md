# Workflow di sviluppo

Ogni passo ha una condizione di uscita: se non è soddisfatta, fermati e dillo.

| # | Passo | Cosa fare | Si prosegue quando |
|---|---|---|---|
| 1 | Richiesta | Riformula obiettivo e cosa è escluso; chiedi solo se l'ambiguità cambia il lavoro | Lo scope è chiaro |
| 2 | Ispezione | `grep` mirato e letture a intervalli (skill `/combat`, `/sprites`) | Hai la causa o il punto di modifica, con file:riga |
| 3 | Stato | `git status --short`, `git diff --stat`, `git branch --show-current` | I file già modificati sono annotati e non si toccano |
| 4 | Piano | File da cambiare, test previsto, rischi; poche righe | Il piano non va oltre la richiesta |
| 5 | Branch | Branch dedicato da `main` aggiornata (`git fetch origin main`), o quello assegnato; patch minima | Non sei su `main` |
| 6 | Test mirati | Bug o regola nuova: prima un test che fallisce. `npx vitest run src/<file>.test.ts` | I test del modulo passano |
| 7 | Tipi e build | `npx tsc --noEmit`, `npm run build` (controlla anche `server/`) | Entrambi passano |
| 8 | E2E | `npm run test:e2e` se cambiano UI, flusso, `main.ts`, stage, caricamento o asset | Passa, oppure è `NON ESEGUITO` con motivo |
| 9 | Revisione | Agente `senior-code-reviewer` sul diff (o `/review-pr`); se il codice cambia, ripeti 6-8 | Nessun rilievo bloccante aperto |
| 10 | PR | Vedi sotto | PR aperta verso `main` |
| 11 | CI | Vedi sotto | `quality` concluso sull'ultimo SHA |
| 12 | Report | Modello sotto | |

Per modifiche alla sola documentazione, i passi 6-8 sono `NON ESEGUITO (solo documentazione)`.

## Autorizzazioni

Servono un sì esplicito, uno per volta: **commit**, **push**, **apertura PR**, **deploy**. Il **merge** di una PR ha un sì permanente (28/12/2026): solo con CI verde e senza conflitti, e va riferito.

- **Un push non è neutro**: crea un'anteprima Vercel e una con Cloudflare Workers Builds. Dillo quando chiedi il permesso; se le anteprime non sono ammesse, fermati al commit.
- **Il merge su `main` pubblica** in produzione. `main` non è protetta: nulla lo impedisce lato GitHub.

## PR (passo 10)

1. `git add <file per nome>`, poi `git commit` in un comando separato.
2. `git push -u origin <branch>`.
3. `gh pr create --base main` (in cloud: `gh api repos/{owner}/{repo}/pulls -f title=… -f head=<branch> -f base=main -f body=…`).
4. Descrizione: problema, modifica, verifiche eseguite e non eseguite.

## CI (passo 11)

```bash
git rev-parse HEAD
```

```bash
gh api repos/{owner}/{repo}/commits/<sha>/check-runs --jq '.check_runs[]|[.name,.status,.conclusion]|@tsv'
```

- Il controllo che conta è `quality` (`ci.yml`): audit, test, build, Playwright.
- `queued` o `in_progress` non è superato. Nessun controllo elencato significa CI non eseguita.
- I check esterni (Vercel, Workers Builds) vanno riportati a parte.
- Se fallisce: leggi il log, correggi la causa, ripeti dal passo 6. Non disattivare test.

## Report (passo 12)

```
Esito: completato | parziale | bloccato
Branch / SHA / PR:
Modifiche: file — perché
Verifiche locali: comando — PASS | FAIL | NON ESEGUITO (motivo)
CI sullo SHA: quality — esito; esterni — esito
Revisione: rilievi risolti e aperti
Problemi residui e rischi:
In attesa di autorizzazione:
```

## Regole fisse

Oltre ai vincoli di `CLAUDE.md`: niente lavoro fuori scope (un problema trovato per strada si segnala, non si corregge).

## Copertura dei test

- `src/*.test.ts`, `src/stages/*.test.ts`: Vitest in ambiente Node (niente DOM).
- `e2e/game.spec.ts`: Playwright sulla build servita da `vite preview`.
- `src/main.ts` non ha test unitari: verificalo nel browser, con `e2e/helpers/play.mjs`.
- `src/claudeHooks.test.ts`: le protezioni, provate con chiamate simulate.

## Protezioni automatiche (`.claude/hooks/`)

| Quando | Effetto |
|---|---|
| Inizio sessione | Annota i file già modificati |
| Prima di una modifica | Blocca asset e segreti; chiede conferma per CI, deploy, protezioni e file già modificati |
| Prima di un comando | Blocca deploy, push verso `main` e ogni merge che non sia di una PR (o con `--admin`, `--auto`); chiede conferma per push, git distruttivo e dipendenze |
| Prima di `git commit` | Blocca artefatti, segreti, conflitti ed errori di tipo |
| Agenti limitati | `qa-engineer`: ispezione e test; `senior-code-reviewer`: ispezione |
| Connettori | Blocca deploy, merge e variabili d'ambiente; su Cloudflare, Vercel, Netlify e Render lascia leggere e chiede conferma per il resto |
| API GitHub | `gh api` che scrive chiede conferma; su `main` o sul repository è bloccato |
| Fine turno | Segnala asset cambiati per altre vie |

**Sessioni cloud**:
- La modalità si sceglie nel menu accanto al campo di testo; il `defaultMode` del repo non ha sostituito `auto`. Le modifiche ai file non chiedono conferma in nessuna modalità.
- Secondo la documentazione dell'ambiente, `permissions.allow` vale dopo il commit e nelle sessioni con un solo repository. Non verificato dal vivo: una CLI avviata a mano nel container lo ignora perché la cartella non è attendibile.
- In `auto` un comando fuori elenco può essere eseguito senza chiedere: per ciò che non deve mai accadere serve un blocco.

Gli hook analizzano il comando (virgolette, concatenazioni, `bash -c`, `$(…)`): il testo passato a `echo` o `grep` non li attiva. Non leggono il contenuto degli script né sono una sandbox. Se un hook di protezione va in errore l'azione è bloccata: correggi `.claude/settings.json` a mano.
