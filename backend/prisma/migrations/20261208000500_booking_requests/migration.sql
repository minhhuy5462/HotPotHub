BEGIN;
ALTER TABLE "Booking" ADD COLUMN "requestKey" TEXT, ADD COLUMN "requestHash" TEXT, ADD COLUMN "packageSnapshot" JSONB;
CREATE UNIQUE INDEX "Booking_userId_requestKey_key" ON "Booking"("userId", "requestKey");
COMMIT;
