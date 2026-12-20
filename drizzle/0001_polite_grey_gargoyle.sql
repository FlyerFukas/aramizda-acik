CREATE TYPE "public"."bildirim_turu" AS ENUM('bende', 'yanit', 'iyi_geldi', 'haftalik_kanit', 'takip_baslik', 'yildonumu');--> statement-breakpoint
CREATE TABLE "bildirim" (
	"kimlik" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"alan_kullanici_kimlik" text NOT NULL,
	"tur" "bildirim_turu" NOT NULL,
	"kaynak_gonderi_kimlik" uuid,
	"planlanan_zaman" timestamp with time zone DEFAULT now() NOT NULL,
	"teslim_zamani" timestamp with time zone,
	"okundu_mu" boolean DEFAULT false NOT NULL,
	"olusturma_tarihi" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "bildirim" ADD CONSTRAINT "bildirim_alan_kullanici_kimlik_user_id_fk" FOREIGN KEY ("alan_kullanici_kimlik") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bildirim" ADD CONSTRAINT "bildirim_kaynak_gonderi_kimlik_gonderi_kimlik_fk" FOREIGN KEY ("kaynak_gonderi_kimlik") REFERENCES "public"."gonderi"("kimlik") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "bildirim_alici_okunmamis" ON "bildirim" USING btree ("alan_kullanici_kimlik","okundu_mu");--> statement-breakpoint
CREATE INDEX "bildirim_alici_tarih" ON "bildirim" USING btree ("alan_kullanici_kimlik","olusturma_tarihi");--> statement-breakpoint
CREATE INDEX "bildirim_kuyruk" ON "bildirim" USING btree ("planlanan_zaman","teslim_zamani");