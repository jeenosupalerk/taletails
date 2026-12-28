import { Link, createFileRoute } from "@tanstack/react-router";
import { ScanLine } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { PageShell } from "@/components/site/PageShell";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Skeleton } from "@/components/ui/skeleton";
import {
  gradeLabel,
  isOpenRequest,
  useCancelCardRequest,
  useMyCardRequests,
  type CardRequest,
} from "@/hooks/useCardRequests";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/utils";

const SITE_URL = "https://www.taletails-trade.com";
const title = "คำขอหาการ์ด | Taletails";
const description = "การ์ดที่คุณให้ร้านช่วยหา และสถานะล่าสุด";

export const Route = createFileRoute("/requests")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { name: "robots", content: "noindex" },
    ],
    links: [{ rel: "canonical", href: `${SITE_URL}/requests` }],
  }),
  component: RequestsPage,
});

const thDate = new Intl.DateTimeFormat("th-TH", { day: "numeric", month: "short" });

const FILTERS = [
  { id: "all", label: "ทั้งหมด", test: () => true },
  { id: "open", label: "กำลังหา", test: isOpenRequest },
  { id: "found", label: "หาได้แล้ว", test: (r: CardRequest) => r.status === "found" },
] as const;

function RequestsPage() {
  const { isAuthenticated } = useAuth();
  const requests = useMyCardRequests();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["id"]>("all");

  // หาได้แล้วขึ้นก่อน เพราะเป็นรายการที่ลูกค้าต้องไปทำต่อ
  const rows = [...(requests.data ?? [])].sort(
    (a, b) => Number(b.status === "found") - Number(a.status === "found"),
  );
  const shown = rows.filter(FILTERS.find((f) => f.id === filter)!.test);

  return (
    <PageShell
      title="คำขอหาการ์ด"
      description="การ์ดที่ให้ร้านหาให้"
      icon={ScanLine}
      trail={[{ label: "บัญชี", to: "/profile" }]}
    >
      <section className="mx-auto max-w-3xl space-y-4 px-4 py-6 pb-10 sm:px-6 lg:px-8">
        {!isAuthenticated ? (
          <Empty text="เข้าสู่ระบบเพื่อดูคำขอของคุณ">
            <Link to="/auth">เข้าสู่ระบบ</Link>
          </Empty>
        ) : requests.isLoading ? (
          <div className="space-y-3" aria-busy="true">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-24 w-full rounded-2xl" />
            ))}
          </div>
        ) : requests.error ? (
          <div className="rounded-3xl border border-dashed border-destructive/40 px-6 py-14 text-center">
            <p className="text-sm text-muted-foreground">{requests.error.message}</p>
            <Button
              className="mt-4 min-h-11 rounded-xl px-5"
              onClick={() => void requests.refetch()}
            >
              ลองอีกครั้ง
            </Button>
          </div>
        ) : rows.length === 0 ? (
          <Empty text="ยังไม่มีคำขอ สแกนการ์ดที่อยากได้ แล้วให้ร้านช่วยหา">
            <Link to="/scan">สแกนการ์ด</Link>
          </Empty>
        ) : (
          <>
            <div className="flex flex-wrap gap-2">
              {FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={filter === f.id}
                  onClick={() => setFilter(f.id)}
                  className={cn(
                    "min-h-11 rounded-full border px-4 text-sm font-semibold",
                    filter === f.id
                      ? "border-foreground bg-foreground text-background"
                      : "border-border bg-card text-muted-foreground",
                  )}
                >
                  {f.label} {rows.filter(f.test).length}
                </button>
              ))}
            </div>
            {shown.length ? (
              <ul className="space-y-3">
                {shown.map((r) => (
                  <RequestRow key={r.id} request={r} />
                ))}
              </ul>
            ) : (
              <p className="py-12 text-center text-sm text-muted-foreground">
                ไม่มีรายการในหมวดนี้
              </p>
            )}
            {shown.some(isOpenRequest) && (
              <p className="hidden text-center text-xs text-muted-foreground pointer-coarse:block">
                ปัดรายการไปทางซ้ายเพื่อยกเลิกคำขอ
              </p>
            )}
          </>
        )}
      </section>
    </PageShell>
  );
}

