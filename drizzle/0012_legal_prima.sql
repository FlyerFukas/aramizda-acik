CREATE TABLE "kisi_takip" (
	"takip_eden_kimlik" text NOT NULL,
	"takip_edilen_kimlik" text NOT NULL,
	"olusturma_tarihi" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "kisi_takip_takip_eden_kimlik_takip_edilen_kimlik_pk" PRIMARY KEY("takip_eden_kimlik","takip_edilen_kimlik"),
	CONSTRAINT "kisi_takip_kendisi_degil" CHECK ("kisi_takip"."takip_eden_kimlik" <> "kisi_takip"."takip_edilen_kimlik")
);
--> statement-breakpoint
ALTER TABLE "kisi_takip" ADD CONSTRAINT "kisi_takip_takip_eden_kimlik_user_id_fk" FOREIGN KEY ("takip_eden_kimlik") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kisi_takip" ADD CONSTRAINT "kisi_takip_takip_edilen_kimlik_user_id_fk" FOREIGN KEY ("takip_edilen_kimlik") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "kisi_takip_edilen" ON "kisi_takip" USING btree ("takip_edilen_kimlik");