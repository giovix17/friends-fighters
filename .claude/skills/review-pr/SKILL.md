---
name: review-pr
description: Revisione in sola lettura di una PR o del diff locale - diff, test, regressioni, scope, compatibilità con main.
argument-hint: "[numero PR]"
disable-model-invocation: true
context: fork
agent: senior-code-reviewer
---

Rivedi: `$ARGUMENTS`. Non modificare, commentare, approvare né fare merge.

**Con un numero `N`** (`gh api` funziona anche dove `gh pr` è rifiutato):
- `gh api repos/{owner}/{repo}/pulls/N` → titolo, descrizione, `base.ref`, `head.sha`, `mergeable`, `mergeable_state`
- `gh api repos/{owner}/{repo}/pulls/N -H "Accept: application/vnd.github.diff"` → diff
- `gh api repos/{owner}/{repo}/compare/main...<head.sha> --jq .behind_by` → distanza da `main`
- `gh api repos/{owner}/{repo}/commits/<head.sha>/check-runs` → esiti CI

**Senza numero**: `git diff main...HEAD`, `git diff HEAD`, file non tracciati.

**Controlla**
1. Scope: ogni file cambiato serve allo scopo dichiarato.
2. Test: la logica cambiata è coperta; CI realmente eseguita su quel commit.
3. Regressioni: chiamanti dei simboli cambiati.
4. Compatibilità: base, conflitti, ritardo su `main`.

**Output**: rilievi per gravità (bloccante, importante, minore) con file:riga e scenario; poi CI, compatibilità e ciò che non hai verificato. Un controllo non letto non è superato.
