"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, useEffect, useCallback, useRef } from "react";
import {
  UtensilsCrossed,
  Bell,
  User,
  LogOut,
  LayoutDashboard,
  ChevronDown,
  Shield,
  BookOpen,
  Menu,
  X,
  Vote,
  Megaphone,
  Globe,
  ContactRound,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { useLanguage } from "@/context/LanguageContext";
import { api, getImageUrl } from "@/lib/api";
import { cn, getInitials } from "@/lib/utils";
import { useSocket, playNotificationSound } from "@/hooks/useSocket";

type UiNotification = {
  id: string;
  title: string;
  message: string;
  sessionId?: string | null;
  read: boolean;
  createdAt: string;
};

export default function Navbar() {
  const { user, logout, isAdmin } = useAuth();
  const { toast } = useToast();
  const { t, lang, setLang } = useLanguage();
  const pathname = usePathname();
  const router = useRouter();
  const [unreadCount, setUnreadCount] = useState(0);
  const [showNotifications, setShowNotifications] = useState(false);
  const [notifications, setNotifications] = useState<UiNotification[]>([]);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const [sendingBroadcast, setSendingBroadcast] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!user) return;
    api
      .getNotifications()
      .then((data) => {
        setUnreadCount(data.unreadCount);
        setNotifications(data.notifications);
      })
      .catch(() => {});
  }, [user]);

  const handleSocketNotification = useCallback((data: any) => {
    playNotificationSound();
    setUnreadCount((prev) => prev + 1);
    setNotifications((prev) => [
      {
        id: Date.now().toString(),
        title: data.title,
        message: data.message,
        sessionId: data.sessionId,
        read: false,
        createdAt: new Date().toISOString(),
      },
      ...prev,
    ]);
  }, []);

  useSocket(user?.id, handleSocketNotification);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setShowNotifications(false);
      }
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setShowUserMenu(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const handleBroadcast = async () => {
    setSendingBroadcast(true);
    try {
      await api.broadcastNotification();
      toast(lang === "ar" ? "تم إرسال الإشعار للجميع" : "Notification sent to everyone");
    } catch (err: any) {
      toast(err.message || t.common.failed, "error");
    } finally {
      setSendingBroadcast(false);
    }
  };

  const handleLogout = () => {
    logout();
    router.push("/login");
  };

  const markAllRead = async () => {
    try {
      await api.markAllNotificationsRead();
      setUnreadCount(0);
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    } catch {}
  };

  if (!user) return null;

  const navLinks = [
    { href: "/dashboard", label: t.nav.dashboard, icon: LayoutDashboard },
    { href: "/sessions", label: t.nav.sessions, icon: UtensilsCrossed },
    { href: "/polls", label: t.nav.polls, icon: Vote },
    { href: "/menus", label: t.nav.menus, icon: BookOpen },
    { href: "/restaurant-contacts", label: t.nav.contacts, icon: ContactRound },
    ...(isAdmin ? [{ href: "/admin", label: t.nav.admin, icon: Shield }] : []),
  ];

  return (
    <nav className="sticky top-0 z-40 glass border-b border-stone-200/50">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="flex h-16 items-center justify-between">
          <Link href="/dashboard" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl gradient-brand shadow-md shadow-brand-500/20">
              <UtensilsCrossed className="h-5 w-5 text-white" />
            </div>
            <span className="text-lg font-bold text-stone-900">
              Food<span className="text-brand-600">Order</span>
            </span>
          </Link>

          <div className="hidden items-center gap-1 md:flex">
            {navLinks.map((link) => {
              const Icon = link.icon;
              const active =
                pathname === link.href || pathname.startsWith(link.href + "/");
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={cn(
                    "flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                    active
                      ? "bg-brand-50 text-brand-700"
                      : "text-stone-600 hover:bg-stone-100 hover:text-stone-900"
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {link.label}
                </Link>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setLang(lang === "en" ? "ar" : "en")}
              className="flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-sm font-medium text-stone-600 transition-colors hover:bg-stone-100"
              title={t.common.language}
            >
              <Globe className="h-4 w-4" />
              <span className="hidden sm:block">
                {lang === "en" ? "العربية" : "EN"}
              </span>
            </button>

            {isAdmin && (
              <button
                onClick={handleBroadcast}
                disabled={sendingBroadcast}
                className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-brand-600 transition-colors hover:bg-brand-50 disabled:opacity-50"
                title={t.nav.foodTime}
              >
                {sendingBroadcast ? (
                  <div className="h-4 w-4 animate-spin rounded-full border-2 border-brand-600 border-t-transparent" />
                ) : (
                  <Megaphone className="h-4 w-4" />
                )}
                <span className="hidden sm:block">{t.nav.foodTime}</span>
              </button>
            )}

            <div className="relative" ref={notifRef}>
              <button
                onClick={() => {
                  setShowNotifications(!showNotifications);
                  setShowUserMenu(false);
                }}
                className="relative rounded-lg p-2 text-stone-600 transition-colors hover:bg-stone-100"
              >
                <Bell className="h-5 w-5" />
                {unreadCount > 0 && (
                  <span className={cn("absolute -top-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-red-500 text-[10px] font-bold text-white", lang === "ar" ? "-left-0.5" : "-right-0.5")}>
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </span>
                )}
              </button>
              {showNotifications && (
                <div className={cn("absolute top-full mt-2 w-80 rounded-xl border border-stone-200 bg-white shadow-xl animate-scale-in", lang === "ar" ? "left-0" : "right-0")}>
                  <div className="flex items-center justify-between border-b border-stone-100 px-4 py-3">
                    <h3 className="font-semibold text-stone-900">
                      {t.nav.notifications}
                    </h3>
                    {unreadCount > 0 && (
                      <button
                        onClick={markAllRead}
                        className="text-xs font-medium text-brand-600 hover:text-brand-700"
                      >
                        {t.nav.markAllRead}
                      </button>
                    )}
                  </div>
                  <div className="max-h-64 overflow-y-auto">
                    {notifications.length === 0 ? (
                      <p className="px-4 py-8 text-center text-sm text-stone-400">
                        {t.nav.noNotifications}
                      </p>
                    ) : (
                      notifications.map((n) => (
                        <div
                          key={n.id}
                          className={cn(
                            "cursor-pointer border-b border-stone-50 px-4 py-3 transition-colors hover:bg-stone-50",
                            !n.read && "bg-brand-50/50"
                          )}
                          onClick={() => {
                            if (n.sessionId) {
                              router.push(`/sessions/${n.sessionId}`);
                            }
                            setShowNotifications(false);
                          }}
                        >
                          <p className="text-sm font-medium text-stone-900">
                            {n.title}
                          </p>
                          <p className="mt-0.5 text-xs text-stone-500">
                            {n.message}
                          </p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="relative" ref={userMenuRef}>
              <button
                onClick={() => {
                  setShowUserMenu(!showUserMenu);
                  setShowNotifications(false);
                }}
                className="flex items-center gap-2 rounded-lg p-1.5 transition-colors hover:bg-stone-100"
              >
                {user.photo ? (
                  <img
                    src={getImageUrl(user.photo)!}
                    alt={user.name}
                    className="h-8 w-8 rounded-lg object-cover"
                  />
                ) : (
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg gradient-brand text-xs font-bold text-white">
                    {getInitials(user.name)}
                  </div>
                )}
                <ChevronDown className="hidden h-4 w-4 text-stone-400 sm:block" />
              </button>
              {showUserMenu && (
                <div className={cn("absolute top-full mt-2 w-56 rounded-xl border border-stone-200 bg-white shadow-xl animate-scale-in", lang === "ar" ? "left-0" : "right-0")}>
                  <div className="border-b border-stone-100 px-4 py-3">
                    <p className="truncate font-semibold text-stone-900">
                      {user.name}
                    </p>
                    <p className="truncate text-xs text-stone-500">
                      {user.email}
                    </p>
                    {isAdmin && (
                      <span className="mt-1 inline-block rounded-full bg-brand-100 px-2 py-0.5 text-[10px] font-semibold text-brand-700">
                        ADMIN
                      </span>
                    )}
                  </div>
                  <div className="p-1.5">
                    <Link
                      href="/profile"
                      onClick={() => setShowUserMenu(false)}
                      className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-stone-600 transition-colors hover:bg-stone-100"
                    >
                      <User className="h-4 w-4" />
                      {t.nav.profile}
                    </Link>
                    <button
                      onClick={handleLogout}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-red-600 transition-colors hover:bg-red-50"
                    >
                      <LogOut className="h-4 w-4" />
                      {t.nav.signOut}
                    </button>
                  </div>
                </div>
              )}
            </div>

            <button
              onClick={() => setShowMobileMenu(!showMobileMenu)}
              className="rounded-lg p-2 text-stone-600 hover:bg-stone-100 md:hidden"
            >
              {showMobileMenu ? (
                <X className="h-5 w-5" />
              ) : (
                <Menu className="h-5 w-5" />
              )}
            </button>
          </div>
        </div>

        {showMobileMenu && (
          <div className="border-t border-stone-200/50 py-2 animate-slide-down md:hidden">
            {navLinks.map((link) => {
              const Icon = link.icon;
              const active =
                pathname === link.href || pathname.startsWith(link.href + "/");
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setShowMobileMenu(false)}
                  className={cn(
                    "flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium",
                    active ? "bg-brand-50 text-brand-700" : "text-stone-600"
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {link.label}
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </nav>
  );
}
