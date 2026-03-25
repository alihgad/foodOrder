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
import { useToast } from "@/context/ToastContext";
import { api } from "@/lib/api";
import { formatDate } from "@/lib/utils";

export default function MenuGroupsPage() {
  const { user, loading: authLoading, isAdmin } = useAuth();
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
      toast("Menu group created!");
    } catch (err: any) {
      toast(err.message, "error");
    }
    setCreating(false);
  };

  const handleDelete = async (id: string) => {
    try {
      await api.deleteMenuGroup(id);
      setGroups((prev) => prev.filter((g) => g.id !== id));
      toast("Menu group deleted");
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

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 page-enter">
      <div className="flex items-center gap-3 mb-8">
        <Link href="/admin" className="rounded-lg p-2 hover:bg-stone-100 transition-colors">
          <ArrowLeft className="h-5 w-5 text-stone-600" />
        </Link>
        <div className="flex-1">
          <h1 className="text-2xl font-bold text-stone-900">Menu Groups</h1>
          <p className="mt-0.5 text-sm text-stone-500">
            Create reusable menu groups and assign them to sessions
          </p>
        </div>
        <button onClick={() => setShowCreate(true)} className="btn-primary">
          <Plus className="h-4 w-4" />
          New Group
        </button>
      </div>

      {/* Create Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 animate-fade-in">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl animate-scale-in">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-stone-900">New Menu Group</h3>
              <button
                onClick={() => setShowCreate(false)}
                className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-stone-700">Name *</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="input-base"
                  placeholder="e.g. Pizza Palace, Burger House"
                  required
                />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-stone-700">Description</label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="input-base resize-none"
                  rows={2}
                  placeholder="Optional description..."
                />
              </div>
              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => setShowCreate(false)} className="btn-secondary flex-1 text-sm">
                  Cancel
                </button>
                <button type="submit" disabled={creating} className="btn-primary flex-1 text-sm">
                  {creating ? (
                    <div className="h-5 w-5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  ) : (
                    "Create"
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
          <h3 className="mt-4 font-semibold text-stone-900">No menu groups yet</h3>
          <p className="mt-1 text-sm text-stone-500">
            Create a group to start adding reusable menu items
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
                <span>{group._count.items} items</span>
                <span>{group._count.sessions} sessions</span>
                <span>{formatDate(group.createdAt)}</span>
              </div>
              <Link
                href={`/admin/menu-groups/${group.id}`}
                className="mt-4 flex items-center justify-center gap-1.5 rounded-xl bg-stone-50 py-2 text-sm font-medium text-stone-600 hover:bg-stone-100 transition-colors"
              >
                Manage Items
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
            <h3 className="mt-4 text-center text-lg font-semibold text-stone-900">Delete Group?</h3>
            <p className="mt-1 text-center text-sm text-stone-500">
              This will permanently delete the group and all its items.
            </p>
            <div className="mt-6 flex gap-3">
              <button onClick={() => setConfirmDelete(null)} className="btn-secondary flex-1 text-sm">
                Cancel
              </button>
              <button onClick={() => handleDelete(confirmDelete)} className="btn-danger flex-1 text-sm">
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
