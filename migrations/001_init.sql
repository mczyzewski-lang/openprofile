-- Open Profile — schemat początkowy.
-- Wymagane rozszerzenia (tworzone przez superużytkownika: docker/initdb.sql lub scripts/local-db.sh):
-- vector, pg_trgm, btree_gist, unaccent.

CREATE TABLE users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE CHECK (email = lower(email)),
  password_hash text NOT NULL,
  role text NOT NULL DEFAULT 'owner' CHECK (role IN ('owner', 'admin')),
  name text NOT NULL DEFAULT '',
  email_verified_at timestamptz,
  is_demo boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE categories (
  key text PRIMARY KEY,
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  icon text NOT NULL,
  position int NOT NULL,
  is_main boolean NOT NULL DEFAULT true,
  requires_verification boolean NOT NULL DEFAULT false
);

CREATE TABLE professions (
  key text PRIMARY KEY,
  category_key text NOT NULL REFERENCES categories(key),
  name text NOT NULL,
  name_plural text NOT NULL,
  position int NOT NULL DEFAULT 0
);

-- Taksonomia cech (synchronizowana z leksykonu w kodzie).
CREATE TABLE specialties (
  key text PRIMARY KEY,
  label text NOT NULL,
  area text NOT NULL
);

CREATE TABLE experts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  public_id text NOT NULL UNIQUE,
  user_id uuid UNIQUE REFERENCES users(id) ON DELETE SET NULL,
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'withdrawn')),
  first_name text NOT NULL DEFAULT '',
  last_name text NOT NULL DEFAULT '',
  title text NOT NULL DEFAULT '',
  profession_key text REFERENCES professions(key),
  headline text NOT NULL DEFAULT '',
  about text NOT NULL DEFAULT '',
  helps jsonb NOT NULL DEFAULT '[]',
  not_doing jsonb NOT NULL DEFAULT '[]',
  faq jsonb NOT NULL DEFAULT '[]',
  cancellation_policy text NOT NULL DEFAULT '',
  city text NOT NULL DEFAULT '',
  city_norm text NOT NULL DEFAULT '',
  languages text[] NOT NULL DEFAULT '{pl}',
  offers_online boolean NOT NULL DEFAULT true,
  offers_in_person boolean NOT NULL DEFAULT false,
  timezone text NOT NULL DEFAULT 'Europe/Warsaw',
  portrait jsonb NOT NULL DEFAULT '{}',
  photo_path text,
  years_experience int,
  buffer_before_min int NOT NULL DEFAULT 0 CHECK (buffer_before_min BETWEEN 0 AND 240),
  buffer_after_min int NOT NULL DEFAULT 10 CHECK (buffer_after_min BETWEEN 0 AND 240),
  min_notice_hours int NOT NULL DEFAULT 12 CHECK (min_notice_hours BETWEEN 0 AND 720),
  horizon_days int NOT NULL DEFAULT 45 CHECK (horizon_days BETWEEN 1 AND 180),
  mcp_enabled boolean NOT NULL DEFAULT false,
  indexing_enabled boolean NOT NULL DEFAULT false,
  is_demo boolean NOT NULL DEFAULT false,
  plan text NOT NULL DEFAULT 'free' CHECK (plan IN ('free', 'pro')),
  onboarding jsonb NOT NULL DEFAULT '{}',
  profile_version int NOT NULL DEFAULT 1,
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX experts_status_idx ON experts (status);
CREATE INDEX experts_profession_idx ON experts (profession_key) WHERE status = 'published';

-- Dane prywatne eksperta trzymane poza widokiem publicznym.
CREATE TABLE expert_private (
  expert_id uuid PRIMARY KEY REFERENCES experts(id) ON DELETE CASCADE,
  contact_email text,
  contact_phone text,
  notes text
);

CREATE TABLE locations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  expert_id uuid NOT NULL REFERENCES experts(id) ON DELETE CASCADE,
  label text NOT NULL,
  address text NOT NULL DEFAULT '',
  city text NOT NULL,
  is_primary boolean NOT NULL DEFAULT true
);
CREATE INDEX locations_expert_idx ON locations (expert_id);

