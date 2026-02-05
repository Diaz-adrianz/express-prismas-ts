/*
  Warnings:

  - The `actor_roles` column on the `activities` table would be dropped and recreated. This will lead to data loss if there is data in the column.

*/
-- AlterTable
ALTER TABLE "activities" DROP COLUMN "actor_roles",
ADD COLUMN     "actor_roles" TEXT[];
