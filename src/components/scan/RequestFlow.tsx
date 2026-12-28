import { Link } from "@tanstack/react-router";
import { Check, Loader2, Store } from "lucide-react";
import { useState, type CSSProperties } from "react";
import { toast } from "sonner";

import { Choice, HandUnderline, scanPrimary } from "@/components/scan/ScanResults";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { GRADE_OPTIONS, useSubmitCardRequest, type RequestGrade } from "@/hooks/useCardRequests";
import { identityLine, type CardIdentity } from "@/lib/card-scan";
import { cn } from "@/lib/utils";

/** ฟอร์ม "ให้ร้านหาให้" — บังคับแค่เกรด งบกับข้อความไม่ใส่ก็ได้ */
export function RequestSheet({
  open,
  onOpenChange,
  card,
  image,
  imageUrl,
  onSent,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  card: CardIdentity;
  /** รูปที่แสดงในฟอร์ม (อาจเป็นรูปที่ลูกค้าถ่าย ไม่ถูกส่งไปร้าน) */
  image: string | null;
  /** รูปจาก TCGdex ที่บันทึกไปกับคำขอ */
  imageUrl: string | null;
  onSent: () => void;
}) {
  const submit = useSubmitCardRequest();
  const [grades, setGrades] = useState<RequestGrade[]>([]);
  const [budget, setBudget] = useState("");
  const [note, setNote] = useState("");

  // "แบบไหนก็ได้" ขัดกับการเลือกเกรดเจาะจง เลือกอย่างใดอย่างหนึ่ง
  const toggle = (g: RequestGrade) =>
    setGrades((prev) =>
      prev.includes(g)
        ? prev.filter((x) => x !== g)
        : g === "any"
          ? ["any"]
          : [...prev.filter((x) => x !== "any"), g],
    );

  const send = () => {
    if (!grades.length) return void toast.error("เลือกเกรดอย่างน้อย 1 ข้อ");
    submit.mutate(
      { card, imageUrl, grades, budget: budget ? Number(budget) : null, note: note.trim() },
      { onSuccess: onSent, onError: (e) => toast.error(e.message) },
    );
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        className="scan-root mx-auto flex max-h-[94dvh] max-w-[430px] flex-col gap-0 rounded-t-3xl bg-background p-0 [&>button:first-child]:top-3 [&>button:first-child]:right-2 [&>button:first-child]:grid [&>button:first-child]:h-11 [&>button:first-child]:w-11 [&>button:first-child]:place-items-center"
        // .scan-root ให้ตัวแปรสี แต่แผ่นนี้ต้องเป็นพื้นสว่างตามธีม
        style={{ background: "var(--background)" }}
      >
        <form
          className="flex min-h-0 flex-1 flex-col gap-[18px] overflow-y-auto px-5 pt-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]"
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
        >
          <SheetTitle className="text-xl font-bold">ให้ร้านหาให้</SheetTitle>
          <div className="flex items-center gap-3 rounded-xl bg-card px-3 py-2.5">
            <span className="h-14 w-10 shrink-0 overflow-hidden rounded bg-tile">
              {image && <img src={image} alt="" className="h-full w-full object-cover" />}
            </span>
            <span className="min-w-0">
              <strong className="block truncate text-[15px]">{card.name}</strong>
              <span className="text-[13px] text-muted-foreground">{identityLine(card)}</span>
            </span>
          </div>

          <fieldset>
            <legend className="mb-2.5 text-[15px] font-semibold">
              เกรดที่อยากได้{" "}
              <span className="font-normal text-muted-foreground">เลือกได้หลายข้อ</span>
            </legend>
            <div className="flex flex-wrap gap-2">
              {GRADE_OPTIONS.map((o) => (
                <Choice key={o.value} on={grades.includes(o.value)} onClick={() => toggle(o.value)}>
                  {o.label}
                </Choice>
              ))}
            </div>
          </fieldset>

          <div className="space-y-2">
            <label htmlFor="request-budget" className="text-[15px] font-semibold">
              งบสูงสุด <span className="font-normal text-muted-foreground">ไม่ใส่ก็ได้</span>
            </label>
            <div className="flex min-h-12 items-center gap-1.5 rounded-xl border-[1.5px] border-input bg-card px-3.5 focus-within:ring-2 focus-within:ring-ring">
              <span className="text-muted-foreground">฿</span>
              <input
                id="request-budget"
                inputMode="numeric"
                placeholder="เช่น 3,000"
                value={budget ? Number(budget).toLocaleString("th-TH") : ""}
                onChange={(e) =>
                  setBudget(e.target.value.replace(/\D/g, "").replace(/^0+/, "").slice(0, 7))
                }
                className="min-w-0 flex-1 bg-transparent text-base outline-none"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label htmlFor="request-note" className="text-[15px] font-semibold">
              ฝากบอกร้าน <span className="font-normal text-muted-foreground">ไม่ใส่ก็ได้</span>
            </label>
            <Textarea
              id="request-note"
              rows={2}
              maxLength={300}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="เช่น ขอสภาพดี ไม่มีรอยขอบ"
              className="resize-none rounded-xl bg-card text-base"
            />
          </div>

          <SheetDescription className="mt-auto text-center text-[13px]">
            ร้านจะแจ้งเตือนเมื่อหาได้ ไม่บังคับซื้อ
          </SheetDescription>
          <button type="submit" disabled={submit.isPending} className={cn(scanPrimary, "shrink-0")}>
            {submit.isPending && <Loader2 className="h-5 w-5 animate-spin" />}
            ส่งคำขอ
          </button>
        </form>
      </SheetContent>
    </Sheet>
  );
}

