"use client";

import { useState, useEffect, use } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Bell,
  Vote,
  UtensilsCrossed,
  Plus,
  Minus,
  Trash2,
  X,
  Users,
  ShoppingCart,
  DollarSign,
  Clock,
  Check,
  Lock,
  Send,
  BarChart3,
  MessageSquare,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { api, getImageUrl } from "@/lib/api";
import { cn, formatDate, formatCurrency, getInitials } from "@/lib/utils";

export default function AdminSessionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { user, loading: authLoading, isAdmin } = useAuth();
  const { toast } = useToast();
  const router = useRouter();
  const [session, setSession] = useState<any>(null);
  const [summary, setSummary] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"overview" | "polls" | "menu" | "orders" | "my order">("overview");

  // Admin's own order
  const [cart, setCart] = useState<{ menuItemId: string; name: string; price: number; quantity: number; notes: string }[]>([]);
  const [orderNotes, setOrderNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [myOrder, setMyOrder] = useState<any>(null);

  // Poll form
  const [showPollForm, setShowPollForm] = useState(false);
  const [pollQuestion, setPollQuestion] = useState("");
  const [pollOptions, setPollOptions] = useState(["", ""]);

  // Menu form
  const [showMenuForm, setShowMenuForm] = useState(false);
  const [menuForm, setMenuForm] = useState({ name: "", description: "", price: "", category: "" });
  const [menuImage, setMenuImage] = useState<File | null>(null);

  const fetchData = async () => {
    try {
      const [sessData, summData] = await Promise.all([
        api.getSession(id),
        api.getOrderSummary(id).catch(() => ({ summary: null })),
      ]);
      setSession(sessData.session);
      setSummary(summData.summary);

      // Load admin's existing order
      const existing = sessData.session.orders.find((o: any) => o.userId === user?.id);
      if (existing) {
        setMyOrder(existing);
        setCart(
          existing.items.map((item: any) => ({
            menuItemId: item.menuItemId,
            name: item.menuItem.name,
            price: item.menuItem.price || 0,
            quantity: item.quantity,
            notes: item.notes || "",
          }))
        );
        setOrderNotes(existing.notes || "");
      }
    } catch {
      toast("Failed to load session", "error");
    }
    setLoading(false);
  };

  const addToCart = (item: any) => {
    setCart((prev) => {
      const existing = prev.find((c) => c.menuItemId === item.id);
      if (existing) {
        return prev.map((c) =>
          c.menuItemId === item.id ? { ...c, quantity: c.quantity + 1 } : c
        );
      }
      return [...prev, { menuItemId: item.id, name: item.name, price: item.price || 0, quantity: 1, notes: "" }];
    });
  };

  const updateQuantity = (menuItemId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((c) => (c.menuItemId === menuItemId ? { ...c, quantity: c.quantity + delta } : c))
        .filter((c) => c.quantity > 0)
    );
  };

  const submitOrder = async () => {
    if (cart.length === 0) return;
    setSubmitting(true);
    try {
      await api.placeOrder(id, {
        items: cart.map((c) => ({
          menuItemId: c.menuItemId,
          quantity: c.quantity,
          notes: c.notes || undefined,
        })),
        notes: orderNotes || undefined,
      });
      toast(myOrder ? "Order updated!" : "Order placed!");
      fetchData();
    } catch (err: any) {
      toast(err.message, "error");
    }
    setSubmitting(false);
  };

  useEffect(() => {
    if (!authLoading && (!user || !isAdmin)) {
      router.push("/dashboard");
      return;
    }
    if (user) fetchData();
  }, [user, authLoading]);

  const handleNotify = async () => {
    try {
      const result = await api.notifyUsers(id);
      toast(`Notified ${result.notified} team members!`);
    } catch (err: any) {
      toast(err.message, "error");
    }
  };

  const handleStatusChange = async (status: string) => {
    try {
      await api.updateSession(id, { status });
      toast(`Session ${status.toLowerCase()}`);
      fetchData();
    } catch (err: any) {
      toast(err.message, "error");
    }
  };

  const handleCreatePoll = async (e: React.FormEvent) => {
    e.preventDefault();
    const opts = pollOptions.filter((o) => o.trim());
    if (opts.length < 2) {
      toast("Need at least 2 options", "error");
      return;
    }
    try {
      await api.createPoll(id, { question: pollQuestion, options: opts });
      toast("Poll created!");
      setPollQuestion("");
      setPollOptions(["", ""]);
      setShowPollForm(false);
      fetchData();
    } catch (err: any) {
      toast(err.message, "error");
    }
  };

  const handleClosePoll = async (pollId: string) => {
    try {
      await api.closePoll(pollId);
      toast("Poll closed!");
      fetchData();
    } catch (err: any) {
      toast(err.message, "error");
    }
  };

  const handleAddMenuItem = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const formData = new FormData();
      formData.append("name", menuForm.name);
      if (menuForm.description) formData.append("description", menuForm.description);
      if (menuForm.price) formData.append("price", menuForm.price);
      if (menuForm.category) formData.append("category", menuForm.category);
      if (menuImage) formData.append("image", menuImage);
      await api.addMenuItem(id, formData);
      toast("Menu item added!");
      setMenuForm({ name: "", description: "", price: "", category: "" });
      setMenuImage(null);
      setShowMenuForm(false);
      fetchData();
    } catch (err: any) {
      toast(err.message, "error");
    }
  };

  const handleDeleteMenuItem = async (itemId: string) => {
    try {
      await api.deleteMenuItem(itemId);
      toast("Item removed");
      fetchData();
    } catch (err: any) {
      toast(err.message, "error");
    }
  };

  if (authLoading || loading || !session) {
    return (
      <div className="flex h-96 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-brand-500 border-t-transparent" />
      </div>
    );
  }

  const statusColors: Record<string, string> = {
    ACTIVE: "bg-blue-100 text-blue-700",
    ORDERING: "bg-emerald-100 text-emerald-700",
    CLOSED: "bg-stone-100 text-stone-600",
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 page-enter">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-4 mb-6">
        <div className="flex items-center gap-3 flex-1">
          <Link href="/admin" className="rounded-lg p-2 hover:bg-stone-100 transition-colors">
            <ArrowLeft className="h-5 w-5 text-stone-600" />
          </Link>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold text-stone-900">{session.title}</h1>
              <span className={cn("rounded-full px-2.5 py-1 text-xs font-semibold", statusColors[session.status])}>
                {session.status}
              </span>
            </div>
            <p className="text-sm text-stone-500 mt-0.5">
              Created {formatDate(session.createdAt)}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button onClick={handleNotify} className="btn-primary text-sm">
            <Bell className="h-4 w-4" />
            Food Time!
          </button>
          {session.status === "ACTIVE" && (
            <button onClick={() => handleStatusChange("ORDERING")} className="btn-secondary text-sm">
              <UtensilsCrossed className="h-4 w-4" />
              Open Ordering
            </button>
          )}
          {session.status !== "CLOSED" && (
            <button onClick={() => handleStatusChange("CLOSED")} className="btn-ghost text-sm text-red-600 hover:bg-red-50">
              <Lock className="h-4 w-4" />
              Close
            </button>
          )}
        </div>
      </div>

      {/* Stats Cards */}
      {summary && (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 mb-8">
          <div className="rounded-xl border border-stone-200 bg-white p-4">
            <div className="flex items-center gap-2 text-sm text-stone-500">
              <Users className="h-4 w-4" />
              Ordered
            </div>
            <p className="mt-1 text-xl font-bold text-stone-900">
              {summary.orderedUsers}/{summary.totalUsers}
            </p>
          </div>
          <div className="rounded-xl border border-stone-200 bg-white p-4">
            <div className="flex items-center gap-2 text-sm text-stone-500">
              <Clock className="h-4 w-4" />
              Pending
            </div>
            <p className="mt-1 text-xl font-bold text-brand-600">{summary.pendingUsers}</p>
          </div>
          <div className="rounded-xl border border-stone-200 bg-white p-4">
            <div className="flex items-center gap-2 text-sm text-stone-500">
              <ShoppingCart className="h-4 w-4" />
              Items
            </div>
            <p className="mt-1 text-xl font-bold text-stone-900">
              {summary.itemBreakdown.reduce((s: number, i: any) => s + i.count, 0)}
            </p>
          </div>
          <div className="rounded-xl border border-stone-200 bg-white p-4">
            <div className="flex items-center gap-2 text-sm text-stone-500">
              <DollarSign className="h-4 w-4" />
              Total Cost
            </div>
            <p className="mt-1 text-xl font-bold text-emerald-600">
              {formatCurrency(summary.totalCost)}
            </p>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-1 border-b border-stone-200 mb-6">
        {(["overview", "my order", "polls", "menu", "orders"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={cn(
              "px-4 py-2.5 text-sm font-medium border-b-2 transition-colors -mb-px",
              tab === t
                ? "border-brand-500 text-brand-700"
                : "border-transparent text-stone-500 hover:text-stone-700"
            )}
          >
            {t === "my order" ? "My Order" : t.charAt(0).toUpperCase() + t.slice(1)}
          </button>
        ))}
      </div>

      {/* My Order Tab */}
      {tab === "my order" && (
        <div className="grid gap-8 lg:grid-cols-3">
          {/* Menu items */}
          <div className="lg:col-span-2">
            {session.menuItems.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-stone-300 p-12 text-center">
                <UtensilsCrossed className="mx-auto h-10 w-10 text-stone-300" />
                <p className="mt-3 font-medium text-stone-500">No menu items yet</p>
                <p className="mt-1 text-sm text-stone-400">Add menu items in the Menu tab first</p>
              </div>
            ) : (
              (() => {
                const categories: Record<string, any[]> = {};
                session.menuItems.forEach((item: any) => {
                  const cat = item.category || "Other";
                  if (!categories[cat]) categories[cat] = [];
                  categories[cat].push(item);
                });
                return Object.entries(categories).map(([cat, items]) => (
                  <div key={cat} className="mb-6">
                    <h3 className="text-sm font-semibold text-stone-500 uppercase tracking-wider mb-3">
                      {cat}
                    </h3>
                    <div className="grid gap-3 sm:grid-cols-2">
                      {items.map((item: any) => {
                        const inCart = cart.find((c) => c.menuItemId === item.id);
                        return (
                          <div
                            key={item.id}
                            className={cn(
                              "rounded-xl border bg-white p-4 transition-all",
                              inCart ? "border-brand-300 shadow-sm" : "border-stone-200"
                            )}
                          >
                            <div className="flex gap-3">
                              {item.image && (
                                <img
                                  src={getImageUrl(item.image)!}
                                  alt={item.name}
                                  className="h-16 w-16 rounded-lg object-cover shrink-0"
                                />
                              )}
                              <div className="flex-1 min-w-0">
                                <h4 className="font-medium text-stone-900">{item.name}</h4>
                                {item.description && (
                                  <p className="text-xs text-stone-500 mt-0.5 line-clamp-2">{item.description}</p>
                                )}
                                {item.price != null && (
                                  <p className="text-sm font-semibold text-brand-600 mt-1">
                                    {formatCurrency(item.price)}
                                  </p>
                                )}
                              </div>
                            </div>
                            {session.status !== "CLOSED" && (
                              <div className="mt-3 flex items-center justify-end gap-2">
                                {inCart ? (
                                  <div className="flex items-center gap-2">
                                    <button
                                      onClick={() => updateQuantity(item.id, -1)}
                                      className="rounded-lg border border-stone-200 p-1.5 hover:bg-stone-50"
                                    >
                                      <Minus className="h-3.5 w-3.5" />
                                    </button>
                                    <span className="w-8 text-center text-sm font-semibold">{inCart.quantity}</span>
                                    <button
                                      onClick={() => updateQuantity(item.id, 1)}
                                      className="rounded-lg border border-stone-200 p-1.5 hover:bg-stone-50"
                                    >
                                      <Plus className="h-3.5 w-3.5" />
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    onClick={() => addToCart(item)}
                                    className="flex items-center gap-1.5 rounded-lg bg-brand-50 px-3 py-1.5 text-xs font-semibold text-brand-700 hover:bg-brand-100 transition-colors"
                                  >
                                    <Plus className="h-3.5 w-3.5" />
                                    Add
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ));
              })()
            )}
          </div>

          {/* Cart sidebar */}
          <div>
            <div className="sticky top-20 rounded-2xl border border-stone-200 bg-white p-6">
              <h2 className="flex items-center gap-2 font-semibold text-stone-900">
                <ShoppingCart className="h-5 w-5 text-brand-600" />
                {myOrder ? "Your Order" : "Your Cart"}
              </h2>

              {cart.length === 0 ? (
                <div className="mt-6 text-center py-6">
                  <ShoppingCart className="mx-auto h-10 w-10 text-stone-200" />
                  <p className="mt-2 text-sm text-stone-400">No items yet</p>
                </div>
              ) : (
                <>
                  <div className="mt-4 space-y-3">
                    {cart.map((item) => (
                      <div key={item.menuItemId} className="flex items-center justify-between">
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-stone-800 truncate">{item.name}</p>
                          {item.price > 0 && (
                            <p className="text-xs text-stone-400">
                              {formatCurrency(item.price)} x {item.quantity}
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 ml-2">
                          <button
                            onClick={() => updateQuantity(item.menuItemId, -1)}
                            className="rounded-md border border-stone-200 p-1 hover:bg-stone-50"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="w-6 text-center text-xs font-semibold">{item.quantity}</span>
                          <button
                            onClick={() => updateQuantity(item.menuItemId, 1)}
                            className="rounded-md border border-stone-200 p-1 hover:bg-stone-50"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  {cart.reduce((s, c) => s + c.price * c.quantity, 0) > 0 && (
                    <div className="mt-4 flex items-center justify-between border-t border-stone-100 pt-3">
                      <span className="text-sm font-medium text-stone-600">Total</span>
                      <span className="text-lg font-bold text-stone-900">
                        {formatCurrency(cart.reduce((s, c) => s + c.price * c.quantity, 0))}
                      </span>
                    </div>
                  )}

                  <div className="mt-4">
                    <div className="relative">
                      <MessageSquare className="absolute left-3 top-3 h-4 w-4 text-stone-400" />
                      <textarea
                        value={orderNotes}
                        onChange={(e) => setOrderNotes(e.target.value)}
                        className="input-base pl-10 resize-none"
                        rows={2}
                        placeholder="Special requests..."
                      />
                    </div>
                  </div>

                  {session.status !== "CLOSED" && (
                    <button onClick={submitOrder} disabled={submitting} className="btn-primary w-full mt-4">
                      {submitting ? (
                        <div className="h-5 w-5 animate-spin rounded-full border-2 border-white border-t-transparent" />
                      ) : (
                        <>
                          <Send className="h-4 w-4" />
                          {myOrder ? "Update Order" : "Place Order"}
                        </>
                      )}
                    </button>
                  )}
                </>
              )}

              {myOrder && (
                <div className="mt-4 flex items-center gap-2 rounded-lg bg-emerald-50 px-3 py-2">
                  <Check className="h-4 w-4 text-emerald-600" />
                  <span className="text-xs font-medium text-emerald-700">
                    Order placed · {formatDate(myOrder.createdAt)}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Overview Tab */}
      {tab === "overview" && summary && (
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Item Breakdown */}
          <div className="rounded-2xl border border-stone-200 bg-white p-6">
            <h3 className="flex items-center gap-2 font-semibold text-stone-900 mb-4">
              <BarChart3 className="h-5 w-5 text-brand-600" />
              Item Breakdown
            </h3>
            {summary.itemBreakdown.length === 0 ? (
              <p className="text-sm text-stone-400 py-4 text-center">No orders yet</p>
            ) : (
              <div className="space-y-3">
                {summary.itemBreakdown.map((item: any) => {
                  const maxCount = Math.max(...summary.itemBreakdown.map((i: any) => i.count));
                  const pct = (item.count / maxCount) * 100;
                  return (
                    <div key={item.name}>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-sm font-medium text-stone-800">{item.name}</span>
                        <span className="text-sm text-stone-500">
                          x{item.count}
                          {item.price > 0 && ` · ${formatCurrency(item.price * item.count)}`}
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-stone-100 overflow-hidden">
                        <div
                          className="h-full rounded-full gradient-brand transition-all duration-500"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Individual Orders */}
          <div className="rounded-2xl border border-stone-200 bg-white p-6">
            <h3 className="flex items-center gap-2 font-semibold text-stone-900 mb-4">
              <Users className="h-5 w-5 text-brand-600" />
              Individual Orders
            </h3>
            {summary.orders.length === 0 ? (
              <p className="text-sm text-stone-400 py-4 text-center">No orders yet</p>
            ) : (
              <div className="space-y-3 max-h-96 overflow-y-auto">
                {summary.orders.map((order: any) => (
                  <div key={order.id} className="rounded-xl border border-stone-100 p-4">
                    <div className="flex items-center gap-3 mb-2">
                      {order.user.photo ? (
                        <img
                          src={getImageUrl(order.user.photo)!}
                          alt={order.user.name}
                          className="h-8 w-8 rounded-lg object-cover"
                        />
                      ) : (
                        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-100 text-xs font-bold text-brand-700">
                          {getInitials(order.user.name)}
                        </div>
                      )}
                      <div>
                        <p className="text-sm font-semibold text-stone-900">{order.user.name}</p>
                        <p className="text-[10px] text-stone-400">{formatDate(order.createdAt)}</p>
                      </div>
                    </div>
                    <div className="pl-11 space-y-1">
                      {order.items.map((item: any) => (
                        <div key={item.id} className="flex justify-between text-sm">
                          <span className="text-stone-600">
                            {item.menuItem.name} x{item.quantity}
                          </span>
                          {item.menuItem.price && (
                            <span className="text-stone-500">
                              {formatCurrency(item.menuItem.price * item.quantity)}
                            </span>
                          )}
                        </div>
                      ))}
                      {order.notes && (
                        <p className="text-xs text-stone-400 italic mt-1">Note: {order.notes}</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Polls Tab */}
      {tab === "polls" && (
        <div>
          <button
            onClick={() => setShowPollForm(!showPollForm)}
            className="btn-secondary text-sm mb-4"
          >
            <Plus className="h-4 w-4" />
            Create Poll
          </button>

          {showPollForm && (
            <div className="rounded-2xl border border-brand-200 bg-brand-50/50 p-6 mb-6 animate-slide-up">
              <form onSubmit={handleCreatePoll} className="space-y-4">
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-stone-700">Question</label>
                  <input
                    type="text"
                    value={pollQuestion}
                    onChange={(e) => setPollQuestion(e.target.value)}
                    className="input-base"
                    placeholder="Where should we eat today?"
                    required
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-stone-700">Options</label>
                  <div className="space-y-2">
                    {pollOptions.map((opt, i) => (
                      <div key={i} className="flex gap-2">
                        <input
                          type="text"
                          value={opt}
                          onChange={(e) => {
                            const next = [...pollOptions];
                            next[i] = e.target.value;
                            setPollOptions(next);
                          }}
                          className="input-base"
                          placeholder={`Option ${i + 1}`}
                        />
                        {pollOptions.length > 2 && (
                          <button
                            type="button"
                            onClick={() => setPollOptions(pollOptions.filter((_, j) => j !== i))}
                            className="rounded-lg p-2 text-stone-400 hover:text-red-500 hover:bg-red-50"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => setPollOptions([...pollOptions, ""])}
                    className="mt-2 text-sm font-medium text-brand-600 hover:text-brand-700"
                  >
                    + Add option
                  </button>
                </div>
                <div className="flex gap-2">
                  <button type="submit" className="btn-primary text-sm">
                    <Send className="h-4 w-4" />
                    Create Poll
                  </button>
                  <button type="button" onClick={() => setShowPollForm(false)} className="btn-ghost text-sm">
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          )}

          <div className="space-y-4">
            {session.polls.length === 0 ? (
              <p className="text-sm text-stone-400 text-center py-8">No polls created yet</p>
            ) : (
              session.polls.map((poll: any) => {
                const totalVotes = poll.votes.length;
                return (
                  <div key={poll.id} className="rounded-2xl border border-stone-200 bg-white p-6">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="font-semibold text-stone-900">{poll.question}</h3>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-stone-400">{totalVotes} votes</span>
                        {poll.status === "OPEN" && (
                          <button
                            onClick={() => handleClosePoll(poll.id)}
                            className="rounded-lg bg-stone-100 px-3 py-1 text-xs font-medium text-stone-600 hover:bg-stone-200"
                          >
                            Close Poll
                          </button>
                        )}
                        {poll.status === "CLOSED" && (
                          <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-medium text-stone-500">
                            Closed
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="space-y-2">
                      {poll.options.map((opt: any) => {
                        const votes = opt._count.votes;
                        const pct = totalVotes > 0 ? (votes / totalVotes) * 100 : 0;
                        return (
                          <div key={opt.id} className="relative rounded-xl border border-stone-200 px-4 py-3 overflow-hidden">
                            <div
                              className="absolute inset-y-0 left-0 bg-brand-100/60 transition-all duration-500"
                              style={{ width: `${pct}%` }}
                            />
                            <div className="relative flex items-center justify-between">
                              <span className="text-sm font-medium text-stone-800">{opt.name}</span>
                              <span className="text-xs font-semibold text-stone-500">
                                {votes} ({Math.round(pct)}%)
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Menu Tab */}
      {tab === "menu" && (
        <div>
          <button
            onClick={() => setShowMenuForm(!showMenuForm)}
            className="btn-secondary text-sm mb-4"
          >
            <Plus className="h-4 w-4" />
            Add Menu Item
          </button>

          {showMenuForm && (
            <div className="rounded-2xl border border-brand-200 bg-brand-50/50 p-6 mb-6 animate-slide-up">
              <form onSubmit={handleAddMenuItem} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-stone-700">Name *</label>
                    <input
                      type="text"
                      value={menuForm.name}
                      onChange={(e) => setMenuForm({ ...menuForm, name: e.target.value })}
                      className="input-base"
                      placeholder="Chicken Burger"
                      required
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-stone-700">Price</label>
                    <input
                      type="number"
                      step="0.01"
                      value={menuForm.price}
                      onChange={(e) => setMenuForm({ ...menuForm, price: e.target.value })}
                      className="input-base"
                      placeholder="9.99"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-stone-700">Category</label>
                    <input
                      type="text"
                      value={menuForm.category}
                      onChange={(e) => setMenuForm({ ...menuForm, category: e.target.value })}
                      className="input-base"
                      placeholder="Main, Drinks, Sides..."
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-stone-700">Image</label>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => setMenuImage(e.target.files?.[0] || null)}
                      className="input-base text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-brand-50 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-brand-700"
                    />
                  </div>
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-stone-700">Description</label>
                  <textarea
                    value={menuForm.description}
                    onChange={(e) => setMenuForm({ ...menuForm, description: e.target.value })}
                    className="input-base resize-none"
                    rows={2}
                    placeholder="Optional description..."
                  />
                </div>
                <div className="flex gap-2">
                  <button type="submit" className="btn-primary text-sm">
                    <Plus className="h-4 w-4" />
                    Add Item
                  </button>
                  <button type="button" onClick={() => setShowMenuForm(false)} className="btn-ghost text-sm">
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          )}

          {session.menuItems.length === 0 ? (
            <p className="text-sm text-stone-400 text-center py-8">No menu items yet</p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {session.menuItems.map((item: any) => (
                <div key={item.id} className="rounded-xl border border-stone-200 bg-white p-4 group">
                  {item.image && (
                    <img
                      src={getImageUrl(item.image)!}
                      alt={item.name}
                      className="h-32 w-full rounded-lg object-cover mb-3"
                    />
                  )}
                  <div className="flex items-start justify-between">
                    <div>
                      <h4 className="font-medium text-stone-900">{item.name}</h4>
                      {item.description && (
                        <p className="text-xs text-stone-500 mt-0.5">{item.description}</p>
                      )}
                      <div className="flex items-center gap-2 mt-1">
                        {item.price != null && (
                          <span className="text-sm font-semibold text-brand-600">
                            {formatCurrency(item.price)}
                          </span>
                        )}
                        {item.category && (
                          <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[10px] text-stone-500">
                            {item.category}
                          </span>
                        )}
                      </div>
                    </div>
                    <button
                      onClick={() => handleDeleteMenuItem(item.id)}
                      className="rounded-lg p-1.5 text-stone-300 opacity-0 group-hover:opacity-100 hover:text-red-500 hover:bg-red-50 transition-all"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Orders Tab */}
      {tab === "orders" && summary && (
        <div className="space-y-4">
          {summary.orders.length === 0 ? (
            <p className="text-sm text-stone-400 text-center py-8">No orders yet</p>
          ) : (
            summary.orders.map((order: any) => (
              <div key={order.id} className="rounded-2xl border border-stone-200 bg-white p-6">
                <div className="flex items-center gap-3 mb-3">
                  {order.user.photo ? (
                    <img
                      src={getImageUrl(order.user.photo)!}
                      alt={order.user.name}
                      className="h-10 w-10 rounded-xl object-cover"
                    />
                  ) : (
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-100 text-sm font-bold text-brand-700">
                      {getInitials(order.user.name)}
                    </div>
                  )}
                  <div className="flex-1">
                    <p className="font-semibold text-stone-900">{order.user.name}</p>
                    <p className="text-xs text-stone-400">{formatDate(order.createdAt)}</p>
                  </div>
                  <div className="flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1">
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                    <span className="text-xs font-medium text-emerald-700">Ordered</span>
                  </div>
                </div>
                <div className="border-t border-stone-100 pt-3 space-y-1.5">
                  {order.items.map((item: any) => (
                    <div key={item.id} className="flex justify-between text-sm">
                      <span className="text-stone-700">
                        {item.menuItem.name}
                        <span className="text-stone-400"> x{item.quantity}</span>
                      </span>
                      {item.menuItem.price && (
                        <span className="font-medium text-stone-900">
                          {formatCurrency(item.menuItem.price * item.quantity)}
                        </span>
                      )}
                    </div>
                  ))}
                  {order.notes && (
                    <p className="text-xs text-stone-400 italic pt-1">Note: {order.notes}</p>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
