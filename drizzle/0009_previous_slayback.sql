CREATE TABLE "geri_bildirim" (
	"kimlik" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"yazar_kimlik" text,
	"govde" text NOT NULL,
	"okundu_mu" boolean DEFAULT false NOT NULL,
	"olusturma_tarihi" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "baslik" ADD COLUMN "resmi_mi" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "geri_bildirim" ADD CONSTRAINT "geri_bildirim_yazar_kimlik_user_id_fk" FOREIGN KEY ("yazar_kimlik") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "geri_bildirim_okunmamis" ON "geri_bildirim" USING btree ("okundu_mu","olusturma_tarihi");