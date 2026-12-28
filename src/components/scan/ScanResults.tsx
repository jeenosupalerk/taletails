import { Link } from "@tanstack/react-router";
import { Check, ChevronRight, Loader2, ScanLine, Search, X } from "lucide-react";
import { useState, type CSSProperties, type ReactNode } from "react";

import { Input } from "@/components/ui/input";
import { SmartImage } from "@/components/ui/smart-image";
import { useCardRequestCount } from "@/hooks/useCardRequests";
import type { ShopListing } from "@/hooks/useCardScan";
import { formatCountdownTh, useCountdown } from "@/hooks/useCountdown";
import { useMarketStats } from "@/hooks/useMarketStats";
import {
  cleanCardNo,
  cleanSetCode,
  identityLine,
  LANG_LABEL,
  nameKey,
  sameCard,
  type CardIdentity,
  type CardLang,
  type CardRead,
  type TcgdexCard,
} from "@/lib/card-scan";
import { thb } from "@/lib/cart";
import { gradeDisplay } from "@/lib/market-price";
import { cn } from "@/lib/utils";

const step = (i: number) => ({ "--i": i }) as CSSProperties;
export const scanPrimary =
  "flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-[var(--scan-ember)] px-4 text-base font-bold text-white disabled:opacity-60";
const scanSecondary =
  "flex min-h-[52px] w-full items-center justify-center rounded-2xl border border-border bg-card px-4 text-[15px] font-semibold";

/** โครงหน้าผลลัพธ์: การ์ดลอยบนพื้นมืด + แผ่นข้อมูลเลื่อนขึ้นจากล่าง */
function ResultFrame({
  stage,
  onClose,
  children,
}: {
  stage: ReactNode;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-full flex-col">
      <div className="scan-stage relative flex shrink-0 items-center justify-center overflow-hidden">
        {stage}
        <button
          type="button"
          aria-label="ปิด"
          onClick={onClose}
          className="absolute top-[max(1rem,env(safe-area-inset-top))] left-3 z-10 grid h-11 w-11 place-items-center rounded-full bg-white/12 text-white"
        >
          <X className="h-5 w-5" />
        </button>
      </div>
      <div className="scan-sheet relative flex flex-1 flex-col gap-4 rounded-t-[28px] bg-background px-5 pt-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-foreground">
        {children}
      </div>
    </div>
  );
}

function CardFace({
  src,
  alt,
  className,
}: {
  src: string | null;
  alt: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "relative aspect-[5/7] h-[min(204px,25dvh)] overflow-hidden rounded-[10px] bg-white/15 shadow-2xl",
        className,
      )}
    >
      {src ? (
        <img src={src} alt={alt} className="h-full w-full object-cover" />
      ) : (
        <span className="grid h-full place-items-center text-white/50">
          <ScanLine aria-hidden className="h-10 w-10" strokeWidth={1.5} />
        </span>
      )}
    </div>
  );
}

function Title({ name, line, badge }: { name: string; line: string; badge?: ReactNode }) {
  return (
    <div className="scan-rise flex items-start justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-2xl leading-tight font-bold break-words">{name}</h1>
        {line && <p className="mt-1 text-sm text-muted-foreground">{line}</p>}
      </div>
      {badge}
    </div>
  );
}

const pill =
  "inline-flex h-7 shrink-0 items-center gap-1 rounded-full px-3 text-[13px] font-semibold";

/* ---------- ตรวจรหัสก่อนค้นหา ---------- */

