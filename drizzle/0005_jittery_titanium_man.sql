CREATE TABLE "rate_limit_buckets" (
	"bucket_key" varchar(64) NOT NULL,
	"operation" varchar(80) NOT NULL,
	"window_start" timestamp with time zone NOT NULL,
	"hits" integer DEFAULT 1 NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "rate_limit_buckets_bucket_key_operation_window_start_pk" PRIMARY KEY("bucket_key","operation","window_start"),
	CONSTRAINT "rate_limit_buckets_hits_check" CHECK ("rate_limit_buckets"."hits" > 0)
);
--> statement-breakpoint
CREATE INDEX "rate_limit_buckets_expires_idx" ON "rate_limit_buckets" USING btree ("expires_at");