import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";

import { supabase } from "@/integrations/supabase/client";
import { useAuthUserId } from "@/hooks/useCardDetail";
import type { CardIdentity, CardLang } from "@/lib/card-scan";
import { flushPendingPush } from "@/lib/push.functions";

/** คำขอหาการ์ด (SQL: patches/2026-12-28_card_requests.sql) */
export type RequestStatus = "new" | "searching" | "found" | "unavailable" | "cancelled";
export type RequestGrade = "raw" | "SQC" | "PSA" | "BGS_CGC" | "any";

export const GRADE_OPTIONS: { value: RequestGrade; label: string }[] = [
  { value: "raw", label: "ไม่เกรด" },
  { value: "SQC", label: "SQC" },
  { value: "PSA", label: "PSA" },
  { value: "BGS_CGC", label: "BGS / CGC" },
  { value: "any", label: "แบบไหนก็ได้" },
];
export const gradeLabel = (g: RequestGrade) => GRADE_OPTIONS.find((o) => o.value === g)?.label ?? g;

export interface CardRequest {
  id: string;
  user_id: string;
  card_name: string;
  set_code: string | null;
  card_no: string | null;
  language: CardLang;
  image_url: string | null;
  grades: RequestGrade[];
  budget: number | null;
  note: string | null;
  status: RequestStatus;
  shop_note: string | null;
  card_id: string | null;
  card_key: string;
  created_at: string;
  updated_at: string;
  cards: { id: string; sale_type: "auction" | "fixed_price" } | null;
  users?: { username: string | null } | null;
}

export const isOpenRequest = (r: Pick<CardRequest, "status">) =>
  r.status === "new" || r.status === "searching";

const COLUMNS =
  "id, user_id, card_name, set_code, card_no, language, image_url, grades, budget, note, status, shop_note, card_id, card_key, created_at, updated_at, cards (id, sale_type)";

/** ตาราง/ฟังก์ชันยังไม่มีในฐานข้อมูล = ยังไม่ได้ apply SQL บอกให้ตรงแทนข้อความอังกฤษ */
function fail(error: { code?: string; message: string }): never {
  if (["PGRST202", "PGRST205", "42P01", "42883"].includes(error.code ?? "")) {
    throw new Error("ระบบคำขอหาการ์ดยังไม่เปิดใช้งาน");
  }
  // P0001 = ข้อความไทยที่ฟังก์ชันในฐานข้อมูลตั้งใจบอกผู้ใช้ นอกนั้นเป็นข้อความระบบ
  if (error.code === "P0001") throw new Error(error.message);
  console.error("[card-requests]", error.code, error.message);
  throw new Error("ทำรายการไม่สำเร็จ ลองอีกครั้ง");
}

export function useMyCardRequests() {
  const userId = useAuthUserId();
  return useQuery({
    queryKey: ["card-requests", "mine", userId],
    enabled: Boolean(userId),
    queryFn: async () => {
      // กรองเจ้าของเสมอ เพราะบัญชีแอดมินอ่านของทุกคนได้
      const { data, error } = await supabase
        .from("card_requests" as never)
        .select(COLUMNS)
        .eq("user_id", userId!)
        .neq("status", "cancelled")
        .order("created_at", { ascending: false })
        .limit(200);
      if (error) fail(error);
      return (data ?? []) as unknown as CardRequest[];
    },
  });
}

/** จำนวนคนที่อยากได้ใบเดียวกัน — นับไม่ได้ให้ซ่อน ไม่แสดงเลขเดา */
export function useCardRequestCount(card: CardIdentity) {
  return useQuery({
    queryKey: ["card-requests", "count", card],
    retry: false,
    queryFn: async () => {
      const { data, error } = await supabase.rpc(
        "card_request_count" as never,
        {
          p_language: card.language,
          p_set_code: card.setCode,
          p_card_no: card.cardNo,
          p_card_name: card.name,
        } as never,
      );
      if (error) fail(error);
      return Number(data ?? 0);
    },
  });
}

export interface NewCardRequest {
  card: CardIdentity;
  imageUrl: string | null;
  grades: RequestGrade[];
  budget: number | null;
  note: string;
}

