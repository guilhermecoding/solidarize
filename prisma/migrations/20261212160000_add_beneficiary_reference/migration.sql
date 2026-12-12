-- Beneficiários: ponto de referência opcional no endereço
ALTER TABLE "public"."beneficiary"
ADD COLUMN "reference" TEXT;
