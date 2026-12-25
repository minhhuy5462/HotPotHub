BEGIN;
-- CreateEnum
CREATE TYPE "DiningMode" AS ENUM ('BUFFET', 'A_LA_CARTE');

-- CreateEnum
CREATE TYPE "SessionStatus" AS ENUM ('OPEN', 'CHECKOUT', 'CLOSED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "FoodOrderSource" AS ENUM ('PREORDER', 'AT_TABLE');

-- CreateEnum
CREATE TYPE "OrderStatus" AS ENUM ('PENDING', 'ACCEPTED', 'PREPARING', 'READY', 'SERVED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "ChargeType" AS ENUM ('A_LA_CARTE', 'BUFFET_INCLUDED', 'BUFFET_EXTRA');

-- CreateEnum
CREATE TYPE "InvoiceStatus" AS ENUM ('DRAFT', 'ISSUED', 'PAID', 'VOID');

-- CreateEnum
CREATE TYPE "InvoiceLineType" AS ENUM ('BUFFET', 'FOOD', 'SURCHARGE', 'ADJUSTMENT');

-- CreateEnum
CREATE TYPE "PaymentMethod" AS ENUM ('CASH', 'BANK_TRANSFER', 'VNPAY', 'MOMO');

-- CreateEnum
CREATE TYPE "PaymentPurpose" AS ENUM ('DEPOSIT', 'SETTLEMENT');

-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('PENDING', 'SUCCEEDED', 'FAILED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "RefundStatus" AS ENUM ('REQUESTED', 'APPROVED', 'PROCESSING', 'SUCCEEDED', 'FAILED', 'REJECTED');

-- CreateEnum
CREATE TYPE "ReviewStatus" AS ENUM ('PENDING', 'PUBLISHED', 'HIDDEN');

-- CreateEnum
CREATE TYPE "AiHistoryType" AS ENUM ('RECOMMENDATION', 'CHAT');

-- DropForeignKey
ALTER TABLE "Booking" DROP CONSTRAINT "Booking_potTypeId_fkey";

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "avatarId" TEXT;

-- AlterTable
ALTER TABLE "HotpotBroth" ADD COLUMN     "imageId" TEXT;

-- AlterTable
ALTER TABLE "DippingItem" ADD COLUMN     "imageId" TEXT;

-- AlterTable
ALTER TABLE "Booking" ADD COLUMN     "adultCount" INTEGER,
ADD COLUMN     "buffetPackageId" TEXT,
ADD COLUMN     "cancellationReason" TEXT,
ADD COLUMN     "cancelledAt" TIMESTAMP(3),
ADD COLUMN     "childCount" INTEGER,
ADD COLUMN     "confirmedAt" TIMESTAMP(3),
ADD COLUMN     "depositDueAt" TIMESTAMP(3),
ADD COLUMN     "diningMode" "DiningMode" NOT NULL DEFAULT 'A_LA_CARTE',
ADD COLUMN     "endsAt" TIMESTAMP(3),
ADD COLUMN     "freeChildCount" INTEGER,
ADD COLUMN     "holdUntil" TIMESTAMP(3),
ADD COLUMN     "policySnapshot" JSONB,
ADD COLUMN     "preorderTotal" INTEGER NOT NULL DEFAULT 0,
ALTER COLUMN "potTypeId" DROP NOT NULL;

-- CreateTable
CREATE TABLE "MediaAsset" (
    "id" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "externalId" TEXT NOT NULL,
    "url" TEXT,
    "mimeType" TEXT,
    "byteSize" INTEGER,
    "altText" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MediaAsset_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RestaurantImage" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "imageId" TEXT NOT NULL,
    "purpose" TEXT NOT NULL DEFAULT 'GALLERY',
    "position" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "RestaurantImage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RestaurantSettings" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "timezone" TEXT NOT NULL DEFAULT 'Asia/Ho_Chi_Minh',
    "diningMinutes" INTEGER NOT NULL DEFAULT 120,
    "cleaningMinutes" INTEGER NOT NULL DEFAULT 15,
    "lateGraceMinutes" INTEGER NOT NULL DEFAULT 15,
    "extendedGraceMinutes" INTEGER NOT NULL DEFAULT 30,
    "diningStartsAtCheckIn" BOOLEAN NOT NULL DEFAULT true,
    "sameBuffetPackagePerTable" BOOLEAN NOT NULL DEFAULT true,
    "minAdvanceMinutes" INTEGER NOT NULL DEFAULT 60,
    "maxAdvanceDays" INTEGER NOT NULL DEFAULT 30,
    "depositWindowMinutes" INTEGER NOT NULL DEFAULT 15,
    "preorderDepositPercent" INTEGER NOT NULL DEFAULT 30,
    "freeCancellationMinutes" INTEGER NOT NULL DEFAULT 30,
    "refundProcessingHours" INTEGER NOT NULL DEFAULT 24,
    "refundMinBusinessDays" INTEGER NOT NULL DEFAULT 3,
    "refundMaxBusinessDays" INTEGER NOT NULL DEFAULT 7,
    "pricesIncludeTax" BOOLEAN NOT NULL DEFAULT true,
    "taxRateBps" INTEGER,
    "manualDiscountLimitBps" INTEGER,
    "noShowPolicy" JSONB,
    "reschedulePolicy" JSONB,
    "surchargePolicy" JSONB,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RestaurantSettings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RestaurantClosure" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "endsAt" TIMESTAMP(3) NOT NULL,
    "reason" TEXT NOT NULL,

    CONSTRAINT "RestaurantClosure_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmployeeProfile" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "employeeCode" TEXT NOT NULL,
    "jobTitle" TEXT,
    "hiredAt" TIMESTAMP(3),
    "leftAt" TIMESTAMP(3),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EmployeeProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BuffetPackage" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "price" INTEGER NOT NULL,
    "childPricePercent" INTEGER NOT NULL DEFAULT 60,
    "freeBelowHeightCm" INTEGER NOT NULL DEFAULT 100,
    "childThroughHeightCm" INTEGER NOT NULL DEFAULT 130,
    "includesDrinks" BOOLEAN,
    "includesBroths" BOOLEAN,
    "isAvailable" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BuffetPackage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BuffetPackageItem" (
    "packageId" TEXT NOT NULL,
    "itemId" TEXT NOT NULL,

    CONSTRAINT "BuffetPackageItem_pkey" PRIMARY KEY ("packageId","itemId")
);

-- CreateTable
CREATE TABLE "BuffetPackageBroth" (
    "packageId" TEXT NOT NULL,
    "brothId" TEXT NOT NULL,

    CONSTRAINT "BuffetPackageBroth_pkey" PRIMARY KEY ("packageId","brothId")
);

-- CreateTable
CREATE TABLE "TableAllocation" (
    "id" TEXT NOT NULL,
    "tableId" TEXT NOT NULL,
    "bookingId" TEXT,
    "sessionId" TEXT,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "endsAt" TIMESTAMP(3) NOT NULL,
    "expiresAt" TIMESTAMP(3),
    "releasedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TableAllocation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ServiceSession" (
    "id" TEXT NOT NULL,
    "restaurantId" TEXT NOT NULL,
    "bookingId" TEXT,
    "customerId" TEXT,
    "openedById" TEXT,
    "customerName" TEXT NOT NULL,
    "customerPhone" TEXT,
    "guestCount" INTEGER NOT NULL,
    "adultCount" INTEGER,
    "childCount" INTEGER,
    "freeChildCount" INTEGER,
    "diningMode" "DiningMode" NOT NULL,
    "buffetPackageId" TEXT,
    "potTypeId" TEXT,
    "status" "SessionStatus" NOT NULL DEFAULT 'OPEN',
    "checkedInAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expectedEndAt" TIMESTAMP(3) NOT NULL,
    "closedAt" TIMESTAMP(3),
    "policySnapshot" JSONB,
    "packageSnapshot" JSONB,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ServiceSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FoodOrder" (
    "id" TEXT NOT NULL,
    "orderCode" TEXT NOT NULL,
    "bookingId" TEXT,
    "sessionId" TEXT,
    "createdById" TEXT,
    "source" "FoodOrderSource" NOT NULL,
    "batchNumber" INTEGER NOT NULL,
    "status" "OrderStatus" NOT NULL DEFAULT 'PENDING',
    "note" TEXT,
    "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "acceptedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "cancelledAt" TIMESTAMP(3),
    "cancellationReason" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FoodOrder_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FoodOrderItem" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "itemId" TEXT,
    "brothId" TEXT,
    "nameSnapshot" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "unitPrice" INTEGER NOT NULL,
    "chargeType" "ChargeType" NOT NULL DEFAULT 'A_LA_CARTE',
    "status" "OrderItemStatus" NOT NULL DEFAULT 'PENDING',
    "compartment" INTEGER,
    "note" TEXT,
    "preparedAt" TIMESTAMP(3),
    "servedAt" TIMESTAMP(3),
    "cancelledAt" TIMESTAMP(3),
    "cancellationReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FoodOrderItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Invoice" (
    "id" TEXT NOT NULL,
    "invoiceNumber" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "status" "InvoiceStatus" NOT NULL DEFAULT 'DRAFT',
    "currency" TEXT NOT NULL DEFAULT 'VND',
    "subtotal" INTEGER NOT NULL DEFAULT 0,
    "surchargeAmount" INTEGER NOT NULL DEFAULT 0,
    "discountAmount" INTEGER NOT NULL DEFAULT 0,
    "includedTaxAmount" INTEGER,
    "totalAmount" INTEGER NOT NULL DEFAULT 0,
    "discountReason" TEXT,
    "policySnapshot" JSONB,
    "customerSnapshot" JSONB,
    "issuedAt" TIMESTAMP(3),
    "paidAt" TIMESTAMP(3),
    "voidedAt" TIMESTAMP(3),
    "voidReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Invoice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InvoiceLine" (
    "id" TEXT NOT NULL,
    "invoiceId" TEXT NOT NULL,
    "orderItemId" TEXT,
    "type" "InvoiceLineType" NOT NULL,
    "description" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "unitPrice" INTEGER NOT NULL,
    "lineTotal" INTEGER NOT NULL,
    "snapshot" JSONB,

    CONSTRAINT "InvoiceLine_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Payment" (
    "id" TEXT NOT NULL,
    "bookingId" TEXT,
    "invoiceId" TEXT,
    "receivedById" TEXT,
    "purpose" "PaymentPurpose" NOT NULL,
    "method" "PaymentMethod" NOT NULL,
    "status" "PaymentStatus" NOT NULL DEFAULT 'PENDING',
    "amount" INTEGER NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'VND',
    "idempotencyKey" TEXT NOT NULL,
    "providerReference" TEXT,
    "providerPayload" JSONB,
    "paidAt" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Payment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PaymentEvent" (
    "id" TEXT NOT NULL,
    "paymentId" TEXT NOT NULL,
    "providerEventKey" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "verifiedAt" TIMESTAMP(3),
    "processedAt" TIMESTAMP(3),
    "error" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PaymentEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Refund" (
    "id" TEXT NOT NULL,
    "paymentId" TEXT NOT NULL,
    "approvedById" TEXT,
    "amount" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "status" "RefundStatus" NOT NULL DEFAULT 'REQUESTED',
    "idempotencyKey" TEXT NOT NULL,
    "providerReference" TEXT,
    "requestedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "approvedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Refund_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Review" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "rating" INTEGER NOT NULL,
    "comment" TEXT,
    "status" "ReviewStatus" NOT NULL DEFAULT 'PENDING',
    "reply" TEXT,
    "repliedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Review_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReviewImage" (
    "reviewId" TEXT NOT NULL,
    "imageId" TEXT NOT NULL,

    CONSTRAINT "ReviewImage_pkey" PRIMARY KEY ("reviewId","imageId")
);

-- CreateTable
CREATE TABLE "Notification" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "data" JSONB,
    "deduplicationKey" TEXT,
    "readAt" TIMESTAMP(3),
    "sentAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ActivityLog" (
    "id" TEXT NOT NULL,
    "actorId" TEXT,
    "action" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT NOT NULL,
    "before" JSONB,
    "after" JSONB,
    "reason" TEXT,
    "requestId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ActivityLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AiHistory" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" "AiHistoryType" NOT NULL,
    "conversationId" TEXT,
    "provider" TEXT,
    "model" TEXT,
    "input" JSONB NOT NULL,
    "output" JSONB,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "error" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AiHistory_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "MediaAsset_provider_externalId_key" ON "MediaAsset"("provider", "externalId");

-- CreateIndex
CREATE INDEX "RestaurantImage_restaurantId_purpose_position_idx" ON "RestaurantImage"("restaurantId", "purpose", "position");

-- CreateIndex
CREATE UNIQUE INDEX "RestaurantImage_restaurantId_imageId_purpose_key" ON "RestaurantImage"("restaurantId", "imageId", "purpose");

-- CreateIndex
CREATE UNIQUE INDEX "RestaurantSettings_restaurantId_key" ON "RestaurantSettings"("restaurantId");

-- CreateIndex
CREATE INDEX "RestaurantClosure_restaurantId_startsAt_endsAt_idx" ON "RestaurantClosure"("restaurantId", "startsAt", "endsAt");

-- CreateIndex
CREATE UNIQUE INDEX "EmployeeProfile_userId_key" ON "EmployeeProfile"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "EmployeeProfile_employeeCode_key" ON "EmployeeProfile"("employeeCode");

-- CreateIndex
CREATE INDEX "EmployeeProfile_restaurantId_isActive_idx" ON "EmployeeProfile"("restaurantId", "isActive");

-- CreateIndex
CREATE INDEX "BuffetPackage_restaurantId_isAvailable_idx" ON "BuffetPackage"("restaurantId", "isAvailable");

-- CreateIndex
CREATE UNIQUE INDEX "BuffetPackage_restaurantId_code_key" ON "BuffetPackage"("restaurantId", "code");

-- CreateIndex
CREATE INDEX "BuffetPackageItem_itemId_idx" ON "BuffetPackageItem"("itemId");

-- CreateIndex
CREATE INDEX "BuffetPackageBroth_brothId_idx" ON "BuffetPackageBroth"("brothId");

-- CreateIndex
CREATE INDEX "TableAllocation_tableId_startsAt_endsAt_idx" ON "TableAllocation"("tableId", "startsAt", "endsAt");

-- CreateIndex
CREATE INDEX "TableAllocation_bookingId_idx" ON "TableAllocation"("bookingId");

-- CreateIndex
CREATE INDEX "TableAllocation_sessionId_idx" ON "TableAllocation"("sessionId");

-- CreateIndex
CREATE INDEX "TableAllocation_releasedAt_expiresAt_idx" ON "TableAllocation"("releasedAt", "expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "ServiceSession_bookingId_key" ON "ServiceSession"("bookingId");

-- CreateIndex
CREATE INDEX "ServiceSession_restaurantId_status_checkedInAt_idx" ON "ServiceSession"("restaurantId", "status", "checkedInAt");

-- CreateIndex
CREATE INDEX "ServiceSession_customerId_checkedInAt_idx" ON "ServiceSession"("customerId", "checkedInAt");

-- CreateIndex
CREATE UNIQUE INDEX "FoodOrder_orderCode_key" ON "FoodOrder"("orderCode");

-- CreateIndex
CREATE INDEX "FoodOrder_status_submittedAt_idx" ON "FoodOrder"("status", "submittedAt");

-- CreateIndex
CREATE UNIQUE INDEX "FoodOrder_bookingId_batchNumber_key" ON "FoodOrder"("bookingId", "batchNumber");

-- CreateIndex
CREATE UNIQUE INDEX "FoodOrder_sessionId_batchNumber_key" ON "FoodOrder"("sessionId", "batchNumber");

-- CreateIndex
CREATE INDEX "FoodOrderItem_orderId_status_idx" ON "FoodOrderItem"("orderId", "status");

-- CreateIndex
CREATE INDEX "FoodOrderItem_status_createdAt_idx" ON "FoodOrderItem"("status", "createdAt");

-- CreateIndex
CREATE INDEX "FoodOrderItem_itemId_idx" ON "FoodOrderItem"("itemId");

-- CreateIndex
CREATE INDEX "FoodOrderItem_brothId_idx" ON "FoodOrderItem"("brothId");

-- CreateIndex
CREATE UNIQUE INDEX "Invoice_invoiceNumber_key" ON "Invoice"("invoiceNumber");

-- CreateIndex
CREATE UNIQUE INDEX "Invoice_sessionId_key" ON "Invoice"("sessionId");

-- CreateIndex
CREATE INDEX "Invoice_status_issuedAt_idx" ON "Invoice"("status", "issuedAt");

-- CreateIndex
CREATE INDEX "InvoiceLine_invoiceId_idx" ON "InvoiceLine"("invoiceId");

-- CreateIndex
CREATE INDEX "InvoiceLine_orderItemId_idx" ON "InvoiceLine"("orderItemId");

-- CreateIndex
CREATE UNIQUE INDEX "Payment_idempotencyKey_key" ON "Payment"("idempotencyKey");

-- CreateIndex
CREATE INDEX "Payment_bookingId_status_idx" ON "Payment"("bookingId", "status");

-- CreateIndex
CREATE INDEX "Payment_invoiceId_status_idx" ON "Payment"("invoiceId", "status");

-- CreateIndex
CREATE INDEX "Payment_status_createdAt_idx" ON "Payment"("status", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Payment_method_providerReference_key" ON "Payment"("method", "providerReference");

-- CreateIndex
CREATE UNIQUE INDEX "PaymentEvent_providerEventKey_key" ON "PaymentEvent"("providerEventKey");

-- CreateIndex
CREATE INDEX "PaymentEvent_paymentId_createdAt_idx" ON "PaymentEvent"("paymentId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "Refund_idempotencyKey_key" ON "Refund"("idempotencyKey");

-- CreateIndex
CREATE UNIQUE INDEX "Refund_providerReference_key" ON "Refund"("providerReference");

-- CreateIndex
CREATE INDEX "Refund_paymentId_status_idx" ON "Refund"("paymentId", "status");

-- CreateIndex
CREATE INDEX "Refund_status_requestedAt_idx" ON "Refund"("status", "requestedAt");

-- CreateIndex
CREATE UNIQUE INDEX "Review_sessionId_key" ON "Review"("sessionId");

-- CreateIndex
CREATE INDEX "Review_status_createdAt_idx" ON "Review"("status", "createdAt");

-- CreateIndex
CREATE INDEX "Review_userId_idx" ON "Review"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "Notification_deduplicationKey_key" ON "Notification"("deduplicationKey");

-- CreateIndex
CREATE INDEX "Notification_userId_readAt_createdAt_idx" ON "Notification"("userId", "readAt", "createdAt");

-- CreateIndex
CREATE INDEX "ActivityLog_entityType_entityId_createdAt_idx" ON "ActivityLog"("entityType", "entityId", "createdAt");

-- CreateIndex
CREATE INDEX "ActivityLog_actorId_createdAt_idx" ON "ActivityLog"("actorId", "createdAt");

-- CreateIndex
CREATE INDEX "AiHistory_userId_createdAt_idx" ON "AiHistory"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "AiHistory_conversationId_createdAt_idx" ON "AiHistory"("conversationId", "createdAt");

-- CreateIndex
CREATE INDEX "Booking_status_depositDueAt_idx" ON "Booking"("status", "depositDueAt");

-- CreateIndex
CREATE INDEX "Booking_userId_bookingAt_idx" ON "Booking"("userId", "bookingAt");

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_avatarId_fkey" FOREIGN KEY ("avatarId") REFERENCES "MediaAsset"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HotpotBroth" ADD CONSTRAINT "HotpotBroth_imageId_fkey" FOREIGN KEY ("imageId") REFERENCES "MediaAsset"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DippingItem" ADD CONSTRAINT "DippingItem_imageId_fkey" FOREIGN KEY ("imageId") REFERENCES "MediaAsset"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_potTypeId_fkey" FOREIGN KEY ("potTypeId") REFERENCES "PotType"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_buffetPackageId_fkey" FOREIGN KEY ("buffetPackageId") REFERENCES "BuffetPackage"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RestaurantImage" ADD CONSTRAINT "RestaurantImage_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "Restaurant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RestaurantImage" ADD CONSTRAINT "RestaurantImage_imageId_fkey" FOREIGN KEY ("imageId") REFERENCES "MediaAsset"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RestaurantSettings" ADD CONSTRAINT "RestaurantSettings_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "Restaurant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RestaurantClosure" ADD CONSTRAINT "RestaurantClosure_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "Restaurant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployeeProfile" ADD CONSTRAINT "EmployeeProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployeeProfile" ADD CONSTRAINT "EmployeeProfile_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "Restaurant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BuffetPackage" ADD CONSTRAINT "BuffetPackage_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "Restaurant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BuffetPackageItem" ADD CONSTRAINT "BuffetPackageItem_packageId_fkey" FOREIGN KEY ("packageId") REFERENCES "BuffetPackage"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BuffetPackageItem" ADD CONSTRAINT "BuffetPackageItem_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "DippingItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BuffetPackageBroth" ADD CONSTRAINT "BuffetPackageBroth_packageId_fkey" FOREIGN KEY ("packageId") REFERENCES "BuffetPackage"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BuffetPackageBroth" ADD CONSTRAINT "BuffetPackageBroth_brothId_fkey" FOREIGN KEY ("brothId") REFERENCES "HotpotBroth"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TableAllocation" ADD CONSTRAINT "TableAllocation_tableId_fkey" FOREIGN KEY ("tableId") REFERENCES "RestaurantTable"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TableAllocation" ADD CONSTRAINT "TableAllocation_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TableAllocation" ADD CONSTRAINT "TableAllocation_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "ServiceSession"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServiceSession" ADD CONSTRAINT "ServiceSession_restaurantId_fkey" FOREIGN KEY ("restaurantId") REFERENCES "Restaurant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServiceSession" ADD CONSTRAINT "ServiceSession_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServiceSession" ADD CONSTRAINT "ServiceSession_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServiceSession" ADD CONSTRAINT "ServiceSession_openedById_fkey" FOREIGN KEY ("openedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServiceSession" ADD CONSTRAINT "ServiceSession_buffetPackageId_fkey" FOREIGN KEY ("buffetPackageId") REFERENCES "BuffetPackage"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ServiceSession" ADD CONSTRAINT "ServiceSession_potTypeId_fkey" FOREIGN KEY ("potTypeId") REFERENCES "PotType"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FoodOrder" ADD CONSTRAINT "FoodOrder_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FoodOrder" ADD CONSTRAINT "FoodOrder_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "ServiceSession"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FoodOrder" ADD CONSTRAINT "FoodOrder_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FoodOrderItem" ADD CONSTRAINT "FoodOrderItem_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "FoodOrder"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FoodOrderItem" ADD CONSTRAINT "FoodOrderItem_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "DippingItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FoodOrderItem" ADD CONSTRAINT "FoodOrderItem_brothId_fkey" FOREIGN KEY ("brothId") REFERENCES "HotpotBroth"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Invoice" ADD CONSTRAINT "Invoice_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "ServiceSession"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvoiceLine" ADD CONSTRAINT "InvoiceLine_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "Invoice"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InvoiceLine" ADD CONSTRAINT "InvoiceLine_orderItemId_fkey" FOREIGN KEY ("orderItemId") REFERENCES "FoodOrderItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_bookingId_fkey" FOREIGN KEY ("bookingId") REFERENCES "Booking"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "Invoice"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_receivedById_fkey" FOREIGN KEY ("receivedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PaymentEvent" ADD CONSTRAINT "PaymentEvent_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "Payment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Refund" ADD CONSTRAINT "Refund_paymentId_fkey" FOREIGN KEY ("paymentId") REFERENCES "Payment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Refund" ADD CONSTRAINT "Refund_approvedById_fkey" FOREIGN KEY ("approvedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Review" ADD CONSTRAINT "Review_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "ServiceSession"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Review" ADD CONSTRAINT "Review_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReviewImage" ADD CONSTRAINT "ReviewImage_reviewId_fkey" FOREIGN KEY ("reviewId") REFERENCES "Review"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReviewImage" ADD CONSTRAINT "ReviewImage_imageId_fkey" FOREIGN KEY ("imageId") REFERENCES "MediaAsset"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ActivityLog" ADD CONSTRAINT "ActivityLog_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AiHistory" ADD CONSTRAINT "AiHistory_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


UPDATE "Booking" SET "endsAt" = "bookingAt" + INTERVAL '120 minutes' WHERE "endsAt" IS NULL;
ALTER TABLE "Booking" ALTER COLUMN "endsAt" SET NOT NULL;

-- Constraints not expressible in Prisma: preserve them in SQL migrations.
-- Fail visibly on invalid legacy rows; never delete data to make a migration pass.
CREATE EXTENSION IF NOT EXISTS btree_gist WITH SCHEMA public;
ALTER TABLE "Restaurant" ADD CONSTRAINT "Restaurant_single_site" CHECK ("code" = 'HOTPOT_HUB');
ALTER TABLE "RestaurantClosure" ADD CONSTRAINT "Closure_valid_range" CHECK ("endsAt" > "startsAt");
ALTER TABLE "MediaAsset" ADD CONSTRAINT "Media_positive_size" CHECK ("byteSize" IS NULL OR "byteSize" >= 0);
ALTER TABLE "HotpotBroth" ADD CONSTRAINT "Broth_values" CHECK ("price" >= 0 AND "spicyLevel" BETWEEN 0 AND 5);
ALTER TABLE "DippingItem" ADD CONSTRAINT "Item_values" CHECK ("price" >= 0 AND "spicyLevel" BETWEEN 0 AND 5);
ALTER TABLE "PotType" ADD CONSTRAINT "Pot_values" CHECK ("compartmentCount" IN (1,2,4) AND "surcharge" >= 0);
ALTER TABLE "TableType" ADD CONSTRAINT "TableType_values" CHECK ("capacity" > 0 AND "stoveCount" >= 0 AND "surcharge" >= 0);
ALTER TABLE "BuffetPackage" ADD CONSTRAINT "Package_values" CHECK ("price" >= 0 AND "childPricePercent" BETWEEN 0 AND 100 AND "freeBelowHeightCm" > 0 AND "childThroughHeightCm" >= "freeBelowHeightCm");
ALTER TABLE "RestaurantSettings" ADD CONSTRAINT "Settings_values" CHECK (
 "version" > 0 AND "diningMinutes" > 0 AND "cleaningMinutes" >= 0 AND
 "lateGraceMinutes" >= 0 AND "extendedGraceMinutes" >= "lateGraceMinutes" AND
 "minAdvanceMinutes" >= 0 AND "maxAdvanceDays" > 0 AND
 "depositWindowMinutes" > 0 AND "preorderDepositPercent" BETWEEN 0 AND 100 AND
 "freeCancellationMinutes" >= 0 AND "refundProcessingHours" > 0 AND
 "refundMinBusinessDays" >= 0 AND "refundMaxBusinessDays" >= "refundMinBusinessDays" AND
 ("taxRateBps" IS NULL OR "taxRateBps" BETWEEN 0 AND 10000) AND
 ("manualDiscountLimitBps" IS NULL OR "manualDiscountLimitBps" BETWEEN 0 AND 10000)
);
ALTER TABLE "Booking" ADD CONSTRAINT "Booking_values" CHECK (
 "guestCount" > 0 AND "endsAt" > "bookingAt" AND "depositAmount" >= 0 AND "preorderTotal" >= 0 AND
 ("adultCount" IS NULL OR "adultCount" >= 0) AND ("childCount" IS NULL OR "childCount" >= 0) AND
 ("freeChildCount" IS NULL OR "freeChildCount" >= 0) AND
 (num_nonnulls("adultCount","childCount","freeChildCount") = 0 OR
  (num_nonnulls("adultCount","childCount","freeChildCount") = 3 AND "adultCount" + "childCount" + "freeChildCount" = "guestCount")) AND
 (("diningMode" = 'BUFFET' AND "buffetPackageId" IS NOT NULL AND "depositAmount" = 0 AND "preorderTotal" = 0 AND "depositDueAt" IS NULL) OR
  ("diningMode" = 'A_LA_CARTE' AND "buffetPackageId" IS NULL))
);
ALTER TABLE "BookingItem" ADD CONSTRAINT "BookingItem_values" CHECK ("quantity" > 0 AND "unitPrice" >= 0);
ALTER TABLE "BookingBroth" ADD CONSTRAINT "BookingBroth_values" CHECK ("compartment" BETWEEN 1 AND 4 AND "price" >= 0);
ALTER TABLE "ServiceSession" ADD CONSTRAINT "Session_values" CHECK (
 "guestCount" > 0 AND "expectedEndAt" > "checkedInAt" AND ("closedAt" IS NULL OR "closedAt" >= "checkedInAt") AND
 ("adultCount" IS NULL OR "adultCount" >= 0) AND ("childCount" IS NULL OR "childCount" >= 0) AND ("freeChildCount" IS NULL OR "freeChildCount" >= 0) AND
 (num_nonnulls("adultCount","childCount","freeChildCount") = 0 OR
 (num_nonnulls("adultCount","childCount","freeChildCount") = 3 AND "adultCount" + "childCount" + "freeChildCount" = "guestCount")) AND
 (("diningMode" = 'BUFFET' AND "buffetPackageId" IS NOT NULL) OR ("diningMode" = 'A_LA_CARTE' AND "buffetPackageId" IS NULL))
);
ALTER TABLE "TableAllocation" ADD CONSTRAINT "Allocation_values" CHECK ("endsAt" > "startsAt" AND ("bookingId" IS NOT NULL OR "sessionId" IS NOT NULL));
ALTER TABLE "TableAllocation" ADD CONSTRAINT "TableAllocation_no_overlap"
 EXCLUDE USING gist ("tableId" WITH =, tsrange("startsAt", "endsAt", '[)') WITH &&)
 WHERE ("releasedAt" IS NULL);
-- Import existing active reservations, including cleanup. Expired holds are released by the future worker.
INSERT INTO "TableAllocation" ("id","tableId","bookingId","startsAt","endsAt")
 SELECT 'legacy-' || "id", "tableId", "id", "bookingAt", "endsAt" + INTERVAL '15 minutes'
 FROM "Booking" WHERE "tableId" IS NOT NULL AND "status" IN ('PENDING','CONFIRMED','CHECKED_IN');

ALTER TABLE "FoodOrder" ADD CONSTRAINT "Order_values" CHECK ("batchNumber" > 0 AND
 (("source" = 'PREORDER' AND "bookingId" IS NOT NULL) OR ("source" = 'AT_TABLE' AND "sessionId" IS NOT NULL)));
ALTER TABLE "FoodOrderItem" ADD CONSTRAINT "OrderItem_values" CHECK (
 num_nonnulls("itemId","brothId") = 1 AND "quantity" > 0 AND "unitPrice" >= 0 AND
 ("chargeType" <> 'BUFFET_INCLUDED' OR "unitPrice" = 0) AND ("compartment" IS NULL OR "compartment" BETWEEN 1 AND 4));
ALTER TABLE "Invoice" ADD CONSTRAINT "Invoice_values" CHECK (
 "currency" = 'VND' AND "subtotal" >= 0 AND "surchargeAmount" >= 0 AND "discountAmount" >= 0 AND
 "totalAmount" >= 0 AND "totalAmount"::bigint = "subtotal"::bigint + "surchargeAmount" - "discountAmount" AND
 ("includedTaxAmount" IS NULL OR "includedTaxAmount" BETWEEN 0 AND "totalAmount"));
ALTER TABLE "InvoiceLine" ADD CONSTRAINT "InvoiceLine_values" CHECK ("quantity" > 0 AND "unitPrice" >= 0 AND "lineTotal"::bigint = "quantity"::bigint * "unitPrice");
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_values" CHECK (
 "amount" > 0 AND "currency" = 'VND' AND ("status" <> 'SUCCEEDED' OR "paidAt" IS NOT NULL) AND
 (("purpose" = 'DEPOSIT' AND "bookingId" IS NOT NULL) OR ("purpose" = 'SETTLEMENT' AND "invoiceId" IS NOT NULL)));
ALTER TABLE "Refund" ADD CONSTRAINT "Refund_values" CHECK ("amount" > 0 AND ("status" <> 'SUCCEEDED' OR "completedAt" IS NOT NULL));
ALTER TABLE "Review" ADD CONSTRAINT "Review_rating" CHECK ("rating" BETWEEN 1 AND 5);

CREATE FUNCTION validate_food_order() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE mode "DiningMode"; linked_booking text;
BEGIN
 IF NEW."source" = 'PREORDER' THEN
   SELECT "diningMode" INTO mode FROM "Booking" WHERE id = NEW."bookingId" FOR UPDATE;
   IF mode = 'BUFFET' THEN RAISE EXCEPTION 'Buffet does not allow preorders'; END IF;
 END IF;
 IF NEW."sessionId" IS NOT NULL AND NEW."bookingId" IS NOT NULL THEN
   SELECT "bookingId" INTO linked_booking FROM "ServiceSession" WHERE id = NEW."sessionId";
   IF linked_booking IS DISTINCT FROM NEW."bookingId" THEN RAISE EXCEPTION 'Order booking/session mismatch'; END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER "FoodOrder_validate" BEFORE INSERT OR UPDATE ON "FoodOrder" FOR EACH ROW EXECUTE FUNCTION validate_food_order();

CREATE FUNCTION prevent_buffet_preorder_conversion() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF NEW."diningMode" = 'BUFFET' AND (
 EXISTS (SELECT 1 FROM "FoodOrder" WHERE "bookingId" = NEW.id AND source = 'PREORDER') OR
 EXISTS (SELECT 1 FROM "BookingItem" WHERE "bookingId" = NEW.id)) THEN
 RAISE EXCEPTION 'Cannot convert a booking with preorders to buffet';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER "Booking_validate_mode" BEFORE UPDATE OF "diningMode" ON "Booking" FOR EACH ROW EXECUTE FUNCTION prevent_buffet_preorder_conversion();

CREATE FUNCTION validate_legacy_preorder() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE mode "DiningMode";
BEGIN
 SELECT "diningMode" INTO mode FROM "Booking" WHERE id = NEW."bookingId" FOR UPDATE;
 IF mode = 'BUFFET' THEN RAISE EXCEPTION 'Buffet does not allow legacy preorders'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER "BookingItem_validate" BEFORE INSERT OR UPDATE ON "BookingItem" FOR EACH ROW EXECUTE FUNCTION validate_legacy_preorder();

-- Serialize refunds on the original payment row to prevent concurrent over-refunds.
CREATE FUNCTION validate_refund_limit() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE captured integer; payment_status "PaymentStatus"; reserved bigint;
BEGIN
 IF TG_OP = 'UPDATE' AND NEW."paymentId" <> OLD."paymentId" THEN RAISE EXCEPTION 'Refund payment cannot change'; END IF;
 SELECT amount, status INTO captured, payment_status FROM "Payment" WHERE id = NEW."paymentId" FOR UPDATE;
 IF NEW.status IN ('REQUESTED','APPROVED','PROCESSING','SUCCEEDED') THEN
   IF payment_status IS DISTINCT FROM 'SUCCEEDED' THEN RAISE EXCEPTION 'Refund requires a successful payment'; END IF;
   SELECT COALESCE(sum(amount),0) INTO reserved FROM "Refund"
    WHERE "paymentId" = NEW."paymentId" AND id <> NEW.id AND status IN ('REQUESTED','APPROVED','PROCESSING','SUCCEEDED');
   IF reserved + NEW.amount > captured THEN RAISE EXCEPTION 'Refund exceeds captured amount'; END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER "Refund_validate_limit" BEFORE INSERT OR UPDATE ON "Refund" FOR EACH ROW EXECUTE FUNCTION validate_refund_limit();

CREATE FUNCTION protect_captured_payment() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF OLD.status = 'SUCCEEDED' AND (NEW.amount <> OLD.amount OR NEW.status <> OLD.status OR NEW.currency <> OLD.currency
 OR NEW."bookingId" IS DISTINCT FROM OLD."bookingId" OR NEW.purpose <> OLD.purpose OR NEW.method <> OLD.method) THEN
 RAISE EXCEPTION 'Captured payment is immutable; create a refund instead';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER "Payment_protect_capture" BEFORE UPDATE ON "Payment" FOR EACH ROW EXECUTE FUNCTION protect_captured_payment();

COMMIT;
