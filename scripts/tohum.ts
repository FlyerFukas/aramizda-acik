/**
 * Gelistirme tohum verisi.
 *
 * Calistir:  pnpm tohum        — tum tohumu SILIP bastan kurar
 *            pnpm tohum:ekle   — YALNIZCA eksik basliklari ekler, hicbir sey silmez
 *
 * ⚠️ `pnpm tohum` YIKICI. `tohum_` basliklarinin altina GERCEK kisilerin
 * yazdigi hikaye ve yanitlar da CASCADE ile gider. Canli prova basladiktan
 * sonra (KARARLAR.md 40) yeni icerik icin YALNIZCA `tohum:ekle` kullan.
 *
 * ⚠️ URETIM KORUMASI `NODE_ENV`e bakiyor — ama canli site ile yerel AYNI
 * veritabanini kullaniyor (HANDOFF 4.2). Yani buradan yazilan her sey
 * canlida gorunuyor.
 *
 * SAHTE SOSYAL KANIT MESELESI: KARARLAR.md 9.5 ve KANCA-DONGUSU.md 7.2 sahte
 * yanit/bot/yapay hesabi YASAKLIYOR. Bu veri arayuzu ve provayi bos ekrana
 * bakmadan yapmak icin var; prova kullanicilarina ORNEK oldugu ACIKCA
 * soylenir (40.4) ve gercek yayindan once `pnpm tohum:temizle` ile silinir.
 * Tum kayitlar `tohum_` onekli.
 *
 * Uretim baslangici icin plan farkli: KANCA-DONGUSU.md 8.2 — dar kohortla
 * gercek insanlarla tohumlama.
 */
import { config } from "dotenv";
import { BAYKUS_UNIVERSITESI, type Duygu, type Konu } from "../src/lib/yapilandirma";

config({ path: ".env.local" });

const ONEK = "tohum_";

/**
 * RESMI GERI BILDIRIM BASLIGI — KARARLAR.md 14.2 (§14.3 bunu tohuma ekliyor).
 *
 * ⚠️ AYRI BIR FORM DEGIL, BIR BASLIK. Bu urun zaten insanlarin ne
 * dusundugunu yazdigi bir yer; geri bildirim icin ayri bir ekran acmak
 * urunun kendi mekanigini kullanmamak olurdu. Oneriler birer gonderi,
 * destek "ben de" ile geliyor — yani hangi oneri cok isteniyor,
 * kendiliginden gorunuyor.
 *
 * ⚠️ TOHUM ICERIGI YOK. Diger basliklarin altina uydurma hikayeler
 * yaziliyor (bos ekrani kapatmak icin); buraya YAZILMIYOR. Uydurma bir
 * "su ozellik guzel olmus" yorumu, urunun kendisi hakkinda SAHTE SOSYAL
 * KANIT uretirdi (7.2: sahte yanit bu urunun tek varligini yakar).
 * Baslik bos aciliyor; ilk soz gercek bir kullanicinin olacak.
 */
const RESMI_BASLIK = "Aramızda hakkında ne düşünüyorsunuz";

/**
 * Gercekci ama uydurma icerik. 18-32 yas, is/okul/gelecek kaygisi temalari.
 *
 * ⚠️ `konu` BURADA UYDURMA DEGIL (KARARLAR.md 32.1). Gercek basliklarda
 * geriye donuk doldurma YAPILMADI — bir basligin konusunu sonradan tahmin
 * etmek uydurma veri uretmek olurdu. Ama bu dosyadaki basliklari zaten biz
 * yaziyoruz; konularini da yazmak veri uydurmak degil, test verisini
 * eksiksiz kurmak. Konusuz tohum, `/kesfet` ciplerini bos birakirdi.
 */

/**
 * Hikaye: duz metin (duygu sirayla dagitilir) ya da `[metin, duygu]`.
 *
 * 27 Eylul eklemeleri duyguyu ACIKCA tasiyor: "Ayrildik" hikayesine sira
 * geregi "utanmis" dusmesi yanlis sinyaldi — okuyucu duygu rozetini
 * hikayeyle birlikte okuyor.
 */
type TohumHikaye = string | readonly [string, Duygu];

