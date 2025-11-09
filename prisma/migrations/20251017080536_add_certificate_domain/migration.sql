-- AlterTable
ALTER TABLE `certificates` ADD COLUMN `domain` ENUM('IPv6', '5G', 'IOT', 'OTHERS') NOT NULL DEFAULT 'IPv6';
