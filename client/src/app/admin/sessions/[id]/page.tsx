"use client";

import { useEffect, useMemo, useState, use } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  BarChart3,
  Bell,
  Check,
  Clock,
  DollarSign,
  Lock,
  MessageSquare,
  Minus,
  Plus,
  Send,
  ShoppingCart,
  Users,
  UtensilsCrossed,
  Vote,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { api, getImageUrl } from "@/lib/api";
import { cn, formatCurrency, formatDate, getInitials } from "@/lib/utils";

type Tab = "overview" | "my order" | "polls" | "menu" | "orders";

export default function AdminSessionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { user, loading: authLoading, isAdmin } = useAuth();
  const { toast } = useToast();
  const router = useRouter();

  const [session, setSession] = useState<any>(null);
  const [summary, setSummary] = useState<any>(null);
  const [groups, setGroups] = useState<any[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState("");
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<Tab>("overview");
  const [showPollForm, setShowPollForm] = useState(false);
  const [pollQuestion, setPollQuestion] = useState("");
  const [pollOptions, setPollOptions] = useState(["", ""]);
  const [submitting, setSubmitting] = useState(false);
  const [updatingGroup, setUpdatingGroup] = useState(false);
  const [myOrder, setMyOrder] = useState<any>(null);
  const [orderNotes, setOrderNotes] = useState("");
  const [cart, setCart] = useState<
    { menuItemId: string; name: string; price: number; quantity: number; notes: string }[]
  >([]);

  const fetchData = async () => {
    try {
      const [sessData, summData, groupData] = await Promise.all([
        api.getSession(id),
        api.getOrderSummary(id).catch(() => ({ summary: null })),
        api.getMenuGroups(),
      ]);

      const nextSession = sessData.session;
      setSession(nextSession);
      setSummary(summData.summary);
      setGroups(groupData.groups);
      setSelectedGroupId(nextSession.menuGroup?.id || "");

      const existing = nextSession.orders.find((order: any) => order.userId === user?.id);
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
      } else {
        setMyOrder(null);
        setCart([]);
        setOrderNotes("");
      }
    } catch {
      toast("Failed to load session", "error");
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
      fetchData();
    }
  }, [user, authLoading, isAdmin, router]);

  const menuItems = useMemo(() => session?.menuGroup?.items ?? [], [session]);
  const groupedMenuItems = useMemo(() => {
    const grouped: Record<string, any[]> = {};
    for (const item of menuItems) {
      const category = item.category || "Other";
      if (!grouped[category]) grouped[category] = [];
      grouped[category].push(item);
    }
    return Object.entries(grouped);
  }, [menuItems]);

  const addToCart = (item: any) => {
    setCart((prev) => {
      const existing = prev.find((cartItem) => cartItem.menuItemId === item.id);
      if (existing) {
        return prev.map((cartItem) =>
          cartItem.menuItemId === item.id
            ? { ...cartItem, quantity: cartItem.quantity + 1 }
            : cartItem
        );
      }
      return [
        ...prev,
        { menuItemId: item.id, name: item.name, price: item.price || 0, quantity: 1, notes: "" },
      ];
    });
  };

  const updateQuantity = (menuItemId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.menuItemId === menuItemId ? { ...item, quantity: item.quantity + delta } : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const submitOrder = async () => {
    if (cart.length === 0) return;
    setSubmitting(true);
    try {
      await api.placeOrder(id, {
        items: cart.map((item) => ({
          menuItemId: item.menuItemId,
          quantity: item.quantity,
          notes: item.notes || undefined,
        })),
        notes: orderNotes || undefined,
      });
      toast(myOrder ? "Order updated!" : "Order placed!");
      fetchData();
    } catch (err: any) {
      toast(err.message, "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleNotify = async () => {
    try {
      const result = await api.notifyUsers(id);
      toast(`Notified ${result.notified} team members`);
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
    const options = pollOptions.map((option) => option.trim()).filter(Boolean);
    if (options.length < 2) {
      toast("Need at least 2 options", "error");
      return;
    }

    try {
      await api.createPoll(id, { question: pollQuestion.trim(), options });
      setPollQuestion("");
      setPollOptions(["", ""]);
      setShowPollForm(false);
      toast("Poll created");
      fetchData();
    } catch (err: any) {
      toast(err.message, "error");
    }
  };

  const handleClosePoll = async (pollId: string) => {
    try {
      await api.closePoll(pollId);
      toast("Poll closed");
      fetchData();
    } catch (err: any) {
      toast(err.message, "error");
    }
  };

  const handleGroupChange = async (nextGroupId: string) => {
    setSelectedGroupId(nextGroupId);
    setUpdatingGroup(true);
    try {
      await api.updateSession(id, { menuGroupId: nextGroupId || null });
      toast(nextGroupId ? "Menu group attached" : "Menu group removed");
      setCart([]);
      setMyOrder(null);
      setOrderNotes("");
      fetchData();
    } catch (err: any) {
      toast(err.message, "error");
      setSelectedGroupId(session?.menuGroup?.id || "");
    } finally {
      setUpdatingGroup(false);
    }
  };

  if (authLoading || loading || !session) {
    return (
      <div className="flex h-96 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-brand-500 border-t-transparent" />
      </div>
    );
  }

  const totalCartPrice = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const statusColors: Record<string, string> = {
    ACTIVE: "bg-blue-100 text-blue-700",
    ORDERING: "bg-emerald-100 text-emerald-700",
    CLOSED: "bg-stone-100 text-stone-600",
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 page-enter">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="flex flex-1 items-center gap-3">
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
            <p className="mt-0.5 text-sm text-stone-500">Created {formatDate(session.createdAt)}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={handleNotify} className="btn-primary text-sm">
            <Bell className="h-4 w-4" />
            Food Time
          </button>
          {session.status === "ACTIVE" && (
            <button onClick={() => handleStatusChange("ORDERING")} className="btn-secondary text-sm">
              <UtensilsCrossed className="h-4 w-4" />
              Open Ordering
            </button>
          )}
          {session.status !== "CLOSED" && (
            <button
              onClick={() => handleStatusChange("CLOSED")}
              className="btn-ghost text-sm text-red-600 hover:bg-red-50"
            >
              <Lock className="h-4 w-4" />
              Close
            </button>
          )}
        </div>
      </div>

      {summary && (
        <div className="mb-8 grid grid-cols-2 gap-4 sm:grid-cols-4">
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
              {summary.itemBreakdown.reduce((sum: number, item: any) => sum + item.count, 0)}
            </p>
          </div>
          <div className="rounded-xl border border-stone-200 bg-white p-4">
            <div className="flex items-center gap-2 text-sm text-stone-500">
              <DollarSign className="h-4 w-4" />
              Total Cost
            </div>
            <p className="mt-1 text-xl font-bold text-emerald-600">{formatCurrency(summary.totalCost)}</p>
          </div>
        </div>
      )}

      <div className="mb-6 flex gap-1 border-b border-stone-200">
        {(["overview", "my order", "polls", "menu", "orders"] as const).map((nextTab) => (
          <button
            key={nextTab}
            onClick={() => setTab(nextTab)}
            className={cn(
              "border-b-2 px-4 py-2.5 text-sm font-medium transition-colors -mb-px",
              tab === nextTab
                ? "border-brand-500 text-brand-700"
                : "border-transparent text-stone-500 hover:text-stone-700"
            )}
          >
            {nextTab === "my order" ? "My Order" : nextTab.charAt(0).toUpperCase() + nextTab.slice(1)}
          </button>
        ))}
      </div>

      {tab === "overview" && summary && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-stone-200 bg-white p-6">
            <h3 className="mb-4 flex items-center gap-2 font-semibold text-stone-900">
              <BarChart3 className="h-5 w-5 text-brand-600" />
              Item Breakdown
            </h3>
            {summary.itemBreakdown.length === 0 ? (
              <p className="py-4 text-center text-sm text-stone-400">No orders yet</p>
            ) : (
              <div className="space-y-3">
                {summary.itemBreakdown.map((item: any) => {
                  const maxCount = Math.max(...summary.itemBreakdown.map((entry: any) => entry.count));
                  const pct = (item.count / maxCount) * 100;
                  return (
                    <div key={item.name}>
                      <div className="mb-1 flex items-center justify-between">
                        <span className="text-sm font-medium text-stone-800">{item.name}</span>
                        <span className="text-sm text-stone-500">
                          x{item.count}
                          {item.price > 0 && ` · ${formatCurrency(item.price * item.count)}`}
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-stone-100">
                        <div className="gradient-brand h-full rounded-full" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-stone-200 bg-white p-6">
            <h3 className="mb-4 flex items-center gap-2 font-semibold text-stone-900">
              <Users className="h-5 w-5 text-brand-600" />
              Individual Orders
            </h3>
            {summary.orders.length === 0 ? (
              <p className="py-4 text-center text-sm text-stone-400">No orders yet</p>
            ) : (
              <div className="max-h-96 space-y-3 overflow-y-auto">
                {summary.orders.map((order: any) => (
                  <div key={order.id} className="rounded-xl border border-stone-100 p-4">
                    <div className="mb-2 flex items-center gap-3">
                      {order.user.photo ? (
                        <img src={getImageUrl(order.user.photo)!} alt={order.user.name} className="h-8 w-8 rounded-lg object-cover" />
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
                    <div className="space-y-1 pl-11">
                      {order.items.map((item: any) => (
                        <div key={item.id} className="flex justify-between text-sm">
                          <span className="text-stone-600">{item.menuItem.name} x{item.quantity}</span>
                          {item.menuItem.price && (
                            <span className="text-stone-500">{formatCurrency(item.menuItem.price * item.quantity)}</span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === "polls" && (
        <div>
          <button onClick={() => setShowPollForm((prev) => !prev)} className="btn-secondary mb-4 text-sm">
            <Plus className="h-4 w-4" />
            Create Poll
          </button>

          {showPollForm && (
            <div className="mb-6 rounded-2xl border border-brand-200 bg-brand-50/50 p-6">
              <form onSubmit={handleCreatePoll} className="space-y-4">
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-stone-700">Question</label>
                  <input value={pollQuestion} onChange={(e) => setPollQuestion(e.target.value)} className="input-base" required />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-stone-700">Options</label>
                  <div className="space-y-2">
                    {pollOptions.map((option, index) => (
                      <input
                        key={index}
                        value={option}
                        onChange={(e) => {
                          const nextOptions = [...pollOptions];
                          nextOptions[index] = e.target.value;
                          setPollOptions(nextOptions);
                        }}
                        className="input-base"
                        placeholder={`Option ${index + 1}`}
                      />
                    ))}
                  </div>
                  <button type="button" onClick={() => setPollOptions((prev) => [...prev, ""])} className="mt-2 text-sm font-medium text-brand-600">
                    + Add option
                  </button>
                </div>
                <div className="flex gap-2">
                  <button type="submit" className="btn-primary text-sm">
                    <Send className="h-4 w-4" />
                    Create Poll
                  </button>
                </div>
              </form>
            </div>
          )}

          <div className="space-y-4">
            {session.polls.length === 0 ? (
              <p className="py-8 text-center text-sm text-stone-400">No polls created yet</p>
            ) : (
              session.polls.map((poll: any) => {
                const totalVotes = poll.votes.length;
                return (
                  <div key={poll.id} className="rounded-2xl border border-stone-200 bg-white p-6">
                    <div className="mb-4 flex items-center justify-between">
                      <h3 className="font-semibold text-stone-900">{poll.question}</h3>
                      {poll.status === "OPEN" && (
                        <button onClick={() => handleClosePoll(poll.id)} className="btn-ghost text-sm">
                          Close Poll
                        </button>
                      )}
                    </div>
                    <div className="space-y-2">
                      {poll.options.map((option: any) => {
                        const votes = option._count.votes;
                        const pct = totalVotes > 0 ? (votes / totalVotes) * 100 : 0;
                        return (
                          <div key={option.id} className="rounded-xl border border-stone-200 px-4 py-3">
                            <div className="mb-1 flex items-center justify-between text-sm">
                              <span className="font-medium text-stone-800">{option.name}</span>
                              <span className="text-stone-500">{votes} votes</span>
                            </div>
                            <div className="h-2 overflow-hidden rounded-full bg-stone-100">
                              <div className="h-full rounded-full bg-brand-400" style={{ width: `${pct}%` }} />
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

      {tab === "menu" && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-stone-200 bg-white p-6">
            <h3 className="mb-4 font-semibold text-stone-900">Attached Menu Group</h3>
            <div className="grid gap-4 lg:grid-cols-[1fr_auto_auto] lg:items-end">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-stone-700">Menu Group</label>
                <select
                  value={selectedGroupId}
                  onChange={(e) => handleGroupChange(e.target.value)}
                  disabled={updatingGroup}
                  className="input-base"
                >
                  <option value="">No menu group selected</option>
                  {groups.map((group) => (
                    <option key={group.id} value={group.id}>
                      {group.name} ({group._count.items} items)
                    </option>
                  ))}
                </select>
              </div>
              <Link href="/admin/menu-groups" className="btn-secondary text-sm">
                Manage Groups
              </Link>
              {session.menuGroup && (
                <Link href={`/admin/menu-groups/${session.menuGroup.id}`} className="btn-primary text-sm">
                  Open Group
                </Link>
              )}
            </div>
            <p className="mt-3 text-sm text-stone-500">
              Session menus are sourced from reusable menu groups. Edit the group to add or remove items.
            </p>
          </div>

          {menuItems.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-stone-300 p-12 text-center">
              <UtensilsCrossed className="mx-auto h-10 w-10 text-stone-300" />
              <p className="mt-3 font-medium text-stone-500">No menu items available</p>
              <p className="mt-1 text-sm text-stone-400">Attach a menu group or add items to the selected group.</p>
            </div>
          ) : (
            <div className="grid gap-6 lg:grid-cols-2">
              {groupedMenuItems.map(([category, items]) => (
                <div key={category} className="rounded-2xl border border-stone-200 bg-white p-6">
                  <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-stone-500">{category}</h3>
                  <div className="space-y-3">
                    {(items as any[]).map((item) => (
                      <div key={item.id} className="rounded-xl border border-stone-100 p-4">
                        <div className="flex gap-3">
                          {item.image && (
                            <img src={getImageUrl(item.image)!} alt={item.name} className="h-16 w-16 rounded-lg object-cover" />
                          )}
                          <div className="min-w-0 flex-1">
                            <h4 className="font-medium text-stone-900">{item.name}</h4>
                            {item.description && <p className="mt-0.5 text-xs text-stone-500">{item.description}</p>}
                            {item.price != null && (
                              <p className="mt-1 text-sm font-semibold text-brand-600">{formatCurrency(item.price)}</p>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === "my order" && (
        <div className="grid gap-8 lg:grid-cols-3">
          <div className="lg:col-span-2">
            {menuItems.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-stone-300 p-12 text-center">
                <UtensilsCrossed className="mx-auto h-10 w-10 text-stone-300" />
                <p className="mt-3 font-medium text-stone-500">No menu items yet</p>
              </div>
            ) : (
              groupedMenuItems.map(([category, items]) => (
                <div key={category} className="mb-6">
                  <h3 className="mb-3 text-sm font-semibold uppercase tracking-wider text-stone-500">{category}</h3>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {(items as any[]).map((item) => {
                      const inCart = cart.find((cartItem) => cartItem.menuItemId === item.id);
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
                              <img src={getImageUrl(item.image)!} alt={item.name} className="h-16 w-16 rounded-lg object-cover shrink-0" />
                            )}
                            <div className="min-w-0 flex-1">
                              <h4 className="font-medium text-stone-900">{item.name}</h4>
                              {item.description && <p className="mt-0.5 text-xs text-stone-500">{item.description}</p>}
                              {item.price != null && <p className="mt-1 text-sm font-semibold text-brand-600">{formatCurrency(item.price)}</p>}
                            </div>
                          </div>
                          {session.status !== "CLOSED" && (
                            <div className="mt-3 flex items-center justify-end gap-2">
                              {inCart ? (
                                <div className="flex items-center gap-2">
                                  <button onClick={() => updateQuantity(item.id, -1)} className="rounded-lg border border-stone-200 p-1.5 hover:bg-stone-50">
                                    <Minus className="h-3.5 w-3.5" />
                                  </button>
                                  <span className="w-8 text-center text-sm font-semibold">{inCart.quantity}</span>
                                  <button onClick={() => updateQuantity(item.id, 1)} className="rounded-lg border border-stone-200 p-1.5 hover:bg-stone-50">
                                    <Plus className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              ) : (
                                <button onClick={() => addToCart(item)} className="rounded-lg bg-brand-50 px-3 py-1.5 text-xs font-semibold text-brand-700 hover:bg-brand-100">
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
              ))
            )}
          </div>

          <div>
            <div className="sticky top-20 rounded-2xl border border-stone-200 bg-white p-6">
              <h2 className="flex items-center gap-2 font-semibold text-stone-900">
                <ShoppingCart className="h-5 w-5 text-brand-600" />
                {myOrder ? "Your Order" : "Your Cart"}
              </h2>

              {cart.length === 0 ? (
                <div className="py-6 text-center">
                  <ShoppingCart className="mx-auto h-10 w-10 text-stone-200" />
                  <p className="mt-2 text-sm text-stone-400">No items yet</p>
                </div>
              ) : (
                <>
                  <div className="mt-4 space-y-3">
                    {cart.map((item) => (
                      <div key={item.menuItemId} className="flex items-center justify-between">
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-stone-800">{item.name}</p>
                          {item.price > 0 && <p className="text-xs text-stone-400">{formatCurrency(item.price)} x {item.quantity}</p>}
                        </div>
                        <div className="ml-2 flex items-center gap-1.5">
                          <button onClick={() => updateQuantity(item.menuItemId, -1)} className="rounded-md border border-stone-200 p-1 hover:bg-stone-50">
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="w-6 text-center text-xs font-semibold">{item.quantity}</span>
                          <button onClick={() => updateQuantity(item.menuItemId, 1)} className="rounded-md border border-stone-200 p-1 hover:bg-stone-50">
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  {totalCartPrice > 0 && (
                    <div className="mt-4 flex items-center justify-between border-t border-stone-100 pt-3">
                      <span className="text-sm font-medium text-stone-600">Total</span>
                      <span className="text-lg font-bold text-stone-900">{formatCurrency(totalCartPrice)}</span>
                    </div>
                  )}

                  <div className="mt-4">
                    <div className="relative">
                      <MessageSquare className="absolute left-3 top-3 h-4 w-4 text-stone-400" />
                      <textarea value={orderNotes} onChange={(e) => setOrderNotes(e.target.value)} className="input-base resize-none pl-10" rows={2} placeholder="Special requests..." />
                    </div>
                  </div>

                  {session.status !== "CLOSED" && (
                    <button onClick={submitOrder} disabled={submitting} className="btn-primary mt-4 w-full">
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
                  <span className="text-xs font-medium text-emerald-700">Order placed · {formatDate(myOrder.createdAt)}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {tab === "orders" && summary && (
        <div className="space-y-4">
          {summary.orders.length === 0 ? (
            <p className="py-8 text-center text-sm text-stone-400">No orders yet</p>
          ) : (
            summary.orders.map((order: any) => (
              <div key={order.id} className="rounded-2xl border border-stone-200 bg-white p-6">
                <div className="mb-3 flex items-center gap-3">
                  {order.user.photo ? (
                    <img src={getImageUrl(order.user.photo)!} alt={order.user.name} className="h-10 w-10 rounded-xl object-cover" />
                  ) : (
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-100 text-sm font-bold text-brand-700">
                      {getInitials(order.user.name)}
                    </div>
                  )}
                  <div className="flex-1">
                    <p className="font-semibold text-stone-900">{order.user.name}</p>
                    <p className="text-xs text-stone-400">{formatDate(order.createdAt)}</p>
                  </div>
                </div>
                <div className="space-y-1.5 border-t border-stone-100 pt-3">
                  {order.items.map((item: any) => (
                    <div key={item.id} className="flex justify-between text-sm">
                      <span className="text-stone-700">
                        {item.menuItem.name}
                        <span className="text-stone-400"> x{item.quantity}</span>
                      </span>
                      {item.menuItem.price && (
                        <span className="font-medium text-stone-900">{formatCurrency(item.menuItem.price * item.quantity)}</span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
