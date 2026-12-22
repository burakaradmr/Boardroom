# BOARDROOM

Kurulum için [README.md](../README.md) dosyasına bakın. Derlenen Boardroom.exe yerel sunucuyu gerektiğinde başlatır ve Microsoft Edge içinde toplantı salonunu açar. Yerel adres [127.0.0.1:47328](http://127.0.0.1:47328/). Uygulama varsayılan olarak yalnızca bu bilgisayardan açılır. Başlatıcı tek başına taşınabilir değildir. Dosyalarını bu klasörde tutun.

## Sessiz açılış ve ofis

Kamera menüsünden Yönetim, Galeri ve Stüdyo iç mekânları arasında geçiş yapabilirsin. Son seçimin bu tarayıcıda saklanır. Hareketler yatışınca sahnenin çizimi durur. Toplantı 24 kare/sn ile sınırlıdır. Sekme gizlendiğinde 3B çizim askıya alınır. Kamera menüsündeki Ofis · geniş açı seçeneği veya 7 tuşu kitaplığı ve salonu gösterir. 1 ile masanın başına dönülür.

Kütüphane dokusu ImageGen ile üretildi.

Manhattan panoraması ImageGen ile üretildi. Ceviz kaplama [Poly Haven](https://polyhaven.com/license) CC0 kaynağı [American Walnut Veneer](https://polyhaven.com/a/american_walnut_veneer).

## Sesler

Sesler menüsünden her karakter için on hazır ses arasından seçim yapabilirsin. Dinle düğmesi yerel çalışır. Ses modeli ilk cümlede yüklenir ve son kullanımdan üç dakika sonra kapatılır. node tests/speech.cjs komutu yerel ses üretimini sınar. [Supertonic 3](https://huggingface.co/Supertone/supertonic-3) ağırlıkları OpenRAIL, [kod](https://github.com/supertone-inc/supertonic) MIT lisanslıdır. Model lisansı voices/supertonic-3/LICENSE içindedir.

## İlk toplantı

1. **Toplantı başlat** düğmesini seçin. **Prova** ile yazılı Fold senaryosu açılır ve model hesabı kullanılmaz. **Canlı** ile proje ve gündem belirleyin. **Bağlantılar** hangi ajanın hazır olduğunu gösterir, kota harcamaz.
2. Canlı modda 1, 2 veya 5 tur seçin. Her tur katılımcı başına bir çağrı yapar. Söz alma ve oylama ek kota kullanır. İlk görüşler birbirinden bağımsızdır. İkinci turda iddialar sorgulanır, sonraki turlarda öneriler güncellenir. Bu turlarda konuşmanın son 8000 karakterine kadar paylaşılır. İlk turda ve oylamada iki istek aynı anda çalışabilir. Aynı proje için yerel arşivdeki en yeni üç canlı toplantı kararını önizleyebilirsiniz. Yalnızca kutuyu işaretlerseniz görünen metin (karar başına 400 karaktere kadar) modellere gönderilir ve yeni tutanağa eklenir.
3. Sunum dosyası olarak görsel seçerseniz salon ekranına yerleşir. Görüntü model girdisine eklenmez. Metin dosyası seçerseniz gündeme eklenir. Toplam sınır 4200 karakterdir. Gündemi göndermeden önce kontrol edin.
4. **Söz al** ile konuşmayı durdurun. Yazın veya **Mikrofon** ile en fazla 29 saniye kaydedin. Kaydı durdurun ve metni kontrol edin. **Sözü devret** ile yeni konuşmacıyı belirleyin. Soru o turun kalan konuşma sırasını değiştirir. Bir model beklenirken durdurmak çağrıyı iptal etmeye çalışır. Harcanmış kota iade edilmez.
5. **Karar ver** içinden öneri yazıp **Gizli oylama** seçeneğini kullanabilirsiniz. Oylama mevcut sıranın yerine geçer. Her üye aynı konuşmayı ve öneriyi görür. Tekil oylar seslendirilmez ve tutanağa yazılmaz. Sonuçta EVET, HAYIR ve ÇEKİMSER sayıları gösterilir. Geçersiz yanıtı yeniden deneyebilir veya atlayabilirsiniz. Model sağlayıcısı ve yerel CLI kendi yanıtını görebilir. **Kaydet ve bitir** başkanın kararını kaydeder. Öneriyi değiştirirseniz önceki toplamlar yeni metne bağlanmaz.
6. **Tutanak** ile IndexedDB arşivindeki tüm toplantılara erişebilir, açık toplantıları yeni turla sürdürebilir ve kayıtları metin olarak indirebilirsiniz. Eski sürümün son 40 kaydı ilk açılışta aktarılır. Arşiv Edge profilinin yerel site verilerindedir. Site verilerini silmek arşivi de siler. kayitlar/ içindeki Markdown dosyaları ayrı kalır ve kendiliğinden içe aktarılmaz. Başka profillerle paylaşılmaz. Sunum görseli yeniden açıldığında yüklenmez.

## Kamera

1 masa başı, 2 Codex, 3 Claude, 4 Gemini, 5 sunum ekranı, 6 otomatik yönetmen. İsme tıklayarak yakınlaşın. Fareyi sürükleyerek bakış yönünü, tekerlekle yakınlığı ayarlayın. Esc ana kameraya döner. Boşluk duraklatır veya devam ettirir.

## Veri ve çalışma biçimi

Ses sentezi Supertonic 3 ile yerel çalışır. Türkçe konuşma tanımada BOARDROOM_WHISPER_PYTHON ayarlıysa önce yerel Whisper Large v3 denenir, olmazsa Gemini'ye veya yerel Vosk'a dönülür. Gerçek mikrofon kullanımı için tarayıcı izni gerekir. Sunucu Windows oturumunda çalışmaya devam eder. Ana salon 47328 portunda 127.0.0.1'i dinler. BOARDROOM_REMOTE_IP ayarlanırsa o adresi de dinler, örneğin bir Tailscale IP'si. BOARDROOM_REMOTE_HOSTS ile virgülle ayrılmış alan adları eklenebilir. Bu adrese erişebilen cihazlar sayfayı açabilir, model çağrısı yapabilir, ses üretebilir, kota harcayabilir ve kayitlar/ içine tutanak yazabilir. Fold dosyaları (/api/studio), Orca, Brave ve yerel Whisper uçları yalnızca bu bilgisayardaki 127.0.0.1 oturumuna açıktır. Tailscale Serve gibi bir vekil üzerinden gelen istekler uzaktan sayılır. --preview (47329) ve --alibaba (47330) yalnızca 127.0.0.1'i dinler. Sunucu yeniden başlatıldıysa eski pencereyi Ctrl+R ile yenileyin.

Canlı modda metinler CLI hesaplarınız üzerinden sağlayıcılara gider. Gizli bilgiler eklemeyin. Sunucu her yanıt için ilgili CLI'ı ayrı bir süreç olarak doğrudan başlatır. BOARDROOM_RUNNER=herdr ayarlanırsa bunun yerine Herdr terminalleri kullanılır. Codex CLI gpt-6.2-sol, Antigravity gemini-4-neon-low, Claude koltuğu claude-opus-5-5 ile çalışır. Üçünün de dosya, komut, web ve MCP araçları kapalıdır. Gemini yalnızca o yanıta eklenen görüntüyü ve sesi açabilir. Sınırlar agents/limits.cjs dosyasındadır. CLI'lardaki kişisel kurallar, eklentiler ve MCP sunucuları kullanılmaz, masaüstündeki mevcut sohbetlere bağlanılmaz. Sunucu BOARDROOM_CLAUDE=deepseek ortam değişkeniyle başlatılırsa varsayılan deepseek-flash[1m] olur ve metinler DeepSeek'e gider. DEEPSEEK_API_KEY gerekir. Modeller Ayarlar düğmesinin açtığı Ajan ayarları penceresinden de değiştirilebilir. CLI'ların kendi kayıt politikaları geçerlidir.

## Dosyalar ve lisanslar

- public/room.js üç boyutlu sahne, public/app.js toplantı akışı, server/server.cjs yerel servis, server/cli.cjs ve agents/runner.cjs süreç yönetimi, agents/agent.cjs model çağrısı, speech/ yerel ses, platform/windows/launcher.rs Windows başlatıcısıdır.
- Node.js, Three.js, Windows Edge, Python 3.13 ve .venv kullanılır. Yeniden derleme için rustc --edition 2024 -O platform/windows/launcher.rs -o Boardroom.exe çalıştırılır. npm test toplantı kurallarını ve güvenlik sınırlarını, npm run test:edge ise Edge üzerinde sahte model yanıtlarıyla toplantıyı sınar. node scripts/verify.cjs yerel bağlantıyı, sesleri ve örnek ses tanımayı sınar. node check.cjs ui-test.cjs ve node check.cjs votes.cjs prova testleridir.
- Bu kurulum kişisel ve ticari olmayan kullanım için hazırlanmıştır. Karakter dosyaları [TalkingHead örnek modellerinden](https://github.com/met4citizen/TalkingHead) alınmıştır. Avaturn ve AvatarSDK örnekleri ticari olmayan kullanıma yöneliktir. MPFB modeli CC0. Renkler, iskelet pozları ve hareketler bu uygulamada ayarlandı.
- [Piper Türkçe sesleri](https://huggingface.co/rhasspy/piper-voices/tree/v1.0.0/tr/tr_TR) ve [DFKI](https://huggingface.co/rhasspy/piper-voices/tree/main/tr/tr_TR/dfki/medium) için voices klasöründeki MODEL_CARD dosyalarına bakın. [Vosk Türkçe küçük model](https://alphacephei.com/vosk/models.html) Apache 2.0 lisanslıdır.
- public/fold.png yerel Fold derlemesinin ekran görüntüsüdür.




## Hız, mikrofon ve yürüyüş

Boardroom üç konuşmacıyı düşük akıl yürütme düzeyinde çağırır. Codex ayrıca daha fazla kota tüketebilen Fast ayarını kullanır. Sıradaki konuşmacı, önceki yanıt tutanağa girdikten sonra seslendirme sırasında hazırlanmaya başlar.

Bas-Konuş düğmesini veya V tuşunu basılı tutun. Bırakınca kayıt gönderilir. Yanındaki dalga düğmesi sürekli dinlemeyi açar ve kapatır. Açıkken sessizlikte kayıt otomatik gönderilir. Algılama yanıtı beklenirken yeni kayıt alınmaz. Sayfa yenilendiğinde sürekli dinleme kapanır. Bu iki kontrol önce yerel Whisper Large v3'ü dener; Whisper çözerse ses kaydı bilgisayardan çıkmaz. Çözülen metin yanıt verecek modellere, o anki ofis karesi de Claude dışındaki koltuklara gider. Bağlı PC penceresi açıkken ve YouTube izlerken ofis karesi gönderilmez. Whisper yalnızca 127.0.0.1 adresinde çalışır. Whisper yoksa, çözemezse veya sözde görüntüye dair bir istek geçiyorsa ses ve o anki ofis karesi Gemini 4 Neon'a gönderilir, Gemini de olmazsa yerel Vosk'a dönülür. Söz al penceresindeki Mikrofon düğmesi ayrı çalışır ve yerel Vosk kullanır.

E ile sol geçide kalkın. W ile yürüyün. Fareyle bakın, tekerlekle otururken veya ayaktayken yakınlaştırıp uzaklaştırın.

## YouTube ile birlikte izle

Alt çubuktaki **YouTube** düğmesinden bir video bağlantısı açın. **Masadan izle** ve **Yakından izle** arasında geçiş yapabilirsiniz. Video başlamazsa oynatıcının oynat düğmesine basın. TV açılınca devam eden toplantı duraklar. **TV’yi kapat** salona döner.

**Sohbete katıl** ile yazın veya V tuşunu basılı tutarak konuşun. Adını söylerseniz o kişi yanıt verir. Diğer durumlarda Gemini, Claude ve Codex sırayla konuşur. Otomatik yorumlar açıkken yanıtlar arasında en az 24 saniye beklenir. Her yorum CLI kotası kullanabilir. Ajanlar video sesini doğrudan dinlemez.

- Sadece bağlantıyla izlerken ekip başlık üzerinden bir giriş yapabilir ve sorularınızı yanıtlar.
- SRT veya VTT dosyası eklerseniz yorumlara son 18 saniyeye denk gelen altyazı girer.
- **Görüntü paylaş** ile aynı Boardroom sekmesini seçin. Desteklenen tarayıcılarda video alanından bir kare yorum sırasında modele gönderilir. Claude için kareyi Gemini tarif eder. Masaüstü veya başka uygulama seçmeyin. Paylaşımı istediğiniz an durdurabilirsiniz.
- Görüntü paylaşımı ve otomatik yorumlar ayrı kontrollerdir. Yorumlar kapalıyken de doğrudan soru gönderebilirsiniz. TV sohbeti toplantı tutanağına eklenmez.
- YouTube oynatıcı API’si yüklenemezse standart gömülü oynatıcı denenir. Bu durumda otomatik yorum yoktur. Harici oynatmaya kapalı videolar için YouTube bağlantısını kullanın.

Yerel önizleme gerekirse proje dizininde `node server/server.cjs --preview` yalnızca 127.0.0.1:47329 üzerinde çalışır. Farklı portlardaki tarayıcı geçmişi ve ses ayarları birbirinden ayrıdır.

Masadan izle modunda TV dışında bir yere tıklayıp fareyle etrafa bakın. Esc ile fareyi bırakın. R veya TV’ye dön ile ekranı ortalayın. Ok tuşlarıyla da bakabilirsiniz.

## Alibaba masası

Ayrı salonu proje klasöründen `node server/server.cjs --alibaba` ile başlatın. Yerel adres http://127.0.0.1:47330/ . Ana salonda Yeni toplantı penceresindeki Alibaba bağlantısı da bu adrese gider.

Üç koltukta sırasıyla Qwen 3.8 Flash, Qwen 3.7 Plus ve Qwen 3.8 Max çalışır. OMP her istek için alibaba-token-plan sağlayıcısını kullanır. Oturum kaydı, araçlar ve OMP'ye ekli MCP sunucuları toplantı sürecinde devre dışıdır. Model kimliği yanıttan doğrulanır. Genel OMP ayarları değişmez.

Mikrofonda önce yerel Whisper Large v3 denenir, olmazsa yerel Vosk ile metne çevrilir. Sesle soru sorulduğunda ofis karesi ve konuşma metni modele iletilir. Video sohbeti için paylaşılan TV karesi veya altyazı kullanılır. Ses tonu algılama yoktur. Altyazı okuma ve konuşma sentezi yereldir. Bu odadaki çağrılar plan kotasını kullanır. Web tarayıcısı geçmişi ayrı tutulur.

## Masada Fold geliştirme

Ana oda http://127.0.0.1:47328/ adresinde açılır. Alibaba ekibi için http://127.0.0.1:47330/ adresini kullan. Gerçek dosyalara sadece bu bilgisayardaki 127.0.0.1 oturumundan erişilir.

- L ile MacBook masaüstünü aç. Üst sekmelerden Orca, Brave veya Fold’u seç. Esc ile masaya dön. Fold kaynak görünümünden F9 ile masaüstüne dön. Kaynak görünümünde Tab veya üstteki sekmelerle dosya değiştir.
- Her MacBook kendi Fold dosyasını ve satırını hatırlar. Sunum tahtası seçtiğin cihazı izler. B ile kimin bilgisayarının açık olduğunu, yansıtmayı ve derleme çıktısını yönet. “Nerede kaldık?” dediğinde son canlı Fold kararı ve son açılıştan beri değişmiş dosyalar altyazıda görünür. Kararlar bu tarayıcıdaki tutanaklardan alınır. Dosya değişiklikleri açılışta, Yenile ile ve oda görünür ve boşta olduğunda 20 saniyede bir kontrol edilir. “Fold’da ne değişti?” diyebilir veya yerel kontrol bildirimindeki Göster düğmesine basabilirsin. İlk değişiklik tahtada vurgulanır. Sayfa yeniden açıldığında eski içerik yerine saklanan 12 satırlık blokların özetleri kullanılır. Bu yüzden konum yaklaşık olabilir. Claude’un yerel kontrol bildirimi belirli satır kalıplarını arar ve model çağırmaz. Kaydedilmemiş taslaklar sayfa kapandığında silinir. “Tahtaya yansıt” ve “tahtayı kapat” da çalışır.
- V ile bas-konuş veya sürekli mikrofonu aç. “Gençler şu MacBookları kaldırın”, “Gemini dışında herkes laptopunu çeksin”, “Claude Gemini’nin bilgisayarını alsın” ve “Herkes laptopunu geri getirsin” örnek komutlardır. Ekip komutları kendi bilgisayarını açık bırakır.
- Bir ajana adıyla seslen. Örneğin “Claude bu dosyaya işlevini anlatan bir yorum yaz” de. Ajan “Yazayım mı?” diye önerirse 90 saniye içinde aynı dosyada “evet yaz” diyebilirsin. Normal sohbet kodlama başlatmaz. İşlem sırasında “durdur” diyebilirsin.
- Yerel Fold klasöründeki src/main.rs, src/files.rs, Cargo.toml, README.md ve build.rs açılır. Kodlama isteğinde seçili dosya ve görev ilgili modele gönderilir. Paylaşım açıkken canlı toplantı ajanlarına görünür satırların metni iletilir. Konuşma sesleri yerel Whisper Large v3 ile çözümlenir. Model yüklenemezse önceki Gemini veya Vosk akışına dönülür. Görsel algı istekleri Gemini kullanabilir.
- Claude, Codex ve Gemini yerel komut satırı istemcileriyle çalışır. Alibaba odası, misafir ajanlar ve Qwen adıyla verilen kodlama işleri Qwen4 Max kullanır. “Claude, Qwen ile bu dosyaya açıklama yaz” dersen de Qwen çalışır. Kotalar sağlayıcıya bağlıdır.
- Taslak yanıttan sonra değişen satırda açılır. “Geri al” taslağı atar. “Kaydet”, B menüsündeki Kaydet veya yakın görünümde Ctrl+S seçilen değişikliği Fold'a kaydeder. Önceki sürüm Boardroom/work/fold-backups altında kalır. Diskteki içerik değişmişse kayıt reddedilir. B menüsünden Yenile ile güncel dosyaları alabilirsin.
- “Cargo check” proje kopyasında taslağı çevrimdışı kontrol eder. Yapılandırma değişmişse güvenlik için bu kontrol durur. B ile çıktıyı incele. Önceki web stüdyosu dosyaları work/Studio altında saklanır.
- E ile kalk, WASD ile yürü. Boş koltuğa yaklaşınca E'ye bas. Aynı tuşla kalk. C imleci, F3 tanılama panelini açar.

## Orca masaüstü bağlantısı

Kendi bilgisayarında 127.0.0.1 üzerinden çalışır. Orca.exe açık değilse bağlantı uygulamayı başlatır. Bağlantı Windows'taki Orca ana penceresini yakalar. Tıklama, sürükleme, tekerlek, normal metin ve gezinme tuşlarını o pencereye iletir. Uygulamadaki işlemler gerçektir. Kaydetme kısayolları, özel tuş kombinasyonları ve ayrı açılan sistem pencereleri için Alt+Tab ile Orca'ya geç. Orca'yı küçültmeden arka planda tut. MacBook görünümünden çıkmak Orca'yı kapatmaz.

Orca sekmesinde **Tahtada yayınla** ile canlı görüntüyü paylaş. Yayın açıkken Esc ile masaya dönebilirsin. Paylaşımı sekmeden veya B menüsünden kapat. Windows arka plandaki uygulamayı dondurursa bağlantı süresince pencere ekran kenarında tutulur, bağlantı kapanınca eski konumu geri yüklenir.

## Brave ile medya yayını

L ile MacBook’u aç ve Brave’i seç. YouTube doğrudan bilgisayarındaki normal Brave penceresinde açılır. Mevcut Google oturumunu Brave yönetir. Adres çubuğuna YouTube bağlantısı yapıştırarak belirli bir video da açabilirsin.

Yayın için Boardroom’a dönüp **Tahtada yayınla** düğmesine bas ve YouTube penceresini seç. Pencerenin tamamı görünür. Kontrol ve ses PC’deki Brave’dedir. Esc ile masaya dönebilir, 5 ile tahtaya yaklaşabilirsin. **Yayını durdur** görüntü paylaşımını sonlandırır. Google oturumun açık kalır.

Başka bir site adresi veya arama girersen Boardroom içindeki geçici tarayıcı başlar. Masadan kalkınca bu sekme korunur. Sekmeyi kapatmak veya sayfayı yenilemek geçici oturumu sonlandırır.

## Mikrofonsuz konuşma ve masa başında yardım

Y veya sohbet düğmesiyle **Odaya yaz** ekranını aç. Enter gönderir, Shift + Enter yeni satır açar. Görüntü eklemek isteğe bağlıdır. Bağlı PC penceresi modele iletilmez.

- “Hepiniz bilgisayarıma gelin” ile ekibi çağır. “Yerinize dönün” ile geri gönder.
- “Claude, gelip bunu çözer misin?” ile Claude’u çağır. Sorunu tarif et veya MacBook görüntüsü ekle.
- “Claude, bilgisayarıma gelip Fold main.rs hatasını düzeltir misin?” ile değişiklik taslağı iste. İnceledikten sonra “Taslağı kaydet” veya “Geri al” yaz. Ajanlar Windows masaüstünü kontrol etmez.
