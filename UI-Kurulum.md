# Boardroom arayüzü

Temiz bir kopyada proje kökünden çalıştırın.

```sh
npm ci
npm run setup
npm run build
npm start
```

Boardroom ana sayfası açılışta dört logolu yükleyiciyi gösterir. Üç farklı kullanım için /loader-demo.html adresini açın.

## Dosyalar

- Proje başlangıçta düz JavaScript ve Three.js kullanıyordu. Ortak React bileşenleri için kökte `components/ui` klasörü oluşturuldu. Bu klasör `components.json` içindeki shadcn hedefi ile `@/components/ui` importlarının aynı yere gitmesini sağlar. `tsconfig.json` içindeki `@` proje kökünü gösterir.
- `components/ui/agent-wave-loader.tsx` içinde `label` durum metnini, `durationMs` tur süresini (varsayılan 2600 ms), `className` ek stilleri belirler. SVG logoları ve animasyon bileşene dahildir. Ek sağlayıcı veya görsel indirme gerekmez.
- `components/demo.tsx` için Tailwind v4 giriş dosyası `styles/loader.css`, çıktı dosyası `public/loader-demo.css`. Odanın mevcut stilleri `public/style.css` içinde kalır.
- TSX veya Tailwind kaynaklarını değiştirdikten sonra `npm run build` çalıştırın. `scripts/build-loader.tsx` yükleyiciyi statik HTML olarak `public/index.html` içine yerleştirir. Oda açılırken React indirilmez. Yükleme ilerledikçe `public/room.js` etiketi günceller.

## Sıfırdan kurulum

Bu depoda bağımlılıklar ve shadcn ayarları hazır. Başka bir React projesinde aynı araçları kurarken önce aşağıdaki paketleri yükleyin.

```sh
npm install react@19 react-dom@19 clsx tailwind-merge lucide-react
npm install -D typescript@5 @types/react@19 @types/react-dom@19 @types/node@22 tsx tailwindcss@4 @tailwindcss/cli@4
```

TypeScript için `npx tsc --init` çalıştırıp JSX ve yol ayarlarını bu deponun `tsconfig.json` dosyasına göre düzenleyin. Tailwind girişine `@import "tailwindcss";` ekleyin. shadcn destekli yeni projede `npx shadcn@latest init` çalıştırın ve `components.json` içindeki CSS yolunu ve UI klasörünü kontrol edin. Bu depoda tekrar init çalıştırmanız gerekmez.


## MacBook masaüstü

Boardroom’da MacBook düğmesi veya L tuşu masaüstünü açar. [Doğrudan MacBook’a git](http://127.0.0.1:47328/?macbook=1). F8 ile Orca ve Fold arasında geçin, F9 ile masaüstüne dönün. Esc masaya döner. Tahtaya aktarımı üst çubuktan açıp kapatabilirsiniz.

- `components/ui/desktop-os.tsx` pencere yöneticisini ve `useDesktop` sağlayıcısını içerir. Gerçek uygulama listesi `scripts/desktop.tsx`, içerikleri `components/boardroom-workspace.tsx` içindedir. Önceki örnek bileşenler kaynakta kalır.
- `public/mac-desktop.js` ve `public/studio.js` yerel çalışma alanını bağlar. Fold yalnızca izinli proje dosyalarını açar. Kaydet açıkça istendiğinde disk sürümünü kontrol eder ve `work/fold-backups` altında yedekler. Cargo seçili taslağı diğer dosyaların diskteki sürümleriyle geçici dizinde denetler.
- Tutanaklar `kayitlar` içindeki Markdown dosyalarını okur. Ajanlar, masadaki modele yalnızca seçili sohbetin yakın geçmişini gönderir. Taslaklar ve sohbetler sekme oturumunda tutulur. Terminal proje komutları ile sınırlıdır.
- Tailwind girişi `styles/globals.css`, bileşen stilleri `components/ui/desktop-os.css`. Masaüstünü tek başına derlemek için `npm run build:desktop`, tip kontrolüyle birlikte tüm projeyi derlemek için `npm run build` kullanın.