/** AI อ่านรหัสพลาดได้ (ทดสอบ 19 พ.ย.) ลูกค้าต้องยืนยันก่อนเสมอ · ใช้ฟอร์มเดียวกันกับ "พิมพ์รหัส" */
export function ScanConfirm({
  read,
  photo,
  busy,
  onSubmit,
  onBack,
}: {
  read: CardRead | null;
  photo: string | null;
  busy: boolean;
  onSubmit: (card: CardIdentity) => void;
  onBack: () => void;
}) {
  const [name, setName] = useState(read?.name ?? "");
  const [setCode, setSetCode] = useState(read?.setCode ?? "");
  const [cardNo, setCardNo] = useState(read?.cardNo ?? "");
  const [language, setLanguage] = useState<CardLang | null>(read?.language ?? null);
  const [error, setError] = useState("");
  const code = [read?.setCode, read?.cardNo].filter(Boolean).join(" ");

  return (
    <ResultFrame
      onClose={onBack}
      stage={
        <>
          <div aria-hidden className="scan-glow absolute h-[360px] w-[360px] rounded-full" />
          <div className="relative flex flex-col items-center gap-3">
            <CardFace src={photo} alt="รูปที่ถ่าย" className={code ? "h-[min(180px,22dvh)]" : ""} />
            {code && (
              <p className="flex h-9 items-center gap-2 rounded-full bg-[var(--scan-ember)] px-4 text-sm text-white">
                พบรหัส <span className="scan-type font-semibold tabular-nums">{code}</span>
              </p>
            )}
          </div>
        </>
      }
    >
      <form
        className="flex flex-1 flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim()) return setError("กรอกชื่อการ์ดก่อน");
          if (!language) return setError("เลือกภาษาการ์ดก่อน");
          setError("");
          onSubmit({
            name: name.trim(),
            setCode: cleanSetCode(setCode),
            cardNo: cleanCardNo(cardNo),
            language,
          });
        }}
      >
        <div>
          <h1 className="text-xl font-bold">{read ? "ตรงกับการ์ดไหม" : "พิมพ์รหัสการ์ด"}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {read ? "แก้ได้ถ้าอ่านผิด" : "ดูรหัสที่มุมล่างของการ์ด"}
          </p>
        </div>
        <Labeled id="scan-name" label="ชื่อการ์ด">
          <Input
            id="scan-name"
            value={name}
            maxLength={120}
            onChange={(e) => setName(e.target.value)}
            placeholder="ตามที่พิมพ์บนการ์ด"
            className="min-h-12 rounded-xl bg-card text-base"
          />
        </Labeled>
        <div className="grid grid-cols-2 gap-3">
          <Labeled id="scan-set" label="รหัสชุด">
            <Input
              id="scan-set"
              value={setCode}
              maxLength={20}
              autoCapitalize="none"
              autoCorrect="off"
              onChange={(e) => setSetCode(e.target.value)}
              placeholder="เช่น SV3"
              className="min-h-12 rounded-xl bg-card text-base"
            />
          </Labeled>
          <Labeled id="scan-no" label="เลขการ์ด">
            <Input
              id="scan-no"
              value={cardNo}
              maxLength={20}
              autoCapitalize="none"
              autoCorrect="off"
              onChange={(e) => setCardNo(e.target.value)}
              placeholder="เช่น 134/108"
              className="min-h-12 rounded-xl bg-card text-base"
            />
          </Labeled>
        </div>
        <fieldset>
          <legend className="mb-2 text-[15px] font-semibold">ภาษา</legend>
          <div className="flex gap-2">
            {(Object.keys(LANG_LABEL) as CardLang[]).map((l) => (
              <Choice key={l} on={language === l} onClick={() => setLanguage(l)}>
                {LANG_LABEL[l]}
              </Choice>
            ))}
          </div>
        </fieldset>
        <div className="mt-auto space-y-3">
          {error && (
            <p role="alert" className="text-center text-sm text-destructive">
              {error}
            </p>
          )}
          <button type="submit" disabled={busy} className={scanPrimary}>
            {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <Search className="h-5 w-5" />}
            {busy ? "กำลังหาในร้าน" : "ค้นหา"}
          </button>
        </div>
      </form>
    </ResultFrame>
  );
}

function Labeled({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <div className="space-y-2">
      <label htmlFor={id} className="text-[15px] font-semibold">
        {label}
      </label>
      {children}
    </div>
  );
}

export function Choice({
  on,
  onClick,
  children,
}: {
  on: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        "min-h-11 rounded-full border-[1.5px] px-4 text-sm",
        on
          ? "border-foreground bg-foreground font-semibold text-background"
          : "border-input bg-card",
      )}
    >
      {children}
    </button>
  );
}

/* ---------- ชื่อตรงแต่ยังไม่แน่ใจว่าใบเดียวกัน ---------- */

export function ScanPossible({
  card,
  photo,
  candidates,
  busy,
  onPick,
  onNone,
  onClose,
}: {
  card: CardIdentity;
  photo: string | null;
  candidates: ShopListing[];
  busy: boolean;
  onPick: (listing: ShopListing) => void;
  onNone: () => void;
  onClose: () => void;
}) {
  return (
    <ResultFrame
      onClose={onClose}
      stage={
        <>
          <div aria-hidden className="scan-glow absolute h-[360px] w-[360px] rounded-full" />
          <CardFace src={photo} alt="รูปที่ถ่าย" />
        </>
      }
    >
      <Title name="ใช่ใบไหน" line={`ในร้านมี ${card.name} ลองเทียบรูปก่อน`} />
      <ul className="scan-rise space-y-2" style={step(1)}>
        {candidates.map((c) => (
          <li key={c.id}>
            <button
              type="button"
              onClick={() => onPick(c)}
              className="flex w-full items-center gap-3 rounded-2xl bg-card p-3 text-left"
            >
              <Thumb listing={c} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-semibold">{c.name}</span>
                <span className="block truncate text-[13px] text-muted-foreground">
                  {[c.setName, gradeText(c)].filter(Boolean).join(" · ")}
                </span>
              </span>
              <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" />
            </button>
          </li>
        ))}
      </ul>
      <button
        type="button"
        onClick={onNone}
        disabled={busy}
        className={cn(scanSecondary, "mt-auto")}
      >
        {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : "ไม่ใช่สักใบ"}
      </button>
    </ResultFrame>
  );
}

