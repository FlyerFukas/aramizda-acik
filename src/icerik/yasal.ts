/**
 * Yasal metinler — A5.
 *
 * ⚠️ BU METINLER SABLON DEGIL. Her madde kodun GERCEKTE ne yaptigini
 * anlatiyor; kontrol edilebilir olmasi icin kaynak dosya adlari yaziliyor.
 * Sablon yasal metin, uygulanmayan bir sey vaat ettigi anda yaniltici
 * beyandir — ve bu urunde islenen veri, insanlarin en kirilgan anlari.
 *
 * ⚠️ `[[DOLDURULACAK: ...]]` isaretleri Furkan'in vermesi gereken ve
 * UYDURULAMAYACAK bilgiler (unvan, adres, iletisim). Yayin oncesi
 * doldurulmali; `YAPILACAKLAR-FURKAN.md`ye yazildi.
 *
 * ⚠️ TURKCE metin ESAS. Ingilizce nezaket cevirisi; hedef kitle ve
 * uygulanacak hukuk (KVKK) Turkiye.
 */

export type YasalBolum = {
  baslik: string;
  /** Duz paragraflar. */
  paragraflar?: string[];
  /** Madde listesi. */
  maddeler?: string[];
  /** Vurgulu kutu — okunmasi ZORUNLU olan seyler. */
  vurgu?: string;
};

export type YasalBelge = {
  baslik: string;
  ozet: string;
  guncelleme: string;
  bolumler: YasalBolum[];
};

export const YASAL_SLUGLAR = ["aydinlatma", "gizlilik", "kosullar", "cerez"] as const;
export type YasalSlug = (typeof YASAL_SLUGLAR)[number];

const GUNCELLEME_TR = "18 Eylül 2026";
const GUNCELLEME_EN = "18 September 2026";
const SORUMLU = "[[DOLDURULACAK: veri sorumlusunun unvanı ve adresi]]";
/**
 * KVKK m.11 basvuru adresi (KARARLAR.md 60). Cloudflare E-posta Yonlendirme
 * ile projenin ayri posta kutusuna gidiyor; Furkan'in is adresi BURADA YOK.
 */
const ILETISIM = "merhaba@aramizdakalsin.app";

/* ─────────────────────────── TÜRKÇE ─────────────────────────── */

