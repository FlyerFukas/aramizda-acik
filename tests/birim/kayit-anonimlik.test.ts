import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { EPOSTASIZ_ALAN, epostasizMi, yapayEposta } from "@/lib/auth/epostasiz";

/**
 * Kayit ve anonimlik (KARARLAR.md 35).
 *
 * Bu urunun sozu "aramizda kalsin". Kayit ekrani o sozun ilk sinandigi yer.
 */

const form = readFileSync("src/bilesenler/kimlik/KayitFormu.tsx", "utf8");
const tr = JSON.parse(readFileSync("messages/tr.json", "utf8"));

describe("gercek ad hicbir zaman sorulmaz (35.1)", () => {
  /**
   * better-auth `name` alanini zorunlu tutuyor. Iyi niyetli biri oraya bir
   * "Ad Soyad" kutusu baglarsa urunun anonimlik sozu kayit ekraninda biter.
   * `name` YALNIZCA kullanici adindan dolmali.
   */
  it("name alani kullanici adindan dolduruluyor", () => {
    expect(form).toMatch(/name:\s*alanlar\.kullaniciAdi/);
  });

  it("formda ad/soyad alani yok", () => {
    expect(form).not.toMatch(/register\("(ad|soyad|adSoyad|isim|gercekAd|name)"\)/);
    expect(form).not.toMatch(/autoComplete="(name|given-name|family-name)"/);
  });

  it("kimlik metinlerinde ad-soyad istenmiyor", () => {
    const metin = JSON.stringify(tr.Kimlik).toLowerCase();
    expect(metin).not.toMatch(/ad(ı|in)?\s*soyad|gerçek ad|full name/);
  });
});

describe("e-postasiz hesap (35)", () => {
  it("yapay adres teslim edilemez alanda", () => {
    // RFC 2606: `.invalid` hicbir zaman cozumlenmez — yabanciya e-posta
    // gitmesi yapisal olarak imkansiz.
    expect(EPOSTASIZ_ALAN.endsWith(".invalid")).toBe(true);
    expect(yapayEposta()).toMatch(/^[0-9a-f-]{36}@kullanici-adi\.invalid$/);
  });

  it("yapay adresler benzersiz ve kullanici adindan turetilmiyor", () => {
    const a = yapayEposta();
    const b = yapayEposta();
    expect(a).not.toBe(b);
  });

  it("tespit buyuk/kucuk harfe duyarsiz, gercek adresleri yakalamiyor", () => {
    expect(epostasizMi(yapayEposta().toUpperCase())).toBe(true);
    expect(epostasizMi("biri@gmail.com")).toBe(false);
    expect(epostasizMi("kullanici-adi.invalid@gmail.com")).toBe(false);
    expect(epostasizMi(null)).toBe(false);
  });

  it("e-posta gonderimi merkezde engelleniyor", () => {
    const gonder = readFileSync("src/lib/eposta/gonder.ts", "utf8");
    expect(gonder).toMatch(/if \(epostasizMi\(kime\)\) return;/);
  });

  /**
   * Bedel kayittan ONCE soylenmeli. Kisi parolasini unuttugu gun ogrenirse
   * urun ona yalan soylemis olur.
   */
  it("kurtarilamama bedeli formda yazili", () => {
    expect(tr.Kimlik.epostaIpucu).toMatch(/parola/i);
    expect(form).toMatch(/t\("epostaIpucu"\)/);
  });

  /**
   * 45.7: e-posta bir ONAY KUTUSUNUN arkasinda, varsayilan KAPALI. Kutu
   * kapaninca yazilmis adres siliniyor: gizli alanda kalan adres, kisinin
   * "e-postasiz" sandigi hesaba sessizce baglanirdi.
   */
  it("e-posta kutusu varsayilan kapali, kapaninca adres siliniyor", () => {
    expect(form).toMatch(/const \[epostaIle, setEpostaIle\] = useState\(false\)/);
    expect(form).toMatch(/if \(!acik\) setValue\("eposta", ""/);
    // Bedel kutu kapaliyken de gorunuyor: ipucu kosulun DISINDA.
    const alan = form.slice(form.indexOf('id="eposta-ile"'), form.indexOf('id="eposta-ipucu"'));
    expect(alan).toMatch(/\{epostaIle \? \(/);
    expect(alan).toMatch(/\) : null\}/);
  });
});