const BASLIKLAR: Array<{ metin: string; konu: Konu; hikayeler: TohumHikaye[] }> = [
  {
    metin: "Mülakattan elendim",
    konu: "kariyer",
    hikayeler: [
      "Üçüncü mülakattan da elendim. Bu sefer son aşamaydı, iki hafta bekledim, tek satırlık bir mail geldi.",
      "Teknik mülakatta kod yazarken elim titredi. Soruyu biliyordum, çözemedim.",
      "Altı aydır başvuruyorum. Artık reddedilme maillerini açmıyorum bile.",
      "İyi geçti sandığım mülakattan olumsuz döndü. Nerede hata yaptığımı hâlâ bilmiyorum.",
      "Referansım vardı, yine de olmadı. En çok o koydu.",
      "Mülakatta maaş beklentimi söyleyince yüz ifadeleri değişti. Sonrasını tahmin edersiniz.",
      'Dördüncü turda elendim. "Seni çok sevdik ama" cümlesinden nefret ediyorum.',
      "İlk mülakatımdı ve donup kaldım. Kendimi tanıtamadım bile.",
      "İki yıldır aynı şirkete başvuruyorum. Her seferinde biraz daha umutsuzum.",
    ],
  },
  {
    metin: "Bölümümü sevmiyorum",
    konu: "okul",
    hikayeler: [
      "Üçüncü sınıftayım ve hâlâ bu bölümde ne işim olduğunu bilmiyorum.",
      "Puanım yetti diye girdim. Şimdi her ders bana yanlış seçim yaptığımı hatırlatıyor.",
      "Herkes heyecanlı görünüyor, ben derste saat sayıyorum.",
      "Bırakmak istiyorum ama ailem dört yıl boyunca bunun için çalıştı.",
      "Not ortalamam iyi ama içim boş. Başarılı görünmek yetmiyormuş.",
      "Yatay geçiş denedim, olmadı. Şimdi iki yıl daha buradayım.",
      "Sevmediğim bir işte iyi olmak, sevdiğim bir şeyde kötü olmaktan zor geliyor.",
      "Bölüm arkadaşlarımla aramda bir duvar var gibi. Onlar gerçekten seviyor sanki.",
    ],
  },
  {
    metin: "İlk 6 ayımda istifa ettim",
    konu: "kariyer",
    hikayeler: [
      "Hayalimdeki şirketti. Üç ay sonra her sabah midem ağrıyarak uyanıyordum.",
      'İstifa ettiğimi söylediğimde babam "dayanamadın demek" dedi. O cümle hâlâ içimde.',
      "CV'mde altı aylık bir iş kötü görünür diye kalmaya çalıştım. Daha kötü oldu.",
      "Yöneticim kötü biri değildi. Ben sadece yanlış yerdeydim ve bunu kimseye anlatamadım.",
      "Herkes ilk işinde zorlanır diyorlar. Ama benimki zorlanmak değildi.",
    ],
  },
  {
    metin: "Arkadaşlarım benden hızlı ilerliyor",
    konu: "gelecek",
    hikayeler: [
      "LinkedIn'i sildim. Her açtığımda biri terfi almış oluyordu.",
      "Aynı yıl mezun olduk. O şimdi yurt dışında, ben hâlâ ev arıyorum.",
      "Kimseyi kıskanmak istemiyorum ama içimden geçen şey bu ve utanıyorum.",
      'Arkadaşımın düğününde "sen ne yapıyorsun" sorusuna verecek cevabım yoktu.',
      "Onlar hızlı gitmiyor belki, ben duruyorum. Farkı anlamak daha kötü hissettirdi.",
    ],
  },
  {
    metin: "Staj bulamıyorum",
    konu: "kariyer",
    hikayeler: [
      "Kırk yere başvurdum, iki cevap geldi, ikisi de ret.",
      "Deneyim istiyorlar, deneyim için staj gerekiyor, staj için deneyim istiyorlar.",
      "Bölümümdeki herkes buldu gibi hissediyorum. Sormaya utanıyorum.",
      "Ücretsiz staja bile alınmadım. En çok o koydu.",
    ],
  },
  {
    metin: "Yüksek lisans başvurum reddedildi",
    konu: "okul",
    hikayeler: [
      "Bir yıl hazırlandım. Tek paragraflık bir ret maili aldım.",
      "Referans mektuplarını isterken çok utanmıştım. Şimdi hocalara ne diyeceğimi bilmiyorum.",
      "Plan B'm yoktu. Şimdi ne yapacağımı bilmiyorum.",
    ],
  },
  {
    metin: "Ailem ne yaptığımı anlamıyor",
    konu: "aile",
    hikayeler: [
      'İşimi anlatmaya çalışıyorum, "yani memur musun" diye soruyorlar.',
      "Uzaktan çalıştığım için evde boş oturduğumu düşünüyorlar.",
      "Kararımı destekliyorlar ama anlamıyorlar. İkisi aynı şey değilmiş.",
    ],
  },

  /**
   * ── 27 EYLUL EKLEMELERI — iliskiler, ask, aile ve hayat ────────────────
   *
   * Furkan'in istegi: canli provadan once kariyer/okul agirligini dengele.
   * `pnpm tohum:ekle` yalnizca bunlari yaziyor; ustteki yedi baslik ve
   * altlarindaki etkilesimler yerinde kaliyor.
   *
   * "Hayat" bir konu DEGIL (32.1'deki dokuz alan hayat alanlarinin kendisi);
   * o hikayeler gelecek / sehir / arkadaslik / saglik altinda.
   *
   * Ton sinirlari: kendine zarar, istismar ve siddet YOK. Tohum icerigi
   * provada ilk izlenim; agir bir konu yanitsiz bir ornek olarak durursa
   * urunun en pahali hatasini (9.5) kendimiz uretmis oluruz.
   */
  {
    metin: "Ayrıldık ve hâlâ toparlanamadım",
    konu: "iliskiler",
    hikayeler: [
      ["Üç yıl sonra ayrıldık. Sabahları hâlâ ona yazacak bir şey arıyorum.", "yalniz"],
      ['Herkes "zamanla geçer" diyor. Dört ay oldu, geçmedi.', "yorgun"],
      ["Ayrılığı ben istedim ama pişman olan da benim. Geri dönmeye yüzüm yok.", "pismanlik"],
      [
        "Ortak arkadaşlarımızla buluşamıyorum artık. Ayrılık beni sadece ondan değil, bir gruptan da ayırdı.",
        "yalniz",
      ],
      ["Onun yeni biriyle fotoğrafını gördüm. Bütün gün hiçbir şey yapamadım.", "hayal_kirikligi"],
      ["Ailem onu çok seviyordu. Ayrıldığımızı hâlâ söyleyemedim.", "utanmis"],
      ["Onu her yerden engelledim, sonra her gün engeli kaldırıp profiline baktım.", "utanmis"],
      [
        "Birlikte gittiğimiz yerlerin önünden geçemiyorum. Şehrin yarısı yasak bölge oldu.",
        "yalniz",
      ],
    ],
  },
  {
    metin: "Karşılıksız sevdim",
    konu: "iliskiler",
    hikayeler: [
      [
        'İki yıl boyunca en yakın arkadaşıma âşıktım. Söylediğimde "seni hiç öyle görmedim" dedi.',
        "hayal_kirikligi",
      ],
      ["Mesajlarına saatlerce cevap düşünüyordum. O bir dakikada unutuyordu.", "utanmis"],
      [
        "Açılmadım, açılamadım. Şimdi nişanlanmış, ben hâlâ ne olurdu diye düşünüyorum.",
        "pismanlik",
      ],
      [
        "Karşılıksız sevmek en çok kendime kızmama sebep oldu. Neden bu kadar uzun bekledim?",
        "ofkeli",
      ],
      [
        "Herkes bir yerde birine denk geliyor gibi. Ben hep yanlış kişiye denk geliyorum.",
        "yalniz",
      ],
    ],
  },
  {
    metin: "Hiç ilişkim olmadı",
    konu: "iliskiler",
    hikayeler: [
      [
        "Yirmi dört yaşındayım ve hiç sevgilim olmadı. Arkadaşlarım konuşurken susuyorum.",
        "utanmis",
      ],
      ["Her bayram aynı soru geliyor. Artık bayramlardan kaçıyorum.", "yorgun"],
      [
        "Bir yerde bir şeyi yanlış yapıyormuşum gibi hissediyorum. Ama ne olduğunu bilmiyorum.",
        "kaygili",
      ],
      [
        "Uygulamalarda aylarca konuştum, bir kez bile buluşmaya dönmedi. Sonunda hepsini sildim.",
        "hayal_kirikligi",
      ],
      ["Yalnız olmak değil, hep yalnız kalacakmışım gibi hissetmek zor geliyor.", "yalniz"],
    ],
  },
  {
    metin: "İlişkilerim hep aynı yerde bitiyor",
    konu: "iliskiler",
    hikayeler: [
      ["Üçüncü ilişkim de altıncı ayda bitti. Sorun bende mi, artık bilmiyorum.", "kaygili"],
      [
        "Biri yakınlaşınca geri çekiliyorum. Sonra da neden yalnız kaldığımı soruyorum.",
        "pismanlik",
      ],
      ["Kıskançlığım yüzünden bitti. Farkındaydım ama durduramadım.", "utanmis"],
      ['Her seferinde "bu sefer farklı olacak" diyorum. Olmuyor.', "hayal_kirikligi"],
    ],
  },
  {
    metin: "Ailemin beklentilerini karşılayamıyorum",
    konu: "aile",
    hikayeler: [
      [
        "Babam herkese mühendis olacağımı anlatıyordu. Bölümü bıraktım, ona hâlâ söyleyemedim.",
        "utanmis",
      ],
      ['Annem "senin için neler yaptık" diyor. Haklı, o yüzden daha da ağır geliyor.', "yorgun"],
      [
        "Ailenin ilk üniversiteli çocuğuyum. Kaldığım her ders hepsinin emeğini boşa çıkarıyor gibi.",
        "kaygili",
      ],
      [
        "Kuzenimin başarılarını dinlemekten yoruldum. Telefonu açmadan önce kendimi hazırlıyorum.",
        "yorgun",
      ],
      ["Kendi hayatımı istediğimi söylediğimde bana nankör dediler.", "ofkeli"],
      ["Babam başarılarımı hiç sormuyor, sadece ne zaman biteceğini soruyor.", "hayal_kirikligi"],
      [
        "Ailemle konuşmadan önce ne diyeceğimi prova ediyorum. Her seferinde yine susuyorum.",
        "kaygili",
      ],
      ["Onların istediği hayatı yaşarsam mutsuzum, istemediklerini yaşarsam suçlu.", "yorgun"],
    ],
  },
  /**
   * ── 19 KASIM EKLEMESI — D6 (KARARLAR.md 69.1) ────────────────────────────
   * "Ailemin beklentilerini karsilayamiyorum" SUREN baskiyi anlatiyor; bu
   * baslik OLMUS BITMIS sonucu: biraktim, gidemedim, olmadi. Hikayeler
   * gecmis zamanda ki iki baslik birbirinin kopyasi gibi okunmasin.
   */
  {
    metin: "Ailemin beklentisini karşılayamadım",
    konu: "aile",
    hikayeler: [
      [
        "Tıp için üç yıl sınava girdim. Dördüncüsünde bıraktım. Annem hâlâ her bayram 'bir daha dene' diyor.",
        "hayal_kirikligi",
      ],
      [
        "Babamın dükkânını devralmamı istiyorlardı. Başka şehre taşındım. Artık telefonda işimi hiç sormuyorlar.",
        "yalniz",
      ],
      [
        "Burs kazanıp yurt dışına gidecektim, gidemedim. Babam o günden beri konuyu hiç açmadı. Susması kızmasından ağır.",
        "pismanlik",
      ],
      [
        "Düğünde herkes 'sıra sende' dedi. Otuz yaşındayım, annem bunu akrabalara hâlâ bir eksiklik gibi anlatıyor.",
        "utanmis",
      ],
      [
        "Mühendis olacaktım, olmadım. Şimdi sevdiğim bir işte az kazanıyorum. Suçluluk geçmedi ama nefes alıyorum.",
        "rahatlamis",
      ],
    ],
  },
  {
    metin: "Annemle babam ayrıldı",
    konu: "aile",
    hikayeler: [
      [
        "Yirmi bir yaşında olmam hiçbir şeyi kolaylaştırmıyor. Hâlâ bir taraf seçmem bekleniyor gibi.",
        "yorgun",
      ],
      ["Bayramda hangi eve gideceğimi hesaplamak bana düştü.", "kaygili"],
      [
        "Yıllarca onları barıştırmaya çalıştım. Başaramadığım için kendimi suçluyorum.",
        "pismanlik",
      ],
      ["Kimseye söylemedim. Arkadaşlarım hâlâ bizi mutlu bir aile sanıyor.", "utanmis"],
      ["Evin sessizliği çok garip. Kavgalar bitti ama ev de bitti sanki.", "yalniz"],
    ],
  },
  {
    metin: "Evden ayrıldım, kendimi suçlu hissediyorum",
    konu: "aile",
    hikayeler: [
      [
        "Başka şehirde okumak için evden ayrıldım. Annemin sesi her aramada biraz daha yorgun geliyor.",
        "pismanlik",
      ],
      [
        "Kendi hayatımı kurmaya çalışıyorum ama her güzel günümde evdekileri düşünüp suçlu hissediyorum.",
        "kaygili",
      ],
      [
        "Kardeşim her şeyi tek başına üstleniyor. Burada olduğum için kendimi kaçak gibi görüyorum.",
        "utanmis",
      ],
      ["Eve dönünce yabancı gibiyim, burada da yabancıyım. İki yer arasında kaldım.", "yalniz"],
    ],
  },
  {
    metin: "Kardeşimle kıyaslanıyorum",
    konu: "aile",
    hikayeler: [
      ["Ablam tıp okuyor, ben sınavı iki kez kaybettim. Sofrada konu hep ona dönüyor.", "utanmis"],
      ["Küçük kardeşim benden önce iş buldu. Tebrik ettim ama içim burkuldu.", "hayal_kirikligi"],
      ['"Bak kardeşin ne güzel yapıyor" cümlesini duymadığım bir ziyaret yok.', "ofkeli"],
      ["Kardeşimi seviyorum. Onu kıskandığım için kendimden utanıyorum.", "utanmis"],
    ],
  },
  {
    metin: "Hayatım bir yere gitmiyor gibi",
    konu: "gelecek",
    hikayeler: [
      ["Yirmi beş yaşındayım. Sabah kalkıyorum, akşam oluyor, arada hiçbir şey olmuyor.", "yorgun"],
      ["Bir planım vardı. Ne olduğunu bile hatırlamıyorum artık.", "hayal_kirikligi"],
      ["Herkes bir yöne gidiyor, ben olduğum yerde sayıyorum.", "kaygili"],
      ['Liseden beri "daha sonra" dediğim her şey hâlâ daha sonra.', "pismanlik"],
      ["Sosyal medyada herkesin hayatı ilerliyor. Benimki durdurulmuş bir video gibi.", "yalniz"],
    ],
  },
  {
    metin: "Yeni şehirde kimsem yok",
    konu: "sehir",
    hikayeler: [
      ["İş için İstanbul'a taşındım. Üç aydır hafta sonları kimseyle konuşmuyorum.", "yalniz"],
      [
        "Kalabalık bir şehirde yalnız olmak, küçük bir yerde yalnız olmaktan daha ağırmış.",
        "yalniz",
      ],
      ["Yurda yerleştiğim ilk hafta her gece ağladım. Kimseye söylemedim.", "utanmis"],
      ["Buraya gelmek için çok uğraştım. Şimdi neden geldiğimi sorguluyorum.", "hayal_kirikligi"],
      [
        "Kirayı ödeyince elimde bir şey kalmıyor. Dışarı çıkmamak için bahane bulmaktan yoruldum.",
        "yorgun",
      ],
    ],
  },
  {
    metin: "Arkadaş grubumdan koptum",
    konu: "arkadaslik",
    hikayeler: [
      ["Liseden beri beraberdik. Bir gün fark ettim ki buluşmalara artık çağrılmıyorum.", "yalniz"],
      [
        "Grup sohbetine yazdığım mesajlar cevapsız kalıyor. Sonra başka konuya geçiliyor.",
        "utanmis",
      ],
      [
        "Ben mi değiştim onlar mı, bilmiyorum. Ama artık aynı şeylere gülmüyoruz.",
        "hayal_kirikligi",
      ],
      ["Doğum günümde kimse aramadı. Kendi doğum günümü kendime kutladım.", "yalniz"],
      ["Yeni arkadaş edinmek yirmili yaşlarda bu kadar zor olmamalıydı.", "kaygili"],
    ],
  },
  {
    metin: "Sürekli yorgunum",
    konu: "saglik",
    hikayeler: [
      ["Uyuyorum ama dinlenmiyorum. Sabah kalkmak her gün biraz daha zor.", "yorgun"],
      [
        "Hem çalışıp hem okuyorum. Bir şeyi bırakmam gerekiyor ama hangisini bilmiyorum.",
        // 44.4: metin bir KARARSIZLIK anlatiyor; notr etiket eklenince tasindi.
        "kararsiz",
      ],
      [
        "Hiçbir şey yapmadığım günlerde bile yorgunum. Anlatınca tembellik sanıyorlar.",
        "hayal_kirikligi",
      ],
      [
        "Eskiden sevdiğim şeyleri yapacak enerjim kalmadı. Hafta sonları uyuyarak geçiyor.",
        "yorgun",
      ],
    ],
  },

  /**
   * ── 28 EYLUL EKLEMELERI — uc baslik ─────────────────────────────────────
   *
   * `para` konusunun HIC basligi yoktu: 18-25 icin borc ve harclik utanci en
   * sessiz konulardan. Sinav, bu yas araliginin en buyuk kirilmalarindan
   * biri. Ucuncusu iliskiler.
   */
  {
    metin: "Kredi kartı borcum var, kimseye söyleyemiyorum",
    konu: "para",
    hikayeler: [
      ["İlk maaşımla kredi kartı aldım. Şimdi asgari ödemeyi bile zor yetiştiriyorum.", "kaygili"],
      [
        "Arkadaşlarla dışarı çıkınca hesabı bölüşmek için kartı uzatıyorum. İçimden borcu sayıyorum.",
        "utanmis",
      ],
      ["Ailem gönderdikleri harçlığın yettiğini sanıyor. Yetmiyor, söyleyemiyorum.", "utanmis"],
      ["Bankadan gelen her mesajda midem kasılıyor. Açmadan siliyorum.", "kaygili"],
      ["Borcu kapatmak için ikinci bir iş aldım. Okulum aksıyor, borç yine bitmedi.", "yorgun"],
      ["Taksitle aldığım telefon hâlâ ödeniyor. Telefon çoktan eskidi.", "pismanlik"],
    ],
  },
  {
    metin: "Aldatıldım ve hâlâ kendimi suçluyorum",
    konu: "iliskiler",
    hikayeler: [
      ["İki yıl birlikteydik. Aldatıldığımı ortak bir arkadaşımızdan öğrendim.", "hayal_kirikligi"],
      ["Aldatan o ama ben kendime soruyorum: neyi eksik yaptım?", "utanmis"],
      ["Herkes biliyormuş, bir tek ben bilmiyormuşum. En çok bu koydu.", "ofkeli"],
      ["Affettim, geri döndük. Şimdi her mesajında şüpheleniyorum ve bundan yoruldum.", "yorgun"],
      ["Yeni biriyle tanışınca güvenemiyorum. Onun yaptığını herkesten bekliyorum.", "kaygili"],
    ],
  },
  {
    metin: "Sınavı kazanamadım, bir yılım gitti",
    konu: "okul",
    hikayeler: [
      ["Bir yıl dershaneye gittim, puanım geçen seneden düşük geldi.", "hayal_kirikligi"],
      ["Arkadaşlarım üniversiteye başladı. Ben hâlâ aynı odada test çözüyorum.", "yalniz"],
      ["Sonuçlar açıklandığında kimseyle konuşmadım. Telefonu kapattım.", "utanmis"],
      ['Ailem "bu sene de olmazsa ne olacak" demiyor ama yüzlerinden okuyorum.', "kaygili"],
      [
        "Tercihlerimin hiçbirine yerleşemedim. Bir yıl daha mı, vazgeçmek mi, bilmiyorum.",
        "kararsiz",
      ],
      ['Herkes "bir yıl bir şey değil" diyor. Bana her şey gibi geliyor.', "hayal_kirikligi"],
    ],
  },
];

