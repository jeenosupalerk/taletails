import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";

import { supabase } from "@/integrations/supabase/client";
import {
  matchShopCards,
  type CardIdentity,
  type ShopCandidate,
  type TcgdexCard,
} from "@/lib/card-scan";
import { lookupTcgdex, readCardPhoto } from "@/lib/card-scan.functions";
import { compressImageFile } from "@/lib/image-compress";

/** การ์ดที่เปิดขาย/ประมูลอยู่จริงในร้านตอนนี้ */
export interface ShopListing extends ShopCandidate {
  image: string | null;
  grade: string | null;
  gradingCompany: string | null;
  condition: string | null;
  kind: "fixed" | "auction";
  price: number;
  endTime: string | null;
}

export type ScanResult =
  | { kind: "found"; listing: ShopListing; listings: ShopListing[] }
  | { kind: "possible"; candidates: ShopListing[]; listings: ShopListing[] }
  | { kind: "missing"; tcgdex: TcgdexCard | null };

interface Row {
  id: string;
  name: string;
  set_name: string | null;
  card_no: string | null;
  language: string | null;
  grade: string | null;
  grading_company: string | null;
  condition: string | null;
  price: number;
  images: string[] | null;
  sale_type: "fixed_price" | "auction";
  stock_quantity: number | null;
  auctions:
    { current_price: number; start_time: string | null; end_time: string; status: string }[] | null;
}

async function fetchShopListings(): Promise<ShopListing[]> {
  const rows: Row[] = [];
  // API คืนครั้งละไม่เกิน 1,000 แถว ต้องไล่จนครบ ไม่งั้นใบท้าย ๆ จะกลายเป็น "ร้านยังไม่มี"
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase
      .from("cards")
      .select(
        "id, name, set_name, card_no, language, grade, grading_company, condition, price, images, sale_type, stock_quantity, auctions (current_price, start_time, end_time, status)",
      )
      .eq("is_published", true)
      .eq("status", "available")
      .order("id")
      .range(from, from + 999);
    if (error) throw new Error("ค้นหาในร้านไม่สำเร็จ ลองอีกครั้ง");
    const page = (data ?? []) as unknown as Row[];
    rows.push(...page);
    if (page.length < 1000) break;
  }

  const now = Date.now();
  const out: ShopListing[] = [];
  for (const r of rows) {
    const auction = (r.auctions ?? []).find(
      (a) => a.status === "active" && new Date(a.end_time).getTime() > now,
    );
    if (r.sale_type === "auction" ? !auction : (r.stock_quantity ?? 1) <= 0) continue;
    out.push({
      id: r.id,
      name: r.name,
      setName: r.set_name,
      cardNo: r.card_no,
      language: r.language,
      image: r.images?.[0] ?? null,
      grade: r.grade,
      gradingCompany: r.grading_company,
      condition: r.condition,
      kind: r.sale_type === "auction" ? "auction" : "fixed",
      price: Number(auction ? auction.current_price : r.price),
      endTime: auction?.end_time ?? null,
    });
  }
  return out;
}

const toBase64 = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
    reader.onerror = () => reject(new Error("เปิดไฟล์รูปไม่ได้"));
    reader.readAsDataURL(file);
  });

/** ย่อรูปแล้วส่งให้เซิร์ฟเวอร์อ่านรหัส */
export function useReadCard() {
  const read = useServerFn(readCardPhoto);
  return useMutation({
    mutationFn: async (file: File) => {
      const small = await compressImageFile(file, 1400);
      return read({ data: { image: await toBase64(small), mime: small.type } });
    },
  });
}

/** ค้นในร้านก่อน ไม่เจอค่อยถาม TCGdex */
export function useFindCard() {
  const lookup = useServerFn(lookupTcgdex);
  return useMutation({
    mutationFn: async (card: CardIdentity): Promise<ScanResult> => {
      const listings = await fetchShopListings();
      const { exact, possible } = matchShopCards(card, listings);
      if (exact[0]) return { kind: "found", listing: exact[0], listings };
      if (possible.length) return { kind: "possible", candidates: possible, listings };
      return { kind: "missing", tcgdex: await lookup({ data: card }).catch(() => null) };
    },
  });
}

/** ลูกค้าตอบว่า "ไม่ใช่สักใบ" → ไปหน้า "ร้านยังไม่มี" พร้อมรูปจาก TCGdex */
export function useLookupTcgdex() {
  const lookup = useServerFn(lookupTcgdex);
  return useMutation({
    mutationFn: (card: CardIdentity) => lookup({ data: card }).catch(() => null),
  });
}
