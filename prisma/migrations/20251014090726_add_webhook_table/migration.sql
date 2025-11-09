-- CreateTable
CREATE TABLE `Payment` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `provider` VARCHAR(191) NOT NULL,
    `orderId` VARCHAR(191) NOT NULL,
    `captureId` VARCHAR(191) NULL,
    `status` VARCHAR(191) NOT NULL,
    `currency` VARCHAR(191) NOT NULL,
    `amount` DECIMAL(10, 2) NOT NULL,
    `userId` INTEGER NOT NULL,
    `certificateId` INTEGER NOT NULL,
    `instituteId` INTEGER NOT NULL,
    `voucherCode` VARCHAR(191) NULL,
    `applicationId` INTEGER NULL,
    `rawCreate` JSON NULL,
    `rawCapture` JSON NULL,
    `rawWebhook` JSON NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `Payment_orderId_key`(`orderId`),
    UNIQUE INDEX `Payment_captureId_key`(`captureId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
