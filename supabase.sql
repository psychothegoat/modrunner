-- ============================================================
-- ModRunner — schema classifica globale (Supabase / Postgres)
-- Esegui tutto questo file nel SQL Editor del tuo progetto
-- Supabase (Dashboard -> SQL Editor -> New query -> Run).
-- ============================================================

create table if not exists public.scores (
  id         bigint generated always as identity primary key,
  name       text        not null,
  score      integer     not null,
  coins      integer     not null default 0,
  distance   integer     not null default 0,
  created_at timestamptz not null default now(),

  -- Vincoli di plausibilità (anti-cheat base lato server):
  constraint scores_name_len    check (char_length(name) between 1 and 16),
  constraint scores_name_chars  check (name ~ '^[A-Za-z0-9 _.\-]+$'),
  constraint scores_score_range check (score between 0 and 1000000),
  constraint scores_coins_range check (coins between 0 and 100000),
  constraint scores_dist_range  check (distance between 0 and 1000000),
  -- Nel gioco: punti = metri + monete * 5. Qualsiasi altro valore è falso.
  constraint scores_formula     check (score = distance + coins * 5),
  -- Non puoi raccogliere più monete di quante ne compaiono sul percorso.
  constraint scores_coins_plausible check (coins <= distance / 3 + 10)
);

-- Indice per la top 10 veloce
create index if not exists scores_score_desc_idx
  on public.scores (score desc, created_at asc);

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
    and score = distance + coins * 5
    and coins <= distance / 3 + 10
  );

-- Permessi minimi per il ruolo anonimo (la chiave pubblica del gioco)
grant select, insert on public.scores to anon, authenticated;
grant usage, select on sequence public.scores_id_seq to anon, authenticated;
