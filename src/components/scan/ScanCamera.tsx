import { Images, Keyboard, X, Zap } from "lucide-react";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { toast } from "sonner";

import { cn } from "@/lib/utils";

const CORNERS = [
  { cls: "left-0 top-0 border-l-4 border-t-4 rounded-tl-2xl", x: 14, y: 14 },
  { cls: "right-0 top-0 border-r-4 border-t-4 rounded-tr-2xl", x: -14, y: 14 },
  { cls: "bottom-0 left-0 border-b-4 border-l-4 rounded-bl-2xl", x: 14, y: -14 },
  { cls: "bottom-0 right-0 border-b-4 border-r-4 rounded-br-2xl", x: -14, y: -14 },
];

const roundBtn = "grid h-11 w-11 place-items-center rounded-full bg-white/12 text-white";
const sideBtn =
  "flex min-h-14 w-[72px] flex-col items-center justify-center gap-1 text-xs text-white";

/** จอกล้อง: ถ่าย / เลือกรูป / พิมพ์รหัส — ระหว่างอ่านรูปแสดงภาพที่ถ่ายค้างไว้ในกรอบ */
export function ScanCamera({
  photo,
  reading,
  onPhoto,
  onManual,
  onClose,
}: {
  photo: string | null;
  reading: boolean;
  onPhoto: (file: File) => void;
  onManual: () => void;
  onClose: () => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [camera, setCamera] = useState<"starting" | "on" | "off">("starting");
  const [hasTorch, setHasTorch] = useState(false);
  const [torch, setTorch] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const stop = () => {
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
    // http:// และเบราว์เซอร์ในแอปบางตัวไม่มีกล้องให้ใช้ → เหลือเลือกรูปกับพิมพ์รหัส
    if (!navigator.mediaDevices?.getUserMedia) {
      setCamera("off");
      return;
    }
    navigator.mediaDevices
      .getUserMedia({
        audio: false,
        video: {
          facingMode: { ideal: "environment" },
          width: { ideal: 1920 },
          height: { ideal: 1920 },
        },
      })
      .then(async (stream) => {
        // ปิดหน้าไปก่อนกดอนุญาต → ต้องดับกล้องทันที
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        const caps = stream.getVideoTracks()[0]?.getCapabilities?.() as
          { torch?: boolean } | undefined;
        setHasTorch(Boolean(caps?.torch));
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => undefined);
        }
        setCamera("on");
      })
      .catch(() => !cancelled && setCamera("off"));
    return () => {
      cancelled = true;
      stop();
    };
  }, []);

  const toggleTorch = async () => {
    const track = streamRef.current?.getVideoTracks()[0];
    try {
      await track?.applyConstraints({ advanced: [{ torch: !torch } as MediaTrackConstraintSet] });
      setTorch(!torch);
    } catch {
      toast.error("เปิดไฟแฟลชไม่ได้");
    }
  };

  const shoot = () => {
    const v = videoRef.current;
    if (camera !== "on" || !v?.videoWidth) {
      fileRef.current?.click();
      return;
    }
    // ตัดเฉพาะส่วนที่เห็นในกรอบ (object-cover) รหัสมุมการ์ดจะได้ใหญ่พอให้อ่าน
    const ratio = v.clientWidth / v.clientHeight;
    const w = Math.min(v.videoWidth, v.videoHeight * ratio);
    const h = w / ratio;
    const scale = Math.min(1, 1400 / h);
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    canvas
      .getContext("2d")
      ?.drawImage(
        v,
        (v.videoWidth - w) / 2,
        (v.videoHeight - h) / 2,
        w,
        h,
        0,
        0,
        canvas.width,
        canvas.height,
      );
    canvas.toBlob(
      (blob) => {
        if (blob) onPhoto(new File([blob], "card.jpg", { type: "image/jpeg" }));
        else toast.error("ถ่ายรูปไม่สำเร็จ ลองอีกครั้ง");
      },
      "image/jpeg",
      0.88,
    );
  };

  return (
    <div className={cn("relative flex min-h-full flex-col text-white", reading && "scan-reading")}>
      <Ghost className="top-32 -left-8 h-[106px] w-[76px]" r="-14deg" delay="0s" />
      <Ghost className="top-56 -right-7 h-[92px] w-[66px]" r="12deg" delay="-2s" />
      <Ghost className="right-8 bottom-48 h-[62px] w-11" r="-6deg" delay="-4s" />

      <div className="relative flex items-center justify-between px-3 pt-[max(1rem,env(safe-area-inset-top))]">
        <button type="button" aria-label="ปิด" onClick={onClose} className={roundBtn}>
          <X className="h-5 w-5" />
        </button>
        <h1 className="text-[17px] font-semibold">สแกนการ์ด</h1>
        {hasTorch ? (
          <button
            type="button"
            aria-label="ไฟแฟลช"
            aria-pressed={torch}
            onClick={() => void toggleTorch()}
            className={cn(roundBtn, torch && "bg-white text-black")}
          >
            <Zap className="h-5 w-5" />
          </button>
        ) : (
          <span className="h-11 w-11" />
        )}
      </div>

      <div className="relative flex flex-1 flex-col items-center justify-center gap-5 py-5">
        <div aria-hidden className="scan-glow absolute h-[420px] w-[420px] rounded-full" />
        <div className="relative aspect-[5/7] h-[min(364px,46dvh)]">
          <div className="absolute inset-2 overflow-hidden rounded-xl bg-white/10 shadow-2xl">
            <video
              ref={videoRef}
              muted
              playsInline
              aria-label="ภาพจากกล้อง"
              className={cn(
                "h-full w-full object-cover",
                (photo || camera !== "on") && "opacity-0",
              )}
            />
            {photo && (
              <img
                src={photo}
                alt="รูปที่ถ่าย"
                className="absolute inset-0 h-full w-full object-cover"
              />
            )}
            {!photo && camera !== "on" && (
              <p className="absolute inset-0 grid place-items-center px-5 text-center text-sm text-white/75">
                {camera === "starting"
                  ? "กำลังเปิดกล้อง"
                  : "เปิดกล้องไม่ได้ เลือกรูปหรือพิมพ์รหัสแทนได้"}
              </p>
            )}
            {reading && <div aria-hidden className="scan-grid absolute inset-0" />}
          </div>
          {CORNERS.map((c) => (
            <span
              key={c.cls}
              aria-hidden
              className={cn("scan-corner absolute h-11 w-11", c.cls)}
              style={{ "--lx": `${c.x}px`, "--ly": `${c.y}px` } as CSSProperties}
            />
          ))}
          {reading && (
            <span aria-hidden className="scan-line absolute inset-x-5 h-[3px] rounded-full" />
          )}
        </div>

        <div
          className="relative flex flex-col items-center gap-1.5 px-6 text-center"
          aria-live="polite"
        >
          {reading ? (
            <>
              <p className="text-xl font-bold">กำลังอ่านรหัส</p>
              <p className="text-sm text-white/70">รอสักครู่</p>
            </>
          ) : (
            <>
              <p className="flex items-center gap-1.5 text-xl font-bold">
                <span className="sr-only">อ่านได้ทั้งการ์ดญี่ปุ่น ไทย และอังกฤษ</span>
                <span aria-hidden>อ่านได้ทั้งการ์ด</span>
                <span
                  aria-hidden
                  className="h-9 overflow-hidden text-left leading-9 text-[var(--scan-warm)]"
                >
                  <span className="scan-words flex flex-col">
                    {["ญี่ปุ่น", "ไทย", "อังกฤษ", "ญี่ปุ่น"].map((w, i) => (
                      <span key={i}>{w}</span>
                    ))}
                  </span>
                </span>
              </p>
              <p className="text-sm text-white/70">ให้เห็นรหัสมุมล่างชัด ๆ</p>
              {/* รูปออกจากเครื่องไปที่ Google จริง ต้องบอกก่อนกดถ่าย */}
              <p className="text-xs text-white/60">ส่งรูปให้ Google อ่านรหัส ร้านไม่เก็บรูป</p>
            </>
          )}
        </div>
      </div>

      <div className="relative flex items-center justify-between px-7 pb-[max(2rem,env(safe-area-inset-bottom))]">
        <button
          type="button"
          disabled={reading}
          onClick={() => fileRef.current?.click()}
          className={sideBtn}
        >
          <Images className="h-6 w-6" />
          เลือกรูป
        </button>
        <button
          type="button"
          aria-label="ถ่ายรูปการ์ด"
          disabled={reading || camera === "starting"}
          onClick={shoot}
          className="relative h-[78px] w-[78px] rounded-full border-4 border-white p-1 disabled:opacity-60"
        >
          <span aria-hidden className="scan-comet absolute -inset-3 rounded-full" />
          <span className="block h-full w-full rounded-full bg-white" />
        </button>
        <button type="button" disabled={reading} onClick={onManual} className={sideBtn}>
          <Keyboard className="h-6 w-6" />
          พิมพ์รหัส
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          aria-label="เลือกรูปการ์ด"
          onChange={(e) => {
            const file = e.target.files?.[0];
            // ล้างค่า ให้เลือกรูปเดิมซ้ำได้
            e.target.value = "";
            if (file) onPhoto(file);
          }}
        />
      </div>
    </div>
  );
}

function Ghost({ className, r, delay }: { className: string; r: string; delay: string }) {
  return (
    <span
      aria-hidden
      className={cn("scan-ghost absolute rounded-lg border border-white/15 bg-white/5", className)}
      style={{ "--r": r, animationDelay: delay } as CSSProperties}
    />
  );
}
