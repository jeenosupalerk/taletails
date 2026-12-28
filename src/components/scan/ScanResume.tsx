import { useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect } from "react";

import { useAuth } from "@/lib/auth";
import { readScanDraft } from "@/lib/scan-draft";

/**
 * ล็อกอินทุกทาง (อีเมล, Google) พากลับหน้าแรกเสมอ
 * ถ้าลูกค้าค้างใบที่กำลังขอให้ร้านหาไว้ พากลับไปที่ใบนั้น ไม่ต้องสแกนใหม่
 */
export function ScanResume() {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  useEffect(() => {
    if (isAuthenticated && pathname === "/" && readScanDraft()) void navigate({ to: "/scan" });
  }, [isAuthenticated, pathname, navigate]);

  return null;
}
