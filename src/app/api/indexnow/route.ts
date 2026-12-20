import { indexNowBildir, tazeBaslikAdresleri } from "@/lib/indexnow";

/**
 * IndexNow: gunluk Vercel Cron ucu (KARARLAR.md 73.5, `vercel.json`).
 *
 * ⚠️ YALNIZCA CRON; `gunun-sorusu` ile ayni kapi: `CRON_SECRET` yoksa 500,
 * baslik tutmuyorsa 401.
 */
export const dynamic = "force-dynamic";

export async function GET(istek: Request) {
  const gizli = process.env.CRON_SECRET;
  if (!gizli) return Response.json({ hata: "CRON_SECRET tanimli degil" }, { status: 500 });
  if (istek.headers.get("authorization") !== `Bearer ${gizli}`) {
    return Response.json({ hata: "yetkisiz" }, { status: 401 });
  }

  const sonuc = await indexNowBildir(await tazeBaslikAdresleri());
  return Response.json(sonuc);
}
