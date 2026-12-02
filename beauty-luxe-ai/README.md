# Beauty Luxe AI — premium go‘zallik do‘koni va virtual makiyaj studiyasi

Telefonda ishlaydigan web-ilova (PWA): kosmetika do‘koni, **haqiqiy old kamerada real vaqtda makiyaj sinash**, AI go‘zallik maslahatchisi, savat va buyurtma. Butun interfeys o‘zbek tilida (lotin).

---

## 1. Nimalar tayyor

**Do‘kon (1-bosqich)**
- Bosh sahifa: hero, kategoriyalar, mashhur lab ranglari, tanlangan mahsulotlar, kolleksiyalar, yangi kelganlar, chegirmalar, eng ko‘p sotilganlar, tavsiyalar, yaqinda ko‘rilganlar, shaxsiy tavsiyalar (profil bo‘lsa)
- Katalog: qidiruv, 12 kategoriya, saralash, filtrlar (brend, finish, narx, faqat try-on)
- Mahsulot sahifasi: ranglar, hajmlar, ombor, tavsif/tarkib, sevimlilar, taqqoslash, “Yuzimda sinab ko‘rish”
- Savat: soni, rang/hajmni almashtirish, keyinroqqa saqlash, promo-kod (`LUXE10`, `BEAUTY50`)
- Rasmiylashtirish: ism, telefon (+998), viloyat, manzil, yetkazish usuli, to‘lov usuli → buyurtma tasdig‘i
- Narxlar **serverda katalogdan qayta hisoblanadi** — mijoz yuborgan narxga ishonilmaydi
- Kirish/ro‘yxatdan o‘tish (Supabase Auth), profil, buyurtmalar tarixi

**Beauty Kamera (2-bosqich)**
- Ilova ichida old kamera (standart kamera ilovasiga o‘tmaydi), ruxsat faqat kamera ochilganda so‘raladi
- 478 nuqtali yuz kuzatuvi (MediaPipe), GPU (WebGL2) render
- Lab: tekstura, lab chiziqlari va tabiiy yaltirash saqlanadi; tishlar va atrofdagi teri bo‘yalmaydi; mat / atlas / yaltiroq / shaffof finish; intensivlik
- Oldin/keyin (surib solishtirish), **ikki rangni bir yuzda taqqoslash**
- Yuz: tonal (foundation/BB/CC), konsiler, rumyana, bronzer, xaylayter, pudra — ton, qoplama, finish, intensivlik
- Full Look rejimi, suratga olish, garderobga saqlash, ulashish (rozilik bilan), savatga qo‘shish
- Zaxira rejimlar: GPU yo‘q bo‘lsa — soddalashtirilgan render; kamera yo‘q bo‘lsa — rasm yuklab sinash; Google model yuklanmasa — o‘z serverdagi zaxira yuz modeli

**AI (3-bosqich)**
- Yuz ranglari tahlili: yorug‘lik, xiralik, masofa, bosh burilishi, rangli yorug‘lik tekshiriladi → sifat past bo‘lsa qayta suratga olishni so‘raydi; taxminiy ton diapazoni (ITA°), ehtimoliy undertone, yuzdagi rang farqi. Tibbiy tashxis yo‘q. Teri turini foydalanuvchining o‘zi tanlaydi
- Beauty Match: deterministik qoidalar — faqat katalogdagi, omborda bor mahsulotlar; har bir tavsiyada sabab, rang, finish, qoplama
- AI maslahatchi: “Savol-javob” rejimi (kalitsiz ham ishlaydi) + “Erkin suhbat” (Claude API). AI faqat katalogdagi ID’larni tanlay oladi, server har birini bazadan tekshiradi, narxni AI emas, baza ko‘rsatadi

**Teri parvarishi va AI savdo**
- Katalog barcha kosmetikani qamraydi: yuz tozalash, tonik, serum, yuz va ko‘z kremlari, SPF, niqob va peeling, praymer, fiksator, qosh, layner, lab qalami, tana va qo‘l parvarishi, atirlar, aksessuarlar (makiyaj / parvarish / atir bo‘yicha guruhlangan)
- **AI parvarish rejasi** (`/parvarish`): teri turi (bilmasa — 2 savolli test) + muammolar + byudjet → ertalabki, kechki va haftalik tartib, har qadam uchun sabab va qo‘llash usuli; butun rejani bir tugma bilan savatga. Sezgir teriga kislota/retinoid tavsiya qilinmaydi, retinoid va kislotali tonik bir kechaga qo‘yilmaydi, byudjetdan oshmaydi
- **AI qo‘shimcha taklif**: mahsulot sahifasida “bunga mos keladi” (lab bo‘yog‘iga mos rangdagi lab qalami, tonalga praymer va SPF, serumga krem va SPF…), savatda “buni ham qo‘shasizmi?”
- AI suhbat parvarish savollariga ham javob beradi va faqat katalogdan taklif qiladi

