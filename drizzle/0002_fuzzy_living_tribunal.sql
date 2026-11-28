CREATE TABLE `rcm_cases` (
	`id` text PRIMARY KEY NOT NULL,
	`organization_id` text NOT NULL,
	`laboratory_id` text NOT NULL,
	`asset_id` text NOT NULL,
	`code` text NOT NULL,
	`title` text NOT NULL,
	`function_statement` text NOT NULL,
	`functional_failure` text NOT NULL,
	`failure_mode` text NOT NULL,
	`failure_effect` text NOT NULL,
	`consequence_class` text NOT NULL,
	`consequence_detail` text NOT NULL,
	`proposed_task` text NOT NULL,
	`task_type` text NOT NULL,
	`task_interval` text DEFAULT '' NOT NULL,
	`acceptance_criterion` text NOT NULL,
	`source` text NOT NULL,
	`status` text DEFAULT 'draft' NOT NULL,
	`created_by_user_id` text,
	`approved_by_user_id` text,
	`approved_at` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`laboratory_id`) REFERENCES `laboratories`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`asset_id`) REFERENCES `assets`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`created_by_user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`approved_by_user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX `rcm_cases_organization_code_unique` ON `rcm_cases` (`organization_id`,`code`);--> statement-breakpoint
CREATE INDEX `rcm_cases_laboratory_status_idx` ON `rcm_cases` (`laboratory_id`,`status`);--> statement-breakpoint
CREATE INDEX `rcm_cases_asset_idx` ON `rcm_cases` (`asset_id`);