"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  UtensilsCrossed,
  Clock,
  CheckCircle2,
  ArrowRight,
  Vote,
  Bell,
  Plus,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { api } from "@/lib/api";
import { formatDate, cn } from "@/lib/utils";

export default function DashboardPage() {
  const { user, loading: authLoading, isAdmin } = useAuth();
  const router = useRouter();
  const [sessions, setSessions] = useState<any[]>([]);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!authLoading && !user) {
      router.push("/login");
      return;
    }
    if (!user) return;

    const fetch = async () => {
      try {
        const [sessData, notifData] = await Promise.all([
          api.getSessions(),
          api.getNotifications(),
        ]);
        setSessions(sessData.sessions);
        setNotifications(notifData.notifications.filter((n: any) => !n.read));
      } catch {}
      setLoading(false);
    };
    fetch();
  }, [user, authLoading, router]);

  if (authLoading || !user) {
    return (
      <div className="flex h-96 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-brand-500 border-t-transparent" />
      </div>
    );
  }

  const activeSessions = sessions.filter((s) => s.status !== "CLOSED");
  const closedSessions = sessions.filter((s) => s.status === "CLOSED");

  const statusColors: Record<string, string> = {
    ACTIVE: "bg-blue-100 text-blue-700",
    ORDERING: "bg-emerald-100 text-emerald-700",
    CLOSED: "bg-stone-100 text-stone-600",
  };

  const statusIcons: Record<string, React.ReactNode> = {
    ACTIVE: <Vote className="h-3.5 w-3.5" />,
    ORDERING: <UtensilsCrossed className="h-3.5 w-3.5" />,
    CLOSED: <CheckCircle2 className="h-3.5 w-3.5" />,
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 page-enter">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-stone-900">
            Hey, {user.name.split(" ")[0]}! 👋
          </h1>
          <p className="mt-1 text-sm text-stone-500">
            {activeSessions.length > 0
              ? `${activeSessions.length} active session${activeSessions.length > 1 ? "s" : ""} right now`
              : "No active food sessions right now"}
          </p>
        </div>
        {isAdmin && (
          <Link href="/admin/sessions/new" className="btn-primary">
            <Plus className="h-4 w-4" />
            New Session
          </Link>
        )}
      </div>

      {/* Unread Notifications */}
      {notifications.length > 0 && (
        <div className="mt-6 space-y-2">
          {notifications.slice(0, 3).map((n) => (
            <div
              key={n.id}
              className="flex items-center gap-3 rounded-xl border border-brand-200 bg-brand-50 px-4 py-3 cursor-pointer hover:bg-brand-100/50 transition-colors"
              onClick={() => {
                api.markNotificationRead(n.id);
                if (n.sessionId) router.push(`/sessions/${n.sessionId}`);
              }}
            >
              <Bell className="h-5 w-5 text-brand-600 shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-brand-900">{n.title}</p>
                <p className="text-xs text-brand-700 truncate">{n.message}</p>
              </div>
              <ArrowRight className="h-4 w-4 text-brand-400 shrink-0" />
            </div>
          ))}
        </div>
      )}

      {/* Active Sessions */}
      {activeSessions.length > 0 && (
        <div className="mt-8">
          <h2 className="text-lg font-semibold text-stone-900 mb-4">Active Sessions</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {activeSessions.map((session) => (
              <Link
                key={session.id}
                href={`/sessions/${session.id}`}
                className="rounded-2xl border border-stone-200 bg-white p-6 card-hover group"
              >
                <div className="flex items-start justify-between">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 group-hover:bg-brand-100 transition-colors">
                    <UtensilsCrossed className="h-5 w-5 text-brand-600" />
                  </div>
                  <span
                    className={cn(
                      "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold",
                      statusColors[session.status]
                    )}
                  >
                    {statusIcons[session.status]}
                    {session.status}
                  </span>
                </div>
                <h3 className="mt-4 font-semibold text-stone-900">{session.title}</h3>
                <div className="mt-2 flex items-center gap-3 text-xs text-stone-500">
                  <span className="flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    {formatDate(session.createdAt)}
                  </span>
                  <span>{session._count.orders} orders</span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Past Sessions */}
      {closedSessions.length > 0 && (
        <div className="mt-10">
          <h2 className="text-lg font-semibold text-stone-900 mb-4">Past Sessions</h2>
          <div className="space-y-2">
            {closedSessions.slice(0, 5).map((session) => (
              <Link
                key={session.id}
                href={`/sessions/${session.id}`}
                className="flex items-center justify-between rounded-xl border border-stone-200 bg-white px-5 py-3.5 hover:bg-stone-50 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-stone-100">
                    <CheckCircle2 className="h-4 w-4 text-stone-500" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-stone-900">{session.title}</p>
                    <p className="text-xs text-stone-400">{formatDate(session.createdAt)}</p>
                  </div>
                </div>
                <span className="text-xs text-stone-400">{session._count.orders} orders</span>
              </Link>
            ))}
          </div>
        </div>
      )}

      {sessions.length === 0 && !loading && (
        <div className="mt-16 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-stone-100">
            <UtensilsCrossed className="h-8 w-8 text-stone-400" />
          </div>
          <h3 className="mt-4 font-semibold text-stone-900">No sessions yet</h3>
          <p className="mt-1 text-sm text-stone-500">
            {isAdmin
              ? "Create a new food session to get started"
              : "Wait for an admin to create a food session"}
          </p>
          {isAdmin && (
            <Link href="/admin/sessions/new" className="btn-primary mt-4 inline-flex">
              <Plus className="h-4 w-4" />
              Create Session
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