const tr: Record<YasalSlug, YasalBelge> = {
  aydinlatma: {
    baslik: "Aydınlatma metni",
    ozet:
      "6698 sayılı Kişisel Verilerin Korunması Kanunu'nun 10. maddesi uyarınca, " +
      "hangi verini neden işlediğimizi ve nereye gittiğini anlatıyor.",
    guncelleme: "19 Kasım 2026",
    bolumler: [
      {
        baslik: "Veri sorumlusu",
        paragraflar: [`Aramızda Kalsın'ı işleten veri sorumlusu: ${SORUMLU}`],
      },
      {
        baslik: "İşlediğimiz veriler",
        paragraflar: ["Hesabın var olduğu sürece şunlar veritabanımızda duruyor:"],
        maddeler: [
          "E-posta adresin — hesabı açmak, doğrulamak ve parola sıfırlamak için.",
          "Kullanıcı adın ve görünen adın.",
          "Parolanın kriptografik özeti. Parolanın kendisi hiçbir yerde saklanmıyor.",
          "Oturum kaydı: IP adresin ve tarayıcı bilgin (user agent). Oturumu güvenli tutmak için; oturum sona erdiğinde kayıt siliniyor.",
          "Yazdığın her şey: hikâyeler, yanıtlar ve bunların hangi başlıkta olduğu.",
          'Etkileşimlerin: "ben de", "tanıdık gelmedi", yanıt oyların, "iyi geldi" işaretlerin.',
          "Tercihlerin: saat dilimi, bildirim tercihi, anonimlik varsayılanı.",
          "Bildirdiğin içerikler ve bildirme sebebin.",
        ],
      },
      {
        baslik: "Anonim yazmak ne demek — ve ne demek değil",
        vurgu:
          "Anonim paylaştığında adın DİĞER KULLANICILARA görünmez. Ama kim olduğun " +
          "veritabanında kayıtlıdır ve bir moderatör, bildirilen bir içeriği incelerken " +
          "gerçek kullanıcı adını görür.",
        paragraflar: [
          "Bunu saklamıyoruz çünkü yalnızca böyle çalışan bir moderasyon mümkün: " +
            "kimin yazdığı hiç bilinmeseydi, taciz eden bir hesabı durdurmanın yolu olmazdı.",
          "Anonimlik bu üründe bir GÖRÜNTÜLEME kararıdır, veri silme kararı değil. " +
            "Görünürlüğün asla kendiliğinden değişmez — yalnızca sen değiştirirsin.",
        ],
      },
      {
        baslik: "Neden işliyoruz",
        maddeler: [
          "Hesabını açmak, doğrulamak ve oturumunu sürdürmek.",
          "Yazdıklarını yayımlamak ve sana ulaşan yanıtları bildirmek.",
          "Kötüye kullanımı önlemek: hız sınırları, bot kontrolü (captcha), şikâyet ve moderasyon.",
          "Yasal yükümlülüklerimizi yerine getirmek.",
        ],
      },
      {
        baslik: "Hukuki sebep",
        paragraflar: [
          "Hesap ve içerik verileri, aramızdaki kullanım sözleşmesinin kurulması ve " +
            "ifası için gerekli olduğundan KVKK m.5/2-c uyarınca işleniyor.",
          "Kötüye kullanımı önlemeye dönük veriler (IP, oturum kaydı, hız sınırı sayaçları) " +
            "m.5/2-f'deki meşru menfaat kapsamında işleniyor.",
          "Reklam, profilleme veya üçüncü taraflara veri satışı YAPMIYORUZ; bu nedenle " +
            "bunlar için açık rızan istenmiyor.",
        ],
      },
      {
        baslik: "Kimlere aktarılıyor",
        paragraflar: [
          "Verini satmıyoruz. Yalnızca uygulamanın çalışması için gereken hizmet " +
            "sağlayıcılarda işleniyor:",
        ],
        maddeler: [
          "Neon (veritabanı) — Frankfurt, Almanya (AB).",
          "Vercel (barındırma, sunucu tarafı çalıştırma ve sayfa hızı ölçümü).",
          "Resend — yalnızca doğrulama ve parola sıfırlama e-postaları; e-posta adresin.",
          "Upstash Redis — hız sınırı sayaçları; yalnızca kullanıcı kimliğin ve sayaç.",
          "Cloudflare Turnstile — bot kontrolü; içeriğine erişmiyor.",
          "Pusher — canlı bildirim; yalnızca bildirim türü ve kimliği taşınıyor, içerik taşınmıyor.",
        ],
        vurgu:
          "Bu sağlayıcıların bir kısmı Türkiye dışında bulunuyor; bu bir yurt dışına " +
          "aktarımdır (KVKK m.9). Veritabanı Avrupa Birliği içinde (Frankfurt) tutuluyor.",
      },
      {
        baslik: "Ne kadar saklıyoruz",
        maddeler: [
          "Hesap ve içerik verileri: hesabını silene kadar.",
          "Oturum kayıtları (IP, tarayıcı): oturum süresi dolduğunda silinir.",
          "Hız sınırı sayaçları: dakikalar/saatler içinde kendiliğinden düşer.",
          "Moderasyon işlem kaydı: hesabın silinse bile kalır — ancak içinde kişisel " +
            "verin yer almaz, yalnızca işlem ve hedef bilgisi bulunur.",
        ],
      },
      {
        baslik: "Haklarının tamamı (KVKK m.11)",
        paragraflar: [
          "Kişisel verilerinin işlenip işlenmediğini öğrenme; işlenmişse bilgi talep etme; " +
            "işlenme amacını ve amaca uygun kullanılıp kullanılmadığını öğrenme; yurt içinde " +
            "veya yurt dışında aktarıldığı üçüncü kişileri bilme; eksik veya yanlış işlenmişse " +
            "düzeltilmesini isteme; silinmesini veya yok edilmesini isteme; bu işlemlerin " +
            "aktarıldığı üçüncü kişilere bildirilmesini isteme; münhasıran otomatik sistemlerle " +
            "analiz edilmesi suretiyle aleyhine bir sonuç çıkmasına itiraz etme; kanuna aykırı " +
            "işleme nedeniyle zarara uğraman hâlinde zararın giderilmesini talep etme.",
        ],
        vurgu:
          'Silme hakkını beklemeden kullanabilirsin: Ayarlar sayfasındaki "Hesabımı sil" ' +
          "hesabını ve yazdığın her şeyi kalıcı olarak siler. Diğer talepler için: " +
          ILETISIM,
      },
      {
        baslik: "Otomatik karar",
        paragraflar: [
          "Bildirilen bir içerik, birbirinden farklı yeterli sayıda kullanıcı tarafından " +
            "bildirildiğinde otomatik olarak geçici şekilde gizlenir ve moderatör incelemesine " +
            "düşer. Bu bir silme değildir; moderatör geri alabilir ve sana bildirim gider.",
          "Bunun dışında hakkında otomatik bir karar verilmiyor: puanlama, profilleme veya " +
            "otomatik hesap kapatma yok.",
        ],
      },
    ],
  },

  gizlilik: {
    baslik: "Gizlilik",
    ozet: "Kısa hâli: verini satmıyoruz, seni takip etmiyoruz, reklam göstermiyoruz.",
    guncelleme: "19 Kasım 2026",
    bolumler: [
      {
        baslik: "Yapmadıklarımız",
        maddeler: [
          "Veri satmıyoruz, kiralamıyoruz, reklam ağlarıyla paylaşmıyoruz.",
          "Reklam göstermiyoruz.",
          "Seni tanıyan ya da sayfalar arasında izleyen analitik kodu kullanmıyoruz. Yalnızca sayfaların ne kadar hızlı açıldığını ölçüyoruz (aşağıda).",
          "Seni sitede veya siteler arasında izleyen çerez koymuyoruz.",
          "Profilleme yapmıyoruz.",
        ],
      },
      {
        baslik: "Ölçtüklerimiz",
        paragraflar: [
          "İzlediğimiz iki şey var. Birincisi ürünün işe yarayıp yaramadığı: bir hikâyenin yanıt alıp " +
            "almadığı ve ilk yanıta kadar geçen süre. Bu ölçüm içeriğin kendisinden değil, " +
            "zaman damgalarından çıkıyor.",
          "İkincisi sayfaların ne kadar hızlı açıldığı. Bunu Vercel Speed Insights ölçüyor: " +
            "çerez koymuyor, seni tanımlamıyor, sayfalar arasında izlemiyor. Giden bilgi sayfanın " +
            "türü (ör. başlık sayfası), yüklenme süreleri, bağlantı hızı, tarayıcı ve cihaz türü. " +
            "Sayfanın gerçek adresi gönderilmiyor; böylece kullanıcı adı ya da şifre sıfırlama " +
            "bağlantısı gibi bilgiler ölçüme hiç girmiyor.",
          "Günlük aktif kullanıcı, oturum süresi gibi bağımlılık ölçen hiçbir hedefimiz yok. " +
            "Gelip rahatlayıp gitmen bizim için başarıdır.",
        ],
      },
      {
        baslik: "Anonimlik",
        vurgu:
          "Anonim yazmak adını diğer kullanıcılardan gizler, bizden gizlemez. " +
          "Moderatör, bildirilen içeriği incelerken gerçek kullanıcı adını görür.",
        paragraflar: ["Ayrıntı ve gerekçe için aydınlatma metnine bak."],
      },
      {
        baslik: "İçeriğin kime görünür",
        paragraflar: [
          "Yazdıkların giriş yapmamış ziyaretçiler dâhil herkese açıktır; arama motorları " +
            "tarafından da görülebilir. Anonim paylaştığında görünen tek şey içeriktir, " +
            "adın değil.",
          "Bunu değiştiremeyeceğin için önemli: yazmadan önce, yazdığının herkese açık " +
            "olduğunu bilerek yaz.",
        ],
      },
      {
        baslik: "Silme",
        paragraflar: [
          "Ayarlar → Hesabımı sil. Hesabın ve yazdığın her şey kalıcı olarak silinir: " +
            "hikâyelerin, yanıtların, işaretlerin, bildirimlerin.",
          '"Hesabı sil ama içeriği bırak" seçeneği bilerek yok. Bu üründe yazdıkların ' +
            'hayatının en kırılgan anları; "sildim" deyip içeriğin kalması silme sayılmaz.',
        ],
      },
      {
        baslik: "Veri sızıntısı",
        paragraflar: [
          "Kişisel verilerin hukuka aykırı şekilde başkaları tarafından elde edildiğini " +
            "tespit edersek, Kişisel Verileri Koruma Kurulu'na ve sana en kısa sürede " +
            "bildiririz (KVKK m.12/5).",
        ],
      },
    ],
  },

  kosullar: {
    baslik: "Kullanım şartları",
    ozet: "Burada ne yapılabilir, ne yapılamaz ve kural çiğnenince ne olur.",
    // 69.6: dalga gecme kurali eklendi; yalniz bu belge degisti.
    guncelleme: "19 Kasım 2026",
    bolumler: [
      {
        baslik: "Kimler kullanabilir",
        paragraflar: [
          "18 yaşından büyük olman gerekiyor. Burada paylaşılan içerik yetişkin " +
            "deneyimlerine dair ve moderasyon buna göre kurulu.",
          "Hesap başına bir kişi. Başkası adına hesap açamazsın.",
        ],
      },
      {
        baslik: "Buranın amacı",
        paragraflar: [
          "Aramızda Kalsın, başarısızlıklarını ve hayal kırıklıklarını yazıp aynısını yaşayan " +
            "insanları görebilmen için var. Olumsuz duygu yazmak burada kural ihlali " +
            "değil, ürünün kendisidir.",
          "Bu yüzden şikâyet edilen şey içeriğin olumsuz olması değil, yıkıcı bir yanıttır.",
          "Kendine gülmek serbest: başına geleni mizahla anlatabilirsin, bu da bir anlatma " +
            "biçimi. Yasak olan başkasıyla dalga geçmek.",
        ],
      },
      {
        baslik: "Yasak olanlar",
        maddeler: [
          "Hakaret, aşağılama, birinin acısıyla alay etme.",
          '"Kendi suçun" tarzı yıkıcı yanıtlar. Örneğin "benim hatam değildi" diyen birine ' +
            '"ama sen de..." diye başlayan bir yanıt.',
          "Başkasıyla, yazısıyla ya da yazış biçimiyle dalga geçmek.",
          "Başkasının kimliğini ifşa etme; anonim yazan birinin kim olduğunu tahmin etmeye veya duyurmaya çalışma.",
          "Taciz, tehdit, nefret söylemi.",
          "Spam, reklam, ürün tanıtımı.",
          "Başkası adına ya da onun deneyimini kendininmiş gibi yazma.",
          "Bilerek yanlış bilgi yayma.",
        ],
      },
      {
        baslik: "Moderasyon ve otomatik gizleme",
        paragraflar: [
          "Bir içerik, birbirinden farklı yeterli sayıda kullanıcı tarafından bildirilirse " +
            "otomatik olarak geçici şekilde gizlenir ve moderatör kuyruğuna düşer. Eşik " +
            "hikâyeler için yanıtlardan yüksektir: burada asıl korunması gereken, birinin " +
            "en kırılgan anını anlattığı hikâyedir.",
          "Gizleme silme değildir. Moderatör geri alabilir; her işlem kayıt altına alınır.",
          "İçeriğin gizlenirse sana bildirim gider — sessizce kaybolmaz.",
        ],
      },
      {
        baslik: "Hesabın kapatılması",
        paragraflar: [
          "Kuralları sürekli ve kasıtlı çiğneyen hesaplar kapatılabilir. Bu bir son " +
            "adımdır; öncesinde içerik düzeyinde müdahale denenir.",
          "Hesabını istediğin an kendin silebilirsin: Ayarlar → Hesabımı sil.",
        ],
      },
      {
        baslik: "İçeriğin kime ait",
        paragraflar: [
          "Yazdıkların senin. Onları yayımlamak, göstermek ve ürün içinde iletmek için " +
            "gereken kadarıyla kullanma hakkını bize vermiş oluyorsun. Hesabını " +
            "sildiğinde bu hak da sona erer ve içerik silinir.",
        ],
      },
      {
        baslik: "Garanti ve sorumluluk",
        paragraflar: [
          "Aramızda Kalsın bir destek grubu, terapi ya da tıbbi/psikolojik hizmet değildir. " +
            "Burada yazılanlar kullanıcıların kendi görüşleridir.",
          "Acil bir durumdaysan ya da kendine zarar vermeyi düşünüyorsan lütfen bir " +
            "uzmana veya acil yardım hattına başvur.",
        ],
        vurgu:
          "Türkiye'de ücretsiz psikolojik destek: Sağlık Bakanlığı 184 SABİM hattı. " +
          "Acil durumlarda 112.",
      },
      {
        baslik: "Uygulanacak hukuk",
        paragraflar: [
          "Bu şartlara Türkiye Cumhuriyeti hukuku uygulanır. " +
            `Uyuşmazlıklarda ${SORUMLU} adresindeki mahkemeler ve icra daireleri yetkilidir.`,
        ],
      },
    ],
  },

  cerez: {
    baslik: "Çerezler",
    ozet: "Kısa hâli: yalnızca oturumun için gereken çerezler var. İzleme çerezi yok.",
    guncelleme: GUNCELLEME_TR,
    bolumler: [
      {
        baslik: "Neden çerez onayı istemiyoruz",
        vurgu:
          "Bu sitede reklam, analitik veya izleme çerezi YOK. Yalnızca zorunlu çerezler " +
          "kullanıldığı için onay bandı göstermiyoruz — gösterseydik onaylanacak bir şey " +
          "olmadığı hâlde tıklatmış olurduk.",
      },
      {
        baslik: "Kullanılan çerezler",
        maddeler: [
          "Oturum çerezi — giriş yaptığını hatırlamak için. Zorunlu; olmadan hesabına erişemezsin. Çıkış yapınca veya süresi dolunca silinir.",
          "Cloudflare Turnstile çerezi — kayıt ve giriş ekranlarında bot kontrolü için. Zorunlu güvenlik amaçlı; içeriğine erişmez, seni siteler arasında izlemez.",
        ],
      },
      {
        baslik: "Çerez olmayanlar",
        paragraflar: [
          "Seçtiğin tema (açık/koyu) tarayıcının kendi yerel depolamasında tutuluyor, " +
            "çerez olarak gönderilmiyor ve sunucuya hiç ulaşmıyor.",
          "Dil tercihin adresin kendisinde taşınıyor (/tr, /en); bunun için çerez yok.",
        ],
      },
      {
        baslik: "Çerezleri kapatırsan",
        paragraflar: [
          "Tarayıcından çerezleri engelleyebilirsin. Oturum çerezi engellenirse giriş " +
            "yapamazsın; sitenin okunabilen kısımları çalışmaya devam eder.",
        ],
      },
    ],
  },
};

