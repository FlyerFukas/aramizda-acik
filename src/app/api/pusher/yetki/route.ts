import { headers } from "next/headers";
import { NextResponse } from "next/server";

import { auth } from "@/lib/auth";
import { kullaniciKanali } from "@/lib/pusher/kanal";
import { kanalYetkilendir } from "@/lib/pusher/sunucu";

/**
 * Pusher ozel kanal yetkilendirmesi.
 *
 * ⚠️ BU UCUN TEK ISI: "bu soket gercekten bu kullanici mi?"
 *
 * Kanal adi istemciden geliyor. Kontrol olmadan herhangi bir giris yapmis
 * kullanici `private-kullanici-<baskasinin-kimligi>` kanalina abone olmak icin
 * imza isteyebilir ve o kisinin tum bildirimlerini dinleyebilirdi. Bu urunde
 * bildirimler hayatin en utandigi anlarina bagli — sizinti kabul edilemez.
 */
export async function POST(istek: Request) {
  const oturum = await auth.api.getSession({ headers: await headers() });
  if (!oturum?.user) {
    return new NextResponse(null, { status: 401 });
  }

  const govde = new URLSearchParams(await istek.text());
  const soketKimlik = govde.get("socket_id");
  const kanal = govde.get("channel_name");

  if (!soketKimlik || !kanal) {
    return new NextResponse(null, { status: 400 });
  }

  // Kanal, isteyen kullanicinin KENDI kanali olmak zorunda.
  if (kanal !== kullaniciKanali(oturum.user.id)) {
    return new NextResponse(null, { status: 403 });
  }

  const imza = kanalYetkilendir(soketKimlik, kanal);
  if (!imza) {
    // Pusher yapilandirilmamis — canli katman yok, kalici bildirimler calisiyor.
    return new NextResponse(null, { status: 503 });
  }

  return new NextResponse(imza, {
    status: 200,
    headers: { "content-type": "application/json" },
  });
}
