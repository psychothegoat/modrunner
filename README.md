# 🏃 ModRunner

Endless runner web a 3 corsie in stile pseudo-3D, grafica pulita e luminosa.
Modalità principale **🚫🪙 No Coin Ranked**: sopravvivi il più a lungo possibile
senza toccare nemmeno una moneta (la prima moneta chiude la run e il timer si
ferma); rank da 🥉 Bronzo a 🔥 Leggenda in base al tempo. Resta anche la modalità
**Classica** a punti raccogliendo monete. Se muori, le **mani nere** ti afferrano. 🖤
Un solo file `index.html`, nessuna libreria esterna: funziona da telefono e da PC.

## Come si gioca

| Azione | Telefono | PC |
|---|---|---|
| Cambia corsia | Swipe ← → | Frecce ← → oppure A/D |
| Salta (barriere arancioni) | Swipe ↑ o tap | Freccia ↑ o W |
| Skate (12s, si rompe al posto tuo) | Doppio tap | Spazio |
| Scivola (travi blu) | Swipe ↓ | Freccia ↓ o S |
| Pausa | Pulsante ⏸ | P o Esc |

- 🚆 I **treni lunghi** sono solidi per tutta la lunghezza: muso e fianco uccidono, devi cambiare corsia.
- 🚫🪙 **No Coin**: le monete sono pericoli da schivare (puoi anche saltarle). Lo skate ti salva dagli urti, **non** dalle monete.
- 🪙 **Classica**: ogni moneta vale **5 punti**; punteggio = **metri + monete × 5**.
- 🏆 Classifiche separate per modalità (locale, o globale con Supabase: vedi sotto).
- La velocità aumenta man mano che vai avanti. Quanto resisti?

Per provarlo subito: apri `index.html` nel browser (doppio clic). Senza configurazione
la classifica è **locale** (salvata nel browser, etichettata "Classifica locale").

---

## Pubblicare gratis su GitHub Pages

Serve un account GitHub (gratuito): <https://github.com/signup>

1. Su GitHub, clicca **New repository**. Nome consigliato: `modrunner`.
   Lascialo **Public** e crea il repository.
2. Nella pagina del repo vuoto, clicca **uploading an existing file** e carica
   `index.html` (e, se vuoi, anche `README.md` e `supabase.sql`). Conferma con
   **Commit changes**.
3. Vai in **Settings → Pages**.
4. In **Build and deployment → Source** scegli **Deploy from a branch**,
   branch **`main`**, cartella **`/ (root)`**, poi **Save**.
5. Dopo 1–2 minuti il gioco sarà online a un indirizzo tipo:
   `https://TUO-NOME-UTENTE.github.io/modrunner/`
6. Condividi il link con chi vuoi: si gioca dal browser, senza installare nulla.
   Dal telefono puoi anche "Aggiungi a schermata Home" per averlo come un'app.

> Ogni volta che modifichi `index.html` e fai commit su `main`, GitHub Pages
> aggiorna il sito automaticamente in pochi minuti.

---

## Classifica globale vera con Supabase (gratis)

La classifica online usa [Supabase](https://supabase.com) (piano gratuito sufficiente).
Senza questi passaggi il gioco resta con la classifica locale.

1. Crea un account su <https://supabase.com> e poi **New project**
   (scegli nome e password del database; la regione più vicina, es. EU).
2. Nel progetto, apri **SQL Editor → New query**, incolla tutto il contenuto di
   [`supabase.sql`](supabase.sql) e premi **Run**. Questo crea la tabella `scores`
   con le regole di sicurezza (RLS): tutti possono leggere la classifica e
   inserire punteggi validi, nessuno può modificare/cancellare quelli altrui.
3. Vai in **Project Settings → API** e copia:
   - **Project URL** (es. `https://abcdefgh.supabase.co`)
   - **anon public** key (la chiave lunga sotto "Project API keys")
4. Apri `index.html`, cerca in cima allo script le due righe:
   ```js
   const SUPABASE_URL = "";
   const SUPABASE_ANON_KEY = "";
   ```
   e incolla i tuoi valori:
   ```js
   const SUPABASE_URL = "https://abcdefgh.supabase.co";
   const SUPABASE_ANON_KEY = "eyJhbGciOi...";
   ```
5. Salva, ricarica `index.html` su GitHub (commit) e aspetta l'aggiornamento di Pages.
   Ora a fine partita il punteggio viene inviato col nome scelto e la schermata
   mostra la **top 10 globale** con l'etichetta "🌍 Classifica globale online".

### La anon key è sicura da pubblicare?

Sì: la chiave `anon` è pensata per stare nel codice pubblico del sito. Non dà
accesso libero al database: valgono le policy RLS create da `supabase.sql`
(solo lettura della classifica e inserimento di punteggi che rispettano i vincoli).
**Non** pubblicare mai invece la chiave `service_role`: quella bypassa le regole.

### Limiti anti-cheat (onesti)

- Il gioco gira nel browser del giocatore, quindi un utente tecnico può comunque
  inviare punteggi falsi a mano chiamando l'API REST: non esiste un modo per
  impedirlo del tutto senza un server che simuli la partita.
- Le difese presenti bloccano i trucchi banali: il client verifica che il
  punteggio sia coerente con distanza, monete e tempo di gioco, e il database
  rifiuta righe impossibili (formula punti/tempo per modalità, monete massime per metro, limiti).
- Per una classifica tra amici va benissimo così. Se qualcuno bara in modo
  evidente, puoi cancellare la riga da **Table Editor → scores** nella dashboard
  Supabase.

---

## File del progetto

- `index.html` — il gioco completo (HTML + CSS + JS, canvas, nessuna dipendenza).
- `supabase.sql` — schema della tabella `scores` + policy RLS da eseguire su Supabase.
- `README.md` — queste istruzioni.
