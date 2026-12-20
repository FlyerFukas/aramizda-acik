CREATE TABLE "takip_bildirim_isi" (
	"kimlik" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"baslik_kimlik" uuid NOT NULL,
	"kaynak_gonderi_kimlik" uuid NOT NULL,
	"yazar_kimlik" text NOT NULL,
	"geri_alma_bitis" timestamp with time zone NOT NULL,
	"imlec" timestamp with time zone,
	"tamamlandi_mi" boolean DEFAULT false NOT NULL,
	"olusturma_tarihi" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "takip_bildirim_isi" ADD CONSTRAINT "takip_bildirim_isi_baslik_kimlik_baslik_kimlik_fk" FOREIGN KEY ("baslik_kimlik") REFERENCES "public"."baslik"("kimlik") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "takip_bildirim_isi" ADD CONSTRAINT "takip_bildirim_isi_kaynak_gonderi_kimlik_gonderi_kimlik_fk" FOREIGN KEY ("kaynak_gonderi_kimlik") REFERENCES "public"."gonderi"("kimlik") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "takip_bildirim_isi" ADD CONSTRAINT "takip_bildirim_isi_yazar_kimlik_user_id_fk" FOREIGN KEY ("yazar_kimlik") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "takip_isi_bekleyen" ON "takip_bildirim_isi" USING btree ("tamamlandi_mi","olusturma_tarihi");