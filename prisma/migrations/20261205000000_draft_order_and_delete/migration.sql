-- Étapes 13 : brouillons des partenaires et arguments (R4), ordre en brouillon et suppression
-- différée des collections (appliqués à la publication suivante — US-092/093, US-102/103, US-106/107, US-114/115).

ALTER TABLE "Product" ADD COLUMN "draftPosition" INTEGER,
  ADD COLUMN "pendingDelete" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "Project" ADD COLUMN "draftPosition" INTEGER,
  ADD COLUMN "pendingDelete" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "Partner" ADD COLUMN "draftData" JSONB,
  ADD COLUMN "draftPosition" INTEGER,
  ADD COLUMN "pendingDelete" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "Reason" ADD COLUMN "draftData" JSONB,
  ADD COLUMN "draftPosition" INTEGER,
  ADD COLUMN "pendingDelete" BOOLEAN NOT NULL DEFAULT false;
