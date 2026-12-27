{\rtf1\ansi\ansicpg1252\cocoartf2909
\cocoatextscaling0\cocoaplatform0{\fonttbl\f0\fmodern\fcharset0 Courier;}
{\colortbl;\red255\green255\blue255;\red0\green0\blue0;}
{\*\expandedcolortbl;;\cssrgb\c0\c0\c0;}
\paperw11900\paperh16840\margl1440\margr1440\vieww11520\viewh8400\viewkind0
\deftab720
\pard\pardeftab720\partightenfactor0

\f0\fs26 \cf0 \expnd0\expndtw0\kerning0
\outl0\strokewidth0 \strokec2 # Friends Fighters\
\
Gioco picchiaduro browser-based con architettura 2.5D HD-Sprite.\
Stack: React, TypeScript, Three.js, Rapier Physics.\
\
## Comandi chiave\
- Avvio dev: `npm run dev`\
- Controllo tipi: `npx tsc --noEmit`\
- Build produzione: `npm run build`\
\
## Architettura e principi\
- Mantieni separati: fisica/simulazione (Rapier), rendering 3D/sprite (Three.js) e UI/HUD (React).\
- Fai modifiche minime e mirate: non riscrivere interi file se basta una patch locale.\
- Non modificare asset, sprite, file audio o configurazione di deploy senza richiesta esplicita.\
- Non leggere cartelle pesanti (`node_modules`, `dist`, `build`, cartelle di sprite/audio grezzi) salvo stretta necessit\'e0.\
\
## Regole di verifica\
- Prima di considerare completato qualsiasi task, esegui `npx tsc --noEmit`.\
- Se modifichi loader, import o logica di caricamento asset, esegui anche `npm run build`.\
- Rispondi in modo conciso: causa del problema, file modificati, esito dei controlli.}