function Thumb({ listing }: { listing: ShopListing }) {
  return (
    <span className="block h-[84px] w-[60px] shrink-0 overflow-hidden rounded-lg bg-tile">
      {listing.image && (
        <SmartImage
          src={listing.image}
          alt={listing.name}
          transformWidth={160}
          wrapperClassName="h-full w-full"
          className="h-full w-full object-contain"
        />
      )}
    </span>
  );
}

const thaiGrade = (g: string) => (!g || g === "Raw" ? "ไม่เกรด" : g);
const gradeText = (l: ShopListing) =>
  thaiGrade(gradeDisplay(l.grade, l.gradingCompany, l.condition));

/* ---------- 2A มีในร้าน ---------- */

const BURST = [
  ["-120px", "-70px", "oklch(0.85 0.14 70)"],
  ["130px", "-50px", "#fff"],
  ["-140px", "40px", "oklch(0.72 0.2 45)"],
  ["120px", "70px", "oklch(0.85 0.1 200)"],
  ["-60px", "-110px", "#fff"],
  ["70px", "-115px", "oklch(0.72 0.2 45)"],
] as const;

export function ScanFound({
  card,
  listing,
  listings,
  onNext,
  onClose,
}: {
  card: CardIdentity;
  listing: ShopListing;
  listings: ShopListing[];
  onNext: () => void;
  onClose: () => void;
}) {
  const same = [listing, ...listings.filter((l) => l.id !== listing.id && sameCard(l, listing))];
  return (
    <ResultFrame
      onClose={onClose}
      stage={
        <>
          <div aria-hidden className="scan-glow absolute h-[360px] w-[360px] rounded-full" />
          {BURST.map(([x, y, bg]) => (
            <span
              key={x}
              aria-hidden
              className="scan-burst absolute top-1/2 left-1/2 h-2 w-2 rounded-sm"
              style={{ "--x": x, "--y": y, background: bg } as CSSProperties}
            />
          ))}
          <div className="scan-flip">
            <div className="scan-tilt relative overflow-hidden rounded-[10px]">
              <CardFace src={listing.image} alt={listing.name} />
              <span aria-hidden className="scan-holo absolute -top-[40%] left-0 h-[180%] w-[55%]" />
            </div>
          </div>
        </>
      }
    >
      <Title
        name={listing.name}
        line={identityLine(card)}
        badge={
          <span className={cn(pill, "bg-success/15 text-success")}>
            <Check className="h-3.5 w-3.5" strokeWidth={3} /> มีในร้าน
          </span>
        }
      />
      <PricePanel listing={listing} />
      <section className="scan-rise space-y-2" style={step(2)}>
        <h2 className="text-[15px] font-semibold">ลงขายอยู่ {same.length} รายการ</h2>
        {same.map((l) => (
          <ListingRow key={l.id} listing={l} />
        ))}
      </section>
      <div className="scan-rise mt-auto grid grid-cols-2 gap-2.5" style={step(3)}>
        <button type="button" onClick={onNext} className={scanSecondary}>
          สแกนใบต่อไป
        </button>
        <Link to="/marketplace" className={scanPrimary}>
          ดูในตลาด
        </Link>
      </div>
    </ResultFrame>
  );
}

