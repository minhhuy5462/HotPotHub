-- CreateEnum
CREATE TYPE "StoveType" AS ENUM ('NONE', 'ELECTRIC', 'INDUCTION');

-- CreateTable
CREATE TABLE "Restaurant" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Restaurant_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HotpotBroth" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "price" INTEGER NOT NULL,
    "spicyLevel" INTEGER NOT NULL,
    "taste" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,

    CONSTRAINT "HotpotBroth_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DippingItem" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "price" INTEGER NOT NULL,
    "category" TEXT NOT NULL,
    "isVegetarian" BOOLEAN NOT NULL,
    "containsSeafood" BOOLEAN NOT NULL,
    "restaurantId" TEXT NOT NULL,

    CONSTRAINT "DippingItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TableType" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "capacity" INTEGER NOT NULL,
    "stoveType" "StoveType" NOT NULL,
    "stoveCount" INTEGER NOT NULL,
    "restaurantId" TEXT NOT NULL,

    CONSTRAINT "TableType_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "HotpotBroth" ADD CONSTRAINT "HotpotBroth_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "Restaurant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DippingItem" ADD CONSTRAINT "DippingItem_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "Restaurant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TableType" ADD CONSTRAINT "TableType_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "Restaurant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
