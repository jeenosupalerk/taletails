import { Link } from "@tanstack/react-router";
import { LayoutDashboard, ScanLine, Search, ShoppingBag, User } from "lucide-react";
import { useState } from "react";

import taletailsLogo from "@/assets/taletails-logo.jpg";
import { GlobalSearchDialog, SearchTrigger } from "@/components/site/GlobalSearch";
import { NotificationsMenu } from "@/components/site/NotificationsMenu";
import { ThemeToggle } from "@/components/site/ThemeToggle";
import { UserAvatar } from "@/components/site/UserAvatar";
import { WatchlistMenu } from "@/components/site/WatchlistMenu";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import { useCart } from "@/lib/cart";
import { useIsAdmin } from "@/hooks/useAdmin";

export const navItems = [
  { label: "ประมูล", to: "/auctions" },
  { label: "ตลาดซื้อขาย", to: "/marketplace" },
  { label: "สถิติ/ตลาด", to: "/market" },
  // ประเมินการ์ดสะสม (/vault) ปิดไว้ก่อน — ยังไม่เปิดให้บริการ (28 ก.ย. 2026)
  // ข่าวสาร (/news) ปิดไว้ก่อน — ยังไม่ใช้ (28 ก.ย. 2026)
] as const;

export function SiteHeader() {
  const [searchOpen, setSearchOpen] = useState(false);
  const { count } = useCart();
  const { user, isAuthenticated } = useAuth();
  const { isAdmin } = useIsAdmin();

  return (
    <header className="sticky top-0 z-50 border-b border-border/80 bg-header shadow-header md:top-4 md:mx-auto md:mt-4 md:w-[calc(100%-2rem)] md:max-w-7xl md:rounded-full md:border md:border-border/60 md:bg-card/85 md:shadow-[0_18px_50px_-24px_rgba(0,0,0,0.45)] md:backdrop-blur-xl dark:backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-2 px-4 sm:gap-4 sm:px-6 md:h-[68px] md:gap-3 md:px-3 lg:px-4">

        <Link to="/" className="flex min-w-0 items-center gap-2.5 transition-transform duration-150 active:scale-95 md:shrink-0 md:pl-2">
          <img src={taletailsLogo} alt="โลโก้ Taletails Collectibles — ตลาดและประมูลการ์ดสะสม" width={36} height={36} className="min-h-9 w-9 shrink-0 rounded-lg object-cover" />
          <span className="truncate font-display text-lg font-bold tracking-tight">
            Tale<span className="text-gradient-ember">tails</span>
          </span>
        </Link>

        <nav className="hidden items-center gap-1 lg:flex">
          {navItems.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              activeProps={{ className: "bg-secondary text-foreground shadow-sm" }}
              className="rounded-full px-3.5 py-2 text-sm font-medium text-muted-foreground transition-[colors,transform,box-shadow] duration-150 ease-out hover:-translate-y-0.5 hover:bg-secondary hover:text-foreground hover:shadow-sm active:translate-y-0 active:scale-95 active:bg-secondary active:text-foreground"
            >
              {item.label}
            </Link>
          ))}
        </nav>


        <div className="ml-auto hidden max-w-sm flex-1 items-center gap-1 md:flex">
          <div className="min-w-0 flex-1">
            <SearchTrigger onOpen={() => setSearchOpen(true)} />
          </div>
          <Button asChild variant="ghost" size="icon" aria-label="สแกนการ์ด" className="min-h-11 w-11 shrink-0">
            <Link to="/scan">
              <ScanLine className="h-5 w-5" />
            </Link>
          </Button>
        </div>

        <div className="ml-auto flex shrink-0 items-center gap-0.5 sm:gap-1 md:ml-0">
          {/* Mobile: เปิดค้นหาทั้งเว็บแบบเต็มจอ */}
          <Button
            variant="ghost"
            size="icon"
            aria-label="ค้นหา"
            className="min-h-11 w-11 md:hidden"
            onClick={() => setSearchOpen(true)}
          >
            <Search className="h-5 w-5" />
          </Button>

          <div className="hidden items-center gap-1 md:flex">
            {isAdmin && (
              <Button asChild variant="ghost" size="icon" aria-label="หลังบ้าน" className="min-h-11 w-11">
                <Link to="/admin">
                  <LayoutDashboard className="h-5 w-5" />
                </Link>
              </Button>
            )}
            <ThemeToggle />
            <WatchlistMenu />
          </div>

          {/* การแจ้งเตือน: แสดงทุกขนาดหน้าจอ (มุมขวาบนบนมือถือ) */}
          <NotificationsMenu />


          <Button
            asChild
            variant="ghost"
            size="icon"
            aria-label="ตะกร้าสินค้า"
            className="relative min-h-11 w-11"
          >
            <Link to="/checkout">
              <ShoppingBag className="h-5 w-5" />
              {count > 0 && (
                <span className="absolute -top-0.5 -right-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground">
                  {count}
                </span>
              )}
            </Link>
          </Button>
          {isAuthenticated && user ? (
            // ไม่ใช้ Button size="icon" เพราะมี padding + min-h ในตัว ทำให้ปุ่มเป็น 44×52 และพื้น hover เป็นวงรี
            // ล็อกเป็นวงกลม 40×40 รูปเต็มปุ่ม แล้วใช้วงแหวนส้มแทนพื้นหลังตอน hover/focus
            <Link
              to="/profile"
              aria-label="บัญชีของฉัน"
              className="ml-0.5 inline-flex h-10 w-10 shrink-0 rounded-full ring-offset-2 ring-offset-card transition-shadow duration-150 hover:ring-2 hover:ring-primary/60 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
            >
              <UserAvatar name={user.name} src={user.avatarUrl} className="h-10 w-10" />
            </Link>
          ) : (
            <>
            {/* มือถือ: แท็บบัญชีในเมนูล่างถูกแทนด้วยปุ่มสแกน ทางเข้าสู่ระบบจึงมาอยู่ตรงนี้ */}
            <Button
              asChild
              variant="ghost"
              size="icon"
              aria-label="เข้าสู่ระบบ"
              className="min-h-11 w-11 md:hidden"
            >
              <Link to="/auth">
                <User className="h-5 w-5" />
              </Link>
            </Button>
            <Button
              asChild
              className="hidden min-h-10 rounded-full bg-gradient-ember font-semibold text-primary-foreground shadow-glow hover:opacity-90 md:inline-flex"
            >
              <Link to="/auth">เข้าสู่ระบบ</Link>
            </Button>
            </>
          )}
        </div>
      </div>

      <GlobalSearchDialog open={searchOpen} onOpenChange={setSearchOpen} />
    </header>
  );
}

