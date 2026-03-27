"use client";

import { useState, useEffect, use, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  UtensilsCrossed,
  ShoppingCart,
  Check,
  Plus,
  Minus,
  MessageSquare,
  Clock,
  Send,
  HandHelping,
  X,
  CreditCard,
  Banknote,
  Upload,
  Truck,
  ImageIcon,
} from "lucide-react";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { api, getImageUrl } from "@/lib/api";
import type { FoodSession, MenuItem, MenuItemRequest, Order } from "@/lib/types";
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
  const [session, setSession] = useState<FoodSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [orderNotes, setOrderNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [myOrder, setMyOrder] = useState<Order | null>(null);
  const [showRequestForm, setShowRequestForm] = useState(false);
  const [requestName, setRequestName] = useState("");
  const [requestDescription, setRequestDescription] = useState("");
  const [requestPrice, setRequestPrice] = useState("");
  const [requestCategory, setRequestCategory] = useState("");
  const [submittingRequest, setSubmittingRequest] = useState(false);
  const [showPayment, setShowPayment] = useState(false);
  const [paymentScreenshot, setPaymentScreenshot] = useState<File | null>(null);
  const [screenshotPreview, setScreenshotPreview] = useState<string | null>(null);
  const [submittingPayment, setSubmittingPayment] = useState(false);
  const [instapayQr, setInstapayQr] = useState<string | null>(null);

  const clearPaymentPreview = useCallback(() => {
    if (screenshotPreview) {
      URL.revokeObjectURL(screenshotPreview);
    }
    setPaymentScreenshot(null);
    setScreenshotPreview(null);
  }, [screenshotPreview]);

  useEffect(() => {
    return () => {
      if (screenshotPreview) {
        URL.revokeObjectURL(screenshotPreview);
      }
    };
  }, [screenshotPreview]);

  const fetchSession = useCallback(async () => {
    try {
      const [{ session }, { settings }] = await Promise.all([
        api.getSession(id),
        api.getSettings(),
      ]);
      setSession(session);
      setInstapayQr(settings?.instapayQr || null);

      const existing = session.orders.find((o) => o.userId === user?.id);
      if (existing) {
        setMyOrder(existing);
        setCart(
          existing.items.map((item) => ({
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
  }, [id, user, toast, router]);

  useEffect(() => {
    if (!authLoading && !user) {
      router.push("/login");
      return;
    }
    if (user) fetchSession();
  }, [user, authLoading, fetchSession]);

  const addToCart = (item: MenuItem) => {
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

  const submitRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session || !session.menuGroup || !requestName.trim()) return;
    setSubmittingRequest(true);
    try {
      await api.requestMenuItem(session.menuGroup.id, {
        name: requestName.trim(),
        description: requestDescription.trim() || undefined,
        price: requestPrice ? parseFloat(requestPrice) : undefined,
        category: requestCategory.trim() || undefined,
      });
      toast("Request submitted!");
      setRequestName("");
      setRequestDescription("");
      setRequestPrice("");
      setRequestCategory("");
      setShowRequestForm(false);
      fetchSession();
    } catch (err: any) {
      toast(err.message, "error");
    }
    setSubmittingRequest(false);
  };

  const handlePayInstapay = async () => {
    if (!session || !myOrder || !paymentScreenshot) return;
    setSubmittingPayment(true);
    try {
      const orderTotal = cart.reduce((sum, c) => sum + c.price * c.quantity, 0) + (session.deliveryFee || 0);
      const formData = new FormData();
      formData.append("method", "INSTAPAY");
      formData.append("amount", String(orderTotal));
      formData.append("screenshot", paymentScreenshot);
      await api.submitPayment(myOrder.id, formData);
      toast("Payment submitted! Waiting for admin confirmation.");
      setShowPayment(false);
      clearPaymentPreview();
      fetchSession();
    } catch (err: any) {
      toast(err.message, "error");
    }
    setSubmittingPayment(false);
  };

  const handlePayCash = async () => {
    if (!session || !myOrder) return;
    setSubmittingPayment(true);
    try {
      const orderTotal = cart.reduce((sum, c) => sum + c.price * c.quantity, 0) + (session.deliveryFee || 0);
      const formData = new FormData();
      formData.append("method", "CASH");
      formData.append("amount", String(orderTotal));
      await api.submitPayment(myOrder.id, formData);
      toast("Cash payment request sent! Waiting for admin confirmation.");
      fetchSession();
    } catch (err: any) {
      toast(err.message, "error");
    }
    setSubmittingPayment(false);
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
        {/* Left: Menu */}
        <div className="lg:col-span-2 space-y-8">
          {/* Menu */}
          <div>
            <h2 className="flex items-center gap-2 text-lg font-semibold text-stone-900 mb-4">
              <UtensilsCrossed className="h-5 w-5 text-brand-600" />
              Menu
              {session.menuGroup && (
                <span className="text-sm font-normal text-stone-400">
                  — {session.menuGroup.name}
                </span>
              )}
            </h2>

            {menuItems.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-stone-300 p-12 text-center">
                <UtensilsCrossed className="mx-auto h-10 w-10 text-stone-300" />
                <p className="mt-3 font-medium text-stone-500">
                  {session.menuGroup ? "No items in this menu yet" : "Menu not available yet"}
                </p>
                <p className="mt-1 text-sm text-stone-400">
                  {session.menuGroup
                    ? "The admin will add items to the menu soon"
                    : "The admin will attach a menu to this session soon"}
                </p>
              </div>
            ) : (
              (() => {
                const categories: Record<string, MenuItem[]> = {};
                menuItems.forEach((item) => {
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
                      {items.map((item) => {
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
              })()
            )}
          </div>

          {/* Request Item */}
          {session.menuGroup && session.status !== "CLOSED" && (
            <div>
              <div className="flex items-center justify-between mb-4">
                <h2 className="flex items-center gap-2 text-lg font-semibold text-stone-900">
                  <HandHelping className="h-5 w-5 text-brand-600" />
                  Request an Item
                </h2>
                <button
                  onClick={() => setShowRequestForm((prev) => !prev)}
                  className="btn-secondary text-sm"
                >
                  {showRequestForm ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                  {showRequestForm ? "Cancel" : "New Request"}
                </button>
              </div>

              {showRequestForm && (
                <form onSubmit={submitRequest} className="mb-4 rounded-2xl border border-brand-200 bg-brand-50/50 p-6 space-y-4">
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-stone-700">Item Name *</label>
                    <input value={requestName} onChange={(e) => setRequestName(e.target.value)} className="input-base" required placeholder="e.g. Chicken Shawarma" />
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1.5 block text-sm font-medium text-stone-700">Price</label>
                      <input type="number" step="0.01" min="0" value={requestPrice} onChange={(e) => setRequestPrice(e.target.value)} className="input-base" placeholder="Optional" />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-sm font-medium text-stone-700">Category</label>
                      <input value={requestCategory} onChange={(e) => setRequestCategory(e.target.value)} className="input-base" placeholder="e.g. Sandwiches" />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-stone-700">Description</label>
                    <textarea value={requestDescription} onChange={(e) => setRequestDescription(e.target.value)} className="input-base resize-none" rows={2} placeholder="Optional details..." />
                  </div>
                  <button type="submit" disabled={submittingRequest} className="btn-primary text-sm">
                    {submittingRequest ? (
                      <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                    ) : (
                      <>
                        <Send className="h-4 w-4" />
                        Submit Request
                      </>
                    )}
                  </button>
                </form>
              )}

              {/* User's own requests */}
              {(() => {
                const myRequests = (session.menuGroup.requests || []).filter((r: MenuItemRequest) => r.user?.id === user?.id);
                if (myRequests.length === 0) return null;
                const statusColors: Record<string, string> = {
                  PENDING: "bg-amber-100 text-amber-700",
                  APPROVED: "bg-emerald-100 text-emerald-700",
                  REJECTED: "bg-red-100 text-red-700",
                };
                return (
                  <div className="space-y-2">
                    <p className="text-sm font-medium text-stone-500">Your Requests</p>
                    {myRequests.map((req) => (
                      <div key={req.id} className="flex items-center justify-between rounded-xl border border-stone-200 bg-white px-4 py-3">
                        <div>
                          <span className="text-sm font-medium text-stone-800">{req.name}</span>
                          {req.price && <span className="ml-2 text-xs text-stone-400">{formatCurrency(req.price)}</span>}
                        </div>
                        <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-medium", statusColors[req.status] || "")}>
                          {req.status}
                        </span>
                      </div>
                    ))}
                  </div>
                );
              })()}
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
                    <div className="mt-4 border-t border-stone-100 pt-3 space-y-1.5">
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-stone-600">Subtotal</span>
                        <span className="font-medium text-stone-900">{formatCurrency(totalCartPrice)}</span>
                      </div>
                      {session.deliveryFee != null && session.deliveryFee > 0 && (
                        <div className="flex items-center justify-between text-sm">
                          <span className="flex items-center gap-1 text-stone-500">
                            <Truck className="h-3.5 w-3.5" />
                            Delivery (per person)
                          </span>
                          <span className="font-medium text-stone-900">{formatCurrency(session.deliveryFee)}</span>
                        </div>
                      )}
                      <div className="flex items-center justify-between pt-1.5 border-t border-stone-50">
                        <span className="font-semibold text-stone-700">Total</span>
                        <span className="text-lg font-bold text-stone-900">
                          {formatCurrency(totalCartPrice + (session.deliveryFee || 0))}
                        </span>
                      </div>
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
                <div className="mt-4 space-y-3">
                  <div className="flex items-center gap-2 rounded-lg bg-emerald-50 px-3 py-2">
                    <Check className="h-4 w-4 text-emerald-600" />
                    <span className="text-xs font-medium text-emerald-700">
                      Order placed · {formatDate(myOrder.createdAt)}
                    </span>
                  </div>

                  {/* Payment Status */}
                  {myOrder.paymentStatus === "PAID" ? (
                    <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2">
                      <p className="text-sm font-medium text-emerald-700 flex items-center gap-1.5">
                        <Check className="h-4 w-4" />
                        Paid {myOrder.paidAmount ? formatCurrency(myOrder.paidAmount) : ""} via {myOrder.paymentMethod}
                      </p>
                    </div>
                  ) : myOrder.paymentStatus === "PENDING" ? (
                    <div className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2">
                      <p className="text-sm font-medium text-amber-700">Payment pending confirmation</p>
                      <p className="text-xs text-amber-600 mt-0.5">
                        {myOrder.paymentMethod === "INSTAPAY" ? "Screenshot sent" : "Cash"} — waiting for admin
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <p className="text-xs font-medium text-stone-500">Pay for your order</p>
                      {instapayQr && (
                        <button
                          onClick={() => setShowPayment(true)}
                          className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand-50 px-4 py-2.5 text-sm font-semibold text-brand-700 hover:bg-brand-100 transition-colors"
                        >
                          <CreditCard className="h-4 w-4" />
                          Pay via InstaPay
                        </button>
                      )}
                      <button
                        onClick={handlePayCash}
                        disabled={submittingPayment}
                        className="flex w-full items-center justify-center gap-2 rounded-xl border border-stone-200 px-4 py-2.5 text-sm font-semibold text-stone-700 hover:bg-stone-50 transition-colors"
                      >
                        <Banknote className="h-4 w-4" />
                        {submittingPayment ? "Submitting..." : "Pay Cash"}
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* InstaPay Payment Modal */}
              {showPayment && (
                <div className="mt-4 rounded-xl border border-brand-200 bg-brand-50/50 p-4 space-y-4">
                  <h4 className="font-semibold text-stone-900 flex items-center gap-2">
                    <CreditCard className="h-4 w-4 text-brand-600" />
                    InstaPay Payment
                  </h4>
                  {instapayQr && (
                    <div className="text-center">
                      <p className="text-sm text-stone-600 mb-2">Scan this QR code to pay</p>
                      <img src={getImageUrl(instapayQr)!} alt="InstaPay QR" className="mx-auto h-48 w-48 rounded-xl border border-stone-200 bg-white object-contain" />
                    </div>
                  )}
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-stone-700">Upload Payment Screenshot *</label>
                    <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-stone-300 bg-white px-4 py-6 hover:border-brand-400 transition-colors">
                      {screenshotPreview ? (
                        <img src={screenshotPreview} alt="Preview" className="h-32 rounded-lg object-contain" />
                      ) : (
                        <div className="text-center">
                          <Upload className="mx-auto h-6 w-6 text-stone-400" />
                          <p className="mt-1 text-sm text-stone-500">Click to upload screenshot</p>
                        </div>
                      )}
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            if (screenshotPreview) URL.revokeObjectURL(screenshotPreview);
                            setPaymentScreenshot(file);
                            setScreenshotPreview(URL.createObjectURL(file));
                          }
                        }}
                      />
                    </label>
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => { setShowPayment(false); clearPaymentPreview(); }}
                      className="btn-secondary flex-1 text-sm"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={handlePayInstapay}
                      disabled={!paymentScreenshot || submittingPayment}
                      className="btn-primary flex-1 text-sm"
                    >
                      {submittingPayment ? "Sending..." : "Submit Payment"}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