function Empty({ text, children }: { text: string; children: React.ReactNode }) {
  return (
    <div className="rounded-3xl border border-dashed border-border px-6 py-14 text-center">
      <ScanLine className="mx-auto h-8 w-8 text-muted-foreground" />
      <p className="mt-3 text-sm text-muted-foreground">{text}</p>
      <Button asChild className="mt-4 min-h-11 rounded-xl px-5">
        {children}
      </Button>
    </div>
  );
}

const STATUS = {
  found: { label: "หาได้แล้ว", cls: "bg-success/15 text-success" },
  open: { label: "ร้านกำลังหา", cls: "bg-amber-500/15 text-amber-800 dark:text-amber-300" },
  unavailable: { label: "หาไม่ได้", cls: "bg-muted text-muted-foreground" },
};

function RequestRow({ request: r }: { request: CardRequest }) {
  const cancel = useCancelCardRequest();
  const open = isOpenRequest(r);
  const status = open ? STATUS.open : r.status === "found" ? STATUS.found : STATUS.unavailable;

  const cancelButton = (className: string) => (
    <ConfirmDialog
      title="ยกเลิกคำขอนี้"
      description={`ร้านจะหยุดหา ${r.card_name} ให้คุณ`}
      confirmLabel="ยกเลิกคำขอ"
      cancelLabel="เก็บไว้"
      tone="destructive"
      onConfirm={() =>
        cancel.mutate(r.id, {
          onSuccess: () => toast.success("ยกเลิกคำขอแล้ว"),
          onError: (e) => toast.error(e.message),
        })
      }
      trigger={
        <button type="button" disabled={cancel.isPending} className={className}>
          ยกเลิก
        </button>
      }
    />
  );

  return (
    <li
      className={cn(
        "overflow-hidden rounded-2xl border bg-card",
        r.status === "found" ? "border-primary" : "border-border",
      )}
    >
      {/* ปัดด้วยการเลื่อนของเบราว์เซอร์เอง ปุ่มยกเลิกจึงใช้กับคีย์บอร์ดและโปรแกรมอ่านจอได้ด้วย */}
      <div className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto pointer-fine:overflow-hidden">
        <div className="flex w-full shrink-0 snap-start gap-3 p-3">
          <span className="h-[62px] w-11 shrink-0 overflow-hidden rounded-md bg-tile">
            {r.image_url && (
              <img src={r.image_url} alt="" loading="lazy" className="h-full w-full object-cover" />
            )}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <p className="min-w-0 truncate font-semibold">{r.card_name}</p>
              <span
                className={cn(
                  "shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold",
                  status.cls,
                )}
              >
                {status.label}
              </span>
            </div>
            <p className="mt-0.5 truncate text-[13px] text-muted-foreground">
              {[
                [r.set_code, r.card_no].filter(Boolean).join(" "),
                r.grades.map(gradeLabel).join(", "),
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
            <div className="mt-0.5 flex items-center justify-between gap-2 text-[13px] text-muted-foreground">
              <span>ส่งเมื่อ {thDate.format(new Date(r.created_at))}</span>
              {open &&
                cancelButton(
                  "min-h-11 px-2 text-[13px] font-semibold text-foreground underline underline-offset-4 pointer-coarse:hidden",
                )}
            </div>
            {r.shop_note && <p className="mt-1.5 text-[13px]">ร้านแจ้ง: {r.shop_note}</p>}
            {r.status === "found" &&
              (r.cards ? (
                <Button asChild className="mt-2.5 min-h-11 w-full rounded-xl">
                  {r.cards.sale_type === "auction" ? (
                    <Link to="/card/$id" params={{ id: r.cards.id }}>
                      ไปดูสินค้า
                    </Link>
                  ) : (
                    <Link to="/product/$id" params={{ id: r.cards.id }}>
                      ไปดูสินค้า
                    </Link>
                  )}
                </Button>
              ) : (
                <p className="mt-1.5 text-[13px] text-muted-foreground">
                  สินค้านี้ไม่อยู่ในร้านแล้ว
                </p>
              ))}
          </div>
        </div>
        {open &&
          cancelButton(
            "w-24 shrink-0 snap-end bg-destructive text-sm font-semibold text-destructive-foreground pointer-fine:hidden",
          )}
      </div>
    </li>
  );
}
