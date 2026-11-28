CREATE TABLE `invitations` (
	`id` text PRIMARY KEY NOT NULL,
	`organization_id` text NOT NULL,
	`laboratory_id` text NOT NULL,
	`token_hash` text NOT NULL,
	`role` text NOT NULL,
	`expires_at` text NOT NULL,
	`used_by` text,
	`created_at` text NOT NULL,
	FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`laboratory_id`) REFERENCES `laboratories`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `invitations_token_hash_unique` ON `invitations` (`token_hash`);--> statement-breakpoint
ALTER TABLE `assets` ADD `availability` text DEFAULT 'pending_review' NOT NULL;--> statement-breakpoint
ALTER TABLE `assets` ADD `availability_note` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `assets` ADD `version` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `preventive_plans` ADD `procedure` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `preventive_plans` ADD `schedule_basis` text DEFAULT 'completion' NOT NULL;--> statement-breakpoint
ALTER TABLE `preventive_plans` ADD `reading_max_age_days` integer DEFAULT 30 NOT NULL;--> statement-breakpoint
ALTER TABLE `work_orders` ADD `procedure` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `work_orders` ADD `block_reason` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `work_orders` ADD `version` integer DEFAULT 0 NOT NULL;