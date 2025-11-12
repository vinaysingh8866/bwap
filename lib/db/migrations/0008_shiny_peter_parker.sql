CREATE TABLE IF NOT EXISTS "BAWPState" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"userId" uuid NOT NULL,
	"currentState" varchar(50) NOT NULL,
	"previousState" varchar(50),
	"history" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"metadata" jsonb,
	"createdAt" timestamp DEFAULT now() NOT NULL,
	"updatedAt" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "BAWPState_userId_unique" UNIQUE("userId")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "PolkadotTransaction" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"userId" uuid NOT NULL,
	"walletId" uuid NOT NULL,
	"chain" varchar(20) NOT NULL,
	"txHash" varchar(66),
	"extrinsicIndex" varchar(50),
	"type" varchar(50) NOT NULL,
	"status" varchar(20) NOT NULL,
	"blockNumber" varchar(20),
	"blockHash" varchar(66),
	"params" jsonb NOT NULL,
	"fee" varchar(30),
	"estimatedFee" varchar(30),
	"error" text,
	"createdAt" timestamp DEFAULT now() NOT NULL,
	"signedAt" timestamp,
	"broadcastAt" timestamp,
	"finalizedAt" timestamp,
	"updatedAt" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "PolkadotWallet" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"userId" uuid NOT NULL,
	"chain" varchar(20) NOT NULL,
	"address" varchar(48) NOT NULL,
	"name" varchar(100),
	"source" varchar(50),
	"isActive" boolean DEFAULT true NOT NULL,
	"createdAt" timestamp DEFAULT now() NOT NULL,
	"updatedAt" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "BAWPState" ADD CONSTRAINT "BAWPState_userId_User_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "PolkadotTransaction" ADD CONSTRAINT "PolkadotTransaction_userId_User_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "PolkadotTransaction" ADD CONSTRAINT "PolkadotTransaction_walletId_PolkadotWallet_id_fk" FOREIGN KEY ("walletId") REFERENCES "public"."PolkadotWallet"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "PolkadotWallet" ADD CONSTRAINT "PolkadotWallet_userId_User_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
