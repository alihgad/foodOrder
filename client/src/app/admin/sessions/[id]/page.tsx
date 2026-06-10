"use client";

import { use, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Check,
  DollarSign,
  Minus,
  Plus,
  Send,
  ShoppingCart,
  Trash2,
  Truck,
  Users,
  UtensilsCrossed,
  X,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { useToast } from "@/context/ToastContext";
import { api, getImageUrl } from "@/lib/api";
import { cn, formatCurrency, formatDate, getInitials } from "@/lib/utils";

type Tab = "overview" | "my_order" | "menu" | "orders" | "requests";

export default function AdminSessionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { user, loading: authLoading, isAdmin } = useAuth();
  const { t } = useLanguage();
  const { toast } = useToast();
  const router = useRouter();
  const text = t.adminSession;

  const [session, setSession] = useState<any>(null);
  const [summary, setSummary] = useState<any>(null);
  const [groups, setGroups] = useState<any[]>([]);
  const [selectedGroupId, setSelectedGroupId] = useState("");
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<Tab>("overview");
  const [cart, setCart] = useState<any[]>([]);
  const [myOrder, setMyOrder] = useState<any>(null);
  const [orderNotes, setOrderNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [deliveryFee, setDeliveryFee] = useState("");
  const [paymentAmounts, setPaymentAmounts] = useState<Record<string, string>>({});
  const [processingRequestId, setProcessingRequestId] = useState<string | null>(null);
  const [processingPaymentId, setProcessingPaymentId] = useState<string | null>(null);
  const [confirmDeleteSession, setConfirmDeleteSession] = useState(false);
  const [confirmDeleteOrderId, setConfirmDeleteOrderId] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    try {
      const [sessData, summData, groupData] = await Promise.all([
        api.getSession(id),
        api.getOrderSummary(id).catch(() => ({ summary: null })),
        api.getMenuGroups(),
      ]);
      const nextSession = sessData.session;
      setSession(nextSession);
      setSummary(summData.summary);
      setPaymentAmounts(
        Object.fromEntries(
          (summData.summary?.orders ?? [])
            .filter((o: any) => o.paidAmount != null)
            .map((o: any) => [o.id, String(o.paidAmount)])
        )
      );
      setGroups(groupData.groups);
      setSelectedGroupId(nextSession.menuGroup?.id || "");
      setDeliveryFee(nextSession.deliveryFee != null ? String(nextSession.deliveryFee) : "");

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
      toast(text.failed, "error");
    } finally {
      setLoading(false);
    }
  }, [id, user, toast, text.failed]);

  useEffect(() => {
    if (!authLoading && (!user || !isAdmin)) {
      router.push("/dashboard");
      return;
    }
    if (user) fetchData();
  }, [user, authLoading, isAdmin, router, fetchData]);

  const groupedMenuItems = useMemo(() => {
    const grouped: Record<string, any[]> = {};
    for (const item of session?.menuGroup?.items ?? []) {
      const category = item.category || "Other";
      if (!grouped[category]) grouped[category] = [];
      grouped[category].push(item);
    }
    return Object.entries(grouped);
  }, [session]);

  const updateQuantity = (menuItemId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.menuItemId === menuItemId ? { ...item, quantity: item.quantity + delta } : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const addToCart = (item: any) =>
    setCart((prev) => {
      const existing = prev.find((cartItem) => cartItem.menuItemId === item.id);
      return existing
        ? prev.map((cartItem) =>
            cartItem.menuItemId === item.id
              ? { ...cartItem, quantity: cartItem.quantity + 1 }
              : cartItem
          )
        : [
            ...prev,
            {
              menuItemId: item.id,
              name: item.name,
              price: item.price || 0,
              quantity: 1,
              notes: "",
            },
          ];
    });

  const submitOrder = async () => {
    if (!cart.length) return;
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
      toast(myOrder ? t.adminSession.updateOrder : t.adminSession.orderPlaced);
      fetchData();
    } catch (err: any) {
      toast(err.message, "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = async (status: string) => {
    try {
      await api.updateSession(id, { status });
      fetchData();
    } catch (err: any) {
      toast(err.message, "error");
    }
  };

  const handleGroupChange = async (nextGroupId: string) => {
    setSelectedGroupId(nextGroupId);
    try {
      await api.updateSession(id, { menuGroupId: nextGroupId || null });
      fetchData();
    } catch (err: any) {
      toast(err.message, "error");
    }
  };

  const handleSaveDeliveryFee = async () => {
    try {
      await api.updateSession(id, {
        deliveryFee: deliveryFee ? parseFloat(deliveryFee) : null,
      });
      fetchData();
    } catch (err: any) {
      toast(err.message, "error");
    }
  };

  const handleRequest = async (requestId: string, status: "APPROVED" | "REJECTED") => {
    setProcessingRequestId(requestId);
    try {
      await api.handleMenuItemRequest(requestId, status);
      fetchData();
    } catch (err: any) {
      toast(err.message, "error");
    } finally {
      setProcessingRequestId(null);
    }
  };

  const handleConfirmPayment = async (orderId: string, status: "PAID" | "UNPAID") => {
    setProcessingPaymentId(orderId);
    try {
      const amount = paymentAmounts[orderId];
      await api.confirmPayment(orderId, {
        status,
        paidAmount: amount ? parseFloat(amount) : undefined,
      });
      fetchData();
    } catch (err: any) {
      toast(err.message, "error");
    } finally {
      setProcessingPaymentId(null);
    }
  };

  const handleAdminMarkPaid = async (orderId: string) => {
    setProcessingPaymentId(orderId);
    try {
      const amount = paymentAmounts[orderId];
      await api.confirmPayment(orderId, {
        status: "PAID",
        paidAmount: amount ? parseFloat(amount) : undefined,
        paymentMethod: "CASH",
      });
      fetchData();
    } catch (err: any) {
      toast(err.message, "error");
    } finally {
      setProcessingPaymentId(null);
    }
  };

  const handleDeleteSession = async () => {
    try {
      await api.deleteSession(id);
      toast(text.sessionDeleted);
      router.push("/admin");
    } catch (err: any) {
      toast(err.message, "error");
    }
    setConfirmDeleteSession(false);
  };

  const handleDeleteOrder = async () => {
    if (!confirmDeleteOrderId) return;
    try {
      await api.deleteOrder(confirmDeleteOrderId);
      toast(text.orderDeleted);
      fetchData();
    } catch (err: any) {
      toast(err.message, "error");
    }
    setConfirmDeleteOrderId(null);
  };

  if (authLoading || loading || !session) {
    return (
      <div className="flex h-96 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-brand-500 border-t-transparent" />
      </div>
    );
  }

  const totalCartPrice = cart.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const tabs: { key: Tab; label: string }[] = [
    { key: "overview", label: text.overview },
    { key: "my_order", label: text.myOrder },
    { key: "menu", label: text.menu },
    { key: "orders", label: text.orders },
    { key: "requests", label: text.requests },
  ];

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
            <p className="mt-0.5 text-sm text-stone-500">
              {text.created} {formatDate(session.createdAt)}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {session.status === "ACTIVE" && (
            <button onClick={() => handleStatusChange("ORDERING")} className="btn-secondary text-sm">
              <UtensilsCrossed className="h-4 w-4" />
              {text.openOrdering}
            </button>
          )}
          {session.status === "ORDERING" && (
            <button onClick={() => handleStatusChange("CLOSED")} className="btn-ghost text-sm text-red-600 hover:bg-red-50">
              <X className="h-4 w-4" />
              {text.closeOrdering}
            </button>
          )}
          {session.status === "CLOSED" && (
            <>
              <button onClick={() => handleStatusChange("ORDERING")} className="btn-secondary text-sm">
                <UtensilsCrossed className="h-4 w-4" />
                {text.reopenOrdering}
              </button>
              <button onClick={() => setConfirmDeleteSession(true)} className="btn-ghost text-sm text-red-600 hover:bg-red-50">
                <Trash2 className="h-4 w-4" />
                {text.deleteSession}
              </button>
            </>
          )}
        </div>
      </div>

      {summary && (
        <div className="mb-8 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <Metric icon={Users} label={text.ordered} value={`${summary.orderedUsers}/${summary.totalUsers}`} />
          <Metric icon={ShoppingCart} label={text.items} value={summary.itemBreakdown.reduce((sum: number, item: any) => sum + item.count, 0)} />
          <Metric icon={Truck} label={text.pending} value={summary.pendingUsers} />
          <Metric icon={DollarSign} label={text.totalCost} value={formatCurrency(summary.totalCost)} />
        </div>
      )}

      <div className="mb-6 flex gap-1 border-b border-stone-200">
        {tabs.map((item) => (
          <button
            key={item.key}
            onClick={() => setTab(item.key)}
            className={cn(
              "-mb-px border-b-2 px-4 py-2.5 text-sm font-medium transition-colors",
              tab === item.key ? "border-brand-500 text-brand-700" : "border-transparent text-stone-500 hover:text-stone-700"
            )}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === "overview" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Panel title={text.itemBreakdown}>
            {summary?.itemBreakdown?.length ? (
              summary.itemBreakdown.map((item: any) => (
                <div key={item.name} className="flex justify-between text-sm">
                  <span>{item.name}</span>
                  <span>x{item.count}</span>
                </div>
              ))
            ) : (
              <EmptyText text={text.noOrders} />
            )}
          </Panel>

          <Panel title={text.individualOrders}>
            {summary?.orders?.length ? (
              summary.orders.map((order: any) => (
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
                  {order.items.map((item: any) => (
                    <div key={item.id} className="flex justify-between text-sm">
                      <span>{item.menuItem.name} x{item.quantity}</span>
                      <span>{item.menuItem.price ? formatCurrency(item.menuItem.price * item.quantity) : ""}</span>
                    </div>
                  ))}
                  {session.deliveryFee != null && session.deliveryFee > 0 && summary.orders.length > 0 && (
                    <div className="mt-2 flex justify-between text-xs text-stone-400 border-t border-stone-50 pt-2">
                      <span className="flex items-center gap-1"><Truck className="h-3 w-3" />{text.deliveryPerPerson}</span>
                      <span>{formatCurrency(Math.ceil(session.deliveryFee / summary.orders.length))}</span>
                    </div>
                  )}
                  <div className="mt-2 flex justify-between border-t border-stone-200 pt-2">
                    <span className="text-sm font-semibold text-stone-700">{text.total}</span>
                    <span className="text-sm font-bold text-stone-900">
                      {formatCurrency(
                        order.items.reduce((sum: number, item: any) => sum + (item.menuItem.price || 0) * item.quantity, 0) +
                        (session.deliveryFee != null && session.deliveryFee > 0 && summary.orders.length > 0
                          ? Math.ceil(session.deliveryFee / summary.orders.length)
                          : 0)
                      )}
                    </span>
                  </div>
                </div>
              ))
            ) : (
              <EmptyText text={text.noOrders} />
            )}
          </Panel>
        </div>
      )}

      {tab === "menu" && (
        <div className="space-y-6">
          <Panel title={text.menuGroup}>
            <div className="grid gap-4 lg:grid-cols-[1fr_auto_auto] lg:items-end">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-stone-700">{text.menuGroup}</label>
                <select value={selectedGroupId} onChange={(e) => handleGroupChange(e.target.value)} className="input-base">
                  <option value="">{text.noMenuGroup}</option>
                  {groups.map((group) => (
                    <option key={group.id} value={group.id}>
                      {group.name}
                    </option>
                  ))}
                </select>
              </div>
              <Link href="/admin/menu-groups" className="btn-secondary text-sm">{text.manageGroups}</Link>
              {session.menuGroup && <Link href={`/admin/menu-groups/${session.menuGroup.id}`} className="btn-primary text-sm">{text.openGroup}</Link>}
            </div>
          </Panel>

          {groupedMenuItems.length ? (
            <div className="grid gap-6 lg:grid-cols-2">
              {groupedMenuItems.map(([category, items]) => (
                <Panel key={category} title={category}>
                  {(items as any[]).map((item) => (
                    <div key={item.id} className="rounded-xl border border-stone-100 p-4">
                      <div className="flex gap-3">
                        {item.image && <img src={getImageUrl(item.image)!} alt={item.name} className="h-16 w-16 rounded-lg object-cover" />}
                        <div className="min-w-0 flex-1">
                          <h4 className="font-medium text-stone-900">{item.name}</h4>
                          {item.description && <p className="mt-0.5 text-xs text-stone-500">{item.description}</p>}
                          {item.price != null && <p className="mt-1 text-sm font-semibold text-brand-600">{formatCurrency(item.price)}</p>}
                        </div>
                      </div>
                    </div>
                  ))}
                </Panel>
              ))}
            </div>
          ) : (
            <EmptyState icon={UtensilsCrossed} title={text.noItems} />
          )}
        </div>
      )}

      {tab === "my_order" && (
        <div className="grid gap-8 lg:grid-cols-3">
          <div className="lg:col-span-2">
            {groupedMenuItems.length ? (
              groupedMenuItems.map(([category, items]) => (
                <div key={category} className="mb-6">
                  <h3 className="mb-3 text-sm font-semibold uppercase tracking-wider text-stone-500">{category}</h3>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {(items as any[]).map((item) => {
                      const inCart = cart.find((cartItem) => cartItem.menuItemId === item.id);
                      return (
                        <div key={item.id} className={cn("rounded-xl border bg-white p-4 transition-all", inCart ? "border-brand-300 shadow-sm" : "border-stone-200")}>
                          <div className="flex gap-3">
                            {item.image && <img src={getImageUrl(item.image)!} alt={item.name} className="h-16 w-16 rounded-lg object-cover shrink-0" />}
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
                                  {text.add}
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
            ) : (
              <EmptyState icon={UtensilsCrossed} title={text.noItems} />
            )}
          </div>

          <div>
            <div className="sticky top-20 rounded-2xl border border-stone-200 bg-white p-6">
              <h2 className="flex items-center gap-2 font-semibold text-stone-900">
                <ShoppingCart className="h-5 w-5 text-brand-600" />
                {myOrder ? text.yourOrder : text.yourCart}
              </h2>

              {cart.length === 0 ? (
                <EmptyText text={text.noItems} />
              ) : (
                <>
                  <div className="mt-4 space-y-3">
                    {cart.map((item) => (
                      <div key={item.menuItemId} className="flex items-center justify-between">
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium text-stone-800">{item.name}</p>
                          <p className="text-xs text-stone-400">{formatCurrency(item.price)} x {item.quantity}</p>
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

                  <div className="mt-4 flex items-center justify-between border-t border-stone-100 pt-3">
                    <span className="text-sm font-medium text-stone-600">{text.total}</span>
                    <span className="text-lg font-bold text-stone-900">{formatCurrency(totalCartPrice)}</span>
                  </div>

                  <textarea value={orderNotes} onChange={(e) => setOrderNotes(e.target.value)} className="input-base mt-4 resize-none" rows={2} placeholder={text.notes} />

                  {session.status !== "CLOSED" && (
                    <button onClick={submitOrder} disabled={submitting} className="btn-primary mt-4 w-full">
                      <Send className="h-4 w-4" />
                      {myOrder ? text.updateOrder : text.placeOrder}
                    </button>
                  )}
                </>
              )}

              {myOrder && (
                <div className="mt-4 space-y-2">
                  <div className="flex items-center gap-2 rounded-lg bg-emerald-50 px-3 py-2">
                    <Check className="h-4 w-4 text-emerald-600" />
                    <span className="text-xs font-medium text-emerald-700">
                      {text.orderPlaced} · {formatDate(myOrder.createdAt)}
                    </span>
                  </div>
                  {session.status !== "CLOSED" && (
                    <button
                      onClick={() => setConfirmDeleteOrderId(myOrder.id)}
                      className="flex w-full items-center justify-center gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-100 transition-colors"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      {text.cancelOrder}
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {tab === "orders" && (
        <div className="space-y-4">
          {summary?.orders?.length > 0 && (() => {
            const totalPaid = summary.orders
              .filter((o: any) => o.paymentStatus === "PAID")
              .reduce((sum: number, o: any) => sum + (o.paidAmount || 0), 0);
            return (
              <div className="flex items-center justify-between rounded-2xl border border-emerald-200 bg-emerald-50 px-6 py-4">
                <span className="font-semibold text-emerald-800">{text.totalAlreadyPaid}</span>
                <span className="text-lg font-bold text-emerald-900">{formatCurrency(totalPaid)}</span>
              </div>
            );
          })()}

          {summary?.orders?.length > 0 && session.deliveryFee != null && (
            <div className="flex items-center justify-between rounded-2xl border border-brand-200 bg-brand-50 px-6 py-4">
              <span className="flex items-center gap-2 font-semibold text-brand-800">
                <Truck className="h-4 w-4" />
                {text.deliveryFee}
              </span>
              <span className="text-lg font-bold text-brand-900">{formatCurrency(session.deliveryFee)}</span>
            </div>
          )}

          <Panel title={text.deliveryFee}>
            <div className="flex items-end gap-3">
              <input type="number" step="0.01" min="0" value={deliveryFee} onChange={(e) => setDeliveryFee(e.target.value)} className="input-base max-w-xs" />
              <button onClick={handleSaveDeliveryFee} className="btn-primary text-sm">{text.saveNotify}</button>
            </div>
          </Panel>

          {summary?.orders?.length ? (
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
                  <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-medium text-stone-600">
                    {order.paymentStatus}
                  </span>
                  <button
                    onClick={() => setConfirmDeleteOrderId(order.id)}
                    className="rounded-lg p-1.5 text-stone-400 hover:bg-red-50 hover:text-red-600 transition-colors"
                    title={text.deleteOrder}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                {order.items.map((item: any) => (
                  <div key={item.id} className="flex justify-between text-sm">
                    <span>{item.menuItem.name} x{item.quantity}</span>
                    <span>{item.menuItem.price ? formatCurrency(item.menuItem.price * item.quantity) : ""}</span>
                  </div>
                ))}
                {session.deliveryFee != null && session.deliveryFee > 0 && summary.orders.length > 0 && (
                  <div className="mt-2 flex justify-between text-xs text-stone-400 border-t border-stone-50 pt-2">
                    <span className="flex items-center gap-1"><Truck className="h-3 w-3" />{text.deliveryPerPerson}</span>
                    <span>{formatCurrency(Math.ceil(session.deliveryFee / summary.orders.length))}</span>
                  </div>
                )}
                <div className="mt-2 flex justify-between border-t border-stone-200 pt-2">
                  <span className="text-sm font-semibold text-stone-700">{text.total}</span>
                  <span className="text-sm font-bold text-stone-900">
                    {formatCurrency(
                      order.items.reduce((sum: number, item: any) => sum + (item.menuItem.price || 0) * item.quantity, 0) +
                      (session.deliveryFee != null && session.deliveryFee > 0 && summary.orders.length > 0
                        ? Math.ceil(session.deliveryFee / summary.orders.length)
                        : 0)
                    )}
                  </span>
                </div>

                {order.paymentMethod && (
                  <div className="mt-3 flex items-center gap-2 text-xs text-stone-500">
                    <span className="font-medium">{text.paymentMethod}:</span>
                    <span className="rounded-full bg-stone-100 px-2 py-0.5 font-semibold text-stone-700">{order.paymentMethod}</span>
                    {order.paymentScreenshot && (
                      <a href={getImageUrl(order.paymentScreenshot)!} target="_blank" rel="noopener noreferrer" className="ml-1 text-brand-600 underline hover:text-brand-800">
                        {text.viewScreenshot}
                      </a>
                    )}
                  </div>
                )}

                {order.paymentStatus !== "PAID" && (
                  <div className="mt-4 flex flex-wrap items-end gap-3 border-t border-stone-100 pt-4">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-stone-500">{text.paidAmount}</label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={paymentAmounts[order.id] || ""}
                        onChange={(e) => setPaymentAmounts((prev) => ({ ...prev, [order.id]: e.target.value }))}
                        className="input-base w-32 text-sm"
                      />
                    </div>
                    {order.paymentStatus === "PENDING" && (
                      <>
                        <button onClick={() => handleConfirmPayment(order.id, "PAID")} disabled={processingPaymentId === order.id} className="rounded-lg bg-emerald-50 px-4 py-2 text-sm font-medium text-emerald-700 hover:bg-emerald-100 transition-colors">{text.confirm}</button>
                        <button onClick={() => handleConfirmPayment(order.id, "UNPAID")} disabled={processingPaymentId === order.id} className="rounded-lg bg-red-50 px-4 py-2 text-sm font-medium text-red-700 hover:bg-red-100 transition-colors">{text.reject}</button>
                      </>
                    )}
                    {order.paymentStatus === "UNPAID" && (
                      <button onClick={() => handleAdminMarkPaid(order.id)} disabled={processingPaymentId === order.id} className="rounded-lg bg-brand-50 px-4 py-2 text-sm font-medium text-brand-700 hover:bg-brand-100 transition-colors">{text.markPaid}</button>
                    )}
                  </div>
                )}
              </div>
            ))
          ) : (
            <EmptyText text={text.noOrders} />
          )}

        </div>
      )}

      {tab === "requests" && (
        <div className="space-y-4">
          {session.menuGroup?.requests?.length ? (
            session.menuGroup.requests.map((req: any) => (
              <div key={req.id} className="rounded-2xl border border-stone-200 bg-white p-6">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-3">
                    {req.user.photo ? (
                      <img src={getImageUrl(req.user.photo)!} alt={req.user.name} className="h-10 w-10 rounded-xl object-cover" />
                    ) : (
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-100 text-sm font-bold text-brand-700">
                        {getInitials(req.user.name)}
                      </div>
                    )}
                    <div>
                      <h3 className="font-semibold text-stone-900">{req.name}</h3>
                      <p className="text-xs text-stone-400">{text.by} {req.user.name} · {formatDate(req.createdAt)}</p>
                    </div>
                  </div>
                  <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-medium text-stone-600">
                    {req.status}
                  </span>
                </div>
                {req.description && <p className="mt-2 text-sm text-stone-500">{req.description}</p>}
                {req.status === "PENDING" && (
                  <div className="mt-4 flex gap-2">
                    <button onClick={() => handleRequest(req.id, "APPROVED")} disabled={processingRequestId === req.id} className="rounded-lg bg-emerald-50 px-4 py-2 text-sm font-medium text-emerald-700 hover:bg-emerald-100 transition-colors">{text.confirm}</button>
                    <button onClick={() => handleRequest(req.id, "REJECTED")} disabled={processingRequestId === req.id} className="rounded-lg bg-red-50 px-4 py-2 text-sm font-medium text-red-700 hover:bg-red-100 transition-colors">{text.reject}</button>
                  </div>
                )}
              </div>
            ))
          ) : (
            <EmptyText text={text.noRequests} />
          )}
        </div>
      )}

      {confirmDeleteSession && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 animate-fade-in">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl animate-scale-in">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-100 mx-auto">
              <Trash2 className="h-6 w-6 text-red-600" />
            </div>
            <h3 className="mt-4 text-center text-lg font-semibold text-stone-900">
              {text.deleteSessionTitle}
            </h3>
            <p className="mt-1 text-center text-sm text-stone-500">
              {text.deleteSessionDesc}
            </p>
            <div className="mt-6 flex gap-3">
              <button
                onClick={() => setConfirmDeleteSession(false)}
                className="btn-secondary flex-1 text-sm"
              >
                {t.common.cancel}
              </button>
              <button
                onClick={handleDeleteSession}
                className="btn-danger flex-1 text-sm"
              >
                {t.common.delete}
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmDeleteOrderId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 animate-fade-in">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl animate-scale-in">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-100 mx-auto">
              <Trash2 className="h-6 w-6 text-red-600" />
            </div>
            <h3 className="mt-4 text-center text-lg font-semibold text-stone-900">
              {text.deleteOrderTitle}
            </h3>
            <p className="mt-1 text-center text-sm text-stone-500">
              {text.deleteOrderDesc}
            </p>
            <div className="mt-6 flex gap-3">
              <button
                onClick={() => setConfirmDeleteOrderId(null)}
                className="btn-secondary flex-1 text-sm"
              >
                {t.common.cancel}
              </button>
              <button
                onClick={handleDeleteOrder}
                className="btn-danger flex-1 text-sm"
              >
                {t.common.delete}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-stone-200 bg-white p-6">
      <h3 className="mb-4 font-semibold text-stone-900">{title}</h3>
      {children}
    </div>
  );
}

function Metric({ icon: Icon, label, value }: { icon: React.ComponentType<{ className?: string }>; label: string; value: string | number }) {
  return (
    <div className="rounded-xl border border-stone-200 bg-white p-4">
      <div className="flex items-center gap-2 text-sm text-stone-500">
        <Icon className="h-4 w-4" />
        {label}
      </div>
      <p className="mt-1 text-xl font-bold text-stone-900">{value}</p>
    </div>
  );
}

function EmptyText({ text }: { text: string }) {
  return <p className="py-6 text-center text-sm text-stone-400">{text}</p>;
}

function EmptyState({ icon: Icon, title }: { icon: React.ComponentType<{ className?: string }>; title: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-stone-300 p-12 text-center">
      <Icon className="mx-auto h-10 w-10 text-stone-300" />
      <p className="mt-3 font-medium text-stone-500">{title}</p>
    </div>
  );
}