-- Dowody przy poszczególnych twierdzeniach. Oddzielamy deklarację eksperta, opinię klienta i zweryfikowane uprawnienie.
CREATE TABLE evidence (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  public_id text NOT NULL UNIQUE,
  expert_id uuid NOT NULL REFERENCES experts(id) ON DELETE CASCADE,
  tag text REFERENCES specialties(key),
  status text NOT NULL DEFAULT 'yes' CHECK (status IN ('yes', 'no')),
  kind text NOT NULL DEFAULT 'declaration' CHECK (kind IN ('declaration', 'review', 'verified')),
  section text NOT NULL DEFAULT 'experience' CHECK (section IN ('experience', 'credential', 'collaboration', 'scope', 'exclusion')),
  public_excerpt text NOT NULL,
  source text NOT NULL DEFAULT '',
  source_date date,
  approved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX evidence_expert_idx ON evidence (expert_id);
CREATE INDEX evidence_tag_idx ON evidence (tag) WHERE approved_at IS NOT NULL;

-- Relacja wiele-do-wielu ekspert ↔ specjalizacja (pochodna zatwierdzonych dowodów „tak”).
CREATE TABLE expert_specialties (
  expert_id uuid NOT NULL REFERENCES experts(id) ON DELETE CASCADE,
  specialty_key text NOT NULL REFERENCES specialties(key),
  PRIMARY KEY (expert_id, specialty_key)
);
CREATE INDEX expert_specialties_key_idx ON expert_specialties (specialty_key);

CREATE TABLE services (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  public_id text NOT NULL UNIQUE,
  expert_id uuid NOT NULL REFERENCES experts(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  includes text NOT NULL DEFAULT '',
  price_note text NOT NULL DEFAULT '',
  duration_min int NOT NULL CHECK (duration_min BETWEEN 10 AND 480),
  price_minor int CHECK (price_minor IS NULL OR price_minor >= 0),
  currency text NOT NULL DEFAULT 'PLN',
  mode text NOT NULL DEFAULT 'both' CHECK (mode IN ('online', 'in_person', 'both')),
  bookable boolean NOT NULL DEFAULT true,
  is_consultation boolean NOT NULL DEFAULT true,
  position int NOT NULL DEFAULT 0,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX services_expert_idx ON services (expert_id) WHERE active;

CREATE TABLE availability_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  expert_id uuid NOT NULL REFERENCES experts(id) ON DELETE CASCADE,
  weekday smallint NOT NULL CHECK (weekday BETWEEN 1 AND 7),
  start_min int NOT NULL CHECK (start_min BETWEEN 0 AND 1439),
  end_min int NOT NULL CHECK (end_min BETWEEN 1 AND 1440),
  mode text NOT NULL DEFAULT 'both' CHECK (mode IN ('online', 'in_person', 'both')),
  CHECK (end_min > start_min)
);
CREATE INDEX availability_rules_expert_idx ON availability_rules (expert_id);

CREATE TABLE availability_exceptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  expert_id uuid NOT NULL REFERENCES experts(id) ON DELETE CASCADE,
  day date NOT NULL,
  closed boolean NOT NULL DEFAULT true,
  start_min int,
  end_min int,
  mode text NOT NULL DEFAULT 'both' CHECK (mode IN ('online', 'in_person', 'both')),
  note text NOT NULL DEFAULT '',
  CHECK (closed OR (start_min IS NOT NULL AND end_min IS NOT NULL AND end_min > start_min))
);
CREATE INDEX availability_exceptions_expert_idx ON availability_exceptions (expert_id, day);

CREATE TABLE busy_intervals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  expert_id uuid NOT NULL REFERENCES experts(id) ON DELETE CASCADE,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  source text NOT NULL DEFAULT 'manual' CHECK (source IN ('manual', 'google')),
  fetched_at timestamptz NOT NULL DEFAULT now(),
  CHECK (ends_at > starts_at)
);
CREATE INDEX busy_intervals_expert_idx ON busy_intervals (expert_id, starts_at);

