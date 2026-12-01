CREATE TABLE `ops_document_revisions` (
	`id` text PRIMARY KEY NOT NULL,
	`company_id` text NOT NULL,
	`document_id` text NOT NULL,
	`version` integer NOT NULL,
	`actor` text NOT NULL,
	`created_at` text NOT NULL,
	`invoice` text NOT NULL,
	FOREIGN KEY (`company_id`) REFERENCES `ops_companies`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`document_id`) REFERENCES `ops_documents`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `ops_doc_rev_company_doc` ON `ops_document_revisions` (`company_id`,`document_id`);--> statement-breakpoint
CREATE TABLE `ops_documents` (
	`id` text PRIMARY KEY NOT NULL,
	`company_id` text NOT NULL,
	`name` text NOT NULL,
	`kind` text NOT NULL,
	`status` text NOT NULL,
	`original` text NOT NULL,
	`digest` text NOT NULL,
	`message` text NOT NULL,
	`invoice` text,
	`version` integer DEFAULT 1 NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`company_id`) REFERENCES `ops_companies`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `ops_doc_company` ON `ops_documents` (`company_id`);--> statement-breakpoint
CREATE TABLE `ops_passages` (
	`id` text PRIMARY KEY NOT NULL,
	`company_id` text NOT NULL,
	`document_id` text NOT NULL,
	`page` integer,
	`ordinal` integer NOT NULL,
	`excerpt` text NOT NULL,
	FOREIGN KEY (`company_id`) REFERENCES `ops_companies`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`document_id`) REFERENCES `ops_documents`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `ops_passages_company_doc` ON `ops_passages` (`company_id`,`document_id`);