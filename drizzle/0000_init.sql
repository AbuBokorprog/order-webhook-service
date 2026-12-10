CREATE TYPE "public"."order_status" AS ENUM('received', 'in_review', 'approved', 'shipped', 'cancelled');--> statement-breakpoint
CREATE TABLE "orders" (
	"order_id" varchar(128) PRIMARY KEY NOT NULL,
	"status" "order_status" NOT NULL,
	"last_occurred_at" timestamp (3) with time zone NOT NULL,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "processed_events" (
	"event_id" uuid PRIMARY KEY NOT NULL,
	"order_id" varchar(128) NOT NULL,
	"status" "order_status" NOT NULL,
	"occurred_at" timestamp (3) with time zone NOT NULL,
	"applied" boolean NOT NULL,
	"received_at" timestamp (3) with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "processed_events" ADD CONSTRAINT "processed_events_order_id_orders_order_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("order_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "processed_events_order_id_occurred_at_idx" ON "processed_events" USING btree ("order_id","occurred_at");