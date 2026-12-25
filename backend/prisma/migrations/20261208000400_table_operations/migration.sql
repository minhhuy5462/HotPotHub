BEGIN;
CREATE TABLE "TableArea" (
 "id" TEXT NOT NULL, "restaurantId" TEXT NOT NULL, "name" TEXT NOT NULL,
 "isActive" BOOLEAN NOT NULL DEFAULT true,
 CONSTRAINT "TableArea_pkey" PRIMARY KEY ("id"),
 CONSTRAINT "TableArea_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "Restaurant"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "TableArea_restaurantId_name_key" ON "TableArea"("restaurantId", "name");
ALTER TABLE "TableType" ADD COLUMN "isActive" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "RestaurantTable" ADD COLUMN "areaId" TEXT, ADD COLUMN "isActive" BOOLEAN NOT NULL DEFAULT true, ADD COLUMN "cleaningUntil" TIMESTAMP(3);
INSERT INTO "TableArea" ("id", "restaurantId", "name")
 SELECT md5("restaurantId" || ':' || "area"), "restaurantId", "area" FROM "RestaurantTable" GROUP BY "restaurantId", "area";
UPDATE "RestaurantTable" SET "areaId" = md5("restaurantId" || ':' || "area");
ALTER TABLE "RestaurantTable" ADD CONSTRAINT "RestaurantTable_areaId_fkey" FOREIGN KEY ("areaId") REFERENCES "TableArea"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ServiceSession" ADD COLUMN "assignedEmployeeId" TEXT;
ALTER TABLE "ServiceSession" ADD CONSTRAINT "ServiceSession_assignedEmployeeId_fkey" FOREIGN KEY ("assignedEmployeeId") REFERENCES "EmployeeProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE INDEX "ServiceSession_assignedEmployeeId_idx" ON "ServiceSession"("assignedEmployeeId");
CREATE INDEX "RestaurantTable_areaId_idx" ON "RestaurantTable"("areaId");
COMMIT;
