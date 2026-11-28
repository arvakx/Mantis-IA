CREATE TABLE `assets` (
	`id` text PRIMARY KEY NOT NULL,
	`laboratory_id` text NOT NULL,
	`code` text NOT NULL,
	`name` text NOT NULL,
	`type` text NOT NULL,
	`manufacturer` text DEFAULT '' NOT NULL,
	`model` text DEFAULT '' NOT NULL,
	`serial_number` text DEFAULT '' NOT NULL,
	`location` text DEFAULT '' NOT NULL,
	`status` text DEFAULT 'active' NOT NULL,
	`data_status` text DEFAULT 'draft' NOT NULL,
	`source` text DEFAULT '' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`laboratory_id`) REFERENCES `laboratories`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `assets_laboratory_code_unique` ON `assets` (`laboratory_id`,`code`);--> statement-breakpoint
CREATE INDEX `assets_laboratory_status_idx` ON `assets` (`laboratory_id`,`status`);--> statement-breakpoint
CREATE TABLE `audit_events` (
	`id` text PRIMARY KEY NOT NULL,
	`organization_id` text NOT NULL,
	`actor_user_id` text,
	`entity_type` text NOT NULL,
	`entity_id` text NOT NULL,
	`action` text NOT NULL,
	`occurred_at` text NOT NULL,
	`payload` text,
	FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`actor_user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `audit_events_entity_idx` ON `audit_events` (`entity_type`,`entity_id`);--> statement-breakpoint
CREATE INDEX `audit_events_organization_occurred_idx` ON `audit_events` (`organization_id`,`occurred_at`);--> statement-breakpoint
CREATE TABLE `evidence` (
	`id` text PRIMARY KEY NOT NULL,
	`organization_id` text NOT NULL,
	`work_order_id` text,
	`asset_id` text,
	`object_key` text,
	`file_name` text NOT NULL,
	`media_type` text NOT NULL,
	`size_bytes` integer,
	`checksum` text,
	`uploaded_by_user_id` text,
	`created_at` text NOT NULL,
	FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`work_order_id`) REFERENCES `work_orders`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`asset_id`) REFERENCES `assets`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`uploaded_by_user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `evidence_work_order_idx` ON `evidence` (`work_order_id`);--> statement-breakpoint
CREATE INDEX `evidence_asset_idx` ON `evidence` (`asset_id`);--> statement-breakpoint
CREATE TABLE `laboratories` (
	`id` text PRIMARY KEY NOT NULL,
	`organization_id` text NOT NULL,
	`code` text NOT NULL,
	`name` text NOT NULL,
	`location` text DEFAULT '' NOT NULL,
	`timezone` text DEFAULT 'America/Bogota' NOT NULL,
	`status` text DEFAULT 'active' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `laboratories_organization_code_unique` ON `laboratories` (`organization_id`,`code`);--> statement-breakpoint
CREATE INDEX `laboratories_organization_idx` ON `laboratories` (`organization_id`);--> statement-breakpoint
CREATE TABLE `maintenance_executions` (
	`id` text PRIMARY KEY NOT NULL,
	`work_order_id` text NOT NULL,
	`performed_at` text NOT NULL,
	`meter_value` real,
	`technician_user_id` text,
	`technician_name` text NOT NULL,
	`work_summary` text NOT NULL,
	`parts_used` text DEFAULT '' NOT NULL,
	`observations` text DEFAULT '' NOT NULL,
	`source` text NOT NULL,
	`resets_plan` integer DEFAULT false NOT NULL,
	`validation_status` text DEFAULT 'pending' NOT NULL,
	`validated_by_user_id` text,
	`validated_at` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`work_order_id`) REFERENCES `work_orders`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`technician_user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`validated_by_user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX `maintenance_executions_work_order_unique` ON `maintenance_executions` (`work_order_id`);--> statement-breakpoint
CREATE INDEX `maintenance_executions_performed_idx` ON `maintenance_executions` (`performed_at`);--> statement-breakpoint
CREATE TABLE `memberships` (
	`id` text PRIMARY KEY NOT NULL,
	`organization_id` text NOT NULL,
	`user_id` text NOT NULL,
	`laboratory_id` text,
	`role` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`laboratory_id`) REFERENCES `laboratories`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `memberships_scope_unique` ON `memberships` (`organization_id`,`user_id`,`laboratory_id`);--> statement-breakpoint
CREATE INDEX `memberships_user_idx` ON `memberships` (`user_id`);--> statement-breakpoint
CREATE TABLE `meter_readings` (
	`id` text PRIMARY KEY NOT NULL,
	`meter_id` text NOT NULL,
	`value` real NOT NULL,
	`recorded_at` text NOT NULL,
	`responsible_user_id` text,
	`source` text NOT NULL,
	`note` text DEFAULT '' NOT NULL,
	`data_status` text DEFAULT 'draft' NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`meter_id`) REFERENCES `meters`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`responsible_user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `meter_readings_meter_recorded_idx` ON `meter_readings` (`meter_id`,`recorded_at`);--> statement-breakpoint
CREATE TABLE `meters` (
	`id` text PRIMARY KEY NOT NULL,
	`asset_id` text NOT NULL,
	`type` text DEFAULT 'hours' NOT NULL,
	`unit` text DEFAULT 'h' NOT NULL,
	`current_value` real DEFAULT 0 NOT NULL,
	`last_reading_at` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`asset_id`) REFERENCES `assets`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `meters_asset_type_unique` ON `meters` (`asset_id`,`type`);--> statement-breakpoint
CREATE TABLE `organizations` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`slug` text NOT NULL,
	`status` text DEFAULT 'active' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `organizations_slug_unique` ON `organizations` (`slug`);--> statement-breakpoint
CREATE TABLE `preventive_plans` (
	`id` text PRIMARY KEY NOT NULL,
	`asset_id` text NOT NULL,
	`title` text NOT NULL,
	`trigger_type` text NOT NULL,
	`interval_usage` real,
	`interval_days` integer,
	`last_completed_usage` real,
	`last_completed_at` text,
	`next_due_usage` real,
	`next_due_at` text,
	`lead_usage` real DEFAULT 0 NOT NULL,
	`lead_days` integer DEFAULT 0 NOT NULL,
	`source` text DEFAULT '' NOT NULL,
	`data_status` text DEFAULT 'draft' NOT NULL,
	`active` integer DEFAULT true NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`asset_id`) REFERENCES `assets`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `preventive_plans_asset_active_idx` ON `preventive_plans` (`asset_id`,`active`);--> statement-breakpoint
CREATE INDEX `preventive_plans_due_usage_idx` ON `preventive_plans` (`next_due_usage`);--> statement-breakpoint
CREATE INDEX `preventive_plans_due_date_idx` ON `preventive_plans` (`next_due_at`);--> statement-breakpoint
CREATE TABLE `users` (
	`id` text PRIMARY KEY NOT NULL,
	`external_identity_id` text,
	`email` text NOT NULL,
	`full_name` text NOT NULL,
	`status` text DEFAULT 'active' NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `users_external_identity_unique` ON `users` (`external_identity_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `users_email_unique` ON `users` (`email`);--> statement-breakpoint
CREATE TABLE `work_orders` (
	`id` text PRIMARY KEY NOT NULL,
	`organization_id` text NOT NULL,
	`laboratory_id` text NOT NULL,
	`asset_id` text NOT NULL,
	`preventive_plan_id` text,
	`code` text NOT NULL,
	`type` text DEFAULT 'preventive' NOT NULL,
	`status` text DEFAULT 'open' NOT NULL,
	`priority` text DEFAULT 'medium' NOT NULL,
	`task` text NOT NULL,
	`due_at` text,
	`due_meter_value` real,
	`assigned_user_id` text,
	`requested_by_user_id` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`laboratory_id`) REFERENCES `laboratories`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`asset_id`) REFERENCES `assets`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`preventive_plan_id`) REFERENCES `preventive_plans`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`assigned_user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`requested_by_user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE UNIQUE INDEX `work_orders_organization_code_unique` ON `work_orders` (`organization_id`,`code`);--> statement-breakpoint
CREATE INDEX `work_orders_laboratory_status_idx` ON `work_orders` (`laboratory_id`,`status`);--> statement-breakpoint
CREATE INDEX `work_orders_asset_idx` ON `work_orders` (`asset_id`);