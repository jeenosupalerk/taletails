import { Link, createFileRoute } from "@tanstack/react-router";
import { ChevronDown, Loader2, Plus, Search } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { NewListingSheet } from "@/components/shop/NewListingSheet";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  GRADE_OPTIONS,
  gradeLabel,
  groupRequests,
  isOpenRequest,
  useAdminCardRequests,
  useLinkCardRequest,
  useSetRequestStatus,
  type RequestGroup,
} from "@/hooks/useCardRequests";
import { identityLine, LANG_LABEL, nameKey } from "@/lib/card-scan";
import { thb } from "@/lib/cart";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/admin/requests")({
  component: AdminRequestsPage,
});

const SORTS = [
  { id: "people", label: "คนขอมากสุด" },
  { id: "latest", label: "ล่าสุด" },
  { id: "budget", label: "งบสูงสุด" },
] as const;
type Sort = (typeof SORTS)[number]["id"];

const COLS =
  "xl:grid xl:grid-cols-[minmax(0,1.5fr)_56px_minmax(0,1fr)_96px_132px_190px] xl:items-center xl:gap-3";

function AdminRequestsPage() {
  const { data, isLoading, error, refetch } = useAdminCardRequests();
  const link = useLinkCardRequest();
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<Sort>("people");
  const [listing, setListing] = useState<RequestGroup | null>(null);
  const [rejecting, setRejecting] = useState<RequestGroup | null>(null);

  const rows = data ?? [];
  const groups = groupRequests(rows);
  const openRows = rows.filter(isOpenRequest);
  const monthAgo = Date.now() - 30 * 86_400_000;
  const kpis = [
    {
      label: "ใหม่ ยังไม่เปิดดู",
      value: groups.filter((g) => g.status === "new").length,
      hot: true,
    },
    { label: "กำลังหา", value: groups.filter((g) => g.status === "searching").length },
    {
      label: "หาได้แล้ว (30 วัน)",
      value: new Set(
        rows
          .filter((r) => r.status === "found" && new Date(r.updated_at).getTime() > monthAgo)
          .map((r) => r.card_key),
      ).size,
    },
    { label: "คนรอทั้งหมด", value: new Set(openRows.map((r) => r.user_id)).size },
  ];

  const term = nameKey(q);
  const shown = groups
    .filter(
      (g) =>
        !term ||
        nameKey([g.card.card_name, g.card.set_code, g.card.card_no].join(" ")).includes(term),
    )
    .sort(
      (a, b) =>
        // ปิดแล้วอยู่ท้ายเสมอ
        Number(b.open) - Number(a.open) ||
        (sort === "people"
          ? b.requests.length - a.requests.length
          : sort === "budget"
            ? (b.maxBudget ?? 0) - (a.maxBudget ?? 0)
            : 0) ||
        b.latestAt - a.latestAt,
    );

  if (isLoading) return <Skeleton className="h-64 w-full rounded-2xl" />;
  if (error) {
    return (
      <div className="rounded-2xl border border-dashed border-border px-6 py-12 text-center">
        <p className="text-sm text-muted-foreground">{error.message}</p>
        <Button
          variant="secondary"
          className="mt-4 min-h-11 rounded-xl"
          onClick={() => void refetch()}
        >
          ลองอีกครั้ง
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-xl font-semibold">คำขอหาการ์ด</h2>
        <div className="relative w-full sm:w-72">
          <Search className="absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            aria-label="ค้นชื่อการ์ด หรือรหัส"
            placeholder="ค้นชื่อการ์ด หรือรหัส"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="min-h-11 rounded-xl pl-10"
          />
        </div>
      </div>

      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {kpis.map((k) => (
          <div
            key={k.label}
            className={cn(
              "flex flex-col-reverse rounded-2xl border bg-card p-4",
              k.hot && k.value > 0 ? "border-primary" : "border-border",
            )}
          >
            <dt className="text-[13px] text-muted-foreground">{k.label}</dt>
            <dd className="text-2xl font-bold tabular-nums">{k.value}</dd>
          </div>
        ))}
      </dl>

      <div className="flex flex-wrap gap-2" role="group" aria-label="เรียงตาม">
        {SORTS.map((s) => (
          <button
            key={s.id}
            type="button"
            aria-pressed={sort === s.id}
            onClick={() => setSort(s.id)}
            className={cn(
              "min-h-11 rounded-full border px-4 text-sm font-semibold",
              sort === s.id
                ? "border-foreground bg-foreground text-background"
                : "border-border bg-card text-muted-foreground",
            )}
          >
            {s.label}
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-border px-6 py-12 text-center text-sm text-muted-foreground">
          {q ? "ไม่พบคำขอที่ค้นหา" : "ยังไม่มีคำขอ"}
        </p>
      ) : (
        <div>
          <div aria-hidden className={cn("hidden px-3 pb-2 text-xs text-muted-foreground", COLS)}>
            {["การ์ด", "คนขอ", "เกรดที่ขอ", "งบสูงสุด", "สถานะ", "จัดการ"].map((h) => (
              <span key={h}>{h}</span>
            ))}
          </div>
          <ul className="space-y-2.5">
            {shown.map((g) => (
              <GroupRow
                key={g.key}
                group={g}
                onList={() => setListing(g)}
                onReject={() => setRejecting(g)}
              />
            ))}
          </ul>
        </div>
      )}

      {listing && (
        <NewListingSheet
          key={listing.key}
          open
          onOpenChange={(o) => !o && setListing(null)}
          prefill={{
            name: listing.card.card_name,
            setName: listing.card.set_code ?? "",
            cardNo: listing.card.card_no ?? "",
            language: LANG_LABEL[listing.card.language],
          }}
          onCreated={(cardId) =>
            link.mutate(
              { cardKey: listing.key, cardId },
              {
                onSuccess: (n) =>
                  toast.success(n ? `แจ้งลูกค้าแล้ว ${n} คน` : "ระบบจะแจ้งลูกค้าเมื่อเปิดขาย"),
                onError: (e) => toast.error(`ลงขายแล้ว แต่แจ้งลูกค้าไม่สำเร็จ: ${e.message}`),
              },
            )
          }
        />
      )}
      {rejecting && <RejectDialog group={rejecting} onClose={() => setRejecting(null)} />}
    </div>
  );
}

function GroupRow({
  group: g,
  onList,
  onReject,
}: {
  group: RequestGroup;
  onList: () => void;
  onReject: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const setStatus = useSetRequestStatus();
  const grades = GRADE_OPTIONS.map((o) => ({
    label: o.label,
    n: g.requests.filter((r) => r.grades.includes(o.value)).length,
  })).filter((x) => x.n > 0);

  const change = (status: "new" | "searching") =>
    setStatus.mutate({ cardKey: g.key, status }, { onError: (e) => toast.error(e.message) });

  return (
    <li
      className={cn(
        "rounded-2xl border bg-card p-3",
        g.status === "new" ? "border-primary/60" : "border-border",
      )}
    >
      <div className={cn("space-y-3 xl:space-y-0", COLS)}>
        <div className="flex min-w-0 items-center gap-3">
          <span className="h-14 w-10 shrink-0 overflow-hidden rounded bg-tile">
            {g.card.image_url && (
              <img
                src={g.card.image_url}
                alt=""
                loading="lazy"
                className="h-full w-full object-cover"
              />
            )}
          </span>
          <div className="min-w-0">
            <p className="truncate font-semibold">{g.card.card_name}</p>
            <p className="truncate text-xs text-muted-foreground">
              {identityLine({
                setCode: g.card.set_code,
                cardNo: g.card.card_no,
                language: g.card.language,
              })}
            </p>
          </div>
        </div>
        <Cell label="คนขอ">
          <strong className="tabular-nums">{g.requests.length}</strong>
        </Cell>
        <Cell label="เกรดที่ขอ">{grades.map((x) => `${x.label} ${x.n}`).join(" · ")}</Cell>
        <Cell label="งบสูงสุด">
          <span className="tabular-nums">{g.maxBudget ? thb.format(g.maxBudget) : "ไม่ระบุ"}</span>
        </Cell>
        {g.open ? (
          <select
            aria-label={`สถานะ ${g.card.card_name}`}
            value={g.status}
            disabled={setStatus.isPending}
            onChange={(e) => {
              const v = e.target.value;
              if (v === "unavailable") onReject();
              else if (v === "new" || v === "searching") change(v);
            }}
            className="min-h-11 w-full rounded-xl border border-input bg-card px-3 text-sm"
          >
            <option value="new">ใหม่</option>
            <option value="searching">กำลังหา</option>
            {/* หาได้แล้วมาจากการลงขายเท่านั้น ลูกค้าจะได้มีสินค้าให้กดดูเสมอ */}
            <option value="found" disabled>
              หาได้แล้ว (กดลงขาย)
            </option>
            <option value="unavailable">หาไม่ได้</option>
          </select>
        ) : (
          <span className="text-sm font-semibold">
            {g.status === "found" ? `หาได้แล้ว · แจ้ง ${g.requests.length} คน` : "หาไม่ได้"}
          </span>
        )}
        <div className="flex gap-2">
          <Button
            variant="ghost"
            aria-expanded={expanded}
            onClick={() => {
              setExpanded(!expanded);
              // เปิดดูแล้ว = ไม่ใช่ "ใหม่ ยังไม่เปิดดู" อีกต่อไป (ลูกค้าเห็นคำว่า ร้านกำลังหา เหมือนเดิม)
              if (!expanded && g.status === "new") change("searching");
            }}
            className="min-h-11 rounded-xl px-3"
          >
            ดูคนขอ
            <ChevronDown className={cn("h-4 w-4 transition-transform", expanded && "rotate-180")} />
          </Button>
          {g.open ? (
            <Button onClick={onList} className="min-h-11 rounded-xl px-3">
              <Plus className="h-4 w-4" />
              ลงขาย
            </Button>
          ) : (
            g.linkedCard && (
              <Button asChild variant="secondary" className="min-h-11 rounded-xl px-3">
                {g.linkedCard.sale_type === "auction" ? (
                  <Link to="/card/$id" params={{ id: g.linkedCard.id }}>
                    ดูสินค้า
                  </Link>
                ) : (
                  <Link to="/product/$id" params={{ id: g.linkedCard.id }}>
                    ดูสินค้า
                  </Link>
                )}
              </Button>
            )
          )}
        </div>
      </div>

      {expanded && (
        <ul className="mt-3 divide-y divide-border rounded-xl bg-secondary/60 px-3 text-sm">
          {g.requests.map((r) => (
            <li
              key={r.id}
              className="grid gap-x-3 gap-y-0.5 py-2.5 sm:grid-cols-[1fr_1fr_90px_2fr]"
            >
              <span className="truncate font-semibold">{r.users?.username ?? "สมาชิก"}</span>
              <span>{r.grades.map(gradeLabel).join(", ")}</span>
              <span className="tabular-nums">
                {r.budget ? thb.format(Number(r.budget)) : "ไม่ระบุงบ"}
              </span>
              <span className="break-words text-muted-foreground">{r.note ?? ""}</span>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

function Cell({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-3 text-sm">
      <span className="text-muted-foreground xl:hidden">{label}</span>
      <span className="text-right xl:text-left">{children}</span>
    </div>
  );
}

/** หาไม่ได้ = แจ้งลูกค้าทุกคนที่ขอ จึงให้ใส่เหตุผลและกดยืนยันก่อน */
function RejectDialog({ group, onClose }: { group: RequestGroup; onClose: () => void }) {
  const [note, setNote] = useState("");
  const setStatus = useSetRequestStatus();
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="rounded-3xl sm:max-w-md">
        <DialogTitle>แจ้งว่าหาไม่ได้</DialogTitle>
        <DialogDescription>
          ลูกค้า {group.requests.length} คนที่ขอ {group.card.card_name} จะได้รับแจ้ง
        </DialogDescription>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            setStatus.mutate(
              { cardKey: group.key, status: "unavailable", note },
              {
                onSuccess: () => {
                  toast.success("แจ้งลูกค้าแล้ว");
                  onClose();
                },
                onError: (err) => toast.error(err.message),
              },
            );
          }}
        >
          <div className="space-y-2">
            <label htmlFor="reject-note" className="text-sm font-semibold">
              เหตุผล <span className="font-normal text-muted-foreground">ไม่ใส่ก็ได้</span>
            </label>
            <Input
              id="reject-note"
              value={note}
              maxLength={200}
              onChange={(e) => setNote(e.target.value)}
              placeholder="เช่น ราคาตลาดเกินงบ"
              className="min-h-11 rounded-xl"
            />
          </div>
          <Button
            type="submit"
            disabled={setStatus.isPending}
            className="min-h-11 w-full rounded-xl"
          >
            {setStatus.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            แจ้งลูกค้า
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
