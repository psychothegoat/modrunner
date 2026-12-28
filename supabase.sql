-- ============================================================
-- ModRunner — schema classifica globale (Supabase / Postgres)
-- Esegui tutto questo file nel SQL Editor del tuo progetto
-- Supabase (Dashboard -> SQL Editor -> New query -> Run).
-- Funziona sia su progetto nuovo sia per aggiornare la tabella
-- esistente (aggiunge le colonne mode/time_ms).
--
-- Modalita':
--  - 'nocoin'  : ranked a tempo, score = centesimi di secondo,
--                time_ms = millisecondi, coins deve essere 0.
--  - 'classic' : score = metri + monete * 5.
-- ============================================================

create table if not exists public.scores (
  id         bigint generated always as identity primary key,
  name       text        not null,
  score      integer     not null,
  coins      integer     not null default 0,
  distance   integer     not null default 0,
  mode       text        not null default 'classic',
  time_ms    integer     not null default 0,
  created_at timestamptz not null default now()
);

-- Aggiornamento tabella gia' esistente (versioni precedenti)
alter table public.scores add column if not exists mode    text    not null default 'classic';
alter table public.scores add column if not exists time_ms integer not null default 0;

-- Vincoli di plausibilità (anti-cheat base lato server)
alter table public.scores drop constraint if exists scores_name_len;
alter table public.scores drop constraint if exists scores_name_chars;
alter table public.scores drop constraint if exists scores_score_range;
alter table public.scores drop constraint if exists scores_coins_range;
alter table public.scores drop constraint if exists scores_dist_range;
alter table public.scores drop constraint if exists scores_formula;
alter table public.scores drop constraint if exists scores_coins_plausible;
alter table public.scores drop constraint if exists scores_mode_valid;
alter table public.scores drop constraint if exists scores_mode_formula;

alter table public.scores
  add constraint scores_name_len    check (char_length(name) between 1 and 16),
  add constraint scores_name_chars  check (name ~ '^[A-Za-z0-9 _.\-]+$'),
  add constraint scores_score_range check (score between 0 and 1000000),
  add constraint scores_coins_range check (coins between 0 and 100000),
  add constraint scores_dist_range  check (distance between 0 and 1000000),
  add constraint scores_mode_valid  check (mode in ('nocoin','classic')),
  add constraint scores_mode_formula check (
    (mode = 'classic' and score = distance + coins * 5 and coins <= distance / 3 + 10)
    or
    (mode = 'nocoin' and coins = 0 and time_ms between 0 and 3600000
     and abs(score * 10 - time_ms) <= 10)
  );

-- Indici per le top 10 per modalita'
create index if not exists scores_mode_score_idx
  on public.scores (mode, score desc, created_at asc);

-- ------------------------------------------------------------
-- Row Level Security: chiunque può LEGGERE la classifica e
-- INSERIRE un punteggio valido. Nessuno può modificare o
-- cancellare righe con la chiave anonima.
-- ------------------------------------------------------------
alter table public.scores enable row level security;

drop policy if exists "scores_select_public" on public.scores;
create policy "scores_select_public"
  on public.scores
  for select
  to anon, authenticated
  using (true);

drop policy if exists "scores_insert_anon" on public.scores;
create policy "scores_insert_anon"
  on public.scores
  for insert
  to anon, authenticated
  with check (
    char_length(name) between 1 and 16
    and name ~ '^[A-Za-z0-9 _.\-]+$'
    and score between 0 and 1000000
    and coins between 0 and 100000
    and distance between 0 and 1000000
    and (
      (mode = 'classic' and score = distance + coins * 5 and coins <= distance / 3 + 10)
      or
      (mode = 'nocoin' and coins = 0 and time_ms between 0 and 3600000
       and abs(score * 10 - time_ms) <= 10)
    )
  );

-- Permessi minimi per il ruolo anonimo (la chiave pubblica del gioco)
grant select, insert on public.scores to anon, authenticated;
grant usage, select on sequence public.scores_id_seq to anon, authenticated;
