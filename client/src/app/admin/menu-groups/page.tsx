"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Plus,
  Trash2,
  ArrowRight,
  UtensilsCrossed,
  X,
  FolderOpen,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { useToast } from "@/context/ToastContext";
import { api } from "@/lib/api";
import { formatDate } from "@/lib/utils";

export default function MenuGroupsPage() {
  const { user, loading: authLoading, isAdmin } = useAuth();
  const { lang, t } = useLanguage();
  const { toast } = useToast();
  const router = useRouter();
  const [groups, setGroups] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [creating, setCreating] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && (!user || !isAdmin)) {
      router.push("/dashboard");
      return;
    }
    if (!user) return;
    api
      .getMenuGroups()
      .then((d) => setGroups(d.groups))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [user, authLoading, isAdmin, router]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      const { group } = await api.createMenuGroup({ name, description });
      setGroups((prev) => [group, ...prev]);
      setShowCreate(false);
      setName("");
      setDescription("");
      toast(lang === "ar" ? "تم إنشاء مجموعة القائمة" : "Menu group created!");
    } catch (err: any) {
      toast(err.message, "error");
    }
    setCreating(false);
  };

  const handleDelete = async (id: string) => {
    try {
      await api.deleteMenuGroup(id);
      setGroups((prev) => prev.filter((g) => g.id !== id));
      toast(lang === "ar" ? "تم حذف مجموعة القائمة" : "Menu group deleted");
    } catch (err: any) {
      toast(err.message, "error");
    }
    setConfirmDelete(null);
  };

  if (authLoading || loading) {
    return (
      <div className="flex h-96 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-brand-500 border-t-transparent" />
      </div>
    );
  }

  const text = {
    title: lang === "ar" ? "مجموعات القوائم" : "Menu Groups",
    subtitle:
      lang === "ar"
        ? "أنشئ مجموعات قوائم قابلة لإعادة الاستخدام واربطها بالجلسات"
        : "Create reusable menu groups and assign them to sessions",
    newGroup: lang === "ar" ? "مجموعة جديدة" : "New Group",
    newGroupTitle: lang === "ar" ? "مجموعة قائمة جديدة" : "New Menu Group",
    name: lang === "ar" ? "الاسم *" : "Name *",
    namePlaceholder:
      lang === "ar" ? "مثال: بيتزا بالاس، برجر هاوس" : "e.g. Pizza Palace, Burger House",
    description: lang === "ar" ? "الوصف" : "Description",
    descriptionPlaceholder:
      lang === "ar" ? "وصف اختياري..." : "Optional description...",
    emptyTitle: lang === "ar" ? "لا توجد مجموعات بعد" : "No menu groups yet",
    emptySubtitle:
      lang === "ar"
        ? "أنشئ مجموعة للبدء في إضافة أصناف قابلة لإعادة الاستخدام"
        : "Create a group to start adding reusable menu items",
    items: lang === "ar" ? "أصناف" : "items",
    sessions: lang === "ar" ? "جلسات" : "sessions",
    manageItems: lang === "ar" ? "إدارة الأصناف" : "Manage Items",
    deleteGroupTitle: lang === "ar" ? "حذف المجموعة؟" : "Delete Group?",
    deleteGroupDesc:
      lang === "ar"
        ? "سيتم حذف المجموعة وكل أصنافها نهائيًا."
        : "This will permanently delete the group and all its items.",
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 page-enter">
      <div className="flex items-center gap-3 mb-8">
        <Link href="/admin" className="rounded-lg p-2 hover:bg-stone-100 transition-colors">
          <ArrowLeft className="h-5 w-5 text-stone-600" />
        </Link>
        <div className="flex-1">
          <h1 className="text-2xl font-bold text-stone-900">{text.title}</h1>
          <p className="mt-0.5 text-sm text-stone-500">
            {text.subtitle}
          </p>
        </div>
        <button onClick={() => setShowCreate(true)} className="btn-primary">
          <Plus className="h-4 w-4" />
          {text.newGroup}
        </button>
      </div>

      {/* Create Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 animate-fade-in">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl animate-scale-in">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-stone-900">{text.newGroupTitle}</h3>
              <button
                onClick={() => setShowCreate(false)}
                className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-stone-700">{text.name}</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="input-base"
                  placeholder={text.namePlaceholder}
                  required
                />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-stone-700">{text.description}</label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="input-base resize-none"
                  rows={2}
                  placeholder={text.descriptionPlaceholder}
                />
              </div>
              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => setShowCreate(false)} className="btn-secondary flex-1 text-sm">
                  {t.common.cancel}
                </button>
                <button type="submit" disabled={creating} className="btn-primary flex-1 text-sm">
                  {creating ? (
                    <div className="h-5 w-5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  ) : (
                    t.common.create
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Groups list */}
      {groups.length === 0 ? (
        <div className="mt-12 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-stone-100">
            <FolderOpen className="h-8 w-8 text-stone-400" />
          </div>
          <h3 className="mt-4 font-semibold text-stone-900">{text.emptyTitle}</h3>
          <p className="mt-1 text-sm text-stone-500">
            {text.emptySubtitle}
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {groups.map((group) => (
            <div
              key={group.id}
              className="rounded-2xl border border-stone-200 bg-white p-5 card-hover group"
            >
              <div className="flex items-start justify-between">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50">
                  <UtensilsCrossed className="h-5 w-5 text-brand-600" />
                </div>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setConfirmDelete(group.id);
                  }}
                  className="rounded-lg p-1.5 text-stone-300 opacity-0 group-hover:opacity-100 hover:text-red-500 hover:bg-red-50 transition-all"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <h3 className="mt-3 font-semibold text-stone-900">{group.name}</h3>
              {group.description && (
                <p className="mt-0.5 text-xs text-stone-500 line-clamp-2">{group.description}</p>
              )}
              <div className="mt-3 flex items-center gap-3 text-xs text-stone-400">
                <span>{group._count.items} {text.items}</span>
                <span>{group._count.sessions} {text.sessions}</span>
                <span>{formatDate(group.createdAt)}</span>
              </div>
              <Link
                href={`/admin/menu-groups/${group.id}`}
                className="mt-4 flex items-center justify-center gap-1.5 rounded-xl bg-stone-50 py-2 text-sm font-medium text-stone-600 hover:bg-stone-100 transition-colors"
              >
                {text.manageItems}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          ))}
        </div>
      )}

      {/* Delete Confirmation */}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 animate-fade-in">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl animate-scale-in">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-100 mx-auto">
              <Trash2 className="h-6 w-6 text-red-600" />
            </div>
            <h3 className="mt-4 text-center text-lg font-semibold text-stone-900">{text.deleteGroupTitle}</h3>
            <p className="mt-1 text-center text-sm text-stone-500">
              {text.deleteGroupDesc}
            </p>
            <div className="mt-6 flex gap-3">
              <button onClick={() => setConfirmDelete(null)} className="btn-secondary flex-1 text-sm">
                {t.common.cancel}
              </button>
              <button onClick={() => handleDelete(confirmDelete)} className="btn-danger flex-1 text-sm">
                {t.common.delete}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
