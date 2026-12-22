# Boardroom

Codex, Claude ve Gemini'nin aynı gündemi tartıştığı, son kararı kullanıcının verdiği 3 boyutlu yerel toplantı odası.

![Prova toplantısında Claude bir risk anlatıyor](docs/toplanti.jpg)

![Gizli oylamanın toplam sonucu](docs/oylama.jpg)

> Bu bir prototiptir. Windows için geliştirildi ve tek bilgisayarda denendi. Ekran görüntüleri hazır metinli Prova modundan alındı.

## Fikir

Tek bir modele sorulan soru tek bir bakış açısı getirir. Boardroom aynı soruyu üç farklı modele götürür ve birbirlerini hemen onaylamalarını zorlaştırmaya çalışır:

1. **Bağımsız görüş.** İlk turda her model gündemi diğerlerini görmeden yanıtlar. Codex teknik uygulanabilirliğe, Claude risklere, Gemini kullanıcı deneyimine odaklanır.
2. **İtiraz.** İkinci turda her model önceki bir iddiayı sorgular ve nasıl sınanacağını söyler.
3. **Güncelleme.** Sonraki turlarda itirazlar değerlendirilir, öneriler netleşir.
4. **Gizli oylama.** Modeller EVET, HAYIR veya ÇEKİMSER der. Ekranda ve tutanakta yalnızca toplamlar görünür.
5. **Karar.** Kullanıcı sonucu yazar. Toplantı Markdown tutanağı olarak kaydedilir.

## Açık soru

**Bu tartışma, tek bir modele sormaktan gerçekten daha iyi karar üretiyor mu?** Bu henüz ölçülmedi. Planlanan deneme, aynı gündemleri hem kurula hem tek modele sorup yanıtları hangisinin kimden geldiğini bilmeyen kişilere puanlatmak.

## Nasıl çalışıyor

```mermaid
flowchart LR
  T["Tarayıcı<br>Three.js salon ve toplantı akışı"] -->|"yerel HTTP"| S["server/server.cjs<br>127.0.0.1:47328"]
  S --> R["agents/runner.cjs<br>her yanıt için ayrı süreç"]
  R --> C["Codex CLI"]
  R --> L["Claude Code"]
  R --> G["Antigravity CLI<br>Gemini"]
  S --> O["OMP<br>isteğe bağlı misafir modeller"]
  S --> V["Supertonic, Vosk, Whisper<br>yerel ses"]
  S --> K["kayitlar/<br>Markdown tutanak"]
```

| Klasör | İçindekiler |
|---|---|
| `public/` | Tarayıcıda çalışan salon. `meeting.js` tur, bağlam ve oylama kuralları; `app.js` toplantı akışı ve arayüz; `room.js`, `life.js` 3B salon ve karakter hareketleri |
| `server/` | `server.cjs` yerel servis ve erişim kontrolü; `cli.cjs` CLI'ları PATH üzerinden bulma, kabuksuz çalıştırma, zaman aşımı, iptal ve süreç temizliği; `studio.cjs` Fold editörünün dosyalarını okuma, taslak ve kaydetme |
| `agents/` | `agent.cjs`, `agent-options.cjs` model çağrıları ve model seçenekleri; `limits.cjs` modellerin bu bilgisayarda erişebildikleri; `runner.cjs` doğrudan çalıştırma veya isteğe bağlı Herdr; `connections.cjs` kurulum, giriş ve kota durumu; `alibaba.cjs` isteğe bağlı OMP misafirleri |
| `speech/` | Supertonic ses üretimi, Vosk ve Whisper konuşma tanıma |
| `platform/` | Yalnızca Windows'ta çalışan Orca, Brave ve başlatıcı bağlantıları |
| `components/`, `lib/`, `styles/` | Masaüstü ve yükleme ekranının React kaynakları |
| `scripts/` | Avatar indirme, arayüz derleme, simge üretme ve canlı sunucu kontrolü |
| `tests/` | Birim, sahte CLI ve Edge tarayıcı testleri |
| `docs/` | Kullanım, arayüz kurulumu ve ekran görüntüleri |

## Kurulum