/**
 * Tohum yanit metinleri.
 *
 * ⚠️ BUNLAR SAHTE YANIT DEGIL, TOHUM VERISIDIR — ayrim onemli.
 * KANCA-DONGUSU.md 7.2 sahte yanit/bot yanitini YASAKLIYOR: uretimde gercek
 * kullanicilarin karsisina cikan, insan sanilan yanit. Bunlar yalnizca
 * `pnpm tohum` ile GELISTIRME veritabanina yaziliyor, `tohum_` onekli
 * hesaplara ait ve `pnpm tohum:temizle` ile tamamen siliniyor.
 *
 * Ton kurali (KARARLAR.md 9.1): yanit YIKICI olamaz. "Kendi sucun", "sunu
 * yapsaydin", "bos ver" yok. Yanit normu KANCA-DONGUSU.md 5.2'de yazili:
 * "Ne soyleyecegini bilmiyorsan 'ben de yasadim' demek bile yeter."
 */
/**
 * ⚠️ ILK ONUN SIRASI DEGISMEZ. 27 Eylul'e kadar bu metinler Turkce
 * karaktersiz yaziliydi ("Ben de aynisini yasadim") ve canlida oyle
 * gorunuyordu. `tohum:ekle` veritabanindaki eski satirlari, harfleri
 * sadelestirilmis haliyle ESLESTIRIP duzeltiyor (`yanitMetinleriniDuzelt`);
 * satirin kimligi ve uzerindeki isaretler korunuyor.
 */
