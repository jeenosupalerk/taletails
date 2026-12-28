import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import "@/components/scan/scan.css";
import { RequestSent, RequestSheet } from "@/components/scan/RequestFlow";
import { ScanCamera } from "@/components/scan/ScanCamera";
import { ScanConfirm, ScanFound, ScanMissing, ScanPossible } from "@/components/scan/ScanResults";
import { useFindCard, useLookupTcgdex, useReadCard, type ScanResult } from "@/hooks/useCardScan";
import { useRequireAuth } from "@/hooks/useRequireAuth";
import type { CardIdentity, CardRead } from "@/lib/card-scan";
import { clearScanDraft, readScanDraft, saveScanDraft } from "@/lib/scan-draft";

const SITE_URL = "https://www.taletails-trade.com";
const title = "สแกนการ์ด | Taletails";
const description =
  "ถ่ายรูปการ์ดโปเกมอนเพื่อดูว่าในร้านมีไหม ราคากลางเท่าไร ถ้าไม่มีให้ร้านช่วยหาให้";

export const Route = createFileRoute("/scan")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:url", content: `${SITE_URL}/scan` },
    ],
    links: [{ rel: "canonical", href: `${SITE_URL}/scan` }],
  }),
  component: ScanPage,
});

type Phase =
  | { step: "camera" }
  | { step: "confirm"; read: CardRead | null }
  | { step: "result"; card: CardIdentity; result: ScanResult }
  | { step: "sent" };

const READ_ERROR = {
  not_ready: "อ่านจากรูปยังไม่เปิดใช้งาน พิมพ์รหัสแทนได้",
  limit: "สแกนครบจำนวนแล้ว พักสักครู่ หรือพิมพ์รหัสแทนได้",
  failed: "อ่านรูปไม่สำเร็จ ลองใหม่หรือพิมพ์รหัสแทนได้",
  unreadable: "อ่านการ์ดไม่ออก ลองถ่ายใหม่ให้ชัดขึ้น",
} as const;

function ScanPage() {
  const router = useRouter();
  const requireAuth = useRequireAuth();
  const readCard = useReadCard();
  const findCard = useFindCard();
  const lookup = useLookupTcgdex();
  const [phase, setPhase] = useState<Phase>({ step: "camera" });
  const [photo, setPhoto] = useState<string | null>(null);
  const [requestOpen, setRequestOpen] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  // กลับมาจากหน้าเข้าสู่ระบบ → เปิดใบเดิมต่อ ไม่ต้องสแกนใหม่
  useEffect(() => {
    const draft = readScanDraft();
    if (!draft) return;
    clearScanDraft();
    setPhase({
      step: "result",
      card: draft.card,
      result: { kind: "missing", tcgdex: draft.tcgdex },
    });
  }, []);

  useEffect(() => () => void (photo && URL.revokeObjectURL(photo)), [photo]);
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
  }, [phase]);

  const restart = () => {
    setPhoto(null);
    setRequestOpen(false);
    setPhase({ step: "camera" });
  };

  const close = () => {
    if (window.history.length > 1) router.history.back();
    else void router.navigate({ to: "/" });
  };

  const onPhoto = (file: File) => {
    setPhoto(URL.createObjectURL(file));
    readCard.mutate(file, {
      onSuccess: (res) => {
        if (res.ok) return setPhase({ step: "confirm", read: res.card });
        toast.error(READ_ERROR[res.reason]);
        // อ่านไม่ออก = ถ่ายใหม่ได้ · ระบบอ่านใช้ไม่ได้ = พาไปพิมพ์เอง
        if (res.reason === "unreadable") setPhoto(null);
        else setPhase({ step: "confirm", read: null });
      },
      onError: () => {
        toast.error(READ_ERROR.failed);
        setPhoto(null);
      },
    });
  };

  const onConfirm = (card: CardIdentity) =>
    findCard.mutate(card, {
      onSuccess: (result) => setPhase({ step: "result", card, result }),
      onError: (e) => toast.error(e.message),
    });

  return (
    <div ref={scrollRef} className="scan-root fixed inset-0 z-40 overflow-x-hidden overflow-y-auto">
      <main className="mx-auto h-full max-w-[430px]">
        {phase.step === "camera" && (
          <ScanCamera
            photo={photo}
            reading={readCard.isPending}
            onPhoto={onPhoto}
            onManual={() => {
              setPhoto(null);
              setPhase({ step: "confirm", read: null });
            }}
            onClose={close}
          />
        )}
        {phase.step === "confirm" && (
          <ScanConfirm
            read={phase.read}
            photo={photo}
            busy={findCard.isPending}
            onSubmit={onConfirm}
            onBack={restart}
          />
        )}
        {phase.step === "result" && (
          <ResultView
            card={phase.card}
            result={phase.result}
            photo={photo}
            busy={lookup.isPending}
            onResult={(result) => setPhase({ step: "result", card: phase.card, result })}
            onNone={() =>
              lookup.mutate(phase.card, {
                onSuccess: (tcgdex) =>
                  setPhase({
                    step: "result",
                    card: phase.card,
                    result: { kind: "missing", tcgdex },
                  }),
              })
            }
            onRequest={() => {
              const tcgdex = phase.result.kind === "missing" ? phase.result.tcgdex : null;
              saveScanDraft({ card: phase.card, tcgdex });
              if (!requireAuth("เข้าสู่ระบบก่อนให้ร้านหาให้")) return;
              clearScanDraft();
              setRequestOpen(true);
            }}
            onNext={restart}
            onClose={close}
          />
        )}
        {phase.step === "result" && phase.result.kind === "missing" && (
          <RequestSheet
            open={requestOpen}
            onOpenChange={setRequestOpen}
            card={phase.card}
            image={phase.result.tcgdex?.image ?? photo}
            imageUrl={phase.result.tcgdex?.image ?? null}
            onSent={() => {
              setRequestOpen(false);
              setPhase({ step: "sent" });
            }}
          />
        )}
        {phase.step === "sent" && <RequestSent image={photo} onNext={restart} />}
      </main>
    </div>
  );
}

function ResultView({
  card,
  result,
  photo,
  busy,
  onResult,
  onNone,
  onRequest,
  onNext,
  onClose,
}: {
  card: CardIdentity;
  result: ScanResult;
  photo: string | null;
  busy: boolean;
  onResult: (r: ScanResult) => void;
  onNone: () => void;
  onRequest: () => void;
  onNext: () => void;
  onClose: () => void;
}) {
  if (result.kind === "found") {
    return (
      <ScanFound
        card={card}
        listing={result.listing}
        listings={result.listings}
        onNext={onNext}
        onClose={onClose}
      />
    );
  }
  if (result.kind === "possible") {
    return (
      <ScanPossible
        card={card}
        photo={photo}
        candidates={result.candidates}
        busy={busy}
        onPick={(listing) => onResult({ kind: "found", listing, listings: result.listings })}
        onNone={onNone}
        onClose={onClose}
      />
    );
  }
  return (
    <ScanMissing
      card={card}
      photo={photo}
      tcgdex={result.tcgdex}
      onRequest={onRequest}
      onNext={onNext}
      onClose={onClose}
    />
  );
}
