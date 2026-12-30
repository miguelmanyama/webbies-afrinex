-- Étapes 19 à 21 : brouillons du design (R4).
-- - Constructeur : ordre et visibilité des sections en brouillon (US-220, US-221).
-- - Animations : réglage en brouillon par élément et interrupteur de section (US-201, US-204).
-- - Scènes 3D : brouillon complet ; une scène publiée a toujours un modèle et un rendu de secours (R12, US-214).

ALTER TABLE "Section" ADD COLUMN "draftPosition" INTEGER,
  ADD COLUMN "draftVisible" BOOLEAN,
  ADD COLUMN "draftAnimationsEnabled" BOOLEAN;

ALTER TABLE "AnimationSetting" ADD COLUMN "draft" JSONB;

ALTER TABLE "Scene3D" ALTER COLUMN "modelMediaId" DROP NOT NULL,
  ALTER COLUMN "fallbackMediaId" DROP NOT NULL,
  ALTER COLUMN "cameras" SET DEFAULT '[]',
  ADD COLUMN "draftData" JSONB,
  ADD COLUMN "status" "ContentStatus" NOT NULL DEFAULT 'DRAFT',
  ADD COLUMN "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- Les scènes existantes avaient déjà un modèle et un secours obligatoires : elles sont publiées.
UPDATE "Scene3D" SET "status" = 'PUBLISHED';

ALTER TABLE "Scene3D" ADD CONSTRAINT "Scene3D_published_has_fallback"
  CHECK ("status" <> 'PUBLISHED' OR ("modelMediaId" IS NOT NULL AND "fallbackMediaId" IS NOT NULL));
