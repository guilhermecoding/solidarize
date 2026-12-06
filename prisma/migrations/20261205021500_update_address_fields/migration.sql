-- Beneficiários: adicionar número e complemento preservando registros existentes
ALTER TABLE "public"."beneficiary"
ADD COLUMN "number" TEXT NOT NULL DEFAULT '',
ADD COLUMN "complement" TEXT NOT NULL DEFAULT '';

-- Familiares: adicionar número e complemento opcionais
ALTER TABLE "public"."family_member"
ADD COLUMN "number" TEXT,
ADD COLUMN "complement" TEXT;

-- Membros: separar endereço único em campos estruturados preservando dado anterior em street
ALTER TABLE "system-auth"."user"
ADD COLUMN "street" TEXT,
ADD COLUMN "number" TEXT,
ADD COLUMN "complement" TEXT,
ADD COLUMN "neighborhood" TEXT,
ADD COLUMN "city" TEXT,
ADD COLUMN "state" TEXT;

UPDATE "system-auth"."user"
SET "street" = NULLIF(trim("address"), '')
WHERE "address" IS NOT NULL AND "street" IS NULL;

ALTER TABLE "system-auth"."user"
DROP COLUMN "address";

-- Índices trigram para autocomplete unificado de bairro e cidade em membros
DO $$
BEGIN
  CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA public;

  CREATE INDEX IF NOT EXISTS "user_neighborhood_search_idx"
  ON "system-auth"."user"
  USING gin (("system-auth".immutable_unaccent(lower("neighborhood"))) public.gin_trgm_ops);

  CREATE INDEX IF NOT EXISTS "user_city_search_idx"
  ON "system-auth"."user"
  USING gin (("system-auth".immutable_unaccent(lower("city"))) public.gin_trgm_ops);
EXCEPTION
  WHEN OTHERS THEN
    RAISE NOTICE 'pg_trgm indisponível; a busca em usuários segue sem índice trigram: %', SQLERRM;
END $$;
