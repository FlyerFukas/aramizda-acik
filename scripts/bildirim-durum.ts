/**
 * Bildirim kuyrugunun durumu — KANCA-DONGUSU.md 6.5 kapilarinin gorunur hali.
 *
 * Calistir:  pnpm bildirim-durum
 *
 * NEDEN VAR: bildirim kapilari SESSIZ calisiyor. Bir bildirim gonderilmediyse
 * ekranda hicbir sey olmuyor — kapi mi kapatti, hata mi oldu, hic tetiklendi
 * mi, arayuzden anlasilmiyor. Bu betik `planlanan_zaman` ile `olusturma_tarihi`
 * arasindaki farki gostererek hangi kapinin calistigini soyluyor:
 *
 *   gecikme 0 dk   -> Kapi 6, dogrudan gonderildi
 *   gecikme ~10 dk -> Kapi 2, geri alma penceresi bekleniyor
 *   gecikme saatler-> Kapi 4, sessiz saate takildi
 *   satir yok      -> Kapi 0/1/5 eledi ya da tetikleyici hic calismadi
 */
import { config } from "dotenv";

config({ path: ".env.local" });

async function ana() {
  const { neon } = await import("@neondatabase/serverless");
  const sql = neon(process.env.DATABASE_URL!);

  const satirlar = await sql`
    select b.tur,
           u.username as alan,
           b.okundu_mu,
           to_char(b.olusturma_tarihi at time zone 'Europe/Istanbul', 'DD.MM HH24:MI') as olusturma,
           to_char(b.planlanan_zaman  at time zone 'Europe/Istanbul', 'DD.MM HH24:MI') as planlanan,
           to_char(b.teslim_zamani    at time zone 'Europe/Istanbul', 'DD.MM HH24:MI') as teslim,
           round(extract(epoch from (b.planlanan_zaman - b.olusturma_tarihi)) / 60.0, 1) as gecikme,
           b.planlanan_zaman > now() as bekliyor
    from bildirim b
    join "user" u on u.id = b.alan_kullanici_kimlik
    order by b.olusturma_tarihi desc
    limit 30
  `;

  console.log("\nBildirim kuyrugu\n" + "─".repeat(86));

  if (satirlar.length === 0) {
    console.log("  Hic bildirim yok.\n");
    return;
  }

  console.log(
    "tur".padEnd(16) +
      "alan".padEnd(15) +
      "olusturma".padEnd(13) +
      "planlanan".padEnd(13) +
      "teslim".padEnd(13) +
      "gecikme".padEnd(9) +
      "durum",
  );
  console.log("─".repeat(86));

  for (const s of satirlar) {
    const durum = s.bekliyor ? "kuyrukta" : s.teslim ? "teslim" : "bekleyen teslim";
    console.log(
      String(s.tur).padEnd(16) +
        String(s.alan).padEnd(15) +
        String(s.olusturma).padEnd(13) +
        String(s.planlanan).padEnd(13) +
        String(s.teslim ?? "—").padEnd(13) +
        `${s.gecikme} dk`.padEnd(9) +
        durum +
        (s.okundu_mu ? " · okundu" : ""),
    );
  }

  console.log("─".repeat(86));

  const [ozet] = await sql`
    select count(*) filter (where planlanan_zaman > now())                  as kuyrukta,
           count(*) filter (where planlanan_zaman <= now() and okundu_mu = false) as okunmamis,
           count(*)                                                          as toplam
    from bildirim
  `;
  console.log(
    `  toplam ${ozet.toplam} · kuyrukta ${ozet.kuyrukta} · okunmamis ${ozet.okunmamis}\n`,
  );

  /**
   * TAKIP FAN-OUT ISLERI (KARARLAR.md 25.4).
   *
   * ⚠️ NEDEN AYRI GOSTERILIYOR: fan-out artik paylasim isteginin icinde
   * degil, kalici bir is satirinda. "Bildirim gelmedi" sikayetinin iki ayri
   * sebebi olabilir ve teshisleri taban tabana zit:
   *
   *   is satiri VAR, bitmemis -> tahliye kosmamis (`pnpm takip-isleri`)
   *   is satiri YOK           -> tetikleyici hic calismamis, ya da hikaye
   *                              geri alinmis (CASCADE isi de siliyor)
   *
   * Bu ayrimi gostermeyen bir arac dogru teshisi imkansiz kilardi.
   */
  const isler = await sql`
    select b.metin as baslik,
           i.tamamlandi_mi,
           to_char(i.olusturma_tarihi at time zone 'Europe/Istanbul', 'DD.MM HH24:MI') as acilis,
           (select count(*)::int from baslik_takip t
             where t.baslik_kimlik = i.baslik_kimlik
               and t.kullanici_kimlik <> i.yazar_kimlik) as takipci,
           (select count(*)::int from baslik_takip t
             where t.baslik_kimlik = i.baslik_kimlik
               and t.kullanici_kimlik <> i.yazar_kimlik
               and i.imlec is not null
               and t.olusturma_tarihi <= i.imlec) as islenen
    from takip_bildirim_isi i
    join baslik b on b.kimlik = i.baslik_kimlik
    order by i.olusturma_tarihi desc
    limit 15
  `;

  console.log("Takip fan-out isleri\n" + "─".repeat(86));

  if (isler.length === 0) {
    console.log("  Is kaydi yok.\n");
    return;
  }

  console.log("baslik".padEnd(34) + "acilis".padEnd(13) + "ilerleme".padEnd(12) + "durum");
  console.log("─".repeat(86));

  for (const i of isler) {
    console.log(
      String(i.baslik).slice(0, 32).padEnd(34) +
        String(i.acilis).padEnd(13) +
        `${i.islenen}/${i.takipci}`.padEnd(12) +
        (i.tamamlandi_mi ? "tamamlandi" : "BEKLIYOR — pnpm takip-isleri"),
    );
  }

  console.log("─".repeat(86) + "\n");
}

void ana();
