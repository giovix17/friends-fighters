# Difetti noti (audit, non ancora corretti)

| # | Problema | Dove | Prova |
|---|---|---|---|
| 2 | Caricamenti concorrenti: sprite/HUD sbagliati; `beginFight` rientrante | `main.ts` `chooseFighter`, `beginFight` | riprodotto |
| 3 | Stesso personaggio su P1 e CPU: un solo sprite | `main.ts` `chooseFighter` | riprodotto |
| 4 | La guardia non si rompe mai a barra vuota | `combat.ts` `tickFighter` + `main.ts` | script |
| 5 | La CPU usa sempre le mosse di Big Antonio | `main.ts` `cpuPendingAttack` | lettura del codice |

Il n. 1 (comandi touch) è stato corretto. Ordine consigliato: 2, 3, 4, 5.
