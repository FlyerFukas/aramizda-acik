/**
 * IndexNow ilk toplu bildirim (KARARLAR.md 73.5): CANLI site haritasindaki
 * tum adresleri bir kez Bing/Yandex'e gonderir. Gunluk cron yalnizca taze
 * basliklari gonderiyor; bu betik kurulumda ya da buyuk bir degisiklikten
 * sonra elle calistirilir.
 *
 *   pnpm indexnow           -> once kuru kosu: kac adres gidecek
 *   pnpm indexnow --gonder  -> gercekten gonder
 *
 * ⚠️ Veritabanina DOKUNMUYOR: adresleri canli `sitemap.xml`den okuyor.
 * Anahtar dosyasi canlida yayinda degilse IndexNow 403 doner; once
 * `https://aramizdakalsin.app/<anahtar>.txt` acilmali.
 */
import { INDEXNOW_ANAHTARI } from "../src/lib/seo";

const KOK = "https://aramizdakalsin.app";

async function main() {
  const anahtarYaniti = await fetch(`${KOK}/${INDEXNOW_ANAHTARI}.txt`);
  const anahtarMetni = (await anahtarYaniti.text()).trim();
  if (!anahtarYaniti.ok || anahtarMetni !== INDEXNOW_ANAHTARI) {
    console.error(
      `Anahtar dosyasi canlida yok ya da farkli (${anahtarYaniti.status}). Once dagit.`,
    );
    process.exit(1);
  }

  const harita = await (await fetch(`${KOK}/sitemap.xml`)).text();
  const adresler = [...harita.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]!);
  console.log(`Site haritasinda ${adresler.length} adres.`);

  if (!process.argv.includes("--gonder")) {
    console.log("Kuru kosu. Gondermek icin: pnpm indexnow --gonder");
    return;
  }

  const yanit = await fetch("https://api.indexnow.org/indexnow", {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify({
      host: new URL(KOK).host,
      key: INDEXNOW_ANAHTARI,
      keyLocation: `${KOK}/${INDEXNOW_ANAHTARI}.txt`,
      urlList: adresler,
    }),
  });
  console.log(`IndexNow yaniti: ${yanit.status} ${await yanit.text()}`);
}

void main();
