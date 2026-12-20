CREATE TABLE "bende_olmadi" (
	"gonderi_kimlik" uuid NOT NULL,
	"kullanici_kimlik" text NOT NULL,
	"olusturma_tarihi" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "bende_olmadi_gonderi_kimlik_kullanici_kimlik_pk" PRIMARY KEY("gonderi_kimlik","kullanici_kimlik")
);
--> statement-breakpoint
ALTER TABLE "gonderi" ADD COLUMN "bende_olmadi_sayisi" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "bende_olmadi" ADD CONSTRAINT "bende_olmadi_gonderi_kimlik_gonderi_kimlik_fk" FOREIGN KEY ("gonderi_kimlik") REFERENCES "public"."gonderi"("kimlik") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bende_olmadi" ADD CONSTRAINT "bende_olmadi_kullanici_kimlik_user_id_fk" FOREIGN KEY ("kullanici_kimlik") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "bende_olmadi_kullanici" ON "bende_olmadi" USING btree ("kullanici_kimlik");