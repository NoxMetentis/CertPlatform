
-- Force sane defaults for the shadow connection
SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci;
SET SESSION sql_require_primary_key = OFF;
SET SESSION default_storage_engine = InnoDB;



-- CreateTable
CREATE TABLE `access_rights` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_type` INTEGER NOT NULL,
    `user_id` INTEGER NOT NULL,
    `module_id` INTEGER NOT NULL,
    `add_module` INTEGER NOT NULL,
    `edit_module` INTEGER NOT NULL,
    `delete_module` INTEGER NOT NULL,
    `view_module` INTEGER NOT NULL DEFAULT 1,
    `status` INTEGER NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `administrator` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_type` INTEGER NULL,
    `salutation` VARCHAR(255) NOT NULL,
    `first_name` VARCHAR(30) NOT NULL,
    `last_name` VARCHAR(30) NOT NULL,
    `username` VARCHAR(255) NOT NULL,
    `email` VARCHAR(100) NOT NULL,
    `password` VARCHAR(255) NOT NULL,
    `mobile` VARCHAR(255) NOT NULL,
    `country` VARCHAR(255) NOT NULL,
    `status` ENUM('1', '0') NOT NULL,
    `date` DATETIME(0) NOT NULL,
    `profile` VARCHAR(255) NOT NULL,

    UNIQUE INDEX `username`(`username`),
    UNIQUE INDEX `email`(`email`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `apply_certificate` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER NOT NULL,
    `certificate_id` INTEGER NOT NULL,
    `institute_id` INTEGER NOT NULL,
    `apply_date` VARCHAR(255) NOT NULL,
    `issue_date` VARCHAR(255) NULL,
    `expiry_date` VARCHAR(255) NULL,
    `cert_serial_no` VARCHAR(255) NULL,
    `cert_file` VARCHAR(255) NULL,
    `viewed_by` VARCHAR(255) NULL,
    `viewer_comment` MEDIUMTEXT NULL,
    `voucher_code` VARCHAR(255) NULL,
    `status` VARCHAR(255) NOT NULL,
    `renewal_status` INTEGER NULL,
    `expiry_status` INTEGER NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `cert_payments` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER NOT NULL,
    `certificate_id` INTEGER NOT NULL,
    `payment_id` INTEGER NOT NULL,
    `payment_date` DATE NOT NULL,
    `payment_amount` VARCHAR(255) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `certificates_institutes` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `certificate_id` INTEGER NOT NULL,
    `institute_id` INTEGER NOT NULL,
    `status` INTEGER NOT NULL DEFAULT 0,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `institutes` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER NOT NULL,
    `name` VARCHAR(255) NOT NULL,
    `scale` VARCHAR(255) NULL,
    `country` VARCHAR(255) NOT NULL,
    `status` INTEGER NOT NULL,

    UNIQUE INDEX `name`(`name`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `issued_certificates` (
    `cert_id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER NOT NULL,
    `cert_code` VARCHAR(50) NOT NULL,
    `year` VARCHAR(50) NOT NULL,

    PRIMARY KEY (`cert_id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `modules` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(255) NOT NULL,
    `status` INTEGER NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `payments` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `txnid` VARCHAR(20) NOT NULL,
    `payment_amount` DECIMAL(7, 2) NOT NULL,
    `payment_status` VARCHAR(25) NOT NULL,
    `itemid` VARCHAR(25) NOT NULL,
    `createdtime` DATETIME(0) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `user_docs` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_id` INTEGER NULL,
    `cert_name` VARCHAR(255) NULL,
    `validity_date` DATE NULL,
    `file` VARCHAR(255) NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `users` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `user_type` INTEGER NOT NULL,
    `salutation` VARCHAR(32) NULL,
    `username` VARCHAR(50) NOT NULL,
    `password` VARCHAR(255) NOT NULL,
    `full_name` VARCHAR(250) NOT NULL,
    `mobile` VARCHAR(32) NOT NULL,
    `email` VARCHAR(50) NOT NULL,
    `company` VARCHAR(255) NOT NULL,
    `country` VARCHAR(32) NOT NULL,
    `department` VARCHAR(255) NOT NULL,
    `designation` VARCHAR(255) NOT NULL,
    `telephone` VARCHAR(32) NULL,
    `address` VARCHAR(2000) NOT NULL,
    `zip` VARCHAR(32) NULL,
    `role` VARCHAR(32) NOT NULL,
    `scale` VARCHAR(32) NULL,
    `prodexp` VARCHAR(32) NULL,
    `email_code` VARCHAR(32) NULL,
    `type` INTEGER NOT NULL DEFAULT 0,
    `type_2` VARCHAR(255) NOT NULL,
    `profile` VARCHAR(200) NOT NULL DEFAULT 'images/profile/dpic.jpg',
    `date` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `status` INTEGER NOT NULL,

    UNIQUE INDEX `username`(`username`),
    UNIQUE INDEX `email`(`email`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `voucher` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `voucher_code` VARCHAR(255) NULL,
    `price` INTEGER NULL,
    `create_date` DATE NULL,
    `expire_date` DATE NULL,
    `used_by` INTEGER NULL,
    `used_date` DATE NULL,
    `status` INTEGER NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `certificates` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `name` VARCHAR(255) NOT NULL,
    `type` VARCHAR(255) NOT NULL,
    `eligibility_criteria` VARCHAR(500) NOT NULL,
    `price` VARCHAR(255) NOT NULL,
    `status` INTEGER NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `certificate_details` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `cert_id` INTEGER NOT NULL,
    `certificate_logo` VARCHAR(255) NULL,
    `created_at` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),
    `updated_at` DATETIME(0) NOT NULL DEFAULT CURRENT_TIMESTAMP(0),

    UNIQUE INDEX `cert_id`(`cert_id`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `certificate_detail_sections` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `detail_id` INTEGER NOT NULL,
    `title` VARCHAR(191) NOT NULL,
    `content` LONGTEXT NULL,
    `content_json` JSON NULL,
    `type` ENUM('INTRO', 'LEARNING_OUTCOMES', 'PREREQS', 'HANDS_ON', 'CUSTOM') NULL,
    `order_index` INTEGER NOT NULL,

    INDEX `ix_detail_order`(`detail_id`, `order_index`),
    UNIQUE INDEX `uq_detail_order`(`detail_id`, `order_index`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `event` (
    `id` CHAR(25) NOT NULL,
    `slug` VARCHAR(191) NOT NULL,
    `title` VARCHAR(191) NOT NULL,
    `subtitle` TEXT NULL,
    `summary` TEXT NULL,
    `description` LONGTEXT NULL,
    `startsAt` DATETIME(3) NULL,
    `endsAt` DATETIME(3) NULL,
    `timezone` VARCHAR(64) NULL,
    `format` ENUM('ONSITE', 'ONLINE', 'HYBRID') NULL,
    `imageUrl` VARCHAR(2048) NULL,
    `venueName` VARCHAR(191) NULL,
    `addressLine1` VARCHAR(191) NULL,
    `addressLine2` VARCHAR(191) NULL,
    `city` VARCHAR(100) NULL,
    `state` VARCHAR(100) NULL,
    `postalCode` VARCHAR(20) NULL,
    `country` VARCHAR(100) NULL,
    `mapUrl` VARCHAR(2048) NULL,
    `isPublished` BOOLEAN NOT NULL DEFAULT false,
    `capacity` INTEGER NULL,
    `registrationUrl` VARCHAR(2048) NULL,
    `contactEmail` VARCHAR(320) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `Event_slug_key`(`slug`),
    INDEX `Event_startsAt_isPublished_idx`(`startsAt`, `isPublished`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `eventmiscsection` (
    `id` CHAR(25) NOT NULL,
    `eventId` CHAR(25) NOT NULL,
    `title` VARCHAR(191) NOT NULL,
    `body` LONGTEXT NOT NULL,
    `order` INTEGER NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `EventMiscSection_eventId_idx`(`eventId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `eventticket` (
    `id` CHAR(25) NOT NULL,
    `eventId` CHAR(25) NOT NULL,
    `name` VARCHAR(191) NOT NULL,
    `price` DECIMAL(10, 2) NULL,
    `currency` VARCHAR(3) NULL,
    `includes` TEXT NULL,
    `capacity` INTEGER NULL,
    `salesUrl` VARCHAR(2048) NULL,
    `isActive` BOOLEAN NOT NULL DEFAULT true,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `EventTicket_eventId_idx`(`eventId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `certificate_details` ADD CONSTRAINT `fk_details_cert` FOREIGN KEY (`cert_id`) REFERENCES `certificates`(`id`) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `certificate_detail_sections` ADD CONSTRAINT `fk_sections_detail` FOREIGN KEY (`detail_id`) REFERENCES `certificate_details`(`id`) ON DELETE CASCADE ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `eventmiscsection` ADD CONSTRAINT `EventMiscSection_eventId_fkey` FOREIGN KEY (`eventId`) REFERENCES `event`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `eventticket` ADD CONSTRAINT `EventTicket_eventId_fkey` FOREIGN KEY (`eventId`) REFERENCES `event`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

