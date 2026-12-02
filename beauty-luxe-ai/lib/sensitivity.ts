// “Menga to'g'ri kelmaydi” — mijoz belgilagan sezgirliklar va mahsulot tarkibi bo'yicha tekshiruv.
// Aniqlik admin kiritgan tarkib (ingrediyentlar) to'liqligiga bog'liq — shuning uchun yakuniy ishonch emas, ehtiyot chorasi.
import type { Product } from "./types";

export interface Sensitivity {
  id: string;
  label: string;
  note?: string;
  words: string[];
  /** bu so'zlar bo'lsa — mos kelmaslik emas (masalan, “atirsiz”) */
  except?: string[];
  tags?: string[];
}

export const SENSITIVITIES: Sensitivity[] = [
  { id: "fragrance", label: "Hid / atir qo‘shimchalari", words: ["parfyum", "fragrance", "atir ", "hidi", "mushk", "efir moy"], except: ["atirsiz", "hidsiz"] },
  { id: "alcohol", label: "Spirt", words: ["spirt", "alcohol denat", "etanol"], except: ["spirtsiz"] },
  { id: "acids", label: "Kislotalar (AHA / BHA)", words: ["salitsil", "glikol", "sut kislota", "mandel"], tags: ["AHA", "BHA"] },
  { id: "retinoid", label: "Retinol / retinal", words: ["retinol", "retinal", "retinoid"], tags: ["retinoid"] },
  { id: "vitc", label: "C vitamini (askorbin)", words: ["askorbin", "c vitamini", "vitamin c"] },
  { id: "niacinamide", label: "Niatsinamid", words: ["niatsinamid", "niacinamide"] },
  { id: "lanolin", label: "Lanolin", words: ["lanolin"] },
  { id: "bee", label: "Asal va asal mumi", words: ["asal"] },
  { id: "nuts", label: "Yong‘oq va urug‘ moylari (shi, bodom)", words: ["shi yog", "bodom", "yong'oq moy", "yong‘oq moy", "makadamiya"] },
  { id: "silicone", label: "Silikonlar", words: ["silikon", "dimetikon"] },
  {
    id: "pregnancy",
    label: "Homiladorlik / emizish davri",
    note: "Retinoidlar va yuqori konsentratsiyali salitsil kislota tavsiya qilinmaydi. Har qanday yangi vosita bo‘yicha shifokoringiz bilan maslahatlashing.",
    words: ["retinol", "retinal", "salitsil kislotasi 2%"],
    tags: ["retinoid", "BHA"]
  }
];

const norm = (s: string) => s.toLowerCase().replace(/[‘’ʻʼ`]/g, "'");

/** Mahsulot mijoz belgilagan sezgirliklarga to'g'ri kelmasa — sabablar ro'yxati (bo'sh bo'lsa — muammo topilmadi) */
export function conflicts(p: Product, ids: string[] | undefined): string[] {
  if (!ids?.length) return [];
  // atirlar o'zi hid — “hid” sezgirligida faqat teriga suriladigan mahsulotlar tekshiriladi
  const text = norm(`${p.name} ${p.description} ${p.ingredients ?? ""} ${p.tags.join(" ")}`);
  const out: string[] = [];
  for (const id of ids) {
    const s = SENSITIVITIES.find((x) => x.id === id);
    if (!s) continue;
    if (id === "fragrance" && p.category === "atir") continue;
    const tagHit = s.tags?.some((t) => p.tags.includes(t));
    let wordHit = s.words.some((w) => text.includes(norm(w)));
    if (wordHit && s.except?.some((e) => text.includes(norm(e)))) wordHit = false;
    if (tagHit || wordHit) out.push(s.label);
  }
  return out;
}

export const isSafe = (p: Product, ids?: string[], avoidProducts?: string[]) => !avoidProducts?.includes(p.id) && conflicts(p, ids).length === 0;