CREATE TABLE calendar_connections (
  expert_id uuid PRIMARY KEY REFERENCES experts(id) ON DELETE CASCADE,
  provider text NOT NULL CHECK (provider IN ('google')),
  status text NOT NULL DEFAULT 'connected' CHECK (status IN ('connected', 'error', 'revoked')),
  refresh_token text,
  calendar_id text NOT NULL DEFAULT 'primary',
  last_synced_at timestamptz,
  last_error text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  expert_id uuid NOT NULL REFERENCES experts(id),
  service_id uuid NOT NULL REFERENCES services(id),
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  block_start timestamptz NOT NULL,
  block_end timestamptz NOT NULL,
  mode text NOT NULL CHECK (mode IN ('online', 'in_person')),
  status text NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'cancelled', 'completed', 'no_show')),
  client_name text NOT NULL,
  client_email text NOT NULL,
  client_note text NOT NULL DEFAULT '',
  client_timezone text NOT NULL DEFAULT 'Europe/Warsaw',
  service_name text NOT NULL,
  price_minor int,
  currency text NOT NULL DEFAULT 'PLN',
  source text NOT NULL DEFAULT 'unknown' CHECK (source IN ('catalog', 'direct_link', 'mcp', 'unknown')),
  idempotency_key text NOT NULL UNIQUE,
  manage_token_hash text NOT NULL,
  manage_token_expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  cancelled_at timestamptz,
  CHECK (ends_at > starts_at),
  -- Blokada nakładających się przedziałów (z buforami) dla eksperta niezależnie od usługi.
  CONSTRAINT bookings_no_overlap EXCLUDE USING gist (
    expert_id WITH =,
    tstzrange(block_start, block_end, '[)') WITH &&
  ) WHERE (status IN ('confirmed', 'completed'))
);
CREATE INDEX bookings_expert_time_idx ON bookings (expert_id, starts_at);
CREATE INDEX bookings_token_idx ON bookings (manage_token_hash);

CREATE TABLE reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  expert_id uuid NOT NULL REFERENCES experts(id) ON DELETE CASCADE,
  booking_id uuid UNIQUE REFERENCES bookings(id) ON DELETE SET NULL,
  rating smallint NOT NULL CHECK (rating BETWEEN 1 AND 5),
  body text NOT NULL DEFAULT '',
  service_name text NOT NULL DEFAULT '',
  visit_date date NOT NULL,
  visit_confirmed boolean NOT NULL DEFAULT true,
  status text NOT NULL DEFAULT 'published' CHECK (status IN ('pending', 'published', 'rejected', 'reported')),
  report_reason text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX reviews_expert_idx ON reviews (expert_id) WHERE status = 'published';

CREATE TABLE verifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  expert_id uuid NOT NULL REFERENCES experts(id) ON DELETE CASCADE,
  scope text NOT NULL,
  method text NOT NULL,
  status text NOT NULL DEFAULT 'verified' CHECK (status IN ('pending', 'verified', 'rejected')),
  is_simulated boolean NOT NULL DEFAULT false,
  checked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX verifications_expert_idx ON verifications (expert_id);

