CREATE TABLE `failure_records` (
	`id` text PRIMARY KEY NOT NULL,
	`organization_id` text NOT NULL,
	`laboratory_id` text NOT NULL,
	`asset_id` text NOT NULL,
	`work_order_id` text NOT NULL,
	`failure_mode` text NOT NULL,
	`cause` text NOT NULL,
	`description` text DEFAULT '' NOT NULL,
	`down_start` text,
	`down_end` text,
	`downtime_hours` real,
	`affected_tests` integer DEFAULT false NOT NULL,
	`affected_detail` text DEFAULT '' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`laboratory_id`) REFERENCES `laboratories`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`asset_id`) REFERENCES `assets`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`work_order_id`) REFERENCES `work_orders`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `failure_records_work_order_unique` ON `failure_records` (`work_order_id`);--> statement-breakpoint
CREATE INDEX `failure_records_asset_idx` ON `failure_records` (`asset_id`);--> statement-breakpoint
CREATE INDEX `failure_records_laboratory_idx` ON `failure_records` (`laboratory_id`);--> statement-breakpoint
ALTER TABLE `assets` ADD `criticality` text;--> statement-breakpoint
ALTER TABLE `assets` ADD `criticality_scores` text DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE `assets` ADD `criticality_note` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `assets` ADD `criticality_at` text;