const MINI = [
  ["-118px", "-50px", "-16deg"],
  ["116px", "-62px", "14deg"],
  ["-104px", "70px", "9deg"],
  ["108px", "62px", "-10deg"],
  ["0px", "-104px", "4deg"],
] as const;

/** ส่งถึงร้านแล้ว: การ์ดบินเข้าร้าน ร้านเด้ง ติ๊กถูก */
export function RequestSent({ image, onNext }: { image: string | null; onNext: () => void }) {
  return (
    <div className="flex min-h-full flex-col text-white">
      <div className="relative flex h-[min(330px,40dvh)] items-center justify-center overflow-hidden">
        <div
          aria-hidden
          className="scan-glow absolute h-[min(330px,40dvh)] w-[380px] rounded-full"
        />
        <span
          aria-hidden
          className="scan-ring absolute h-[120px] w-[120px] rounded-full border-[3px] border-[var(--scan-ember-lite)]"
        />
        {MINI.map(([x, y, r]) => (
          <span
            key={x}
            aria-hidden
            className="scan-mini absolute h-[42px] w-[30px] rounded border border-white/25 bg-white/10"
            style={{ "--x": x, "--y": y, "--r": r } as CSSProperties}
          />
        ))}
        <div className="scan-shop relative grid h-28 w-28 place-items-center rounded-[30px] bg-[var(--scan-ember)] shadow-2xl">
          <Store className="h-14 w-14" strokeWidth={1.6} />
          <span className="scan-ok absolute -top-2.5 -right-2.5 grid h-10 w-10 place-items-center rounded-full bg-white text-[oklch(0.5_0.15_155)]">
            <Check className="h-6 w-6" strokeWidth={3} />
          </span>
        </div>
        <span
          aria-hidden
          className="scan-fly absolute h-[78px] w-14 overflow-hidden rounded-md border-2 border-white bg-[oklch(0.36_0.006_60)]"
        >
          {image && <img src={image} alt="" className="h-full w-full object-cover" />}
        </span>
      </div>

      <div className="scan-late px-6 text-center">
        <h1 className="text-[28px] font-bold">
          <HandUnderline>ส่งถึงร้านแล้ว</HandUnderline>
        </h1>
        <p className="mt-4 text-[15px] text-white/75">หาได้เมื่อไรเราแจ้งเตือนคุณทันที</p>
      </div>

      <ol
        className="scan-late relative mx-5 my-6 space-y-3.5 rounded-[20px] bg-background px-[18px] py-4 text-[15px] text-foreground"
        style={{ "--i": 1 } as CSSProperties}
      >
        <span aria-hidden className="absolute top-7 bottom-7 left-7 w-0.5 bg-border" />
        <span
          aria-hidden
          className="scan-fill absolute top-7 left-7 h-9 w-0.5 bg-[var(--scan-ember)]"
        />
        <li className="relative flex items-center gap-3.5 font-semibold">
          <span className="grid h-[22px] w-[22px] place-items-center rounded-full bg-[var(--scan-ember)] text-white">
            <Check className="h-3 w-3" strokeWidth={4} />
          </span>
          ส่งคำขอ
        </li>
        <li className="relative flex items-center gap-3.5 font-semibold">
          <span className="h-[22px] w-[22px] rounded-full border-2 border-[var(--scan-ember)] bg-background" />
          ร้านกำลังหา
        </li>
        <li className="relative flex items-center gap-3.5 text-muted-foreground">
          <span className="h-[22px] w-[22px] rounded-full border-2 border-border bg-background" />
          หาได้แล้ว พร้อมขาย
        </li>
      </ol>

      <div
        className="scan-late mt-auto space-y-2.5 px-5 pb-[max(2rem,env(safe-area-inset-bottom))]"
        style={{ "--i": 2 } as CSSProperties}
      >
        <Link to="/requests" className={scanPrimary}>
          ดูคำขอของฉัน
        </Link>
        <button
          type="button"
          onClick={onNext}
          className="min-h-[50px] w-full rounded-2xl border border-white/25 text-[15px] font-semibold"
        >
          สแกนใบต่อไป
        </button>
      </div>
    </div>
  );
}