export function useSubmitCardRequest() {
  const queryClient = useQueryClient();
  const flush = useServerFn(flushPendingPush);
  return useMutation({
    mutationFn: async (input: NewCardRequest) => {
      const { error } = await supabase.rpc(
        "submit_card_request" as never,
        {
          p_card_name: input.card.name,
          p_language: input.card.language,
          p_grades: input.grades,
          p_set_code: input.card.setCode,
          p_card_no: input.card.cardNo,
          p_image_url: input.imageUrl,
          p_budget: input.budget,
          p_note: input.note,
        } as never,
      );
      if (error) fail(error);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["card-requests"] });
      void flush().catch(() => undefined);
    },
  });
}

export function useCancelCardRequest() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.rpc(
        "cancel_card_request" as never,
        { p_request_id: id } as never,
      );
      if (error) fail(error);
    },
    onSettled: () => void queryClient.invalidateQueries({ queryKey: ["card-requests"] }),
  });
}

/* ---------- หลังบ้าน ---------- */

/** คำขอของการ์ดใบเดียวกันรวมเป็นแถวเดียว */
export interface RequestGroup {
  key: string;
  card: CardRequest;
  /** คำขอที่ยังเปิดอยู่ ถ้าไม่มีเลยเป็นคำขอที่ปิดแล้ว */
  requests: CardRequest[];
  open: boolean;
  status: RequestStatus;
  maxBudget: number | null;
  latestAt: number;
  linkedCard: CardRequest["cards"];
}

export function groupRequests(rows: CardRequest[]): RequestGroup[] {
  const map = new Map<string, CardRequest[]>();
  for (const r of rows) {
    const list = map.get(r.card_key);
    if (list) list.push(r);
    else map.set(r.card_key, [r]);
  }
  return [...map].map(([key, all]) => {
    const openRows = all.filter(isOpenRequest);
    const latest = all.reduce((a, b) => (a.updated_at > b.updated_at ? a : b));
    // ปิดแล้ว: แสดงเฉพาะผลล่าสุด ไม่ปนคนที่หาได้กับหาไม่ได้
    const requests = openRows.length ? openRows : all.filter((r) => r.status === latest.status);
    const budgets = requests.flatMap((r) => (r.budget === null ? [] : [Number(r.budget)]));
    return {
      key,
      card: requests.find((r) => r.image_url) ?? requests[0]!,
      requests,
      open: openRows.length > 0,
      status: openRows.some((r) => r.status === "new")
        ? "new"
        : openRows.length
          ? "searching"
          : latest.status,
      maxBudget: budgets.length ? Math.max(...budgets) : null,
      latestAt: Math.max(...requests.map((r) => new Date(r.created_at).getTime())),
      linkedCard: requests.find((r) => r.cards)?.cards ?? null,
    };
  });
}

export function useAdminCardRequests() {
  return useQuery({
    queryKey: ["card-requests", "admin"],
    refetchInterval: 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("card_requests" as never)
        .select(`${COLUMNS}, users (username)`)
        .neq("status", "cancelled")
        .order("created_at", { ascending: false })
        .limit(1000);
      if (error) fail(error);
      return (data ?? []) as unknown as CardRequest[];
    },
  });
}

export function useSetRequestStatus() {
  const queryClient = useQueryClient();
  const flush = useServerFn(flushPendingPush);
  return useMutation({
    mutationFn: async (input: {
      cardKey: string;
      status: "new" | "searching" | "unavailable";
      note?: string | undefined;
    }) => {
      const { error } = await supabase.rpc(
        "admin_set_card_request_status" as never,
        {
          p_card_key: input.cardKey,
          p_status: input.status,
          p_shop_note: input.note ?? null,
        } as never,
      );
      if (error) fail(error);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["card-requests"] });
      void flush().catch(() => undefined);
    },
  });
}

/** ผูกคำขอกับสินค้าที่เพิ่งลงขาย คืนจำนวนคนที่ได้รับแจ้ง (0 = สินค้ายังเป็นร่าง) */
export function useLinkCardRequest() {
  const queryClient = useQueryClient();
  const flush = useServerFn(flushPendingPush);
  return useMutation({
    mutationFn: async (input: { cardKey: string; cardId: string }) => {
      const { data, error } = await supabase.rpc(
        "admin_link_card_request" as never,
        { p_card_key: input.cardKey, p_card_id: input.cardId } as never,
      );
      if (error) fail(error);
      return Number(data ?? 0);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["card-requests"] });
      void flush().catch(() => undefined);
    },
  });
}