/** ราคากลางจากการขายจริงในร้าน แยกตามเกรด — ไม่มีการขายให้บอกว่ายังไม่มี ไม่เดาราคา */
function PricePanel({ listing }: { listing: ShopListing }) {
  const { cards, isLoading, error } = useMarketStats();
  const own = gradeText(listing);
  const prices = new Map<string, number>();
  for (const c of cards) {
    // หน้าสถิติเติม "ไม่ระบุชุด" ให้การ์ดที่ไม่มีชุด ต้องแปลงกลับก่อนเทียบ
    const setName = c.setName === "ไม่ระบุชุด" ? null : c.setName;
    if (c.marketPrice && sameCard({ name: c.cardName, setName }, listing)) {
      prices.set(thaiGrade(c.grade), c.marketPrice);
    }
  }
  const grades = [...new Set(["ไม่เกรด", "SQC 10", "PSA 10", own, ...prices.keys()])];
  const max = Math.max(...prices.values(), 1);
  const main = prices.get(own);

  return (
    <section
      className="scan-rise space-y-3 rounded-[18px] bg-[var(--scan-ink)] px-[18px] py-4 text-white"
      style={step(1)}
    >
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-sm text-white/75">ราคากลางในร้าน · {own}</h2>
        {main && <span className="text-xs text-white/65">3 ครั้งล่าสุด</span>}
      </div>
      <p className={cn("leading-none font-bold tabular-nums", main ? "text-4xl" : "text-xl")}>
        {isLoading
          ? "กำลังโหลด"
          : error
            ? "โหลดราคาไม่สำเร็จ"
            : main
              ? thb.format(main)
              : "ยังไม่มีการขาย"}
      </p>
      {prices.size > 0 && (
        <dl className="space-y-2 text-sm">
          {grades.map((g) => {
            const price = prices.get(g);
            return (
              <div
                key={g}
                className={cn(
                  "grid grid-cols-[88px_minmax(0,1fr)_76px] items-center gap-2.5",
                  !price && "text-white/65",
                )}
              >
                <dt className="truncate">{g}</dt>
                <span aria-hidden className="h-1.5 overflow-hidden rounded-full bg-white/12">
                  {price && (
                    <span
                      className="scan-bar block h-full bg-[var(--scan-ember-lite)]"
                      style={{ width: `${(price / max) * 100}%` }}
                    />
                  )}
                </span>
                <dd className="text-right tabular-nums">
                  {price ? thb.format(price) : "ยังไม่มี"}
                </dd>
              </div>
            );
          })}
        </dl>
      )}
    </section>
  );
}

function ListingRow({ listing }: { listing: ShopListing }) {
  const cls = "flex min-h-[52px] items-center gap-3 rounded-xl bg-card px-3 py-1.5";
  const body = (
    <>
      <span
        className={cn(
          "inline-flex min-h-[22px] max-w-28 items-center rounded-md px-2 text-xs font-semibold",
          gradeText(listing) === "ไม่เกรด" ? "bg-secondary" : "bg-foreground text-background",
        )}
      >
        <span className="truncate">{gradeText(listing)}</span>
      </span>
      <span className="min-w-0 flex-1 truncate text-sm">
        {listing.endTime ? <AuctionLeft endTime={listing.endTime} /> : "ขายตายตัว"}
      </span>
      <strong className="text-[15px] tabular-nums">{thb.format(listing.price)}</strong>
      <ChevronRight className="h-[18px] w-[18px] shrink-0" />
    </>
  );
  return listing.kind === "auction" ? (
    <Link to="/card/$id" params={{ id: listing.id }} className={cls}>
      {body}
    </Link>
  ) : (
    <Link to="/product/$id" params={{ id: listing.id }} className={cls}>
      {body}
    </Link>
  );
}

function AuctionLeft({ endTime }: { endTime: string }) {
  const c = useCountdown(endTime);
  if (!c) return <>ประมูล</>;
  if (c.isFinished) return <>ปิดประมูลแล้ว</>;
  return <>ประมูล · ปิดใน {c.days >= 1 ? `${c.days} วัน` : formatCountdownTh(c)}</>;
}

/* ---------- 2B ร้านยังไม่มี ---------- */

