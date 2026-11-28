CREATE TABLE `plan_versions` (
	`id` text PRIMARY KEY NOT NULL,
	`plan_id` text NOT NULL,
	`version` integer NOT NULL,
	`title` text NOT NULL,
	`procedure` text DEFAULT '' NOT NULL,
	`checklist` text DEFAULT '[]' NOT NULL,
	`trigger_type` text NOT NULL,
	`interval_usage` real,
	`interval_days` integer,
	`schedule_basis` text DEFAULT 'completion' NOT NULL,
	`source` text DEFAULT '' NOT NULL,
	`change_note` text DEFAULT '' NOT NULL,
	`created_by_user_id` text,
	`created_at` text NOT NULL,
	FOREIGN KEY (`plan_id`) REFERENCES `preventive_plans`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`created_by_user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX `plan_versions_plan_version_unique` ON `plan_versions` (`plan_id`,`version`);--> statement-breakpoint
ALTER TABLE `maintenance_executions` ADD `checklist_results` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
ALTER TABLE `preventive_plans` ADD `current_version` integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE `work_orders` ADD `plan_version` integer;--> statement-breakpoint
ALTER TABLE `work_orders` ADD `checklist` text DEFAULT '[]' NOT NULL;--> statement-breakpoint
-- Los planes que ya existen pasan a ser su "versión 1", con los datos que tienen hoy.
INSERT INTO `plan_versions` (`id`,`plan_id`,`version`,`title`,`procedure`,`checklist`,`trigger_type`,`interval_usage`,`interval_days`,`schedule_basis`,`source`,`change_note`,`created_by_user_id`,`created_at`)
SELECT lower(hex(randomblob(16))),`id`,1,`title`,`procedure`,'[]',`trigger_type`,`interval_usage`,`interval_days`,`schedule_basis`,`source`,'Versión inicial (migración)',NULL,`created_at` FROM `preventive_plans`;--> statement-breakpoint
-- Las órdenes ya creadas quedan ligadas a la versión 1 de su plan.
UPDATE `work_orders` SET `plan_version`=1 WHERE `preventive_plan_id` IS NOT NULL;