const YANIT_METINLERI = [
  "Ben de aynısını yaşadım. Geçmesi zaman aldı ama geçti.",
  "Bunu okurken kendi hikâyemi okuduğumu sandım.",
  "O his tanıdık. Yalnız değilsin.",
  "Ben de tam olarak burada takıldım. Anlatabilmene sevindim.",
  "Aynısı bende de oldu. O gün kimseye söyleyememiştim.",
  "Yazdığın için teşekkürler. Benimki de neredeyse aynı.",
  "Ben de o kapıdan döndüm. Hâlâ düşünüyorum bazen.",
  "Bunu yaşayan tek kişi değilsin, buradan söylüyorum.",
  "Aynı yerden geçiyorum şu an. Okumak iyi geldi.",
  "Ben de. Anlatmak bile kolay değil, biliyorum.",
  "Bunu yazmak cesaret ister. Ben aylarca kimseye söyleyemedim.",
  "Benim de içimde aynı cümle dönüp duruyordu. Tek olmadığımı görmek iyi geldi.",
  "Ben de oradan geçtim. Kimseye anlatmadım ama o hissi biliyorum.",
] as const;

/** Tohum kullanicilarinin universitesi, `KULLANICI_ADLARI` sirasiyla. */
const TOHUM_UNIVERSITELERI: readonly string[] = [
  "msgsu",
  "msgsu",
  "msgsu",
  "msgsu",
  "msgsu",
  "msgsu",
  "itu",
  "itu",
  "bogazici",
  "marmara",
  "yildiz",
  "msgsu",
  // 27 Eylul eklemeleri
  "galatasaray",
  "istanbul",
  "marmara",
  "itu",
  "medeniyet",
  "bogazici",
];