export function ScanMissing({
  card,
  photo,
  tcgdex,
  onRequest,
  onNext,
  onClose,
}: {
  card: CardIdentity;
  photo: string | null;
  tcgdex: TcgdexCard | null;
  onRequest: () => void;
  onNext: () => void;
  onClose: () => void;
}) {
  const wanted = useCardRequestCount(card).data ?? 0;
  const stats = useMarketStats();
  // บอกว่า "ยังไม่มีราคา" ได้ต่อเมื่อโหลดสถิติครบแล้วไม่เคยขายชื่อนี้เลย
  const neverSold =
    !stats.isLoading &&
    !stats.error &&
    !stats.cards.some((c) => c.marketPrice && nameKey(c.cardName) === nameKey(card.name));
  return (
    <ResultFrame
      onClose={onClose}
      stage={
        <>
          {[0, 0.8, 1.6].map((d) => (
            <span
              key={d}
              aria-hidden
              className="scan-ping absolute h-[220px] w-[220px] rounded-full border-2 border-[var(--scan-ember-lite)]"
              style={{ animationDelay: `${d}s` }}
            />
          ))}
          {["0deg", "120deg", "240deg"].map((a, i) => (
            <span
              key={a}
              aria-hidden
              className="scan-orbit absolute h-[42px] w-[30px] rounded border border-white/20 bg-white/10"
              style={{ "--a": a, animationDelay: `${i * -4.66}s` } as CSSProperties}
            />
          ))}
          <div className="relative">
            <div className="scan-focus">
              <CardFace src={tcgdex?.image ?? photo} alt={card.name} />
            </div>
            <span
              aria-hidden
              className="absolute -top-3 -right-5 grid h-10 w-10 place-items-center rounded-full bg-[var(--scan-ember)] text-[22px] font-bold text-white"
            >
              ?
            </span>
          </div>
        </>
      }
    >
      <Title
        name={card.name}
        line={identityLine(card)}
        badge={<span className={cn(pill, "bg-secondary text-foreground")}>ร้านยังไม่มี</span>}
      />
      <section
        className="scan-rise space-y-3 rounded-[18px] bg-[var(--scan-ink)] p-[18px] text-white"
        style={step(1)}
      >
        <h2 className="w-fit text-[22px] font-bold">
          <HandUnderline>อยากได้ใบนี้ไหม</HandUnderline>
        </h2>
        <p className="text-[15px] leading-relaxed text-white/80">
          ให้ร้านช่วยหาให้ หาได้เมื่อไรเราแจ้งทันที
        </p>
        {wanted > 0 && (
          <p className="flex items-center gap-2.5 text-sm text-white/85">
            <span aria-hidden className="flex">
              {["oklch(0.8 0.06 41)", "oklch(0.75 0.05 200)", "oklch(0.7 0.04 300)"]
                .slice(0, wanted)
                .map((bg, i) => (
                  <span
                    key={bg}
                    className="scan-pop -ml-2 h-7 w-7 rounded-full border-2 border-[var(--scan-ink)] first:ml-0"
                    style={{ background: bg, animationDelay: `${1.3 + i * 0.1}s` }}
                  />
                ))}
            </span>
            <span>
              มีคนอยากได้แล้ว <strong className="text-white">{wanted} คน</strong>
            </span>
          </p>
        )}
      </section>
      <ul className="scan-rise flex flex-wrap gap-2 text-[13px]" style={step(2)}>
        {["ฟรี", "ไม่บังคับซื้อ", "ยกเลิกได้ตลอด"].map((t) => (
          <li
            key={t}
            className="flex h-8 items-center rounded-full border border-border bg-card px-3"
          >
            {t}
          </li>
        ))}
      </ul>
      <div className="scan-rise mt-auto space-y-2.5" style={step(3)}>
        <button
          type="button"
          onClick={onRequest}
          className="relative flex min-h-14 w-full items-center justify-center overflow-hidden rounded-2xl bg-[oklch(0.5_0.17_41)] text-[17px] font-bold text-white"
        >
          <span aria-hidden className="scan-cta-comet absolute aspect-square w-[120%]" />
          <span
            aria-hidden
            className="absolute inset-[2.5px] rounded-[14px] bg-[var(--scan-ember)]"
          />
          <span className="relative flex items-center gap-2">
            <Search className="h-5 w-5" /> ให้ร้านหาให้
          </span>
        </button>
        <button type="button" onClick={onNext} className={scanSecondary}>
          สแกนใบต่อไป
        </button>
        <p className="text-center text-xs text-muted-foreground">
          {[neverSold && "ยังไม่มีราคาในร้าน", tcgdex && "ข้อมูลการ์ดจาก TCGdex"]
            .filter(Boolean)
            .join(" · ")}
        </p>
      </div>
    </ResultFrame>
  );
}

export function HandUnderline({ children }: { children: ReactNode }) {
  return (
    <span className="relative inline-block">
      {children}
      <svg
        aria-hidden
        viewBox="0 0 120 12"
        preserveAspectRatio="none"
        fill="none"
        stroke="var(--scan-warm)"
        strokeWidth="2.6"
        strokeLinecap="round"
        className="scan-stroke absolute -bottom-2 left-0 h-3 w-full"
      >
        <path d="M2 7 C30 3, 62 10, 118 5" />
        <path d="M2 6 C34 10, 66 3, 118 6" />
        <path d="M3 8 C28 5, 72 8, 117 4" />
      </svg>
    </span>
  );
}
