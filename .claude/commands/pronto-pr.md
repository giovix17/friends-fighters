---
description: Suite completa, documenti aggiornati e PR aperta, senza attese in chat
---

Chiudi il compito corrente e apri la pull request, in quest'ordine:

1. Suite completa: `npm test`, `npm run build`, `npm run test:e2e`. Se qualcosa fallisce, correggi la causa, mai indebolire i test.
2. Aggiorna `HANDOFF.md` (stato, branch, cosa resta) e le issue collegate (#28 bacheca, #30 feedback telefono se pertinente): spunta le voci fatte.
3. Commit convenzionali in inglese, push del branch, PR verso `main` con descrizione in italiano: cosa cambia, misure/test, cosa resta fuori.
4. NON aspettare la CI in loop: dopo aver aperto la PR, riporta link, testa e stato dei check in quel momento, poi fermati. La verifica finale dei check la fa Piccitto dal repo.
5. Merge solo con sì esplicito di Giovanni o di Piccitto per suo conto (permessi totali concessi il 28/12/2026); il merge pubblica in produzione su Cloudflare.
