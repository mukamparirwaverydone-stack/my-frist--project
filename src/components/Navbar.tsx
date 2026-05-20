import { Link, NavLink as RouterNavLink } from "react-router-dom";
import { CalendarCheck2, Globe, LogOut, Menu, Moon, Sun, User as UserIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { NotificationBell } from "@/components/NotificationBell";
import logo from "@/assets/mediroute-logo.png";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sheet,
  SheetContent,
  SheetTrigger,
} from "@/components/ui/sheet";
import { useI18n } from "@/lib/i18n";
import { useTheme } from "@/lib/theme";
import { useAuth } from "@/lib/auth";
import { cn } from "@/lib/utils";

const navItems = [
  { to: "/", key: "nav.home", end: true },
  { to: "/scan", key: "nav.scan" },
  { to: "/appointments", key: "nav.appointments", auth: true },
  { to: "/history", key: "nav.history", auth: true },
  { to: "/chat", key: "nav.chat" },
  { to: "/education", key: "nav.education" },
];

export const Navbar = () => {
  const { t, lang, setLang } = useI18n();
  const { theme, toggle } = useTheme();
  const { user, isDoctor, isAdmin, dashboardPath, signOut } = useAuth();

  const visibleItems = navItems.filter((i) => !i.auth || user);

  return (
    <header className="sticky top-0 z-40 w-full border-b border-border/60 bg-background/75 backdrop-blur-xl">
      <div className="container flex h-16 items-center justify-between gap-4">
        <Link to="/" className="flex items-center gap-2.5 group">
          <img src={logo} alt="MediRoute AI" className="h-10 w-10 object-contain" />
          <div className="flex flex-col leading-none">
            <span className="font-display text-lg font-bold tracking-tight">Medi<span className="text-primary">Route</span> AI</span>
            <span className="text-[10px] uppercase tracking-widest text-muted-foreground">Smart Health · Right Route</span>
          </div>
        </Link>

        <nav className="hidden lg:flex items-center gap-1">
          {visibleItems.map((item) => (
            <RouterNavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  "px-3 py-2 text-sm font-medium rounded-lg transition-smooth text-muted-foreground hover:text-foreground hover:bg-muted",
                  isActive && "text-primary bg-primary/10 hover:bg-primary/15"
                )
              }
            >
              {t(item.key)}
            </RouterNavLink>
          ))}
          {isDoctor && (
            <RouterNavLink
              to="/doctor"
              className={({ isActive }) =>
                cn(
                  "px-3 py-2 text-sm font-medium rounded-lg transition-smooth text-muted-foreground hover:text-foreground hover:bg-muted",
                  isActive && "text-primary bg-primary/10 hover:bg-primary/15"
                )
              }
            >
              {t("nav.doctor")}
            </RouterNavLink>
          )}
        </nav>

        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setLang(lang === "en" ? "rw" : "en")}
            className="flex items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs font-semibold uppercase tracking-wider hover:bg-muted transition-smooth"
            aria-label={t("common.language")}
          >
            <Globe className="h-3.5 w-3.5" />
            {lang}
          </button>
          <Button variant="ghost" size="icon" onClick={toggle} aria-label={t("common.theme")}>
            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </Button>
          <NotificationBell />

          {user ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="rounded-full">
                  <div className="grid h-8 w-8 place-items-center rounded-full bg-primary/15 text-primary text-xs font-bold uppercase">
                    {(user.email?.[0] ?? "U")}
                  </div>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52">
                <DropdownMenuLabel className="text-xs text-muted-foreground truncate">{user.email}</DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <Link to={dashboardPath}>{isAdmin ? "Admin dashboard" : isDoctor ? "Doctor dashboard" : "My dashboard"}</Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link to="/history"><UserIcon className="h-4 w-4 mr-2" />{t("nav.history")}</Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild>
                  <Link to="/appointments"><CalendarCheck2 className="h-4 w-4 mr-2" />{t("nav.appointments")}</Link>
                </DropdownMenuItem>
                {isDoctor && (
                  <DropdownMenuItem asChild>
                    <Link to="/doctor">{t("nav.doctor")}</Link>
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={signOut}>
                  <LogOut className="h-4 w-4 mr-2" />{t("nav.logout")}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <>
              <Button variant="ghost" size="sm" className="hidden md:inline-flex" asChild>
                <Link to="/login">Patient login</Link>
              </Button>
              <Button variant="outline" size="sm" className="hidden md:inline-flex" asChild>
                <Link to="/login/doctor">Doctor login</Link>
              </Button>
              <Button variant="hero" size="sm" className="hidden md:inline-flex" asChild>
                <Link to="/signup">{t("nav.signup")}</Link>
              </Button>
            </>
          )}

          {/* Mobile menu */}
          <Sheet>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className="lg:hidden">
                <Menu className="h-5 w-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-72">
              <nav className="mt-8 flex flex-col gap-1">
                {visibleItems.map((item) => (
                  <RouterNavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) =>
                      cn(
                        "px-3 py-2.5 rounded-lg text-sm font-medium transition-smooth",
                        isActive ? "bg-primary/10 text-primary" : "hover:bg-muted"
                      )
                    }
                  >
                    {t(item.key)}
                  </RouterNavLink>
                ))}
                {isDoctor && (
                  <RouterNavLink to="/doctor" className="px-3 py-2.5 rounded-lg text-sm font-medium hover:bg-muted">
                    {t("nav.doctor")}
                  </RouterNavLink>
                )}
                {!user && (
                  <>
                    <Link to="/login" className="px-3 py-2.5 rounded-lg text-sm font-medium hover:bg-muted">{t("nav.login")}</Link>
                    <Link to="/signup" className="px-3 py-2.5 rounded-lg text-sm font-medium bg-primary text-primary-foreground">{t("nav.signup")}</Link>
                  </>
                )}
                {user && (
                  <button onClick={signOut} className="text-left px-3 py-2.5 rounded-lg text-sm font-medium hover:bg-muted">
                    {t("nav.logout")}
                  </button>
                )}
              </nav>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  );
};
