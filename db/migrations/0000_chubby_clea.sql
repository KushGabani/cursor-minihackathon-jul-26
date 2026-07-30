CREATE TABLE `daily_earnings` (
	`earnings_id` text PRIMARY KEY NOT NULL,
	`worker_id` text NOT NULL,
	`work_date` text NOT NULL,
	`employer_id` text NOT NULL,
	`shift_type` text NOT NULL,
	`hours_worked` real NOT NULL,
	`gross_pay_cad` real NOT NULL,
	`tips_cad` real NOT NULL,
	`deductions_cad` real NOT NULL,
	`net_pay_cad` real NOT NULL,
	`paid_same_day` integer NOT NULL,
	`pay_method` text NOT NULL,
	FOREIGN KEY (`worker_id`) REFERENCES `workers`(`worker_id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `daily_earnings_worker_idx` ON `daily_earnings` (`worker_id`);--> statement-breakpoint
CREATE INDEX `daily_earnings_worker_date_idx` ON `daily_earnings` (`worker_id`,`work_date`);--> statement-breakpoint
CREATE TABLE `earned_wage_advances` (
	`advance_id` text PRIMARY KEY NOT NULL,
	`worker_id` text NOT NULL,
	`requested_at` text NOT NULL,
	`amount_cad` real NOT NULL,
	`fee_cad` real NOT NULL,
	`status` text NOT NULL,
	`repaid_at` text,
	`repayment_source` text NOT NULL,
	`reason_code` text NOT NULL,
	FOREIGN KEY (`worker_id`) REFERENCES `workers`(`worker_id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `advances_worker_idx` ON `earned_wage_advances` (`worker_id`);--> statement-breakpoint
CREATE TABLE `recurring_obligations` (
	`obligation_id` text PRIMARY KEY NOT NULL,
	`worker_id` text NOT NULL,
	`name` text NOT NULL,
	`category` text NOT NULL,
	`amount_cad` real NOT NULL,
	`frequency` text NOT NULL,
	`due_day_of_month` integer NOT NULL,
	`autopay` integer NOT NULL,
	`essential` integer NOT NULL,
	FOREIGN KEY (`worker_id`) REFERENCES `workers`(`worker_id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `obligations_worker_idx` ON `recurring_obligations` (`worker_id`);--> statement-breakpoint
CREATE TABLE `transactions` (
	`txn_id` text PRIMARY KEY NOT NULL,
	`worker_id` text NOT NULL,
	`txn_ts` text NOT NULL,
	`direction` text NOT NULL,
	`amount_cad` real NOT NULL,
	`category` text NOT NULL,
	`merchant_type` text NOT NULL,
	`channel` text NOT NULL,
	`is_essential` integer NOT NULL,
	`running_balance_cad` real NOT NULL,
	`notes` text,
	FOREIGN KEY (`worker_id`) REFERENCES `workers`(`worker_id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `transactions_worker_idx` ON `transactions` (`worker_id`);--> statement-breakpoint
CREATE INDEX `transactions_worker_ts_idx` ON `transactions` (`worker_id`,`txn_ts`);--> statement-breakpoint
CREATE INDEX `transactions_category_idx` ON `transactions` (`category`);--> statement-breakpoint
CREATE TABLE `weekly_cashflow_summary` (
	`worker_id` text NOT NULL,
	`week_start` text NOT NULL,
	`income_cad` real NOT NULL,
	`expense_cad` real NOT NULL,
	`essential_expense_cad` real NOT NULL,
	`net_cashflow_cad` real NOT NULL,
	`advances_count` integer NOT NULL,
	`advances_amount_cad` real NOT NULL,
	`advance_fees_cad` real NOT NULL,
	`ending_balance_cad` real NOT NULL,
	`buffer_days_estimate` real,
	`negative_balance_flag` integer NOT NULL,
	PRIMARY KEY(`worker_id`, `week_start`),
	FOREIGN KEY (`worker_id`) REFERENCES `workers`(`worker_id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `weekly_worker_idx` ON `weekly_cashflow_summary` (`worker_id`);--> statement-breakpoint
CREATE TABLE `workers` (
	`worker_id` text PRIMARY KEY NOT NULL,
	`city` text NOT NULL,
	`province` text NOT NULL,
	`occupation` text NOT NULL,
	`pay_type` text NOT NULL,
	`typical_daily_net_cad` real NOT NULL,
	`income_volatility` real NOT NULL,
	`tip_share` real NOT NULL,
	`household_size` integer NOT NULL,
	`dependents` integer NOT NULL,
	`has_bank_account` integer NOT NULL,
	`uses_prepaid_card` integer NOT NULL,
	`primary_employer_id` text NOT NULL,
	`tenure_months` integer NOT NULL,
	`has_side_gig` integer NOT NULL,
	`commute_mode` text NOT NULL,
	`rent_burden_band` text NOT NULL
);
