CREATE TABLE "RestaurantContact" (
    "id" TEXT NOT NULL,
    "restaurantName" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "address" TEXT,
    "notes" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "RestaurantContact_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "RestaurantContact_restaurantName_idx" ON "RestaurantContact"("restaurantName");
CREATE INDEX "RestaurantContact_createdById_idx" ON "RestaurantContact"("createdById");
ALTER TABLE "RestaurantContact" ADD CONSTRAINT "RestaurantContact_createdById_fkey"
FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