const KULLANICI_ADLARI = [
  "denizce",
  "arda_k",
  "seher",
  "mert.y",
  "ipek",
  "kaan",
  "elif_s",
  "burak",
  "zeynep",
  "ege",
  "nil",
  "tolga",
  // 27 Eylul — yeni basliklarda yazar cesitliligi. `tohum:ekle` eksik
  // olanlari ekliyor; kimlikler sira numarasindan (`tohum_k12`...).
  "cansu",
  "emre.d",
  "irem",
  "onur",
  "melis",
  "baran",
];

function gecmisTarih(dakikaOnce: number): Date {
  return new Date(Date.now() - dakikaOnce * 60 * 1000);
}

async function ana() {
  if (process.env.NODE_ENV === "production") {
    console.error("Tohum verisi uretimde calistirilamaz.");
    process.exit(1);
  }

  const { neon } = await import("@neondatabase/serverless");
  const { drizzle } = await import("drizzle-orm/neon-http");
  const { and, eq, like, ne, sql: ham } = await import("drizzle-orm");
  const sema = await import("../src/lib/db/schema/index.js");

  const baglanti = neon(process.env.DATABASE_URL!);
  const db = drizzle(baglanti, { schema: sema });

  /**
   * EKLEME KIPI (`pnpm tohum:ekle`) — hicbir sey silinmiyor.
   *
   * Tam kip her seferinde tohumu silip bastan kuruyor; `tohum_` basliklarinin
   * altindaki GERCEK hikaye ve yanitlar da CASCADE ile gidiyor. Prova
   * basladiktan sonra tek guvenli yol bu: yalnizca slug'i olmayan basliklar
   * ekleniyor, olanlara dokunulmuyor.
   */
  const EKLE = process.argv.includes("--ekle");

  console.log(`\nTohum verisi — ${EKLE ? "EKLEME kipi" : "TAM kip"}\n` + "─".repeat(56));

  // 1) Onceki tohumu temizle — betik idempotent olmali.
  //    user CASCADE: profil, gonderi, bende hepsi birlikte gidiyor.
  if (!EKLE) {
    const silinen = await db
      .delete(sema.user)
      // ⚠️ Dunyadan hesabi HARIC (KARARLAR.md 52): CASCADE gercek yanitlari da silerdi.
      .where(and(like(sema.user.id, `${ONEK}%`), ne(sema.user.id, "tohum_dunyadan")))
      .returning({
        id: sema.user.id,
      });
    await db.delete(sema.baslik).where(like(sema.baslik.slug, `${ONEK}%`));
    if (silinen.length > 0)
      console.log(`  · onceki tohum temizlendi (${silinen.length} kullanici)`);
  }

  /**
   * 2) Kullanicilar
   *
   * KATILIM TARIHI: 10-25 gun once, kisiye gore dagilmis. Eskiden hepsi
   * "90 gun once"ydi ve kisi sayfasinda "Haziran 2026'dan beri burada"
   * yaziyordu: urun Eylul'de acildi, uc aylik uye inandirici degil (Furkan,
   * 28 Eylul). Hikayeler en fazla birkac gun geriye tarihli, yani katilim
   * her zaman ilk hikayeden once kaliyor.
   */
  const katilimGunu = (i: number) => 10 + ((i * 7) % 16);
  const kullanicilar = KULLANICI_ADLARI.map((ad, i) => ({
    id: `${ONEK}k${i}`,
    name: ad,
    email: `${ONEK}${ad.replace(/[^a-z0-9]/g, "")}@ornek.gecersiz`,
    emailVerified: true,
    /**
     * ⚠️ KULLANICI ADI = GORUNEN AD (KARARLAR.md 44.2). Eskiden
     * `tohum_merty`ydi, ekranda "mert.y": gercek biri "mert.y"yi alip ayni
     * adla gorunebilirdi. Ornek hesabi ONEK'ten taniyan sey `id` (ornek.ts),
     * kullanici adi degil.
     */
    username: ad,
    displayUsername: ad,
    role: "user",
    banned: false,
    createdAt: gecmisTarih(60 * 24 * katilimGunu(i) + i * 53),
    updatedAt: gecmisTarih(60 * 24 * katilimGunu(i) + i * 53),
  }));
  // `onConflictDoNothing`: ekleme kipinde var olan tohum kullanicilari
  // yerinde kaliyor, yalnizca listeye yeni eklenenler yaziliyor.
  const yeniKullanicilar = await db
    .insert(sema.user)
    .values(kullanicilar)
    .onConflictDoNothing()
    .returning({ id: sema.user.id });
  await db
    .insert(sema.kullaniciProfil)
    .values(
      kullanicilar.map((k, i) => ({
        kullaniciKimlik: k.id,
        /**
         * ⚠️ `destekSayaci` BURAYA YAZILMIYOR — asagida GERCEK `iyi_geldi`
         * satirlari uretiliyor ve sayac onlardan hesaplaniyor.
         *
         * Eski hali `destekSayaci: i % 4` diyordu: arkasinda TEK BIR
         * `iyi_geldi` satiri olmayan uydurma bir sayi. Bu, `ilkYanitZamani`
         * hatasinin (bkz. asagidaki uzun not) tipatip aynisiydi ve ayni
         * dosyada ikinci kez yapilmisti.
         *
         * Zarari somut: `destek_sayaci` KADEMENIN TEK OLCUTU (KARARLAR.md
         * 9.2). Uydurma deger (1) `pnpm tutarlilik`i kalici olarak kirmizi
         * tutuyordu, (2) kademe acildigi gun hak edilmemis seviyeler
         * uretecekti, (3) en kotusu: kodu okuyan bir sonraki kisiye bu
         * sayacin DEKORATIF oldugunu ogretiyordu.
         */
        /**
         * UNIVERSITE — tohum kullanicilarina dagitiliyor (KARARLAR.md 32.3).
         *
         * ⚠️ BU OLMADAN OZELLIK GORUNMEZ VE TEST EDILEMEZ. "Senin
         * universitenden N kisi" cumlesi `KANIT.universiteSayimEsigi` (5)
         * esigini geciyorsa cikiyor; tohumda universite yoksa esik hicbir
         * zaman gecilmez ve gelistirici ozelligin calisip calismadigini
         * goremez — tam da bu projede defalarca yasanan "sessizce calismayan
         * ozellik" tuzagi.
         *
         * Dagilim gercekci: cogunluk tek okulda degil. `msgsu` bilerek en
         * kalabalik — esigin gecildigi en az bir durum bulunsun diye.
         *
         * ⚠️ Bu UYDURMA VERI DEGIL: bu kullanicilarin tamami zaten uydurma ve
         * yalnizca gelistirmede var. Gercek kullanicilarda universite hicbir
         * zaman tahmin edilmiyor — alan bos kaliyor.
         */
        universite: TOHUM_UNIVERSITELERI[i],
        // 46.11: Mimar Sinan'lilarin baykusu otomatik (ayarlar eylemiyle ayni kural).
        baykusRozeti: TOHUM_UNIVERSITELERI[i] === BAYKUS_UNIVERSITESI,
        sonAktif: gecmisTarih(i * 37),
      })),
    )
    .onConflictDoNothing();
  console.log(`  ✓ ${kullanicilar.length} kullanici (${yeniKullanicilar.length} yeni)`);

  // 3) Basliklar + hikayeler
  const { slugYap } = await import("../src/lib/slug.js");
  /**
   * Resmi baslik ONCE aciliyor — `resmi_mi = true` ve hikayesiz.
   * Ayrica `tohum_` onekli: `pnpm tohum:temizle` onu da topluyor.
   */
  await db
    .insert(sema.baslik)
    .values({
      metin: RESMI_BASLIK,
      slug: `${ONEK}${slugYap(RESMI_BASLIK)}`,
      acanKullaniciKimlik: kullanicilar[0]!.id,
      gonderiSayisi: 0,
      resmiMi: true,
      sonHareketTarihi: gecmisTarih(60 * 24),
      olusturmaTarihi: gecmisTarih(60 * 24 * 30),
    })
    .onConflictDoNothing();
  console.log(`  · resmi baslik: ${RESMI_BASLIK}`);

  let toplamGonderi = 0;
  let dakika = 8;

  /**
   * Ekleme kipinde var olan tohum basliklari atlaniyor (slug ile).
   *
   * ZAMAN — EKLEME KIPINDE DONUSUMLU DAGITIM. Yeni basliklarin hikayeleri
   * sirayla araya giriyor: 1. basligin 1. hikayesi, 2. basligin 1.
   * hikayesi... sonra hepsinin 2. hikayesi. Aralik `EK_ADIM` dakika.
   *
   * ⚠️ Ilk surumde her baslik kendi blogunda yaziliyordu (hikayeler 73 dk
   * arayla, basliklar 211 dk arayla) ve akisin ilk UC karti ayni basliktan
   * geliyordu ("Ayrildik..." x3). Akis ters kronolojik (22.4); zaman
   * damgasi dagitimi dogrudan akisin ne gosterecegi demek.
   */
  const varOlanSluglar = new Set(
    EKLE
      ? (
          await db
            .select({ slug: sema.baslik.slug })
            .from(sema.baslik)
            .where(like(sema.baslik.slug, `${ONEK}%`))
        ).map((s) => s.slug)
      : [],
  );
  /**
   * SIRA KONULAR ARASINDA DA DONUSUMLU: iliskiler, aile, gelecek,
   * iliskiler, aile, sehir... Kaynak dizide basliklar konuya gore gruplu
   * (okumasi kolay); dizi sirasiyla dagitilsaydi akisin ilk dort karti hep
   * iliskiler, sonraki dordu hep aile olurdu.
   */
  const eklenecekler = BASLIKLAR.filter((b) => !varOlanSluglar.has(`${ONEK}${slugYap(b.metin)}`));
  const eklenecekSayisi = eklenecekler.length;
  /**
   * ADIM EN AZ 37 DK, AMA YENI ICERIK EN AZ ~30 SAATE YAYILIYOR.
   *
   * ⚠️ 28 Eylul: uc baslik (17 hikaye) 37 dk adimla son 11 saate sigdi ve
   * akisin ILK 17 KARTI yalnizca bu uc basliktan geldi. Az baslik
   * eklendiginde adim buyuyor; yeni hikayeler onceki tohumun arasina
   * karisiyor. Cok baslik eklendiginde (12 baslik, 62 hikaye) 37 dk zaten
   * yeterince genis bir pencere veriyor.
   */
  const enUzun = Math.max(1, ...eklenecekler.map((b) => b.hikayeler.length));
  const EK_ADIM = Math.max(37, Math.round(1800 / (Math.max(1, eklenecekSayisi) * enUzun)));
  const konuGruplari = new Map<string, string[]>();
  for (const b of eklenecekler) {
    konuGruplari.set(b.konu, [...(konuGruplari.get(b.konu) ?? []), b.metin]);
  }
  const ekSiralari = new Map<string, number>();
  for (let tur = 0; ekSiralari.size < eklenecekSayisi; tur++) {
    for (const grup of konuGruplari.values()) {
      if (grup[tur]) ekSiralari.set(grup[tur]!, ekSiralari.size);
    }
  }
  let atlanan = 0;

  for (const [bi, b] of BASLIKLAR.entries()) {
    const slug = `${ONEK}${slugYap(b.metin)}`;
    if (varOlanSluglar.has(slug)) {
      atlanan++;
      dakika += 47;
      continue;
    }

    /** Hikayenin kac dakika once yazildigi — kipten bagimsiz tek kaynak. */
    const sira = ekSiralari.get(b.metin) ?? 0;
    const hikayeDakikasi = (hi: number) =>
      EKLE ? 25 + (hi * eklenecekSayisi + sira) * EK_ADIM : dakika + hi * 73;
    const enYeni = hikayeDakikasi(0);
    const enEski = hikayeDakikasi(b.hikayeler.length - 1);

    const [olusanBaslik] = await db
      .insert(sema.baslik)
      .values({
        metin: b.metin,
        konu: b.konu,
        slug,
        acanKullaniciKimlik: kullanicilar[bi % kullanicilar.length]!.id,
        gonderiSayisi: b.hikayeler.length,
        sonHareketTarihi: gecmisTarih(enYeni),
        olusturmaTarihi: gecmisTarih(EKLE ? enEski + 5 : 60 * 24 * 30),
      })
      .returning({ kimlik: sema.baslik.kimlik });

    for (const [hi, hikaye] of b.hikayeler.entries()) {
      const [metin, acikDuygu] = typeof hikaye === "string" ? [hikaye, null] : hikaye;
      const yazar = kullanicilar[(bi * 3 + hi) % kullanicilar.length]!;
      const yazilma = gecmisTarih(hikayeDakikasi(hi));

      const [olusanGonderi] = await db
        .insert(sema.gonderi)
        .values({
          baslikKimlik: olusanBaslik!.kimlik,
          yazarKimlik: yazar.id,
          anonimMi: hi % 5 !== 0, // cogu anonim — varsayilan acik
          duyguEtiketi:
            acikDuygu ??
            (["yorgun", "hayal_kirikligi", "utanmis", "yalniz", "kaygili"] as const)[hi % 5],
          tekCumle: metin.split(".")[0] + ".",
          govde: metin,
          /**
           * ⚠️ BURAYA DOGRUDAN DEGER YAZILMIYOR — asagida GERCEK yanit
           * satirlari uretiliyor ve alan onlardan hesaplaniyor.
           *
           * Eski hali `ilkYanitZamani`yi dogrudan doldurup "kuzey yildizi
           * saglikli gorunsun" diyordu. Sonuc: 30 hikaye "yanitlanmis"
           * gorunuyordu ama veritabaninda TEK BIR yanit satiri yoktu.
           * `pnpm kuzey-yildizi` %24 cevapsiz diyordu, gercek %97'ydi.
           *
           * Iki ayri zarar: (1) urunun tek onemli sayisi bize yalan soyler,
           * (2) yanit kuyrugu (7.1 Katman 2) bu hikayeleri "yanitlanmis"
           * sayip ATLAR — yani kuyruk, gercekte cevapsiz olan hikayeleri hic
           * gostermez. Tohum verisi ozelligin kendisini gorunmez kilar.
           */
          ilkYanitZamani: null,
          geriAlmaBitis: new Date(yazilma.getTime() + 10 * 60 * 1000),
          olusturmaTarihi: yazilma,
        })
        .returning({ kimlik: sema.gonderi.kimlik });

      /**
       * GERCEK YANITLAR — kuzey yildizi yalan soylemesin.
       *
       * Her 6 hikayeden biri BILEREK yanitsiz birakiliyor: yanit kuyrugu
       * (KANCA-DONGUSU.md 7.1 Katman 2) ekraninin dolu cikmasi icin. Digerleri
       * gercek bir `gonderi` satiriyla yanitlaniyor ve `ilk_yanit_zamani`
       * o satirdan hesaplaniyor — uygulamada `yanitVer` ne yapiyorsa aynisi.
       *
       * ⚠️ YANITI YAZAN HER ZAMAN BASKASI. Kendi hikayene yazdigin yanit
       * `ilk_yanit_zamani` YAZMAZ (yanit.ts Kapi 0); tohumda da yazmamali,
       * yoksa uretilen veri uygulamanin kendi kurallarini cignemis olur.
       */
      const yanitsizMi = hi % 6 === 0;
      if (!yanitsizMi) {
        const yanitlayan = kullanicilar[(bi * 5 + hi * 2 + 1) % kullanicilar.length]!;
        const gercekYanitlayan =
          yanitlayan.id === yazar.id
            ? kullanicilar[(bi * 5 + hi * 2 + 2) % kullanicilar.length]!
            : yanitlayan;
        const yanitZamani = gecmisTarih(hikayeDakikasi(hi) - 18);

        const [olusanYanit] = await db
          .insert(sema.gonderi)
          .values({
            baslikKimlik: olusanBaslik!.kimlik,
            ustGonderiKimlik: olusanGonderi!.kimlik,
            yazarKimlik: gercekYanitlayan.id,
            anonimMi: hi % 3 !== 0,
            govde: YANIT_METINLERI[(bi * 3 + hi) % YANIT_METINLERI.length]!,
            geriAlmaBitis: new Date(yanitZamani.getTime() + 10 * 60 * 1000),
            olusturmaTarihi: yanitZamani,
          })
          .returning({ kimlik: sema.gonderi.kimlik });

        await db
          .update(sema.gonderi)
          .set({ ilkYanitZamani: yanitZamani, yanitSayisi: 1 })
          .where(eq(sema.gonderi.kimlik, olusanGonderi!.kimlik));

        /**
         * GERCEK "IYI GELDI" ISARETI — `destek_sayaci` yalan soylemesin.
         *
         * Her ucuncu yanitta hikayenin SAHIBI isaret veriyor; uygulamada
         * `iyiGeldiDegistir` ne yapiyorsa aynisi (yalnizca hikaye sahibi
         * verebilir, kendi yanitina veremez).
         *
         * ⚠️ Sayac burada DEGIL, dongunun sonunda TOPLU hesaplaniyor —
         * satirlardan. Boylece tohum, uygulamanin kuralini taklit etmis
         * olmuyor; ayni kaynagi kullaniyor.
         */
        if (hi % 3 === 0) {
          await db
            .insert(sema.iyiGeldi)
            .values({
              yanitKimlik: olusanYanit!.kimlik,
              verenKullaniciKimlik: yazar.id,
              alanKullaniciKimlik: gercekYanitlayan.id,
              olusturmaTarihi: new Date(yanitZamani.getTime() + 5 * 60 * 1000),
            })
            .onConflictDoNothing();
        }
      }

      // "Ben de" isaretleri — sayac degil, dayanisma kaydi
      const bendeSayisi = (hi * 7 + bi * 3) % 9;
      if (bendeSayisi > 0) {
        const isaretleyenler = kullanicilar
          .filter((k) => k.id !== yazar.id)
          .slice(0, bendeSayisi)
          .map((k) => ({
            gonderiKimlik: olusanGonderi!.kimlik,
            kullaniciKimlik: k.id,
            olusturmaTarihi: gecmisTarih(hikayeDakikasi(hi) - 10),
          }));
        await db.insert(sema.bende).values(isaretleyenler);
        await db
          .update(sema.gonderi)
          .set({ bendeSayisi: isaretleyenler.length })
          .where(eq(sema.gonderi.kimlik, olusanGonderi!.kimlik));
      }

      toplamGonderi++;
    }
    dakika += 47;
  }

  console.log(
    `  ✓ ${BASLIKLAR.length - atlanan} baslik eklendi, ${toplamGonderi} hikaye` +
      (atlanan > 0 ? ` (${atlanan} baslik zaten vardi, dokunulmadi)` : ""),
  );

  /**
   * ESKI TOHUM YANITLARINI DUZELT — kimlik korunarak.
   *
   * 27 Eylul'e kadar yanit metinleri Turkce karaktersiz yazilmisti ve
   * canlida "Ben de aynisini yasadim" diye gorunuyordu. Satiri silip yeniden
   * yazmak uzerindeki "ben de" ve "iyi geldi" isaretlerini goturecekti;
   * bunun yerine metin YERINDE guncelleniyor. Eslesme harfleri
   * sadelestirilmis haliyle ve yalnizca `tohum_` yazarli yanitlarda.
   */
  const sade = (s: string) =>
    s.replace(
      /[çğıöşüâîûÇĞİÖŞÜÂÎÛ]/g,
      (h) => "cgiosuaiuCGIOSUAIU"["çğıöşüâîûÇĞİÖŞÜÂÎÛ".indexOf(h)]!,
    );
  let duzeltilen = 0;
  for (const dogru of YANIT_METINLERI) {
    if (sade(dogru) === dogru) continue;
    const sonuc = await db
      .update(sema.gonderi)
      .set({ govde: dogru })
      .where(
        ham`${sema.gonderi.govde} = ${sade(dogru)}
          and ${sema.gonderi.yazarKimlik} like ${`${ONEK}%`}
          and ${sema.gonderi.ustGonderiKimlik} is not null`,
      )
      .returning({ kimlik: sema.gonderi.kimlik });
    duzeltilen += sonuc.length;
  }
  if (duzeltilen > 0)
    console.log(`  ✓ ${duzeltilen} eski tohum yaniti Turkce karakterle duzeltildi`);

  const [sayim] = await db.select({ n: ham<number>`count(*)::int` }).from(sema.bende);
  console.log(`  ✓ ${sayim?.n ?? 0} "ben de" isareti`);

  /**
   * DESTEK SAYACI — satirlardan HESAPLANIYOR, yazilmiyor.
   *
   * ⚠️ Uygulamadaki `iyiGeldiDegistir` ile ayni alt sorgu. Tohumun kendi
   * formulunu uydurmasi, iki kaynagin zamanla ayrismasi demek olurdu —
   * tam da `destekSayaci: i % 4` doneminde olan seydi.
   *
   * Dogrulamasi: `pnpm tutarlilik` tohum sonrasi TEMIZ cikmali.
   */
  await db.execute(ham`
    update kullanici_profil p set destek_sayaci = (
      select count(*)::int from iyi_geldi i
      where i.alan_kullanici_kimlik = p.kullanici_kimlik)`);

  const [destek] = await db.select({ n: ham<number>`count(*)::int` }).from(sema.iyiGeldi);
  console.log(`  ✓ ${destek?.n ?? 0} "iyi geldi" isareti (destek sayaci bundan hesaplandi)`);

  console.log("─".repeat(56));
  console.log("Tohum hazir. Temizlemek icin: pnpm tohum:temizle\n");
}

void ana();