-- Dokument wyszukiwania: zdenormalizowany, aktualizowany przez kolejkę indeksowania.
-- Widoczność zawsze sprawdzana dodatkowo na tabeli experts (wycofany profil znika mimo starego indeksu).
CREATE TABLE search_documents (
  expert_id uuid PRIMARY KEY REFERENCES experts(id) ON DELETE CASCADE,
  profile_version int NOT NULL,
  content_hash text NOT NULL,
  profession_key text,
  category_key text,
  city_norm text NOT NULL DEFAULT '',
  offers_online boolean NOT NULL DEFAULT false,
  offers_in_person boolean NOT NULL DEFAULT false,
  languages text[] NOT NULL DEFAULT '{}',
  tags_yes text[] NOT NULL DEFAULT '{}',
  tags_no text[] NOT NULL DEFAULT '{}',
  min_price_minor int,
  has_bookable boolean NOT NULL DEFAULT false,
  summary text NOT NULL DEFAULT '',
  lexemes tsvector NOT NULL DEFAULT ''::tsvector,
  embedding_local vector(256),
  embedding_ext vector(1536),
  embedding_model text,
  rating_sum int NOT NULL DEFAULT 0,
  rating_count int NOT NULL DEFAULT 0,
  indexed_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX search_documents_lexemes_idx ON search_documents USING gin (lexemes);
CREATE INDEX search_documents_tags_idx ON search_documents USING gin (tags_yes);
CREATE INDEX search_documents_prof_idx ON search_documents (profession_key);
CREATE INDEX search_documents_cat_idx ON search_documents (category_key);
CREATE INDEX search_documents_city_idx ON search_documents (city_norm);
CREATE INDEX search_documents_emb_local_idx ON search_documents USING hnsw (embedding_local vector_cosine_ops);
CREATE INDEX search_documents_emb_ext_idx ON search_documents USING hnsw (embedding_ext vector_cosine_ops);

CREATE TABLE index_jobs (
  id bigserial PRIMARY KEY,
  expert_id uuid NOT NULL REFERENCES experts(id) ON DELETE CASCADE,
  profile_version int NOT NULL,
  status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'done', 'failed')),
  attempts int NOT NULL DEFAULT 0,
  last_error text,
  run_after timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz
);
CREATE INDEX index_jobs_queue_idx ON index_jobs (run_after) WHERE status = 'queued';

CREATE TABLE ad_creatives (
  id text PRIMARY KEY,
  audience text NOT NULL,
  benefit text NOT NULL,
  format text NOT NULL,
  hook text NOT NULL,
  alt_hook text NOT NULL,
  body text NOT NULL,
  headline text NOT NULL,
  description text NOT NULL,
  cta text NOT NULL,
  visual text NOT NULL,
  video_script jsonb,
  status text NOT NULL DEFAULT 'idea' CHECK (status IN ('idea', 'to_test', 'testing', 'winner', 'rejected')),
  notes text NOT NULL DEFAULT '',
  position int NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE attributions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  anon_id text,
  user_id uuid REFERENCES users(id) ON DELETE CASCADE,
  expert_id uuid REFERENCES experts(id) ON DELETE CASCADE,
  utm_source text,
  utm_medium text,
  utm_campaign text,
  utm_content text,
  landing_path text,
  created_at timestamptz NOT NULL DEFAULT now(),
  published_at timestamptz
);
CREATE INDEX attributions_user_idx ON attributions (user_id);

-- Zdarzenia produktowe: anonimowe identyfikatory, neutralne parametry, bez treści zapytań.
CREATE TABLE events (
  id bigserial PRIMARY KEY,
  name text NOT NULL,
  anon_id text,
  expert_id uuid,
  props jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX events_name_idx ON events (name, created_at);
CREATE INDEX events_expert_idx ON events (expert_id, name) WHERE expert_id IS NOT NULL;

CREATE TABLE email_outbox (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  to_email text NOT NULL,
  subject text NOT NULL,
  body_text text NOT NULL,
  kind text NOT NULL,
  delivered boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE email_tokens (
  token_hash text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  purpose text NOT NULL CHECK (purpose IN ('verify_email')),
  expires_at timestamptz NOT NULL,
  used_at timestamptz
);

CREATE TABLE pro_interest (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id) ON DELETE CASCADE,
  features text[] NOT NULL DEFAULT '{}',
  note text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id)
);

-- Zagregowane zużycie AI (bez promptów).
CREATE TABLE ai_usage (
  day date NOT NULL,
  step text NOT NULL,
  calls int NOT NULL DEFAULT 0,
  errors int NOT NULL DEFAULT 0,
  input_tokens bigint NOT NULL DEFAULT 0,
  output_tokens bigint NOT NULL DEFAULT 0,
  cost_micro_usd bigint NOT NULL DEFAULT 0,
  PRIMARY KEY (day, step)
);

-- Metryki wyszukiwania (czas, kanał, flagi) — bez treści zapytania.
CREATE TABLE search_metrics (
  id bigserial PRIMARY KEY,
  channel text NOT NULL,
  duration_ms int NOT NULL,
  result_count int NOT NULL,
  ai_interpret boolean NOT NULL DEFAULT false,
  ai_rerank boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX search_metrics_created_idx ON search_metrics (created_at);
