"use client";

import { adminClient, usernameClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

/**
 * Tarayici tarafi auth istemcisi.
 *
 * Sunucudaki eklenti listesiyle AYNI olmali — biri eksikse o eklentinin
 * metotlari istemcide tanimsiz gelir ve hata calisma zamaninda cikar.
 *
 * `captcha` eklentisinin istemci karsiligi yok: Turnstile jetonu forma widget
 * tarafindan konuyor, istek basligiyla gonderiliyor.
 */
/**
 * `baseURL` BILEREK VERILMIYOR.
 *
 * Verilirse istekler o adrese gider ve adres her ortamda elle dogru tutulmak
 * zorunda kalir. 12 Eylul'de tam bu yuzden kirildi: `NEXT_PUBLIC_APP_URL`
 * `localhost:3000` diyordu ama dev sunucusu 3300'de calisiyordu — kayit istegi
 * ERR_CONNECTION_REFUSED aldi ve form sessizce hicbir sey yapmadi.
 *
 * Bos birakilinca better-auth sayfanin kendi origin'ini kullaniyor: yerelde
 * hangi port olursa olsun, uretimde hangi alan adi olursa olsun dogru.
 */
export const authIstemcisi = createAuthClient({
  plugins: [usernameClient(), adminClient()],
});

export const { signIn, signUp, signOut, useSession } = authIstemcisi;