/* ─────────────────────────── ENGLISH ─────────────────────────── */

const en: Record<YasalSlug, YasalBelge> = {
  aydinlatma: {
    baslik: "Data protection notice",
    ozet:
      "Written under Article 10 of Turkey's Personal Data Protection Law (KVKK). " +
      "It explains which of your data we process, why, and where it goes.",
    guncelleme: "19 November 2026",
    bolumler: [
      { baslik: "Data controller", paragraflar: [`Aramızda Kalsın is operated by: ${SORUMLU}`] },
      {
        baslik: "What we process",
        paragraflar: ["While your account exists, the following is stored in our database:"],
        maddeler: [
          "Your email address — to create and verify the account and reset your password.",
          "Your username and display name.",
          "A cryptographic hash of your password. The password itself is never stored.",
          "Session records: your IP address and browser user agent, to keep the session secure. Deleted when the session ends.",
          "Everything you write: stories, replies, and which topic they belong to.",
          'Your interactions: "me too", "not me", reply votes, "this helped" marks.',
          "Your preferences: time zone, notification preference, anonymity default.",
          "Content you report and the reason you gave.",
        ],
      },
      {
        baslik: "What anonymous posting means — and what it doesn't",
        vurgu:
          "When you post anonymously your name is hidden from OTHER USERS. But your " +
          "identity is recorded in the database, and a moderator reviewing reported " +
          "content sees your real username.",
        paragraflar: [
          "We keep it because moderation is only possible this way: if nobody knew who " +
            "wrote what, there would be no way to stop a harassing account.",
          "Anonymity here is a DISPLAY decision, not a deletion decision. Your visibility " +
            "never changes on its own — only you change it.",
        ],
      },
      {
        baslik: "Why we process it",
        maddeler: [
          "To create and verify your account and keep you signed in.",
          "To publish what you write and notify you of replies.",
          "To prevent abuse: rate limits, bot checks, reports and moderation.",
          "To meet our legal obligations.",
        ],
      },
      {
        baslik: "Legal basis",
        paragraflar: [
          "Account and content data are necessary to form and perform our terms of use, " +
            "processed under KVKK art. 5/2-c.",
          "Abuse-prevention data (IP, session records, rate-limit counters) is processed " +
            "under the legitimate-interest basis in art. 5/2-f.",
          "We do NOT advertise, profile, or sell data to third parties, so no consent is " +
            "requested for those.",
        ],
      },
      {
        baslik: "Who it is shared with",
        paragraflar: [
          "We don't sell your data. It is processed only by the providers the app needs " +
            "to run:",
        ],
        maddeler: [
          "Neon (database) — Frankfurt, Germany (EU).",
          "Vercel (hosting, server-side execution and page-speed measurement).",
          "Resend — verification and password-reset emails only; your email address.",
          "Upstash Redis — rate-limit counters; only your user id and a count.",
          "Cloudflare Turnstile — bot checks; has no access to your content.",
          "Pusher — live notifications; carries only a notification type and id, never content.",
        ],
        vurgu:
          "Some of these providers are located outside Turkey, which constitutes a " +
          "transfer abroad (KVKK art. 9). The database is held inside the EU (Frankfurt).",
      },
      {
        baslik: "How long we keep it",
        maddeler: [
          "Account and content data: until you delete your account.",
          "Session records (IP, browser): deleted when the session expires.",
          "Rate-limit counters: expire on their own within minutes or hours.",
          "Moderation action log: kept even after your account is deleted — but it holds " +
            "no personal data, only the action and its target.",
        ],
      },
      {
        baslik: "Your rights (KVKK art. 11)",
        paragraflar: [
          "To learn whether your personal data is processed; to request information if it " +
            "is; to learn the purpose and whether it is used accordingly; to know the third " +
            "parties it is transferred to at home or abroad; to request correction if it is " +
            "incomplete or wrong; to request erasure or destruction; to request that these " +
            "actions be notified to third parties; to object to an adverse outcome produced " +
            "solely by automated analysis; and to claim compensation for damage caused by " +
            "unlawful processing.",
        ],
        vurgu:
          'You can exercise the right to erasure right now: "Delete my account" on the ' +
          "Settings page permanently deletes your account and everything you wrote. " +
          `For other requests: ${ILETISIM}`,
      },
      {
        baslik: "Automated decisions",
        paragraflar: [
          "When enough distinct users report a piece of content, it is automatically and " +
            "temporarily hidden and placed in the moderator queue. This is not deletion; a " +
            "moderator can undo it, and you are notified.",
          "Nothing else about you is decided automatically: no scoring, no profiling, no " +
            "automatic account closure.",
        ],
      },
    ],
  },

  gizlilik: {
    baslik: "Privacy",
    ozet: "Short version: we don't sell your data, track you, or show ads.",
    guncelleme: "19 November 2026",
    bolumler: [
      {
        baslik: "What we don't do",
        maddeler: [
          "We don't sell, rent, or share data with ad networks.",
          "We don't show ads.",
          "We use no analytics code that identifies you or follows you across pages. We only measure how fast pages load (see below).",
          "We set no cookies that follow you on or across sites.",
          "We don't profile you.",
        ],
      },
      {
        baslik: "What we measure",
        paragraflar: [
          "We track two things. First, whether the product works: whether a story received " +
            "a reply and how long the first reply took. That comes from timestamps, not " +
            "from the content itself.",
          "Second, how fast pages load. Vercel Speed Insights measures this: it sets no " +
            "cookies, does not identify you and does not follow you across pages. What it " +
            "receives is the page type (e.g. a topic page), load times, connection speed, browser " +
            "and device type. The page's real address is never sent, so things like usernames " +
            "or password-reset links never enter the measurement.",
          "We have no daily-active-user or session-length targets. You coming, feeling " +
            "less alone, and leaving is success here.",
        ],
      },
      {
        baslik: "Anonymity",
        vurgu:
          "Anonymous posting hides your name from other users, not from us. A moderator " +
          "reviewing reported content sees your real username.",
        paragraflar: ["See the data protection notice for detail and reasoning."],
      },
      {
        baslik: "Who can see your content",
        paragraflar: [
          "What you write is public, including to signed-out visitors, and may be indexed " +
            "by search engines. When you post anonymously, only the content is visible — " +
            "not your name.",
          "This matters because you can't change it later: write knowing it is public.",
        ],
      },
      {
        baslik: "Deletion",
        paragraflar: [
          "Settings → Delete my account. Your account and everything you wrote is " +
            "permanently deleted: stories, replies, marks, notifications.",
          'There is deliberately no "delete the account but keep the content" option. ' +
            'What you write here are your most fragile moments; saying "deleted" while ' +
            "the content stays would not be deletion.",
        ],
      },
      {
        baslik: "Data breach",
        paragraflar: [
          "If we determine that your personal data has been unlawfully obtained by others, " +
            "we will notify the Turkish Data Protection Board and you as soon as possible " +
            "(KVKK art. 12/5).",
        ],
      },
    ],
  },

  kosullar: {
    baslik: "Terms of use",
    ozet: "What you can and can't do here, and what happens when a rule is broken.",
    guncelleme: "19 November 2026",
    bolumler: [
      {
        baslik: "Who can use it",
        paragraflar: [
          "You must be over 18. The content shared here concerns adult experience and " +
            "moderation is built accordingly.",
          "One person per account. You may not open an account on someone else's behalf.",
        ],
      },
      {
        baslik: "What this place is for",
        paragraflar: [
          "Aramızda Kalsın exists so you can write your failures and disappointments and see the " +
            "people who went through the same. Writing negative feeling is not a rule " +
            "violation here — it is the product itself.",
          "That's why what gets reported is not negative content, but a destructive reply.",
          "Laughing at yourself is fine: telling what happened with humour is one way of " +
            "telling it. Making fun of someone else is not.",
        ],
      },
      {
        baslik: "Not allowed",
        maddeler: [
          "Insults, humiliation, mocking someone's pain.",
          'Destructive "it\'s your own fault" replies. For example, answering someone who says ' +
            '"it wasn\'t my fault" with "but you also...".',
          "Making fun of someone else, their post or the way they write.",
          "Exposing someone's identity; trying to guess or announce who an anonymous author is.",
          "Harassment, threats, hate speech.",
          "Spam, advertising, product promotion.",
          "Writing on someone else's behalf or passing off their experience as yours.",
          "Knowingly spreading false information.",
        ],
      },
      {
        baslik: "Moderation and automatic hiding",
        paragraflar: [
          "If enough distinct users report content, it is automatically and temporarily " +
            "hidden and enters the moderator queue. The threshold is higher for stories " +
            "than for replies: what most needs protecting here is someone's account of " +
            "their most fragile moment.",
          "Hiding is not deletion. A moderator can undo it; every action is logged.",
          "If your content is hidden you are notified — it never quietly disappears.",
        ],
      },
      {
        baslik: "Account closure",
        paragraflar: [
          "Accounts that persistently and deliberately break the rules may be closed. " +
            "That is a last step; content-level action is tried first.",
          "You can delete your own account at any time: Settings → Delete my account.",
        ],
      },
      {
        baslik: "Who owns your content",
        paragraflar: [
          "What you write is yours. You grant us only the rights needed to publish, " +
            "display and deliver it inside the product. When you delete your account that " +
            "grant ends and the content is deleted.",
        ],
      },
      {
        baslik: "Warranty and liability",
        paragraflar: [
          "Aramızda Kalsın is not a support group, therapy, or a medical or psychological " +
            "service. What is written here are users' own opinions.",
          "If you are in an emergency or thinking of harming yourself, please contact a " +
            "professional or an emergency line.",
        ],
        vurgu:
          "Free psychological support in Turkey: Ministry of Health line 184 (SABİM). " +
          "For emergencies, 112.",
      },
      {
        baslik: "Governing law",
        paragraflar: [
          "These terms are governed by the laws of the Republic of Turkey. " +
            `Disputes fall under the courts and enforcement offices at ${SORUMLU}.`,
        ],
      },
    ],
  },

  cerez: {
    baslik: "Cookies",
    ozet: "Short version: only the cookies your session needs. No tracking cookies.",
    guncelleme: GUNCELLEME_EN,
    bolumler: [
      {
        baslik: "Why we don't ask for cookie consent",
        vurgu:
          "There are NO advertising, analytics or tracking cookies on this site. Because " +
          "only strictly necessary cookies are used, we show no consent banner — showing " +
          "one would be making you click through something with nothing to consent to.",
      },
      {
        baslik: "Cookies in use",
        maddeler: [
          "Session cookie — to remember that you are signed in. Strictly necessary; without it you cannot reach your account. Removed when you sign out or it expires.",
          "Cloudflare Turnstile cookie — bot checks on the sign-up and sign-in screens. Strictly necessary for security; it cannot read your content and does not track you across sites.",
        ],
      },
      {
        baslik: "Not cookies",
        paragraflar: [
          "Your theme choice (light/dark) is kept in the browser's own local storage; it " +
            "is never sent as a cookie and never reaches the server.",
          "Your language preference is carried in the address itself (/tr, /en); no cookie " +
            "is used for it.",
        ],
      },
      {
        baslik: "If you block cookies",
        paragraflar: [
          "You can block cookies in your browser. If the session cookie is blocked you " +
            "cannot sign in; the readable parts of the site keep working.",
        ],
      },
    ],
  },
};

export const YASAL_BELGELER = { tr, en } as const;

export function yasalBelge(dil: string, slug: YasalSlug): YasalBelge {
  const kume = dil === "en" ? en : tr;
  return kume[slug];
}
