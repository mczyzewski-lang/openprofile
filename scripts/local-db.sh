#!/usr/bin/env bash
# Alternatywa dla Docker Compose: natywny PostgreSQL 16 (Ubuntu/Debian) z pgvector.
# Użycie: sudo bash scripts/local-db.sh
set -euo pipefail
apt-get install -y postgresql-16 postgresql-16-pgvector >/dev/null
pg_ctlcluster 16 main start || true
sleep 2
su postgres -c "psql -tc \"SELECT 1 FROM pg_roles WHERE rolname='openprofile'\"" | grep -q 1 || \
  su postgres -c "psql -c \"CREATE ROLE openprofile LOGIN PASSWORD 'openprofile' CREATEDB\""
for d in openprofile openprofile_test openprofile_bench; do
  su postgres -c "psql -tc \"SELECT 1 FROM pg_database WHERE datname='$d'\"" | grep -q 1 || \
    su postgres -c "psql -c 'CREATE DATABASE $d OWNER openprofile'"
  su postgres -c "psql -d $d -c 'CREATE EXTENSION IF NOT EXISTS vector; CREATE EXTENSION IF NOT EXISTS pg_trgm; CREATE EXTENSION IF NOT EXISTS btree_gist; CREATE EXTENSION IF NOT EXISTS unaccent;'"
done
echo "PostgreSQL gotowy: postgres://openprofile:openprofile@localhost:5432/openprofile"
