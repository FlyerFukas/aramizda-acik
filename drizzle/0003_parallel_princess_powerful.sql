CREATE TABLE "yanit_oyu" (
	"yanit_kimlik" uuid NOT NULL,
	"kullanici_kimlik" text NOT NULL,
	"yon" integer NOT NULL,
	"olusturma_tarihi" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "yanit_oyu_yanit_kimlik_kullanici_kimlik_pk" PRIMARY KEY("yanit_kimlik","kullanici_kimlik"),
	CONSTRAINT "yanit_oyu_yon" CHECK ("yanit_oyu"."yon" in (-1, 1))
);
--> statement-breakpoint
ALTER TABLE "gonderi" ADD COLUMN "olumlu_oy_sayisi" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "gonderi" ADD COLUMN "olumsuz_oy_sayisi" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "gonderi" ADD COLUMN "gizlenme_tarihi" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "yanit_oyu" ADD CONSTRAINT "yanit_oyu_yanit_kimlik_gonderi_kimlik_fk" FOREIGN KEY ("yanit_kimlik") REFERENCES "public"."gonderi"("kimlik") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "yanit_oyu" ADD CONSTRAINT "yanit_oyu_kullanici_kimlik_user_id_fk" FOREIGN KEY ("kullanici_kimlik") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "yanit_oyu_yanit" ON "yanit_oyu" USING btree ("yanit_kimlik");