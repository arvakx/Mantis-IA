CREATE TABLE `calibration_records` (
	`id` text PRIMARY KEY NOT NULL,
	`organization_id` text NOT NULL,
	`laboratory_id` text NOT NULL,
	`asset_id` text NOT NULL,
	`work_order_id` text NOT NULL,
	`kind` text NOT NULL,
	`provider` text DEFAULT '' NOT NULL,
	`provider_accreditation` text DEFAULT '' NOT NULL,
	`certificate_number` text DEFAULT '' NOT NULL,
	`certificate_date` text,
	`points` text DEFAULT '[]' NOT NULL,
	`decision_rule` text DEFAULT '' NOT NULL,
	`result` text NOT NULL,
	`adjusted` integer DEFAULT false NOT NULL,
	`impact_assessment` text DEFAULT '' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`laboratory_id`) REFERENCES `laboratories`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`asset_id`) REFERENCES `assets`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`work_order_id`) REFERENCES `work_orders`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `calibration_records_work_order_unique` ON `calibration_records` (`work_order_id`);--> statement-breakpoint
CREATE INDEX `calibration_records_asset_idx` ON `calibration_records` (`asset_id`,`certificate_date`);--> statement-breakpoint
ALTER TABLE `assets` ADD `requires_calibration` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `preventive_plans` ADD `kind` text DEFAULT 'maintenance' NOT NULL;