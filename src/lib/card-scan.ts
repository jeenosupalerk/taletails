import { looseKey, normText } from "@/lib/market-price";

/**
 * สแกนการ์ด: ชนิดข้อมูล + กติกาจับคู่กับการ์ดในร้าน (ไม่มีการเรียกเครือข่ายในไฟล์นี้)
 */

export type CardLang = "ja" | "th" | "en";

export const LANG_LABEL: Record<CardLang, string> = { ja: "ญี่ปุ่น", th: "ไทย", en: "อังกฤษ" };

/** ข้อมูลที่ลูกค้ายืนยันแล้ว ใช้ค้นหาและส่งคำขอ */
export interface CardIdentity {
  name: string;
  setCode: string;
  cardNo: string;
  language: CardLang;
}

/** ผลที่ AI อ่านได้ — ช่องที่อ่านไม่ออกเป็นค่าว่าง ห้ามเดา */
export interface CardRead {
  name: string;
  setCode: string;
  cardNo: string;
  language: CardLang | null;
}

export interface TcgdexCard {
  name: string;
  setName: string;
  image: string | null;
}

export interface ShopCandidate {
  id: string;
  name: string;
  setName: string | null;
  cardNo: string | null;
  language: string | null;
}

export function toLang(v?: string | null): CardLang | null {
  const s = (v ?? "").trim().toLowerCase();
  if (!s) return null;
  if (/^(ja|jp|jpn|japan)|ญี่ปุ่น|日本/.test(s)) return "ja";
  if (/^th|ไทย/.test(s)) return "th";
  if (/^en|อังกฤษ/.test(s)) return "en";
  return null;
}

/** "134 / 108" → "134/108" */
export const cleanCardNo = (v: string) => v.replace(/\s+/g, "").replace(/^#/, "").slice(0, 20);
export const cleanSetCode = (v: string) => v.replace(/\s+/g, "").slice(0, 20);

/** แยกเลขการ์ด — คืน null ถ้าไม่ใช่รูปแบบเลขการ์ด (ในร้านมีบางใบกรอกรหัสชุดผิดช่อง เช่น "s8t") */
export function parseCardNo(v?: string | null): { num: string; total: string } | null {
  const m = /^([a-z]{0,4}\d{1,4})(?:\/([a-z0-9-]{1,8}))?$/i.exec(cleanCardNo(v ?? ""));
  if (!m) return null;
  const strip = (s: string) => s.toLowerCase().replace(/^([a-z]*)0+(?=\d)/, "$1");
  return { num: strip(m[1]!), total: strip(m[2] ?? "") };
}

/** รหัสชุดที่อยู่หน้าชื่อชุดในร้าน เช่น "Sv4at ไชนีเทรเชอร์ EX" → "sv4at" */
const codeInSetName = (setName?: string | null) =>
  /^([a-z]{1,3}\d{1,2}[a-z]{0,2})(?=\s|$)/i.exec((setName ?? "").trim())?.[1]?.toLowerCase() ?? "";

// คีย์บอร์ดไทยพิมพ์ "แ" เป็น "เ" สองตัวได้ หน้าตาเหมือนกันแต่เทียบกันไม่เท่า
export const nameKey = (v?: string | null) =>
  looseKey((v ?? "").normalize("NFKC").replace(/เเ/g, "แ"));

/**
 * หาใบที่ตรงในร้าน
 * - exact: ชื่อตรง และเลขการ์ดตรง → โชว์ผลได้เลย
 * - possible: ชื่อตรงแต่ร้านไม่ได้กรอกเลขการ์ด หรือเลขตรงแต่ชื่อคนละภาษา
 *   → การ์ดชื่อเดียวกันมีหลายแบบและราคาต่างกันมาก ต้องให้ลูกค้าดูรูปแล้วเลือกเอง
 */
export function matchShopCards<T extends ShopCandidate>(card: CardIdentity, rows: T[]) {
  const exact: T[] = [];
  const possible: T[] = [];
  const name = nameKey(card.name);
  const no = parseCardNo(card.cardNo);
  const code = cleanSetCode(card.setCode).toLowerCase();

  for (const row of rows) {
    const rowLang = toLang(row.language);
    if (rowLang && rowLang !== card.language) continue;
    const rowCode = codeInSetName(row.setName);
    if (code && rowCode && code !== rowCode) continue;

    const rowNo = parseCardNo(row.cardNo);
    const sameName = Boolean(name) && nameKey(row.name) === name;
    let sameNo = false;
    if (no && rowNo) {
      sameNo = no.num === rowNo.num && (!no.total || !rowNo.total || no.total === rowNo.total);
      if (!sameNo) continue;
    }

    if (sameName && sameNo) exact.push(row);
    else if (sameName) possible.push(row);
    // เลขเต็มตรงกัน (มีเลขท้าย) แต่ชื่อคนละแบบ เช่น ร้านพิมพ์ชื่ออังกฤษ
    else if (sameNo && no?.total && rowNo?.total) possible.push(row);
  }
  return { exact, possible };
}

/** การ์ดรุ่นเดียวกันในร้าน = ชื่อ + ชุดเดียวกัน (คนละเกรดได้) */
export const sameCard = (
  a: { name: string; setName: string | null },
  b: { name: string; setName: string | null },
) => nameKey(a.name) === nameKey(b.name) && normText(a.setName) === normText(b.setName);

/** "SV3 · 134/108 · ญี่ปุ่น" ข้ามช่องที่ว่าง */
export const identityLine = (c: {
  setCode?: string | null;
  cardNo?: string | null;
  language?: CardLang | null;
}) => [c.setCode, c.cardNo, c.language ? LANG_LABEL[c.language] : null].filter(Boolean).join(" · ");
