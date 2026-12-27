---
name: cloudflare
description: Verifica configurazione Cloudflare, Wrangler, build e pipeline di deploy, senza pubblicare.
argument-hint: "[cosa controllare]"
disable-model-invocation: true
---

Richiesta: `$ARGUMENTS`

**Leggi**: `wrangler.jsonc`, `.github/workflows/deploy-cloudflare.yml`; `ci.yml` solo per i trigger.

**Controlla**
- `assets.directory` coincide con l'output di `npm run build`; fallback SPA: un asset mancante risponde 200 `text/html`, quindi verifica il `content-type`.
- `compatibility_date` e versione (`npx wrangler --version`).
- Chi può avviare il deploy: eventi, branch, provenienza (fork), segreti.
- Percorsi di deploy fuori dal repo: check-run di Workers Builds e Vercel sui commit (`gh api repos/{owner}/{repo}/commits/<sha>/check-runs`).

**Limiti**
- Un push può già avviare build o anteprime: dillo prima di proporne uno.
- Nessun deploy, rollback, upload di versioni o gestione di segreti senza autorizzazione esplicita. L'hook li blocca, `--dry-run` compreso.
- Nessun binding, piano o servizio a pagamento (KV, R2, D1, Durable Objects, ecc.) senza approvazione.
- Modifiche a configurazione o workflow: proponi diff e motivazione, non applicare.

**Output**: esito per punto (`OK`, `PROBLEMA`, `NON VERIFICABILE` con il motivo).
