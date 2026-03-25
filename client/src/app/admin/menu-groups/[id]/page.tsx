"use client";

import { useEffect, useMemo, useState, use } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Check,
  Edit3,
  FolderOpen,
  Plus,
  Save,
  Send,
  Trash2,
  X,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { api, getImageUrl } from "@/lib/api";
import { formatCurrency, formatDate } from "@/lib/utils";

export default function MenuGroupDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { user, loading: authLoading, isAdmin } = useAuth();
  const { toast } = useToast();
  const router = useRouter();

  const [group, setGroup] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [savingGroup, setSavingGroup] = useState(false);
  const [creatingItem, setCreatingItem] = useState(false);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [processingRequestId, setProcessingRequestId] = useState<string | null>(null);
  const [groupForm, setGroupForm] = useState({ name: "", description: "" });
  const [itemForm, setItemForm] = useState({
    name: "",
    description: "",
    price: "",
    category: "",
    image: null as File | null,
  });
  const [editForms, setEditForms] = useState<Record<string, any>>({});

  const fetchGroup = async () => {
    try {
      const { group } = await api.getMenuGroup(id);
      setGroup(group);
      setGroupForm({
        name: group.name ?? "",
        description: group.description ?? "",
      });
      setEditForms(
        Object.fromEntries(
          group.items.map((item: any) => [
            item.id,
            {
              name: item.name,
              description: item.description ?? "",
              price: item.price?.toString() ?? "",
              category: item.category ?? "",
              image: null,
            },
          ])
        )
      );
    } catch (err: any) {
      toast(err.message || "Failed to load menu group", "error");
      router.push("/admin/menu-groups");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!authLoading && (!user || !isAdmin)) {
      router.push("/dashboard");
      return;
    }
    if (user) {
      fetchGroup();
    }
  }, [user, authLoading, isAdmin, router]);

  const categories = useMemo(() => {
    if (!group) return [];
    const grouped: Record<string, any[]> = {};
    for (const item of group.items) {
      const category = item.category || "Other";
      if (!grouped[category]) grouped[category] = [];
      grouped[category].push(item);
    }
    return Object.entries(grouped);
  }, [group]);

  const handleSaveGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingGroup(true);
    try {
      const { group: updated } = await api.updateMenuGroup(id, {
        name: groupForm.name.trim(),
        description: groupForm.description.trim() || "",
      });
      setGroup((prev: any) => ({ ...prev, ...updated }));
      toast("Menu group updated");
    } catch (err: any) {
      toast(err.message, "error");
    } finally {
      setSavingGroup(false);
    }
  };

  const handleCreateItem = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingItem(true);
    try {
      const formData = new FormData();
      formData.append("name", itemForm.name.trim());
      if (itemForm.description.trim()) formData.append("description", itemForm.description.trim());
      if (itemForm.price) formData.append("price", itemForm.price);
      if (itemForm.category.trim()) formData.append("category", itemForm.category.trim());
      if (itemForm.image) formData.append("image", itemForm.image);

      await api.addGroupMenuItem(id, formData);
      setItemForm({ name: "", description: "", price: "", category: "", image: null });
      toast("Menu item added");
      fetchGroup();
    } catch (err: any) {
      toast(err.message, "error");
    } finally {
      setCreatingItem(false);
    }
  };

  const handleUpdateItem = async (itemId: string) => {
    const form = editForms[itemId];
    if (!form) return;

    try {
      const formData = new FormData();
      formData.append("name", form.name.trim());
      formData.append("description", form.description.trim());
      formData.append("price", form.price);
      formData.append("category", form.category.trim());
      if (form.image) formData.append("image", form.image);

      await api.updateGroupMenuItem(itemId, formData);
      setEditingItemId(null);
      toast("Menu item updated");
      fetchGroup();
    } catch (err: any) {
      toast(err.message, "error");
    }
  };

  const handleDeleteItem = async (itemId: string) => {
    try {
      await api.deleteGroupMenuItem(itemId);
      toast("Menu item removed");
      fetchGroup();
    } catch (err: any) {
      toast(err.message, "error");
    }
  };

  const handleRequest = async (requestId: string, status: "APPROVED" | "REJECTED") => {
    setProcessingRequestId(requestId);
    try {
      await api.handleMenuItemRequest(requestId, status);
      toast(status === "APPROVED" ? "Request approved" : "Request rejected");
      fetchGroup();
    } catch (err: any) {
      toast(err.message, "error");
    } finally {
      setProcessingRequestId(null);
    }
  };

  if (authLoading || loading || !group) {
    return (
      <div className="flex h-96 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-brand-500 border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 page-enter">
      <div className="mb-8 flex items-center gap-3">
        <Link href="/admin/menu-groups" className="rounded-lg p-2 hover:bg-stone-100 transition-colors">
          <ArrowLeft className="h-5 w-5 text-stone-600" />
        </Link>
        <div className="flex-1">
          <h1 className="text-2xl font-bold text-stone-900">{group.name}</h1>
          <p className="mt-0.5 text-sm text-stone-500">
            Created {formatDate(group.createdAt)} · {group._count.sessions} linked sessions
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.1fr_1.4fr]">
        <div className="space-y-6">
          <div className="rounded-2xl border border-stone-200 bg-white p-6">
            <h2 className="mb-4 text-lg font-semibold text-stone-900">Group Details</h2>
            <form onSubmit={handleSaveGroup} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-stone-700">Name *</label>
                <input
                  value={groupForm.name}
                  onChange={(e) => setGroupForm((prev) => ({ ...prev, name: e.target.value }))}
                  className="input-base"
                  required
                />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-stone-700">Description</label>
                <textarea
                  value={groupForm.description}
                  onChange={(e) => setGroupForm((prev) => ({ ...prev, description: e.target.value }))}
                  className="input-base resize-none"
                  rows={3}
                />
              </div>
              <button type="submit" disabled={savingGroup} className="btn-primary text-sm">
                {savingGroup ? (
                  <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                ) : (
                  <>
                    <Save className="h-4 w-4" />
                    Save Changes
                  </>
                )}
              </button>
            </form>
          </div>

          <div className="rounded-2xl border border-stone-200 bg-white p-6">
            <h2 className="mb-4 text-lg font-semibold text-stone-900">Add Item</h2>
            <form onSubmit={handleCreateItem} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-stone-700">Name *</label>
                <input
                  value={itemForm.name}
                  onChange={(e) => setItemForm((prev) => ({ ...prev, name: e.target.value }))}
                  className="input-base"
                  required
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-stone-700">Price</label>
                  <input
                    type="number"
                    step="0.01"
                    value={itemForm.price}
                    onChange={(e) => setItemForm((prev) => ({ ...prev, price: e.target.value }))}
                    className="input-base"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-stone-700">Category</label>
                  <input
                    value={itemForm.category}
                    onChange={(e) => setItemForm((prev) => ({ ...prev, category: e.target.value }))}
                    className="input-base"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-stone-700">Description</label>
                <textarea
                  value={itemForm.description}
                  onChange={(e) => setItemForm((prev) => ({ ...prev, description: e.target.value }))}
                  className="input-base resize-none"
                  rows={2}
                />
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-stone-700">Image</label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setItemForm((prev) => ({ ...prev, image: e.target.files?.[0] || null }))}
                  className="input-base text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-brand-50 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-brand-700"
                />
              </div>
              <button type="submit" disabled={creatingItem} className="btn-primary text-sm">
                {creatingItem ? (
                  <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                ) : (
                  <>
                    <Plus className="h-4 w-4" />
                    Add Item
                  </>
                )}
              </button>
            </form>
          </div>
        </div>

        <div className="space-y-6">
          <div className="rounded-2xl border border-stone-200 bg-white p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-stone-900">Menu Items</h2>
              <span className="text-sm text-stone-400">{group.items.length} total</span>
            </div>

            {group.items.length === 0 ? (
              <div className="py-10 text-center">
                <FolderOpen className="mx-auto h-10 w-10 text-stone-300" />
                <p className="mt-3 text-sm text-stone-500">No items added yet</p>
              </div>
            ) : (
              <div className="space-y-6">
                {categories.map(([category, items]) => (
                  <div key={category}>
                    <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-stone-500">
                      {category}
                    </h3>
                    <div className="space-y-3">
                      {(items as any[]).map((item) => {
                        const isEditing = editingItemId === item.id;
                        const form = editForms[item.id];

                        return (
                          <div key={item.id} className="rounded-xl border border-stone-200 p-4">
                            {isEditing && form ? (
                              <div className="space-y-3">
                                <input
                                  value={form.name}
                                  onChange={(e) =>
                                    setEditForms((prev) => ({
                                      ...prev,
                                      [item.id]: { ...prev[item.id], name: e.target.value },
                                    }))
                                  }
                                  className="input-base"
                                />
                                <div className="grid gap-3 sm:grid-cols-2">
                                  <input
                                    type="number"
                                    step="0.01"
                                    value={form.price}
                                    onChange={(e) =>
                                      setEditForms((prev) => ({
                                        ...prev,
                                        [item.id]: { ...prev[item.id], price: e.target.value },
                                      }))
                                    }
                                    className="input-base"
                                    placeholder="Price"
                                  />
                                  <input
                                    value={form.category}
                                    onChange={(e) =>
                                      setEditForms((prev) => ({
                                        ...prev,
                                        [item.id]: { ...prev[item.id], category: e.target.value },
                                      }))
                                    }
                                    className="input-base"
                                    placeholder="Category"
                                  />
                                </div>
                                <textarea
                                  value={form.description}
                                  onChange={(e) =>
                                    setEditForms((prev) => ({
                                      ...prev,
                                      [item.id]: { ...prev[item.id], description: e.target.value },
                                    }))
                                  }
                                  className="input-base resize-none"
                                  rows={2}
                                />
                                <input
                                  type="file"
                                  accept="image/*"
                                  onChange={(e) =>
                                    setEditForms((prev) => ({
                                      ...prev,
                                      [item.id]: { ...prev[item.id], image: e.target.files?.[0] || null },
                                    }))
                                  }
                                  className="input-base text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-brand-50 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-brand-700"
                                />
                                <div className="flex gap-2">
                                  <button type="button" onClick={() => handleUpdateItem(item.id)} className="btn-primary text-sm">
                                    <Save className="h-4 w-4" />
                                    Save
                                  </button>
                                  <button type="button" onClick={() => setEditingItemId(null)} className="btn-ghost text-sm">
                                    <X className="h-4 w-4" />
                                    Cancel
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <div className="flex gap-4">
                                {item.image && (
                                  <img
                                    src={getImageUrl(item.image)!}
                                    alt={item.name}
                                    className="h-20 w-20 rounded-xl object-cover"
                                  />
                                )}
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-start justify-between gap-3">
                                    <div>
                                      <h4 className="font-semibold text-stone-900">{item.name}</h4>
                                      {item.description && (
                                        <p className="mt-1 text-sm text-stone-500">{item.description}</p>
                                      )}
                                      <div className="mt-2 flex items-center gap-2 text-xs text-stone-500">
                                        {item.price != null && <span>{formatCurrency(item.price)}</span>}
                                        {item.category && (
                                          <span className="rounded-full bg-stone-100 px-2 py-0.5">{item.category}</span>
                                        )}
                                      </div>
                                    </div>
                                    <div className="flex gap-1">
                                      <button onClick={() => setEditingItemId(item.id)} className="rounded-lg p-2 text-stone-400 hover:bg-stone-100 hover:text-stone-700">
                                        <Edit3 className="h-4 w-4" />
                                      </button>
                                      <button onClick={() => handleDeleteItem(item.id)} className="rounded-lg p-2 text-stone-400 hover:bg-red-50 hover:text-red-600">
                                        <Trash2 className="h-4 w-4" />
                                      </button>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-stone-200 bg-white p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-stone-900">Item Requests</h2>
              <span className="text-sm text-stone-400">
                {group.requests.filter((request: any) => request.status === "PENDING").length} pending
              </span>
            </div>

            {group.requests.length === 0 ? (
              <p className="py-6 text-center text-sm text-stone-400">No requests yet</p>
            ) : (
              <div className="space-y-3">
                {group.requests.map((request: any) => (
                  <div key={request.id} className="rounded-xl border border-stone-200 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="font-semibold text-stone-900">{request.name}</h4>
                          <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-semibold text-stone-600">
                            {request.status}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-stone-400">
                          Requested by {request.user.name} · {formatDate(request.createdAt)}
                        </p>
                        {request.description && (
                          <p className="mt-2 text-sm text-stone-500">{request.description}</p>
                        )}
                        <div className="mt-2 flex items-center gap-2 text-xs text-stone-500">
                          {request.price != null && <span>{formatCurrency(request.price)}</span>}
                          {request.category && (
                            <span className="rounded-full bg-stone-100 px-2 py-0.5">{request.category}</span>
                          )}
                        </div>
                      </div>

                      {request.status === "PENDING" && (
                        <div className="flex gap-2">
                          <button
                            onClick={() => handleRequest(request.id, "APPROVED")}
                            disabled={processingRequestId === request.id}
                            className="rounded-lg bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-700 hover:bg-emerald-100"
                          >
                            <Check className="mr-1 inline h-4 w-4" />
                            Approve
                          </button>
                          <button
                            onClick={() => handleRequest(request.id, "REJECTED")}
                            disabled={processingRequestId === request.id}
                            className="rounded-lg bg-red-50 px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-100"
                          >
                            <X className="mr-1 inline h-4 w-4" />
                            Reject
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-brand-200 bg-brand-50/50 p-6">
            <h2 className="text-lg font-semibold text-stone-900">How It Connects</h2>
            <p className="mt-2 text-sm text-stone-600">
              Assign this menu group when creating a session, or change a session&apos;s group from its admin page.
            </p>
            <div className="mt-4 flex gap-3">
              <Link href="/admin/sessions/new" className="btn-primary text-sm">
                <Send className="h-4 w-4" />
                New Session
              </Link>
              <Link href="/admin/menu-groups" className="btn-secondary text-sm">
                Back to Groups
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
