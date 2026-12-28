import { Link, useRouterState } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { ChartLine, Flame, Home, ScanLine, Store } from "lucide-react";
import { Fragment } from "react";

import { cn } from "@/lib/utils";

// บัญชีย้ายไปเป็นรูปโปรไฟล์มุมขวาบน ที่ว่างตรงกลางเป็นปุ่มสแกนการ์ด (ตกลง 14 ต.ค. 2026)
const items = [
  { label: "หน้าแรก", to: "/", icon: Home },
  { label: "ตลาด", to: "/marketplace", icon: Store },
  { label: "ประมูล", to: "/auctions", icon: Flame },
  { label: "สถิติ", to: "/market", icon: ChartLine },
] as const;

export function MobileBottomNav() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  // เลขแจ้งเตือนที่ยังไม่อ่านแสดงที่กระดิ่งด้านบนที่เดียว (เปิดอ่านได้จากตรงนั้น)

  // หน้ารายละเอียดสินค้า/ประมูลมีแถบซื้อ-เสนอราคาของตัวเองด้านล่าง → ซ่อนเมนูล่าง ไม่ให้ซ้อนกัน 2 ชั้น
  // หน้าสแกนเป็นกล้องเต็มจอ
  if (/^\/(product|card)\//.test(pathname) || pathname === "/scan") return null;

  return (
    <nav
      aria-label="เมนูหลักบนมือถือ"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex justify-center px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] lg:hidden"
    >
      <div className="pointer-events-auto flex min-h-[4.5rem] w-full max-w-md flex-nowrap items-stretch justify-between gap-0.5 overflow-hidden rounded-[2rem] border border-border/60 bg-card/70 p-1.5 shadow-glow backdrop-blur-xl backdrop-saturate-150">
        {items.map((item, i) => {
          const active =
            item.to === "/"
              ? pathname === "/"
              : pathname === item.to || pathname.startsWith(`${item.to}/`);
          const Icon = item.icon;
          return (
            <Fragment key={item.to}>
              {i === 2 && (
                <Link
                  to="/scan"
                  aria-label="สแกนการ์ด"
                  className="grid h-[3.75rem] w-[3.75rem] shrink-0 place-items-center self-center rounded-full bg-foreground text-background transition-transform duration-150 active:scale-95"
                >
                  <ScanLine className="h-6 w-6" />
                </Link>
              )}
              <Link
                to={item.to}
                aria-label={item.label}
                aria-current={active ? "page" : undefined}
                className="relative block min-w-0 flex-1"
              >
                <span
                  className={cn(
                    "relative flex min-h-[3.75rem] w-full flex-col items-center justify-center gap-1 rounded-[1.6rem] px-1 py-1.5 transition-colors duration-200",
                    active
                      ? "text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {/* Shared morphing pill — slides between tabs via layoutId */}
                  {active && (
                    <motion.span
                      layoutId="mobile-nav-pill"
                      className="absolute inset-0 rounded-full bg-gradient-ember will-change-transform"
                      style={{ transformOrigin: "center" }}
                      transition={{ type: "tween", ease: [0.22, 1, 0.36, 1], duration: 0.32 }}
                    />
                  )}
                  <motion.span
                    initial={false}
                    whileTap={{ scale: 0.9 }}
                    animate={{ scale: active ? 1.06 : 1 }}
                    transition={{ type: "tween", ease: "easeOut", duration: 0.2 }}
                    className="relative z-10 flex items-center justify-center will-change-transform"
                  >
                    <Icon className="h-5 w-5 shrink-0" strokeWidth={active ? 2.5 : 2} />
                  </motion.span>
                  <span
                    className={cn(
                      "relative z-10 w-full truncate text-center text-[11px] font-semibold leading-none transition-opacity duration-200 sm:text-xs",
                      active ? "opacity-100" : "opacity-80",
                    )}
                  >
                    {item.label}
                  </span>
                </span>
              </Link>
            </Fragment>
          );
        })}
      </div>
    </nav>
  );
}
