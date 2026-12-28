import type { CardIdentity, TcgdexCard } from "@/lib/card-scan";

/** ใบที่กำลังจะขอให้ร้านหา — จำไว้ข้ามหน้าเข้าสู่ระบบ (หายเมื่อปิดแท็บ) */
export interface ScanDraft {
  card: CardIdentity;
  tcgdex: TcgdexCard | null;
}

const KEY = "tt-scan-draft";
/** เกินครึ่งชั่วโมงถือว่าเลิกสนใจแล้ว ไม่พากลับมาหน้าสแกนโดยไม่ได้ตั้งใจ */
const MAX_AGE = 30 * 60_000;

export function saveScanDraft(draft: ScanDraft) {
  try {
    window.sessionStorage.setItem(KEY, JSON.stringify({ ...draft, at: Date.now() }));
  } catch {
    /* โหมดส่วนตัวอาจปิดที่เก็บ — แค่ต้องสแกนใหม่หลังล็อกอิน */
  }
}

export function readScanDraft(): ScanDraft | null {
  try {
    const raw = window.sessionStorage.getItem(KEY);
    const draft = raw ? (JSON.parse(raw) as ScanDraft & { at: number }) : null;
    return draft && Date.now() - draft.at < MAX_AGE ? draft : null;
  } catch {
    return null;
  }
}

export function clearScanDraft() {
  try {
    window.sessionStorage.removeItem(KEY);
  } catch {
    /* ไม่มีอะไรให้ล้าง */
  }
}
