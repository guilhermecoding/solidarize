-- AlterTable
ALTER TABLE "public"."basket_history"
ADD COLUMN "registeredById" TEXT,
ADD COLUMN "registeredByName" TEXT;

-- CreateIndex
CREATE INDEX "basket_history_registeredById_idx" ON "public"."basket_history"("registeredById");

-- AddForeignKey
ALTER TABLE "public"."basket_history" ADD CONSTRAINT "basket_history_registeredById_fkey" FOREIGN KEY ("registeredById") REFERENCES "system-auth"."user"("id") ON DELETE SET NULL ON UPDATE CASCADE;
