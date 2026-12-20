import { Resend } from "resend";

import { epostasizMi } from "@/lib/auth/epostasiz";

/**
 * E-posta gonderimi (Resend).
 *
 * TON NOTU — KARARLAR.md 9.1 ve KANCA-DONGUSU.md §11 (Sutherland):
 * Bu urunun e-postalari klinik dil kullanmaz. "Hesabinizi dogrulayin" degil,
 * insan gibi konusur. Kullanici kirilgan bir anda geldi; sistem dili onu
 * bir vaka numarasina cevirmemeli.
 */

const gonderen = process.env.EPOSTA_GONDEREN ?? "Aramızda Kalsın <onboarding@resend.dev>";

/**
 * YANIT ADRESI (KARARLAR.md 58). Kullanici dogrulama ya da sifirlama
 * postasina "yanitla" derse yazdigi buraya gider. Alan adinin gelen postasi
 * Cloudflare E-posta Yonlendirme ile Furkan'in Gmail'ine akiyor; bu adres
 * orada bir yonlendirme kurali olarak tanimli olmali. Tanimli degilse
 * baslik eklenmiyor (yanit, gonderen adrese gider).
 */
const yanitAdresi = process.env.EPOSTA_YANIT_ADRESI?.trim() || null;

let istemci: Resend | null = null;

function resendIstemcisi(): Resend {
  if (!process.env.RESEND_API_KEY) {
    throw new Error("RESEND_API_KEY tanimli degil — .env.local dosyasini kontrol et.");
  }
  istemci ??= new Resend(process.env.RESEND_API_KEY);
  return istemci;
}

type EpostaGirdisi = {
  kime: string;
  konu: string;
  govde: string;
  duzMetin?: string;
};

export async function epostaGonder({ kime, konu, govde, duzMetin }: EpostaGirdisi) {
  /**
   * ⚠️ E-POSTASIZ HESAPLARA ASLA GONDERME (KARARLAR.md 35).
   *
   * Yapay adres `.invalid` alaninda — Resend gonderemez ve hata doner.
   * Koruma BURADA, cagiran yerlerde degil: dogrulama ve parola sifirlama
   * bugun iki cagiran, yarin ucuncusu eklendiginde de otomatik olarak
   * kapsanmis olur. Sessizce donmek dogru: gidecek bir kutu yok.
   */
  if (epostasizMi(kime)) return;

  const { data, error } = await resendIstemcisi().emails.send({
    from: gonderen,
    to: kime,
    subject: konu,
    html: govde,
    ...(duzMetin ? { text: duzMetin } : {}),
    ...(yanitAdresi ? { replyTo: yanitAdresi } : {}),
  });

  if (error) {
    /**
     * KVKK: saglayicinin hata metni ALICI ADRESINI icerebiliyor.
     *
     * Resend'in "You can only send testing emails to your own email address
     * (...)" mesaji tam olarak bunu yapiyor ve dogrudan gecirilirse sunucu
     * log'una kisisel veri dusuyor. Uretimde yalnizca hata adini tasiyoruz;
     * gelistirmede tam metin gerekli, orada birakiyoruz.
     */
    const ayrinti =
      process.env.NODE_ENV === "production" ? error.name : `${error.name}: ${error.message}`;
    throw new Error(`E-posta gonderilemedi (${ayrinti})`);
  }

  return data;
}

/** Basit, tek sutunlu sablon. Gorsel yok — spam filtreleri ve okunabilirlik icin. */
function sarmala(baslik: string, icerik: string, dugmeMetni: string, dugmeUrl: string) {
  return `<!doctype html>
<html lang="tr">
  <body style="margin:0;padding:24px;background:#fafaf9;font-family:system-ui,-apple-system,'Segoe UI',sans-serif;color:#1c1917;">
    <div style="max-width:480px;margin:0 auto;background:#ffffff;border-radius:12px;padding:32px;">
      <h1 style="margin:0 0 16px;font-size:20px;font-weight:600;">${baslik}</h1>
      <div style="font-size:15px;line-height:1.6;color:#44403c;">${icerik}</div>
      <a href="${dugmeUrl}"
         style="display:inline-block;margin-top:24px;padding:12px 20px;background:#1c1917;color:#ffffff;
                text-decoration:none;border-radius:8px;font-size:15px;font-weight:500;">${dugmeMetni}</a>
      <p style="margin-top:24px;font-size:13px;line-height:1.5;color:#78716c;">
        Bağlantı çalışmazsa bu adresi tarayıcına yapıştır:<br />
        <span style="word-break:break-all;">${dugmeUrl}</span>
      </p>
    </div>
  </body>
</html>`;
}

export function dogrulamaEpostasi(url: string) {
  return {
    konu: "Hesabını doğrula",
    govde: sarmala(
      "Neredeyse hazırsın",
      `<p style="margin:0;">Aşağıdaki düğmeye basınca hesabın açılıyor.</p>
       <p style="margin:12px 0 0;">Burada istediğin kadar sessiz kalabilirsin — sadece okumak da geçerli bir kullanım.</p>`,
      "Hesabı doğrula",
      url,
    ),
    duzMetin: `Neredeyse hazırsın. Hesabını doğrulamak için: ${url}`,
  };
}

export function parolaSifirlamaEpostasi(url: string) {
  return {
    konu: "Parolanı sıfırla",
    govde: sarmala(
      "Yeni parola belirle",
      `<p style="margin:0;">Parola sıfırlama isteği aldık. Bu bağlantı 1 saat geçerli.</p>
       <p style="margin:12px 0 0;">Bu isteği sen yapmadıysan bu e-postayı yok sayabilirsin, hesabında bir şey değişmez.</p>`,
      "Yeni parola belirle",
      url,
    ),
    duzMetin: `Parolanı sıfırlamak için: ${url} (1 saat geçerli)`,
  };
}
