# 🏃 ModRunner

Runner No Coin nel browser, classifica per durata, riscritto da zero: motore a timestep fisso
(120 Hz, indipendente dagli fps), collisioni swept (niente tunneling, i treni
sono solidi su muso e fianco per tutta la lunghezza) e spawn che garantisce
sempre un percorso sopravvivibile. **Vero 3D WebGL (Three.js da CDN)** in
stile blocky: cielo pastello azzurro/lavanda con nebbia, avatar squadrato
con capelli neri voluminosi, zaino rosa/nero e braccia spalancate, treni
lunghi saturi (rosso/bianco/arancio/viola/ciano) con striscia finestre,
rampe arancioni a chevron per salire sui tetti e correrci sopra, monete
dorate in file e archi, ombre e camera dinamica dietro il personaggio.
Menu/splash winter-night con pannello frosted-glass e pulsanti pill rossi.
Un solo file `index.html`: telefono e PC (serve connessione per Three.js).

**▶ Gioca:** https://psychothegoat.github.io/modrunner/

## Modalità

- **🚫🪙 No Coin Ranked** (principale): le monete sono trappole, la prima che
  tocchi chiude la run e il timer si congela. Punteggio = tempo di sopravvivenza.
  Rank live: 🥉 Bronzo → 🥈 Argento (20s) → 🥇 Oro (40s) → 💠 Platino (60s) →
  💎 Diamante (90s) → 👑 Master (120s) → 🔥 Leggenda (180s).
- **⭐ Classica**: raccogli monete (+5), punteggio = metri + monete × 5.
- **🏆 Classifica per durata**: in entrambe le modalità la classifica è
  ordinata solo per tempo di sopravvivenza della run. Niente 1v1, niente
  avversario, niente punti rank: conta quanto duri.
- **🖤 Mani nere**: quando muori, mani nere silhouette ti afferrano e lo
  schermo si oscura, poi schermata risultati.

## Come si gioca

| Azione | Telefono | PC |
|---|---|---|
| Cambia corsia | Swipe ← → | Frecce ← → oppure A/D |
| Salta (barriere scure a chevron) | Swipe ↑ o tap | Freccia ↑ o W |
| Scivola (travi scure "SCIVOLA") | Swipe ↓ | Freccia ↓ o S |
| Skate 12s (si rompe al posto tuo) | Doppio tap | Spazio |
| Pausa | Pulsante ⏸ | P o Esc |
| Rigioca (a fine run) | Pulsante | R o Invio |

- 🟧 Le **rampe arancioni** davanti ai treni ti portano sul tetto: corri
  sopra, cambia corsia tetto→tetto o tetto→terra, a fine treno cadi giù.
  Senza rampa il muso del treno è un muro. **Niente monete sulle rampe
  né sul loro approccio** (in entrambe le modalità): le monete restano
  sul tetto del treno e nelle file a terra.
- 🧱 **Barriere e travi sono spesse e calpestabili**: saltaci sopra,
  corrici e da lì salta sul tetto del treno a fianco (tecnica gradino).
  A volte una barriera compare apposta a fianco del muso di un treno.
- 🛹 Lo skate dura 12s, cooldown 8s, si rompe salvandoti da **uno** schianto.
  In No Coin **non** ti salva dalle monete.
- 🏆 Classifiche per durata separate per modalità: locale nel browser,
  oppure globale con Supabase (sotto, ordinata per `time_ms`). Nome e
  record di durata salvati in `localStorage`.

## Classifica globale vera con Supabase (gratis)

Senza configurazione la classifica è locale. Per quella globale:

1. Crea un progetto gratuito su <https://supabase.com>.
2. **SQL Editor → New query**: incolla [`supabase.sql`](supabase.sql) e premi **Run**
   (crea la tabella `scores` con colonne `mode`/`time_ms`, vincoli di
   plausibilità e policy RLS: lettura pubblica, inserimento vincolato,
   niente update/delete).
3. **Project Settings → API**: copia **Project URL** e chiave **anon public**.
4. In `index.html`, in cima allo script, incollali in:
   ```js
   const SUPABASE_URL = "";
   const SUPABASE_ANON_KEY = "";
   ```
5. Commit su `main`: GitHub Pages aggiorna il sito e la classifica diventa
   globale (etichetta 🌍). La anon key è pensata per stare nel codice
   pubblico; **mai** pubblicare la `service_role`.

Limiti anti-cheat onesti: il gioco gira nel browser, un utente tecnico può
inviare punteggi falsi via API. I vincoli nel database bloccano i valori
impossibili; per una classifica tra amici basta, e le righe sospette si
cancellano dalla dashboard Supabase.

## Pubblicazione

Repo `psychothegoat/modrunner`, GitHub Pages da branch `main`, cartella root.
Ogni commit su `main` aggiorna https://psychothegoat.github.io/modrunner/
in circa un minuto.

## File

- `index.html` — gioco completo (HTML + CSS + JS canvas, nessuna dipendenza).
- `supabase.sql` — schema classifica globale + RLS.
- `README.md` — questo file.

## Rendering

Three.js r147 (fallback WebGL1) con contesto creato manualmente in modo permissivo (webgl2 → webgl → experimental-webgl). Se WebGL non è disponibile, il gioco parte automaticamente in **Modalità 2D** Canvas2D giocabile con la stessa logica. La versione e la modalità sono nel footer del menu (v2026-12-28m).

## Meccaniche (v2026-12-28m)
- **Power-up** sulla pista: 🚀 jetpack (voli 8s, monete in aria), 🧲 magnete (10s),
  👟 scarpe+ (salto alto 10s), ✖️2 punti doppi (15s), 🛹 carica skate, 🔑 chiave,
  🎁 mystery box (monete/chiave/skate/x2 o scarpe+).
  **Regole No Coin:** magnete, jetpack e x2 NON compaiono; compaiono scarpe+,
  skate, chiavi e mystery box.
- **Chiavi:** quando muori puoi rianimarti con una chiave (countdown 5s);
  il timer continua, nessuna penalità.
- **Missioni:** 3 attive, completarle alza il moltiplicatore base (max x5).
- **Sfiorato:** passare vicino al fianco di un treno dà bonus.
- **Negozio:** personaggi (5) e skate (4) cosmetici sbloccabili con le monete
  guadagnate in Classica (banca salvata).
- **Sfida giornaliera:** stessa pista per tutto il giorno (seed dalla data),
  record giornaliero salvato.
- **Suoni** WebAudio sintetizzati (disattivabili), pausa con countdown 3-2-1.
