import { createServerFn } from "@tanstack/react-start";

import { cleanCardNo, cleanSetCode, type CardIdentity, type CardRead } from "./card-scan";

/** รูปหลังย่อแล้วราว 200–500 KB เพดาน 3 MB (base64 ยาวกว่าไฟล์จริง ~1.33 เท่า) */
const MAX_BASE64 = 4_000_000;

export type ReadCardResult =
  | { ok: true; card: CardRead }
  | { ok: false; reason: "not_ready" | "limit" | "unreadable" | "failed" };

/** อ่านรหัสจากรูปการ์ด — ผู้เยี่ยมชมใช้ได้ จำกัดจำนวนที่เซิร์ฟเวอร์ และไม่บันทึกรูป */
export const readCardPhoto = createServerFn({ method: "POST" })
  .inputValidator((input: { image: string; mime: string }) => {
    if (
      typeof input?.image !== "string" ||
      !input.image ||
      input.image.length > MAX_BASE64 ||
      !["image/jpeg", "image/png", "image/webp"].includes(input.mime)
    ) {
      throw new Error("ไฟล์รูปใช้ไม่ได้ ลองเลือกรูปใหม่");
    }
    return input;
  })
  .handler(async ({ data }): Promise<ReadCardResult> => {
    const { allowScan, geminiKey, readCardWithGemini } = await import("./card-scan.server");
    if (!geminiKey()) return { ok: false, reason: "not_ready" };
    if (!allowScan()) return { ok: false, reason: "limit" };
    try {
      const card = await readCardWithGemini(data.image, data.mime);
      if (!card.name && !card.cardNo) return { ok: false, reason: "unreadable" };
      return { ok: true, card };
    } catch (e) {
      console.error("[scan] อ่านรูปไม่สำเร็จ", e instanceof Error ? e.message : e);
      return { ok: false, reason: "failed" };
    }
  });

/** ชื่อ + รูปการ์ดจาก TCGdex สำหรับใบที่ร้านไม่มี */
export const lookupTcgdex = createServerFn({ method: "POST" })
  .inputValidator((input: CardIdentity): CardIdentity => {
    if (!["ja", "th", "en"].includes(input?.language)) throw new Error("ภาษาไม่ถูกต้อง");
    return {
      name: String(input.name ?? "").slice(0, 120),
      setCode: cleanSetCode(String(input.setCode ?? "")),
      cardNo: cleanCardNo(String(input.cardNo ?? "")),
      language: input.language,
    };
  })
  .handler(async ({ data }) => {
    const { allowLookup, findInTcgdex } = await import("./card-scan.server");
    return allowLookup() ? findInTcgdex(data) : null;
  });
