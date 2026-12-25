ALTER TABLE "DippingItem" ADD COLUMN "minimumBuffetPrice" INTEGER NOT NULL DEFAULT 409000;
ALTER TABLE "DippingItem" ADD CONSTRAINT "Item_buffet_tier" CHECK ("minimumBuffetPrice" IN (409000,509000,559000));
