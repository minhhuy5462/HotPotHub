ALTER TABLE "Restaurant" ADD COLUMN "isDemo" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN "policies" TEXT NOT NULL DEFAULT '';
CREATE TABLE "HomepageContent" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "restaurantId" TEXT NOT NULL REFERENCES "Restaurant"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "kind" TEXT NOT NULL CHECK ("kind" IN ('BANNER','OFFER')),
  "title" TEXT NOT NULL,
  "body" TEXT NOT NULL,
  "badge" TEXT NOT NULL DEFAULT '',
  "imageId" TEXT REFERENCES "MediaAsset"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "position" INTEGER NOT NULL DEFAULT 0 CHECK ("position" >= 0),
  "isPublished" BOOLEAN NOT NULL DEFAULT false,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL
);
CREATE INDEX "HomepageContent_restaurantId_kind_isPublished_position_idx" ON "HomepageContent"("restaurantId", "kind", "isPublished", "position");
