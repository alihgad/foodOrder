"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { UtensilsCrossed, Clock, CheckCircle2, Vote, Plus } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { api } from "@/lib/api";
import { formatDate, cn } from "@/lib/utils";

export default function SessionsPage() {
  const { user, loading: authLoading, isAdmin } = useAuth();
  const { t } = useLanguage();
  const router = useRouter();
  const [sessions, setSessions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | "active" | "closed">("all");

  useEffect(() => {
    if (!authLoading && !user) {
      router.push("/login");
      return;
    }
    if (!user) return;
    api.getSessions().then((d) => {
      setSessions(d.sessions);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, [user, authLoading, router]);

  if (authLoading || !user) return null;

  const filtered = sessions.filter((s) => {
    if (filter === "active") return s.status !== "CLOSED";
    if (filter === "closed") return s.status === "CLOSED";
    return true;
  });

  const statusColors: Record<string, string> = {
    ACTIVE: "bg-blue-100 text-blue-700",
    ORDERING: "bg-emerald-100 text-emerald-700",
    CLOSED: "bg-stone-100 text-stone-600",
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 page-enter">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-stone-900">{t.sessionsPage.title}</h1>
          <p className="mt-1 text-sm text-stone-500">{sessions.length} {t.sessionsPage.totalSessions}</p>
        </div>
        {isAdmin && (
          <Link href="/admin/sessions/new" className="btn-primary">
            <Plus className="h-4 w-4" />
            {t.sessionsPage.newSession}
          </Link>
        )}
      </div>

      <div className="mt-6 flex gap-2">
        {(["all", "active", "closed"] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={cn(
              "rounded-lg px-4 py-2 text-sm font-medium transition-colors",
              filter === f ? "bg-brand-100 text-brand-700" : "text-stone-500 hover:bg-stone-100"
            )}
          >
            {f === "all" ? t.sessionsPage.all : f === "active" ? t.sessionsPage.active : t.sessionsPage.closed}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex h-40 items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-brand-500 border-t-transparent" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="mt-16 text-center">
          <UtensilsCrossed className="mx-auto h-12 w-12 text-stone-300" />
          <p className="mt-3 text-sm text-stone-400">{t.sessionsPage.noSessionsFound}</p>
        </div>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((session) => (
            <Link
              key={session.id}
              href={`/sessions/${session.id}`}
              className="group rounded-2xl border border-stone-200 bg-white p-6 card-hover"
            >
              <div className="flex items-start justify-between">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 transition-colors group-hover:bg-brand-100">
                  {session.status === "CLOSED" ? (
                    <CheckCircle2 className="h-5 w-5 text-stone-500" />
                  ) : session.status === "ORDERING" ? (
                    <UtensilsCrossed className="h-5 w-5 text-emerald-600" />
                  ) : (
                    <Vote className="h-5 w-5 text-blue-600" />
                  )}
                </div>
                <span
                  className={cn(
                    "rounded-full px-2.5 py-1 text-xs font-semibold",
                    statusColors[session.status]
                  )}
                >
                  {session.status}
                </span>
              </div>
              <h3 className="mt-4 font-semibold text-stone-900">{session.title}</h3>
              {session.description && (
                <p className="mt-1 line-clamp-2 text-sm text-stone-500">{session.description}</p>
              )}
              <div className="mt-3 flex items-center gap-4 text-xs text-stone-500">
                <span className="flex items-center gap-1">
                  <Clock className="h-3 w-3" />
                  {formatDate(session.createdAt)}
                </span>
                <span>{session._count.orders} {t.sessionsPage.orders}</span>
                <span>{session._count.polls} {t.sessionsPage.polls}</span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