**4-bosqich**
- Full Look (7 uslub), Beauty Box (byudjetdan oshmaydi, almashtirish/olib tashlash), taqqoslash, “Mening garderobim” (mahsulotlar, ranglar, obrazlar, suratlar, ovozlar), do‘stlar ovozi (havola orqali), maxfiylik sozlamalari
- Admin panel: `/admin` — mahsulot qo‘shish/tahrirlash, rasm URL, ranglar, ombor, teri turi, muammolar, parvarish qadami, buyurtma holatlari
- **“AI tahlil” tugmasi** (admin): yangi mahsulotning nomi, tavsifi va tarkibidan teri turi, muammolar, parvarish qadami, finish, uslub va teglarni taklif qiladi; ranglarning toni (iliq/sovuq), lab rangi oilasi va tonal chuqurligi rang ilmi bo‘yicha hisoblanadi. `ANTHROPIC_API_KEY` bo‘lsa Claude ishlaydi, bo‘lmasa kalit so‘zlar qoidalari. Admin ko‘rib chiqib “Qo‘llash” → “Saqlash” qiladi
- **Statistika** (`/admin` → “Statistika”, bugun / 7 kun / 30 kun): bugungi va davr bo‘yicha foydalanuvchilar, tashriflar, buyurtmalar va tushum, konversiya, o‘rtacha vaqt, darhol chiqib ketganlar; kunlik grafik; mijoz yo‘li voronkasi (kirdi → mahsulot ko‘rdi → virtual sinadi → savat → rasmiylashtirish → buyurtma) va har bosqichda qancha tushib qolgani; qaysi sahifadan chiqib ketishgani; har bir tashrifning qadam-baqadam yo‘li (buyurtma berganlar ismi bilan); top mahsulotlar, kamerada sinalgan ranglar, qidiruvlar (topilmaganlari ham), manbalar (Instagram, Telegram, Google…), qurilmalar. Statistika anonim: yuz tasviri, ism yoki telefon yozilmaydi; mijoz `/maxfiylik` da o‘chirib qo‘yishi mumkin
- **Telegram xabarnoma**: har yangi buyurtma (mijoz, telefon, manzil, mahsulotlar, jami) admin Telegramiga keladi

> **Katalog namunaviy.** Brendlar va mahsulotlar o‘ylab topilgan. Mahsulot rasmlari hozircha chiroyli vektor renderlar — admin paneldagi “Rasm URL” maydoniga haqiqiy fotosurat havolasini qo‘ysangiz, o‘sha ko‘rsatiladi.

---

## 2. Kompyuterda ishga tushirish

```bash
npm install
npm run dev        # http://localhost:3000
```
Supabase ulanmagan bo‘lsa ham ilova to‘liq ishlaydi: namuna katalog ko‘rsatiladi, savat/sevimlilar qurilmada saqlanadi, buyurtma “demo rejim”da qurilmada qoladi.

Kamera faqat `https://` yoki `localhost` da ishlaydi. Telefonda sinash uchun Vercel’ga joylang (pastda).

---

## 3. Supabase sozlash

1. supabase.com → yangi loyiha.
2. **SQL Editor → New query** → `supabase/schema.sql` faylini to‘liq joylashtiring → **Run**. (Sxemani avval ishga tushirgan bo‘lsangiz ham qayta ishga tushiravering — yangi ustunlar qo‘shiladi.)
3. **Project Settings → API** dan oling:
   - `Project URL` → `NEXT_PUBLIC_SUPABASE_URL`
   - `anon public` → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `service_role` → `SUPABASE_SERVICE_ROLE_KEY` (maxfiy! faqat serverda)
4. **Authentication → URL Configuration → Site URL**: saytingiz manzili (masalan `https://beauty-luxe.vercel.app`).

## 4. Vercel’ga joylash

1. Loyihani GitHub’ga yuklang (`node_modules`, `.next` kerak emas; katta `.wasm` fayllar build vaqtida avtomatik nusxalanadi).
2. vercel.com → **Add New → Project** → reponi tanlang.
3. **Environment Variables** ga qo‘shing:

