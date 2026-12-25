ALTER TABLE "Booking" ADD COLUMN "archivedAt" TIMESTAMP(3);
ALTER TABLE "Booking" ADD CONSTRAINT "booking_archive_cancelled_only"
  CHECK ("archivedAt" IS NULL OR "status" = 'CANCELLED');
