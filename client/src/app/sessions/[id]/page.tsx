"use client";

import { useState, useEffect, use } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Vote,
  UtensilsCrossed,
  ShoppingCart,
  Check,
  Plus,
  Minus,
  MessageSquare,
  Clock,
  Send,
} from "lucide-react";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { api, getImageUrl } from "@/lib/api";
import { cn, formatDate, formatCurrency, getInitials } from "@/lib/utils";

interface CartItem {
  menuItemId: string;
  name: string;
  price: number;
  quantity: number;
  notes: string;
}

export default function SessionDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { user, loading: authLoading, isAdmin } = useAuth();
  const { toast } = useToast();
  const router = useRouter();
  const [session, setSession] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [orderNotes, setOrderNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [myOrder, setMyOrder] = useState<any>(null);

  const fetchSession = async () => {
    try {
      const { session } = await api.getSession(id);
      setSession(session);

      const existing = session.orders.find((o: any) => o.userId === user?.id);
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
      toast("Session not found", "error");
      router.push("/sessions");
    }
    setLoading(false);
  };

  useEffect(() => {
    if (!authLoading && !user) {
      router.push("/login");
      return;
    }
    if (user) fetchSession();
  }, [user, authLoading]);

  const handleVote = async (pollId: string, optionId: string) => {
    try {
      await api.vote(pollId, optionId);
      toast("Vote recorded!");
      fetchSession();
    } catch (err: any) {
      toast(err.message, "error");
    }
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
        .map((c) =>
          c.menuItemId === menuItemId ? { ...c, quantity: c.quantity + delta } : c
        )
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
      fetchSession();
    } catch (err: any) {
      toast(err.message, "error");
    }
    setSubmitting(false);
  };

  if (authLoading || loading || !session) {
    return (
      <div className="flex h-96 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-brand-500 border-t-transparent" />
      </div>
    );
  }

  const totalCartPrice = cart.reduce((sum, c) => sum + c.price * c.quantity, 0);
  const menuItems = session.menuGroup?.items ?? [];

  const statusColors: Record<string, string> = {
    ACTIVE: "bg-blue-100 text-blue-700",
    ORDERING: "bg-emerald-100 text-emerald-700",
    CLOSED: "bg-stone-100 text-stone-600",
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 page-enter">
      {/* Header */}
      <div className="flex items-center gap-3 mb-6">
        <Link href="/sessions" className="rounded-lg p-2 hover:bg-stone-100 transition-colors">
          <ArrowLeft className="h-5 w-5 text-stone-600" />
        </Link>
        <div className="flex-1">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-stone-900">{session.title}</h1>
            <span className={cn("rounded-full px-2.5 py-1 text-xs font-semibold", statusColors[session.status])}>
              {session.status}
            </span>
          </div>
          {session.description && (
            <p className="mt-1 text-sm text-stone-500">{session.description}</p>
          )}
          <p className="mt-1 text-xs text-stone-400">
            Created by {session.createdBy.name} · {formatDate(session.createdAt)}
          </p>
        </div>
        {isAdmin && (
          <Link href={`/admin/sessions/${id}`} className="btn-secondary text-sm">
            Manage
          </Link>
        )}
      </div>

      <div className="grid gap-8 lg:grid-cols-3">
        {/* Left: Polls + Menu */}
        <div className="lg:col-span-2 space-y-8">
          {/* Polls */}
          {session.polls.length > 0 && (
            <div>
              <h2 className="flex items-center gap-2 text-lg font-semibold text-stone-900 mb-4">
                <Vote className="h-5 w-5 text-brand-600" />
                Polls
              </h2>
              <div className="space-y-4">
                {session.polls.map((poll: any) => {
                  const myVote = poll.votes.find((v: any) => v.userId === user?.id);
                  const totalVotes = poll.votes.length;
                  return (
                    <div
                      key={poll.id}
                      className="rounded-2xl border border-stone-200 bg-white p-6"
                    >
                      <div className="flex items-center justify-between mb-4">
                        <h3 className="font-semibold text-stone-900">{poll.question}</h3>
                        <span className={cn(
                          "rounded-full px-2.5 py-0.5 text-xs font-medium",
                          poll.status === "OPEN" ? "bg-emerald-100 text-emerald-700" : "bg-stone-100 text-stone-600"
                        )}>
                          {poll.status === "OPEN" ? "Open" : "Closed"}
                        </span>
                      </div>
                      <div className="space-y-2">
                        {poll.options.map((opt: any) => {
                          const votes = opt._count.votes;
                          const pct = totalVotes > 0 ? (votes / totalVotes) * 100 : 0;
                          const isMyVote = myVote?.optionId === opt.id;
                          return (
                            <button
                              key={opt.id}
                              onClick={() => poll.status === "OPEN" && handleVote(poll.id, opt.id)}
                              disabled={poll.status === "CLOSED"}
                              className={cn(
                                "relative w-full rounded-xl border px-4 py-3 text-left transition-all overflow-hidden",
                                isMyVote
                                  ? "border-brand-300 bg-brand-50"
                                  : "border-stone-200 hover:border-brand-200 hover:bg-brand-50/50",
                                poll.status === "CLOSED" && "cursor-default"
                              )}
                            >
                              <div
                                className="absolute inset-y-0 left-0 bg-brand-100/60 transition-all duration-500"
                                style={{ width: `${pct}%` }}
                              />
                              <div className="relative flex items-center justify-between">
                                <span className="flex items-center gap-2 text-sm font-medium text-stone-800">
                                  {isMyVote && <Check className="h-4 w-4 text-brand-600" />}
                                  {opt.name}
                                </span>
                                <span className="text-xs font-semibold text-stone-500">
                                  {votes} vote{votes !== 1 ? "s" : ""} ({Math.round(pct)}%)
                                </span>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Menu */}
          {menuItems.length > 0 && (
            <div>
              <h2 className="flex items-center gap-2 text-lg font-semibold text-stone-900 mb-4">
                <UtensilsCrossed className="h-5 w-5 text-brand-600" />
                Menu
              </h2>

              {/* Group by category */}
              {(() => {
                const categories: Record<string, any[]> = {};
                menuItems.forEach((item: any) => {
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
                                  <p className="text-xs text-stone-500 mt-0.5 line-clamp-2">
                                    {item.description}
                                  </p>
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
                                    <span className="w-8 text-center text-sm font-semibold">
                                      {inCart.quantity}
                                    </span>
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
              })()}
            </div>
          )}

          {menuItems.length === 0 && session.polls.length === 0 && (
            <div className="rounded-2xl border border-dashed border-stone-300 p-12 text-center">
              <Clock className="mx-auto h-10 w-10 text-stone-300" />
              <p className="mt-3 font-medium text-stone-500">Session is being set up</p>
              <p className="mt-1 text-sm text-stone-400">
                The admin will add polls or attach a menu group soon
              </p>
            </div>
          )}
        </div>

        {/* Right: Cart / Order */}
        <div>
          <div className="sticky top-20">
            <div className="rounded-2xl border border-stone-200 bg-white p-6">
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

                  {totalCartPrice > 0 && (
                    <div className="mt-4 flex items-center justify-between border-t border-stone-100 pt-3">
                      <span className="text-sm font-medium text-stone-600">Total</span>
                      <span className="text-lg font-bold text-stone-900">
                        {formatCurrency(totalCartPrice)}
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
                    <button
                      onClick={submitOrder}
                      disabled={submitting}
                      className="btn-primary w-full mt-4"
                    >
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
      </div>
    </div>
  );
}