Gerekenler: Node.js 22 veya üzeri ve WebGL 2 destekleyen bir tarayıcı. Hangi sistemlerde denendiği [aşağıda](#denenen-sistemler).

```sh
npm ci
npm run setup
npm start
```

`npm run setup` iki örnek avatarı kaynağından indirir ve özetlerini doğrular. Ardından http://127.0.0.1:47328 adresini açın.

**Prova** modu model hesabı istemeden çalışır. Ses bileşenleri kurulu değilse altyazıyla devam eder.

### Canlı toplantı

Aşağıdaki CLI'lardan en az biri gerekir. Boardroom onları PATH üzerinden bulur ve her yanıt için ayrı bir süreç olarak çalıştırır.

| Koltuk | Komut | Kurulum | Giriş |
|---|---|---|---|
| Codex | `codex` | `npm install -g @openai/codex` | `codex login` |
| Claude | `claude` | `npm install -g @anthropic-ai/claude-code` | `claude auth login` |
| Gemini | `agy` | [Antigravity CLI](https://antigravity.google/docs/getting-started/) | `agy login` |

- İlk açılışta **Bağlantılar** penceresi hangi ajanın hazır olduğunu ve eksik olanın komutunu gösterir. Aynı pencere Yeni toplantı içinden de açılır.
- Kurulu olmayan, girişi yapılmamış veya kotası dolmuş koltuk soluk görünür ve toplantıya çağrılmaz. Toplantı kalanlarla yapılır.
- CLI'ların kendi oturumları kullanılır. Boardroom kimlik bilgilerini okumaz, kopyalamaz ve saklamaz.
- Ajanlar geçici bir klasörde çalışır. Dosyalarınızı okuyamaz veya değiştiremez, komut çalıştıramaz ve web araması yapamaz. Gemini yalnızca o yanıta eklenen görüntüyü ve sesi açabilir.
- Koltuklar CLI'lardaki kurallarınızı, becerilerinizi, eklentilerinizi ve MCP sunucularınızı kullanmaz. Codex'in `config.toml` dosyası da okunmaz. Tek istisna `~/.codex/AGENTS.md`: Codex bu dosyayı her oturuma kendisi ekler.
- Yanıt 190 saniyede gelmezse ya da toplantı duraklatılırsa süreç, alt süreçleriyle birlikte kapatılır.
- Yeni bir CLI kurduktan sonra sunucuyu yeni bir terminalden başlatın. Eski terminal yeni PATH'i görmez.

Yazılan metinler bu sağlayıcılara gider ve hesap kotası kullanılır. Gizli bilgi eklemeyin.

### Yerel ses (isteğe bağlı)

```sh
py -3.13 -m venv .venv
.venv\Scripts\python.exe -m pip install -r requirements.txt
```

Bu komutlar Windows içindir.

- [Supertonic 3](https://huggingface.co/Supertone/supertonic-3) dosyalarını `voices/supertonic-3` içine koyun.
- [Vosk](https://alphacephei.com/vosk/models) sayfasından `vosk-model-small-tr-0.3` modelini indirip `voices/vosk-model-small-tr-0.3` içine açın.

### Ayarlar

Ortam değişkeni olarak veya proje klasöründeki `.env` dosyasında verilir. `.env` depoya girmez.

| Değişken | Etkisi |
|---|---|
| `BOARDROOM_RUNNER=herdr` | Ajanları doğrudan değil, kuruluysa Herdr terminallerinde çalıştırır. `hc` PATH üzerinde olmalıdır |
| `BOARDROOM_CLAUDE=deepseek` | Claude koltuğunun varsayılanını DeepSeek yapar. `DEEPSEEK_API_KEY` gerekir |
| `BOARDROOM_WHISPER_PYTHON` | Yerel Whisper için `openai-whisper` kurulu Python'un yolu. Verilmezse Whisper kapalıdır |
| `BOARDROOM_FOLD_DIR` | Fold projesinin klasörü. Varsayılan: kullanıcı klasöründeki `Fold` |
| `BOARDROOM_REMOTE_IP` | Sunucuyu ikinci bir adreste de açar, örneğin Tailscale. O adrese erişen cihazlar model kotanızı harcayabilir |
| `BOARDROOM_REMOTE_HOSTS` | İzin verilen ek alan adları, virgülle ayrılır |

Uzaktan bağlanan cihazlar toplantıya katılır, ama Fold dosyalarına, Orca ve Brave pencerelerine ve yerel Whisper'a ulaşamaz. Tailscale Serve gibi bir vekilden gelen istekler de uzaktan sayılır.

## Avatarlar

Odadaki üç karakterden ikisi depoda yoktur, çünkü yalnızca ticari olmayan kullanım için sunulmuşlardır.

| Dosya | Koltuk | Kaynak | Koşul | Depoda |
|---|---|---|---|---|
| `avaturn.glb` | Codex | [Avaturn](https://avaturn.me) | Yalnızca ticari olmayan kullanım | Hayır |
| `avatarsdk.glb` | Claude | [AvatarSDK](https://avatarsdk.com) | Yalnızca ticari olmayan kullanım | Hayır |
| `mpfb.glb` | Gemini | [MPFB](https://static.makehumancommunity.org/mpfb.html) | CC0 | Evet |

- `npm run setup` ilk iki dosyayı [TalkingHead](https://github.com/met4citizen/TalkingHead#readme) deposunun sabit bir sürümünden indirir, yaklaşık 26 MB. SHA-256 özeti uyuşmayan dosya kaydedilmez.
- Komutu çalıştırarak dosyaları kendi bilgisayarınıza siz indirirsiniz. Koşullar TalkingHead belgelerinden aktarılmıştır. Kullanmadan önce sağlayıcıların güncel koşullarını kontrol edin.
- Projeyi ticari amaçla kullanacaksanız bu iki avatarı indirmeyin, uygun lisanslı modellerle değiştirin.
- Bu dosyaları depoya eklemeyin ve yeniden dağıtmayın. `.gitignore` ikisini de dışarıda tutar.
- Salon iki dosya olmadan açılmaz.

## Denenen sistemler

| Sistem | Durum |
|---|---|
| Windows 11 | Geliştirildiği ve denendiği tek sistem |
| macOS, Linux | **Denenmedi, desteklendiği söylenemez.** CLI bulma ve süreç kapatma kodunda bu sistemler için ayrı yollar var, ama hiç çalıştırılmadı |

Orca, Brave ve yerel Fold penceresi bağlantıları ile `platform/windows/launcher.rs` yalnızca Windows içindir. Toplantı bunlara ihtiyaç duymaz.

## Testler

```sh
npm test
npm run test:connections
npm run test:edge
npm run test:help
npm run test:desktop
npm run test:live
```

- `npm test` toplantı kurallarını, süreç yönetimini ve güvenlik sınırlarını sınar. Kurulu olan Codex, Claude ve OMP programlarını, yasak araçları çağırmaya çalışan sahte bir modelle dener. Hesap, kota ve kayıtlarınız kullanılmaz.
- `test:connections` sahte CLI'larla, Herdr olmadan baştan sona bir toplantı yapar. Tarayıcı testleri Edge üzerinde sahte yanıtlarla çalışır, model kalitesini ölçmez.
- `test:desktop` ayrıca kullanıcı klasöründe Fold projesini bekler.
- `test:live` gerçek hesaplarınızla her koltuğa kısa bir soru sorar ve biraz kota harcar. Bir CLI'ı güncelledikten sonra çalıştırın.

Son ikisi dışındaki testler her gönderimde GitHub Actions üzerinde de çalışır.

## Bilinen eksikler

- Kurulun tek modele göre üstünlüğü ölçülmedi.
- Yalnızca Windows ve Edge ile denendi.
- Sunucu Görev Yöneticisi'nden zorla kapatılırsa o anda yanıt yazan CLI süreci kendi işi bitene kadar açık kalabilir.
- Fold, Orca ve Brave bağlantıları geliştiricinin bilgisayarına göre yazıldı. Fold deposu bu projede yoktur.
- `public/app.js` çok fazla işi birlikte taşıyor, bölünmesi gerekiyor.

Ayrıntılı kullanım: [docs/Kullanim.md](docs/Kullanim.md). Arayüz derlemesi: [docs/UI-Kurulum.md](docs/UI-Kurulum.md).

## Kaynaklar ve lisanslar

- **Kod:** Henüz açık kaynak lisansı seçilmedi. Tüm hakları saklıdır.
- **Avaturn ve AvatarSDK avatarları:** Depoda yer almaz. Koşullar için [Avatarlar](#avatarlar) bölümüne bakın.
- **MPFB avatarı:** TalkingHead örneğinden uyarlandı, CC0.
- **Mobilya, bitki ve ceviz dokusu:** [Poly Haven](https://polyhaven.com/license), CC0.
- **Traverten dokusu:** [ambientCG Travertine009](https://ambientcg.com/view?id=Travertine009), [CC0](https://docs.ambientcg.com/license/). Taş plaka düzenine ve oda tonuna uyarlandı.
- **Manhattan ve kütüphane görselleri:** OpenAI görsel modeliyle üretildi. Gece manzaraları bunlardan Google Nano Banana ile düzenlendi.
- **Three.js, React ve diğer paketler:** Kendi lisansları geçerlidir.
- Codex, Claude, Gemini, Brave, Orca ve diğer adlar ile logolar sahiplerine aittir. Bu proje onlarla bağlantılı değildir.
