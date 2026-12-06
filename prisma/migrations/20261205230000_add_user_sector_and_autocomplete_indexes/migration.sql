-- Membros: adicionar campo de setor preservando registros existentes
ALTER TABLE "system-auth"."user"
ADD COLUMN "sector" TEXT;

-- Índice trigram parcial para autocomplete de setor em membros
DO $$
BEGIN
  CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA public;

  CREATE INDEX IF NOT EXISTS "user_sector_search_idx"
  ON "system-auth"."user"
  USING gin (("system-auth".immutable_unaccent(lower("sector"))) public.gin_trgm_ops)
  WHERE "sector" IS NOT NULL;
EXCEPTION
  WHEN OTHERS THEN
    RAISE NOTICE 'pg_trgm indisponível; a busca de setor em usuários segue sem índice trigram: %', SQLERRM;
END $$;

-- Índices parciais B-tree para pré-busca (top 5) via Index-Only Scan
CREATE INDEX IF NOT EXISTS "user_sector_nonempty_idx"
ON "system-auth"."user" (btrim("sector"))
WHERE btrim("sector") <> '';

CREATE INDEX IF NOT EXISTS "user_neighborhood_nonempty_idx"
ON "system-auth"."user" (btrim("neighborhood"))
WHERE btrim("neighborhood") <> '';

CREATE INDEX IF NOT EXISTS "user_city_nonempty_idx"
ON "system-auth"."user" (btrim("city"))
WHERE btrim("city") <> '';

CREATE INDEX IF NOT EXISTS "beneficiary_neighborhood_nonempty_idx"
ON "public"."beneficiary" (btrim("neighborhood"))
WHERE btrim("neighborhood") <> '';

CREATE INDEX IF NOT EXISTS "beneficiary_city_nonempty_idx"
ON "public"."beneficiary" (btrim("city"))
WHERE btrim("city") <> '';

CREATE INDEX IF NOT EXISTS "family_member_neighborhood_nonempty_idx"
ON "public"."family_member" (btrim("neighborhood"))
WHERE btrim("neighborhood") <> '';

CREATE INDEX IF NOT EXISTS "family_member_city_nonempty_idx"
ON "public"."family_member" (btrim("city"))
WHERE btrim("city") <> '';
