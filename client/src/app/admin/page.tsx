"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Users,
  UtensilsCrossed,
  ShoppingCart,
  TrendingUp,
  Plus,
  ArrowRight,
  BookOpen,
  Clock,
  Ban,
  ShieldCheck,
  UserCog,
  UserRound,
  Trash2,
  MoreVertical,
  CreditCard,
  Upload,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { useToast } from "@/context/ToastContext";
import { api, getImageUrl } from "@/lib/api";
import { formatDate, getInitials, cn } from "@/lib/utils";
import type { User } from "@/lib/types";

export default function AdminPage() {
  const { user, loading: authLoading, isAdmin } = useAuth();
  const { lang, t } = useLanguage();
  const { toast } = useToast();
  const router = useRouter();
  const [users, setUsers] = useState<User[]>([]);
  const [sessions, setSessions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [settings, setSettings] = useState<any>(null);
  const [uploadingQr, setUploadingQr] = useState(false);
  const [updatingRole, setUpdatingRole] = useState<string | null>(null);

  const fetchData = useCallback(() => {
    Promise.all([api.getUsers(), api.getSessions(), api.getSettings()])
      .then(([u, s, st]) => {
        setUsers(u.users);
        setSessions(s.sessions);
        setSettings(st.settings);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const handleQrUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingQr(true);
    try {
      const formData = new FormData();
      formData.append("instapayQr", file);
      const { settings: updated } = await api.updateInstapayQr(formData);
      setSettings(updated);
      toast(lang === "ar" ? "تم تحديث رمز إنستا باي" : "InstaPay QR updated!");
    } catch (err: any) {
      toast(err.message, "error");
    }
    setUploadingQr(false);
  };

  useEffect(() => {
    if (!authLoading && (!user || !isAdmin)) {
      router.push("/dashboard");
      return;
    }
    if (!user) return;
    fetchData();
  }, [user, authLoading, isAdmin, router, fetchData]);

  useEffect(() => {
    if (!openMenu) return;
    const handler = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (target.closest("[data-user-menu]")) return;
      setOpenMenu(null);
    };
    document.addEventListener("click", handler);
    return () => document.removeEventListener("click", handler);
  }, [openMenu]);

  const handleBan = async (userId: string) => {
    try {
      await api.banUser(userId);
      toast(lang === "ar" ? "تم حظر المستخدم" : "User banned");
      setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, banned: true } : u)));
    } catch (err: any) {
      toast(err.message, "error");
    }
    setOpenMenu(null);
  };

  const handleUnban = async (userId: string) => {
    try {
      await api.unbanUser(userId);
      toast(lang === "ar" ? "تم إلغاء حظر المستخدم" : "User unbanned");
      setUsers((prev) => prev.map((u) => (u.id === userId ? { ...u, banned: false } : u)));
    } catch (err: any) {
      toast(err.message, "error");
    }
    setOpenMenu(null);
  };

  const handleDelete = async (userId: string) => {
    try {
      await api.deleteUser(userId);
      toast(lang === "ar" ? "تم حذف المستخدم" : "User deleted");
      setUsers((prev) => prev.filter((u) => u.id !== userId));
    } catch (err: any) {
      toast(err.message, "error");
    }
    setConfirmDelete(null);
    setOpenMenu(null);
  };

  const handleRoleChange = async (
    targetUser: User,
    nextRole?: User["role"]
  ) => {
    // Keep this handler compatible with both the role select and the legacy
    // promote/demote action while deployments transition to the new UI.
    const role = nextRole ?? (targetUser.role === "ADMIN" ? "USER" : "ADMIN");
    if (role === targetUser.role) return;

    setUpdatingRole(targetUser.id);
    try {
      const { user: updatedUser } = await api.updateUserRole(targetUser.id, role);
      setUsers((prev) => prev.map((item) => (item.id === targetUser.id ? updatedUser : item)));
      toast(
        lang === "ar"
          ? role === "ADMIN" ? "تمت ترقية المستخدم إلى مدير" : "تم تغيير الدور إلى مستخدم"
          : role === "ADMIN" ? "User promoted to admin" : "Role changed to user"
      );
    } catch (err: any) {
      toast(err.message, "error");
    } finally {
      setUpdatingRole(null);
      setOpenMenu(null);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="flex h-96 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-brand-500 border-t-transparent" />
      </div>
    );
  }

  const activeSessions = sessions.filter((s) => s.status !== "CLOSED");
  const totalOrders = sessions.reduce((sum, s) => sum + s._count.orders, 0);
  const text = {
    title: lang === "ar" ? "لوحة الإدارة" : "Admin Dashboard",
    subtitle:
      lang === "ar"
        ? "إدارة الجلسات والمستخدمين والطلبات"
        : "Manage sessions, users, and orders",
    menuGroups: lang === "ar" ? "مجموعات القوائم" : "Menu Groups",
    newSession: lang === "ar" ? "جلسة جديدة" : "New Session",
    teamMembers: lang === "ar" ? "أعضاء الفريق" : "Team Members",
    totalSessions: lang === "ar" ? "إجمالي الجلسات" : "Total Sessions",
    activeSessions: lang === "ar" ? "الجلسات النشطة" : "Active Sessions",
    totalOrders: lang === "ar" ? "إجمالي الطلبات" : "Total Orders",
    noActiveSessions: lang === "ar" ? "لا توجد جلسات نشطة" : "No active sessions",
    createOne: lang === "ar" ? "إنشاء جلسة" : "Create One",
    orders: lang === "ar" ? "طلبات" : "orders",
    banned: lang === "ar" ? "محظور" : "BANNED",
    admin: lang === "ar" ? "مدير" : "ADMIN",
    userRole: lang === "ar" ? "مستخدم" : "User",
    role: lang === "ar" ? "الدور" : "Role",
    updatingRole: lang === "ar" ? "جارٍ تحديث الدور..." : "Updating role...",
    makeUser: lang === "ar" ? "تحويل إلى مستخدم" : "Make User",
    makeAdmin: lang === "ar" ? "ترقية إلى مدير" : "Make Admin",
    unbanUser: lang === "ar" ? "إلغاء الحظر" : "Unban User",
    banUser: lang === "ar" ? "حظر المستخدم" : "Ban User",
    deleteUser: lang === "ar" ? "حذف المستخدم" : "Delete User",
    paymentSettings: lang === "ar" ? "إعدادات الدفع" : "Payment Settings",
    instaPayQr: lang === "ar" ? "رمز إنستا باي" : "InstaPay QR Code",
    uploadQrHelp:
      lang === "ar"
        ? "ارفع رمز إنستا باي ليتمكن المستخدمون من المسح والدفع."
        : "Upload your InstaPay QR code so users can scan and pay.",
    noQr: lang === "ar" ? "لا يوجد رمز مرفوع" : "No QR uploaded",
    uploading: lang === "ar" ? "جارٍ الرفع..." : "Uploading...",
    changeQr: lang === "ar" ? "تغيير الرمز" : "Change QR",
    uploadQr: lang === "ar" ? "رفع الرمز" : "Upload QR",
    qrActive: lang === "ar" ? "الرمز مفعّل" : "QR code is active",
    deleteUserTitle: lang === "ar" ? "حذف المستخدم؟" : "Delete User?",
    deleteUserDesc:
      lang === "ar"
        ? "سيتم حذف المستخدم وكل طلباته وتصويتاته وإشعاراته نهائيًا. لا يمكن التراجع عن ذلك."
        : "This will permanently delete the user and all their orders, votes, and notifications. This cannot be undone.",
  };

  const stats = [
    { label: text.teamMembers, value: users.length, icon: Users, color: "bg-blue-50 text-blue-600" },
    { label: text.totalSessions, value: sessions.length, icon: UtensilsCrossed, color: "bg-brand-50 text-brand-600" },
    { label: text.activeSessions, value: activeSessions.length, icon: TrendingUp, color: "bg-emerald-50 text-emerald-600" },
    { label: text.totalOrders, value: totalOrders, icon: ShoppingCart, color: "bg-purple-50 text-purple-600" },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 page-enter">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-stone-900">{text.title}</h1>
          <p className="mt-1 text-sm text-stone-500">{text.subtitle}</p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/admin/menu-groups" className="btn-secondary">
            <BookOpen className="h-4 w-4" />
            {text.menuGroups}
          </Link>
          <Link href="/admin/sessions/new" className="btn-primary">
            <Plus className="h-4 w-4" />
            {text.newSession}
          </Link>
        </div>
      </div>

      {/* Stats */}
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => (
          <div key={stat.label} className="rounded-2xl border border-stone-200 bg-white p-6">
            <div className={`inline-flex rounded-xl p-2.5 ${stat.color}`}>
              <stat.icon className="h-5 w-5" />
            </div>
            <p className="mt-3 text-2xl font-bold text-stone-900">{stat.value}</p>
            <p className="text-sm text-stone-500">{stat.label}</p>
          </div>
        ))}
      </div>

      <div className="mt-10 grid gap-8 lg:grid-cols-2">
        {/* Active Sessions */}
        <div>
          <h2 className="text-lg font-semibold text-stone-900 mb-4">{text.activeSessions}</h2>
          {activeSessions.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-stone-300 p-8 text-center">
              <UtensilsCrossed className="mx-auto h-8 w-8 text-stone-300" />
              <p className="mt-2 text-sm text-stone-400">{text.noActiveSessions}</p>
              <Link href="/admin/sessions/new" className="btn-secondary mt-3 inline-flex text-sm">
                {text.createOne}
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {activeSessions.map((s) => (
                <Link
                  key={s.id}
                  href={`/admin/sessions/${s.id}`}
                  className="flex items-center justify-between rounded-xl border border-stone-200 bg-white px-5 py-4 card-hover"
                >
                  <div>
                    <p className="font-semibold text-stone-900">{s.title}</p>
                    <p className="mt-0.5 text-xs text-stone-500 flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {formatDate(s.createdAt)}
                      <span className="ml-2">{s._count.orders} {text.orders}</span>
                    </p>
                  </div>
                  <ArrowRight className="h-4 w-4 text-stone-400" />
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Team Members */}
        <div>
          <h2 className="text-lg font-semibold text-stone-900 mb-4">
            {text.teamMembers}
            <span className="ml-2 text-sm font-normal text-stone-400">({users.length})</span>
          </h2>
          <div className="rounded-2xl border border-stone-200 bg-white divide-y divide-stone-100">
            {users.map((u) => (
              <div
                key={u.id}
                className={cn(
                  "flex items-center gap-3 px-5 py-3.5",
                  u.banned && "opacity-60"
                )}
              >
                {u.photo ? (
                  <img
                    src={getImageUrl(u.photo)!}
                    alt={u.name}
                    className={cn("h-9 w-9 rounded-lg object-cover", u.banned && "grayscale")}
                  />
                ) : (
                  <div className={cn(
                    "flex h-9 w-9 items-center justify-center rounded-lg text-xs font-bold",
                    u.banned ? "bg-stone-200 text-stone-500" : "bg-brand-100 text-brand-700"
                  )}>
                    {getInitials(u.name)}
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-medium text-stone-900 truncate">{u.name}</p>
                    {u.banned && (
                      <span className="rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-semibold text-red-700">
                        {text.banned}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-stone-400 truncate">{u.email}</p>
                </div>
                <label className="relative">
                  <span className="sr-only">{text.role}: {u.name}</span>
                  <select
                    value={u.role}
                    onChange={(event) => handleRoleChange(u, event.target.value as User["role"])}
                    disabled={u.id === user?.id || updatingRole === u.id}
                    title={u.id === user?.id ? (lang === "ar" ? "لا يمكنك تغيير دورك" : "You cannot change your own role") : text.role}
                    className={cn(
                      "rounded-lg border px-2.5 py-1.5 text-xs font-semibold outline-none transition-colors focus:ring-2 focus:ring-brand-200 disabled:cursor-not-allowed disabled:opacity-60",
                      u.role === "ADMIN"
                        ? "border-brand-200 bg-brand-50 text-brand-700"
                        : "border-stone-200 bg-stone-50 text-stone-600"
                    )}
                  >
                    <option value="USER">{text.userRole}</option>
                    <option value="ADMIN">{text.admin}</option>
                  </select>
                  {updatingRole === u.id && (
                    <span className="absolute inset-0 flex items-center justify-center rounded-lg bg-white/80" aria-label={text.updatingRole}>
                      <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-brand-500 border-t-transparent" />
                    </span>
                  )}
                </label>

                {/* Actions menu — not for self */}
                {u.id !== user?.id && (
                  <div className="relative">
                    <button
                      onClick={(e) => { e.stopPropagation(); setOpenMenu(openMenu === u.id ? null : u.id); }}
                      className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-600 transition-colors"
                    >
                      <MoreVertical className="h-4 w-4" />
                    </button>

                    {openMenu === u.id && (
                      <div onMouseDown={(e) => e.stopPropagation()} className="absolute right-0 top-full mt-1 w-44 rounded-xl border border-stone-200 bg-white shadow-xl z-10 animate-scale-in p-1">
                        <button
                          onClick={() => handleRoleChange(u)}
                          disabled={updatingRole === u.id}
                          className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-blue-700 hover:bg-blue-50 transition-colors disabled:cursor-wait disabled:opacity-50"
                        >
                          {u.role === "ADMIN" ? <UserRound className="h-4 w-4" /> : <UserCog className="h-4 w-4" />}
                          {updatingRole === u.id
                            ? text.updatingRole
                            : u.role === "ADMIN" ? text.makeUser : text.makeAdmin}
                        </button>
                        {u.banned ? (
                          <button
                            onClick={() => handleUnban(u.id)}
                            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-emerald-700 hover:bg-emerald-50 transition-colors"
                          >
                            <ShieldCheck className="h-4 w-4" />
                            {text.unbanUser}
                          </button>
                        ) : (
                          <button
                            onClick={() => handleBan(u.id)}
                            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-amber-700 hover:bg-amber-50 transition-colors"
                          >
                            <Ban className="h-4 w-4" />
                            {text.banUser}
                          </button>
                        )}
                        <button
                          onClick={() => { setConfirmDelete(u.id); setOpenMenu(null); }}
                          className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-red-600 hover:bg-red-50 transition-colors"
                        >
                          <Trash2 className="h-4 w-4" />
                          {text.deleteUser}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Payment Settings */}
      <div className="mt-10">
        <h2 className="text-lg font-semibold text-stone-900 mb-4 flex items-center gap-2">
          <CreditCard className="h-5 w-5 text-brand-600" />
          {text.paymentSettings}
        </h2>
        <div className="rounded-2xl border border-stone-200 bg-white p-6">
          <h3 className="font-medium text-stone-900 mb-3">{text.instaPayQr}</h3>
          <p className="text-sm text-stone-500 mb-4">{text.uploadQrHelp}</p>
          <div className="flex items-start gap-6">
            {settings?.instapayQr ? (
              <img
                src={getImageUrl(settings.instapayQr)!}
                alt="InstaPay QR"
                className="h-48 w-48 rounded-xl border border-stone-200 object-contain bg-white"
              />
            ) : (
              <div className="flex h-48 w-48 items-center justify-center rounded-xl border-2 border-dashed border-stone-300 bg-stone-50">
                <p className="text-sm text-stone-400 text-center px-4">{text.noQr}</p>
              </div>
            )}
            <div>
              <label className={cn("btn-secondary text-sm cursor-pointer inline-flex", uploadingQr && "opacity-50 pointer-events-none")}>
                <Upload className="h-4 w-4" />
                {uploadingQr ? text.uploading : settings?.instapayQr ? text.changeQr : text.uploadQr}
                <input type="file" accept="image/*" onChange={handleQrUpload} className="hidden" />
              </label>
              {settings?.instapayQr && (
                <p className="mt-2 text-xs text-emerald-600 font-medium">{text.qrActive}</p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 animate-fade-in">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl animate-scale-in">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-100 mx-auto">
              <Trash2 className="h-6 w-6 text-red-600" />
            </div>
            <h3 className="mt-4 text-center text-lg font-semibold text-stone-900">
              {text.deleteUserTitle}
            </h3>
            <p className="mt-1 text-center text-sm text-stone-500">
              {text.deleteUserDesc}
            </p>
            <div className="mt-6 flex gap-3">
              <button
                onClick={() => setConfirmDelete(null)}
                className="btn-secondary flex-1 text-sm"
              >
                {t.common.cancel}
              </button>
              <button
                onClick={() => handleDelete(confirmDelete)}
                className="btn-danger flex-1 text-sm"
              >
                {t.common.delete}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
