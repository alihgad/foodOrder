"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Sparkles } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { useLanguage } from "@/context/LanguageContext";
import { api } from "@/lib/api";

export default function NewSessionPage() {
  const { user, loading: authLoading, isAdmin } = useAuth();
  const { toast } = useToast();
  const { t } = useLanguage();
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [groups, setGroups] = useState<any[]>([]);
  const [menuGroupId, setMenuGroupId] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!authLoading && (!user || !isAdmin)) {
      router.push("/dashboard");
      return;
    }
    if (!user) return;
    api.getMenuGroups().then((data) => setGroups(data.groups)).catch(() => {});
  }, [user, authLoading, isAdmin, router]);

  if (authLoading || !user || !isAdmin) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { session } = await api.createSession({
        title,
        description,
        menuGroupId: menuGroupId || undefined,
      });
      toast(t.newSession.sessionCreated);
      router.push(`/admin/sessions/${session.id}`);
    } catch (err: any) {
      toast(err.message, "error");
    }
    setLoading(false);
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 page-enter">
      <div className="mb-8 flex items-center gap-3">
        <Link href="/admin" className="rounded-lg p-2 transition-colors hover:bg-stone-100">
          <ArrowLeft className="h-5 w-5 text-stone-600" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-stone-900">{t.newSession.title}</h1>
          <p className="mt-0.5 text-sm text-stone-500">{t.newSession.subtitle}</p>
        </div>
      </div>

      <div className="rounded-2xl border border-stone-200 bg-white p-8 shadow-sm">
        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-stone-700">{t.newSession.sessionTitle}</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="input-base"
              placeholder={t.newSession.sessionTitlePlaceholder}
              required
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-stone-700">{t.newSession.description}</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="input-base resize-none"
              rows={3}
              placeholder={t.newSession.descriptionPlaceholder}
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-stone-700">{t.newSession.menuGroup}</label>
            <select value={menuGroupId} onChange={(e) => setMenuGroupId(e.target.value)} className="input-base">
              <option value="">{t.newSession.noMenuGroup}</option>
              {groups.map((group) => (
                <option key={group.id} value={group.id}>
                  {group.name} ({group._count.items} {t.menus.items})
                </option>
              ))}
            </select>
            <p className="mt-1 text-xs text-stone-400">{t.newSession.menuGroupHint}</p>
          </div>
          <div className="flex items-center gap-3 pt-2">
            <button type="submit" disabled={loading} className="btn-primary">
              {loading ? (
                <div className="h-5 w-5 animate-spin rounded-full border-2 border-white border-t-transparent" />
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  {t.newSession.createSession}
                </>
              )}
            </button>
            <Link href="/admin" className="btn-ghost">
              {t.newSession.cancel}
            </Link>
          </div>
        </form>
      </div>
    </div>
  );
}
