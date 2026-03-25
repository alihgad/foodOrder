"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Users,
  UtensilsCrossed,
  ShoppingCart,
  TrendingUp,
  Plus,
  ArrowRight,
  Clock,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { api, getImageUrl } from "@/lib/api";
import { formatDate, getInitials } from "@/lib/utils";

export default function AdminPage() {
  const { user, loading: authLoading, isAdmin } = useAuth();
  const router = useRouter();
  const [users, setUsers] = useState<any[]>([]);
  const [sessions, setSessions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!authLoading && (!user || !isAdmin)) {
      router.push("/dashboard");
      return;
    }
    if (!user) return;

    Promise.all([api.getUsers(), api.getSessions()])
      .then(([u, s]) => {
        setUsers(u.users);
        setSessions(s.sessions);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [user, authLoading, isAdmin, router]);

  if (authLoading || loading) {
    return (
      <div className="flex h-96 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-brand-500 border-t-transparent" />
      </div>
    );
  }

  const activeSessions = sessions.filter((s) => s.status !== "CLOSED");
  const totalOrders = sessions.reduce((sum, s) => sum + s._count.orders, 0);

  const stats = [
    {
      label: "Team Members",
      value: users.length,
      icon: Users,
      color: "bg-blue-50 text-blue-600",
    },
    {
      label: "Total Sessions",
      value: sessions.length,
      icon: UtensilsCrossed,
      color: "bg-brand-50 text-brand-600",
    },
    {
      label: "Active Sessions",
      value: activeSessions.length,
      icon: TrendingUp,
      color: "bg-emerald-50 text-emerald-600",
    },
    {
      label: "Total Orders",
      value: totalOrders,
      icon: ShoppingCart,
      color: "bg-purple-50 text-purple-600",
    },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 page-enter">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-stone-900">Admin Dashboard</h1>
          <p className="mt-1 text-sm text-stone-500">Manage sessions, polls, and orders</p>
        </div>
        <Link href="/admin/sessions/new" className="btn-primary">
          <Plus className="h-4 w-4" />
          New Session
        </Link>
      </div>

      {/* Stats */}
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="rounded-2xl border border-stone-200 bg-white p-6"
          >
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
          <h2 className="text-lg font-semibold text-stone-900 mb-4">Active Sessions</h2>
          {activeSessions.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-stone-300 p-8 text-center">
              <UtensilsCrossed className="mx-auto h-8 w-8 text-stone-300" />
              <p className="mt-2 text-sm text-stone-400">No active sessions</p>
              <Link href="/admin/sessions/new" className="btn-secondary mt-3 inline-flex text-sm">
                Create One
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
                      <span className="ml-2">{s._count.orders} orders</span>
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
          <h2 className="text-lg font-semibold text-stone-900 mb-4">Team Members</h2>
          <div className="rounded-2xl border border-stone-200 bg-white divide-y divide-stone-100">
            {users.slice(0, 8).map((u) => (
              <div key={u.id} className="flex items-center gap-3 px-5 py-3">
                {u.photo ? (
                  <img
                    src={getImageUrl(u.photo)!}
                    alt={u.name}
                    className="h-9 w-9 rounded-lg object-cover"
                  />
                ) : (
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-100 text-xs font-bold text-brand-700">
                    {getInitials(u.name)}
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-stone-900 truncate">{u.name}</p>
                  <p className="text-xs text-stone-400 truncate">{u.email}</p>
                </div>
                {u.role === "ADMIN" && (
                  <span className="rounded-full bg-brand-100 px-2 py-0.5 text-[10px] font-semibold text-brand-700">
                    ADMIN
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