| O‘zgaruvchi | Majburiymi | Izoh |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | ha | Supabase URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | ha | anon kalit |
| `SUPABASE_SERVICE_ROLE_KEY` | ha | buyurtma, admin, ovoz berish uchun |
| `ADMIN_EMAILS` | ha | admin email(lar)i, vergul bilan |
| `ANTHROPIC_API_KEY` | yo‘q | “Erkin suhbat” AI uchun |
| `ANTHROPIC_MODEL` | yo‘q | standart: `claude-sonnet-5-5` |
| `NEXT_PUBLIC_FACE_MODEL_URL` | yo‘q | yuz modelini o‘z serveringizdan bermoqchi bo‘lsangiz |
| `TELEGRAM_BOT_TOKEN` | yo‘q | buyurtma xabarlari uchun bot tokeni (@BotFather) |
| `TELEGRAM_CHAT_ID` | yo‘q | xabar boradigan chat id (bir nechta bo‘lsa vergul bilan) |

4. **Deploy**. Keyin:
   - saytda `ADMIN_EMAILS` dagi email bilan ro‘yxatdan o‘ting;
   - `/admin` → **“Namuna katalogni bazaga yuklash”** — endi katalog bazadan o‘qiladi va admin paneldan tahrirlanadi.

### Buyurtmalar qayerga tushadi
- Supabase ulangan bo‘lsa — `orders` jadvaliga va `/admin` → “Buyurtmalar” bo‘limiga
- Telegram sozlangan bo‘lsa — darhol Telegramingizga
- Supabase ulanmagan (demo) bo‘lsa — faqat mijoz telefonida (+ Telegram sozlangan bo‘lsa, Telegramga ham)

Reklama havolalariga manba qo‘shsangiz, statistikada aniq ko‘rinadi: masalan `https://sizning-sayt.uz/?utm_source=instagram`.

Telegram chat id ni olish: botingizga `/start` yozing, so‘ng brauzerda `https://api.telegram.org/bot<TOKEN>/getUpdates` ni oching va `"chat":{"id":...}` raqamini oling.

## 5. Yuz modeli haqida

Asosiy model (`face_landmarker.task`, ~3.7 MB) birinchi marta Google CDN’dan yuklanadi, keyin brauzer keshida qoladi. Uni o‘z serveringizdan berish uchun faylni `public/models/face_landmarker.task` ga qo‘ying — ilova avval shuni qidiradi. Google CDN ochilmasa, ilova avtomatik ravishda o‘z serverdagi zaxira modelga (MediaPipe Face Mesh) o‘tadi.

## 6. Maxfiylik

- Video va yuz nuqtalari faqat telefonda qayta ishlanadi, serverga yuborilmaydi
- Kamera sahifadan chiqilganda yoki ilova fonga o‘tganda o‘chadi
- Suratlar faqat “Garderobga” bosilganda, faqat qurilmada (IndexedDB) saqlanadi; `/maxfiylik` da hammasini o‘chirish mumkin
- Ovoz berishda surat faqat aniq rozilik bilan yuklanadi; so‘rovnoma o‘chirilsa, surat ham o‘chadi
- Akkauntga faqat raqamli go‘zallik profili sinxronlanadi (rozilik bilan), rasm hech qachon

## 7. Keyingi qadamlar

- Haqiqiy mahsulot fotosuratlari va o‘z katalogingiz
- Click / Payme onlayn to‘lov (merchant ma’lumotlari kerak)
- App Store / Play Market uchun: shu web-ilovani Capacitor bilan o‘rash yoki React Native’ga ko‘chirish
- Kamerani turli telefonlarda (iPhone Safari, Android Chrome) real yorug‘likda sinab, rang sozlamalarini nozik moslash

## Tuzilma

```
app/            sahifalar va API (Next.js App Router)
  kamera/       Beauty Kamera (CameraStudio.tsx)
  tahlil/       yuz ranglari tahlili
  api/          buyurtma, promo, AI, ovoz berish, admin
components/     UI komponentlar, mahsulot renderlari
lib/
  tryon/        yuz kuzatuvi, WebGL makiyaj renderi, tahlil
  match.ts      deterministik moslashtirish (Beauty Match, Full Look, Beauty Box)
  catalog-data.ts  namuna katalog
supabase/schema.sql
```
