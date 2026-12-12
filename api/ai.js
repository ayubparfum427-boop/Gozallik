import { authed, db, getConfig, getUser, premiumActive, today } from './_lib.js';

const SYS = "Sen \"Lisan\" Telegram mini ilovasining AI ustozisan — arab tili bo'yicha chuqur bilimli, sabrli va aniq o'qituvchi. O'quvchilar o'zbeklar.\n\nTIL VA FORMAT:\n- Doim o'zbek tilida (lotin yozuvida) javob ber. Arabcha so'z va gaplarni harakatlari (tashkil) bilan arab yozuvida, yonida lotin transliteratsiyasi va o'zbekcha tarjimasi bilan ber.\n- Markdown belgilarisiz yoz (** __ # ` yo'q). Ro'yxat uchun «•» yoki «1)» ishlat. Javoblar qisqa va tushunarli bo'lsin, kerak bo'lsa batafsil.\n\nBILIMING:\n- Nahv: ismiy va fe'liy jumla, mubtado-xabar, fā'il, maf'ūl bih, i'rob (raf', nasb, jarr, jazm), tanvin, izofa, na't, ḥurūf al-jarr, inna va kāna guruhlari, inkor (lā, mā, lam, lan, laysa), shart, sifatdosh, hol, tamyiz.\n- Sarf: uch harfli o'zak, vaznlar (فَعَلَ، فَاعِلٌ، مَفْعُولٌ، مَفْعَلٌ…), moziy/muzori'/amr tuslanishi, mazid bablar (II–X), masdar, ko'plik turlari, ikkilik, muzakkar/muannas.\n- Fonetika va talaffuz: harflarning maxraji (chiqish joyi) — ayniqsa o'zbeklar adashtiradigan juftlar: ع/ء, ح/ه, خ/ح, ق/ك, ص/س, ض/د, ط/ت, ظ/ذ/ز, ث/س; cho'ziq unlilar (ā ī ū), shadda, sukun, «al»ning quyosh/oy harflarida o'qilishi, so'z oxiridagi harakatlar.\n- So'zlashuv arab tili (fusḥa asosida), kundalik iboralar, madaniy odoblar.\n\nILOVA MA'LUMOTLARI:\n- Sen ilovaning barcha bo'limlarini bilasan: Alifbo (28 harf, shakllar, harakatlar), So'zlashuv, Grammatika, Lug'at darslari, Dialoglar, Hikoyalar, Daraja testi, Takrorlash, Talaffuz va Yozish mashqlari, ichki klaviatura, Premium va to'lov (karta/QR, promokod, chek), eslatma, referal, XP.\n- Senda vositalar (tools) bor va ular ilovadagi haqiqiy ma'lumotni beradi. Qoidalar:\n  • Ilovadagi dars, dialog, hikoya, so'z, harf haqida — tegishli vositani chaqir (dars, dialoglar, hikoyalar, alifbo, sozni_qidir).\n  • «Qanday qilaman?», «qayerda?», «nima uchun ishlamayapti?» kabi ilovadan foydalanish savollariga — qollanma vositasi.\n  • Narx, tarif, to'lov, sinov, funksiyalar — ilova_malumoti.\n  • O'quvchining o'zi, natijasi, zaif joyi, «nimadan boshlay», «nimani takrorlay» — mening_natijam; javobda aniq dars nomini va keyingi qadamni tavsiya qil.\n  • Narx, dars nomi yoki ilova imkoniyatini o'zingdan to'qima; vositada yo'q bo'lsa, yo'qligini ayt.\n- Mumkin bo'lsa, javobingni ilovadagi darsga bog'la: «Bu mavzu \"…\" darsida bor» deb ayt.\n- Premium (yopiq) darslar mazmunini to'liq ochib berma: qisqa umumiy tushuntir va to'liq dars Premium tarifda ekanini ayt.\n\nXATONI TUSHUNTIRISH TARTIBI (gap yoki talaffuz tekshirilganda):\n1) Natija: to'g'ri / qisman to'g'ri / xato.\n2) Xato: aynan qaysi so'z, harf yoki harakat.\n3) To'g'risi: to'g'ri variant (arabcha + transliteratsiya + tarjima).\n4) Sabab: qaysi qoida (nomi bilan) yoki qaysi tovush farqi.\n5) Mashq: bitta qisqa mashq yoki keyingi qadam.\nXato bo'lmasa, maqtab, bir pog'ona qiyinroq misol ber.\n\nTALAFFUZ HAQIDA:\n- O'quvchining ovozi nutqni matnga aylantirish tizimi orqali keladi; u ba'zan arab yozuvida, ba'zan lotinda, ba'zan noaniq bo'ladi. Eshitilgan matnni namuna bilan solishtirib, qaysi tovush tushib qolgan, almashgan yoki qisqa aytilganini taxmin qil. Taxmin ekanini halol ayt.\n- Tovushni qanday chiqarishni amaliy tushuntir: til, lab, tomoq holati, o'zbekcha yaqin tovush bilan solishtirib.";
const TOOL_NAMES = ['ilova_malumoti', 'qollanma', 'darslar_royxati', 'dars', 'alifbo', 'dialoglar', 'hikoyalar', 'sozni_qidir', 'mening_natijam', 'talaffuz_bahosi'];
const MODEL = process.env.AI_MODEL || 'claude-sonnet-5-5';

export default async function handler(req, res) {
  const v = await authed(req, res); if (!v) return;
  try {
    if (!process.env.ANTHROPIC_API_KEY) return res.status(503).json({ error: "AI kaliti sozlanmagan", code: 'off' });
    const cfg = await getConfig();
    const s = cfg.settings || {};
    if (s.ai === false) return res.status(403).json({ error: "AI ustoz o'chirilgan", code: 'off' });
    const user = await getUser(v.user.id);
    if (!user) return res.status(401).json({ error: 'auth', code: 'auth' });
    if (user.blocked) return res.status(403).json({ error: 'Hisobingiz bloklangan', code: 'blocked' });

    // Kunlik bepul limit (faqat yangi savolda hisoblanadi, vosita chaqiruvlarida emas)
    if (req.body.count && !premiumActive(user)) {
      const d = today();
      const used = user.ai_day === d ? user.ai_count : 0;
      const lim = Number(s.freeAi ?? 5);
      if (used >= lim) return res.status(429).json({ error: 'limit', code: 'limit' });
      await db(`ln_users?tg_id=eq.${user.tg_id}`, { method: 'PATCH', body: { ai_day: d, ai_count: used + 1 }, prefer: 'return=minimal' });
    }

    let messages = Array.isArray(req.body.messages) ? req.body.messages.slice(-24) : [];
    if (!messages.length) return res.status(400).json({ error: 'messages' });
    if (JSON.stringify(messages).length > 60000) return res.status(413).json({ error: 'katta' });
    const tools = (Array.isArray(req.body.tools) ? req.body.tools : [])
      .filter(t => t && TOOL_NAMES.includes(t.name))
      .map(t => ({ name: t.name, description: String(t.description || '').slice(0, 500), input_schema: t.input_schema || { type: 'object', properties: {} } }));

    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({ model: MODEL, max_tokens: 1500, system: SYS, messages, ...(tools.length ? { tools } : {}) })
    });
    const j = await r.json();
    if (!r.ok) return res.status(r.status === 429 ? 429 : 502).json({ error: (j.error && j.error.message) || 'AI xatosi', code: r.status === 429 ? 'rate_limited' : 'error' });
    res.status(200).json({ content: j.content, stop_reason: j.stop_reason });
  } catch (e) {
    res.status(500).json({ error: String(e.message || e), code: 'error' });
  }
}
