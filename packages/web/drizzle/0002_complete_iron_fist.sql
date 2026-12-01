CREATE TABLE `ops_alert_reviews` (
	`company_id` text NOT NULL,
	`alert_id` text NOT NULL,
	`status` text NOT NULL,
	`updated_at` text NOT NULL,
	PRIMARY KEY(`company_id`, `alert_id`),
	FOREIGN KEY (`company_id`) REFERENCES `ops_companies`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `ops_receipts` (
	`id` text PRIMARY KEY NOT NULL,
	`company_id` text NOT NULL,
	`product_id` text NOT NULL,
	`date` text NOT NULL,
	`expected` integer NOT NULL,
	`received` integer NOT NULL,
	`injected` integer NOT NULL,
	FOREIGN KEY (`company_id`) REFERENCES `ops_companies`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`product_id`) REFERENCES `ops_products`(`id`) ON UPDATE no action ON DELETE no action
);
