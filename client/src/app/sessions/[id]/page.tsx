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
import { useLanguage } from "@/context/LanguageContext";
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
  const { lang, t } = useLanguage();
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
      toast(lang === "ar" ? "الجلسة غير موجودة" : "Session not found", "error");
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
      toast(myOrder ? (lang === "ar" ? "تم تحديث الطلب" : "Order updated!") : (lang === "ar" ? "تم إرسال الطلب" : "Order placed!"));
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
      toast(lang === "ar" ? "تم إرسال الطلب" : "Request submitted!");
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
      const orderCount = session._count?.orders ?? 1;
      const feePerPerson = session.deliveryFee && orderCount > 0 ? Math.ceil(session.deliveryFee / orderCount) : 0;
      const orderTotal = cart.reduce((sum, c) => sum + c.price * c.quantity, 0) + feePerPerson;
      const formData = new FormData();
      formData.append("method", "INSTAPAY");
      formData.append("amount", String(orderTotal));
      formData.append("screenshot", paymentScreenshot);
      await api.submitPayment(myOrder.id, formData);
      toast(lang === "ar" ? "تم إرسال إثبات الدفع وبانتظار تأكيد الإدارة." : "Payment submitted! Waiting for admin confirmation.");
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
      const orderCount = session._count?.orders ?? 1;
      const feePerPerson = session.deliveryFee && orderCount > 0 ? Math.ceil(session.deliveryFee / orderCount) : 0;
      const orderTotal = cart.reduce((sum, c) => sum + c.price * c.quantity, 0) + feePerPerson;
      const formData = new FormData();
      formData.append("method", "CASH");
      formData.append("amount", String(orderTotal));
      await api.submitPayment(myOrder.id, formData);
      toast(lang === "ar" ? "تم إرسال طلب الدفع النقدي وبانتظار تأكيد الإدارة." : "Cash payment request sent! Waiting for admin confirmation.");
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
  const text = {
    createdBy: lang === "ar" ? "أنشأها" : "Created by",
    manage: lang === "ar" ? "إدارة" : "Manage",
    menu: lang === "ar" ? "القائمة" : "Menu",
    noItemsInMenu: lang === "ar" ? "لا توجد أصناف في هذه القائمة بعد" : "No items in this menu yet",
    menuUnavailable: lang === "ar" ? "القائمة غير متاحة بعد" : "Menu not available yet",
    adminAddsSoon: lang === "ar" ? "سيضيف المسؤول الأصناف قريبًا" : "The admin will add items to the menu soon",
    adminAttachSoon: lang === "ar" ? "سيقوم المسؤول بربط قائمة بهذه الجلسة قريبًا" : "The admin will attach a menu to this session soon",
    add: lang === "ar" ? "إضافة" : "Add",
    requestItem: lang === "ar" ? "طلب صنف" : "Request an Item",
    newRequest: lang === "ar" ? "طلب جديد" : "New Request",
    itemName: lang === "ar" ? "اسم الصنف *" : "Item Name *",
    itemNamePlaceholder: lang === "ar" ? "مثال: شاورما فراخ" : "e.g. Chicken Shawarma",
    price: lang === "ar" ? "السعر" : "Price",
    optional: lang === "ar" ? "اختياري" : "Optional",
    category: lang === "ar" ? "التصنيف" : "Category",
    categoryPlaceholder: lang === "ar" ? "مثال: ساندويتشات" : "e.g. Sandwiches",
    description: lang === "ar" ? "الوصف" : "Description",
    descriptionPlaceholder: lang === "ar" ? "تفاصيل إضافية..." : "Optional details...",
    submitRequest: lang === "ar" ? "إرسال الطلب" : "Submit Request",
    yourRequests: lang === "ar" ? "طلباتك" : "Your Requests",
    yourOrder: lang === "ar" ? "طلبك" : "Your Order",
    yourCart: lang === "ar" ? "سلتك" : "Your Cart",
    noItemsYet: lang === "ar" ? "لا توجد أصناف بعد" : "No items yet",
    subtotal: lang === "ar" ? "الإجمالي الفرعي" : "Subtotal",
    deliveryPerPerson: lang === "ar" ? "رسوم التوصيل" : "Delivery Fee",
    total: lang === "ar" ? "الإجمالي" : "Total",
    specialRequests: lang === "ar" ? "ملاحظات خاصة..." : "Special requests...",
    updateOrder: lang === "ar" ? "تحديث الطلب" : "Update Order",
    placeOrder: lang === "ar" ? "إرسال الطلب" : "Place Order",
    orderPlaced: lang === "ar" ? "تم إرسال الطلب" : "Order placed",
    paid: lang === "ar" ? "تم الدفع" : "Paid",
    via: lang === "ar" ? "عبر" : "via",
    paymentPending: lang === "ar" ? "الدفع بانتظار التأكيد" : "Payment pending confirmation",
    screenshotSent: lang === "ar" ? "تم إرسال الصورة" : "Screenshot sent",
    cash: lang === "ar" ? "نقدًا" : "Cash",
    waitingForAdmin: lang === "ar" ? "بانتظار الإدارة" : "waiting for admin",
    waitingForDeliveryFee: lang === "ar" ? "بانتظار إضافة رسوم التوصيل من الإدارة" : "Waiting for admin to set delivery fee",
    payForOrder: lang === "ar" ? "ادفع طلبك" : "Pay for your order",
    payInstapay: lang === "ar" ? "الدفع عبر إنستا باي" : "Pay via InstaPay",
    payCash: lang === "ar" ? "الدفع نقدًا" : "Pay Cash",
    submitting: lang === "ar" ? "جارٍ الإرسال..." : "Submitting...",
    instapayPayment: lang === "ar" ? "دفع إنستا باي" : "InstaPay Payment",
    scanQr: lang === "ar" ? "امسح رمز QR لإتمام الدفع" : "Scan this QR code to pay",
    uploadScreenshot: lang === "ar" ? "ارفع صورة إثبات الدفع *" : "Upload Payment Screenshot *",
    clickUpload: lang === "ar" ? "اضغط لرفع الصورة" : "Click to upload screenshot",
    sending: lang === "ar" ? "جارٍ الإرسال..." : "Sending...",
    submitPayment: lang === "ar" ? "إرسال الدفع" : "Submit Payment",
  };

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
            {text.createdBy} {session.createdBy.name} · {formatDate(session.createdAt)}
          </p>
        </div>
        {isAdmin && (
          <Link href={`/admin/sessions/${id}`} className="btn-secondary text-sm">
            {text.manage}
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
              {text.menu}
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
                  {session.menuGroup ? text.noItemsInMenu : text.menuUnavailable}
                </p>
                <p className="mt-1 text-sm text-stone-400">
                  {session.menuGroup
                    ? text.adminAddsSoon
                    : text.adminAttachSoon}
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
                  {text.requestItem}
                </h2>
                <button
                  onClick={() => setShowRequestForm((prev) => !prev)}
                  className="btn-secondary text-sm"
                >
                  {showRequestForm ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                  {showRequestForm ? t.common.cancel : text.newRequest}
                </button>
              </div>

              {showRequestForm && (
                <form onSubmit={submitRequest} className="mb-4 rounded-2xl border border-brand-200 bg-brand-50/50 p-6 space-y-4">
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-stone-700">{text.itemName}</label>
                    <input value={requestName} onChange={(e) => setRequestName(e.target.value)} className="input-base" required placeholder={text.itemNamePlaceholder} />
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1.5 block text-sm font-medium text-stone-700">{text.price}</label>
                      <input type="number" step="0.01" min="0" value={requestPrice} onChange={(e) => setRequestPrice(e.target.value)} className="input-base" placeholder={text.optional} />
                    </div>
                    <div>
                      <label className="mb-1.5 block text-sm font-medium text-stone-700">{text.category}</label>
                      <input value={requestCategory} onChange={(e) => setRequestCategory(e.target.value)} className="input-base" placeholder={text.categoryPlaceholder} />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-stone-700">{text.description}</label>
                    <textarea value={requestDescription} onChange={(e) => setRequestDescription(e.target.value)} className="input-base resize-none" rows={2} placeholder={text.descriptionPlaceholder} />
                  </div>
                  <button type="submit" disabled={submittingRequest} className="btn-primary text-sm">
                    {submittingRequest ? (
                      <div className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                    ) : (
                      <>
                        <Send className="h-4 w-4" />
                        {text.submitRequest}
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
                    <p className="text-sm font-medium text-stone-500">{text.yourRequests}</p>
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
                {myOrder ? text.yourOrder : text.yourCart}
              </h2>

              {cart.length === 0 ? (
                <div className="mt-6 text-center py-6">
                  <ShoppingCart className="mx-auto h-10 w-10 text-stone-200" />
                  <p className="mt-2 text-sm text-stone-400">{text.noItemsYet}</p>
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
                        <span className="text-stone-600">{text.subtotal}</span>
                        <span className="font-medium text-stone-900">{formatCurrency(totalCartPrice)}</span>
                      </div>
                      {session.deliveryFee != null && session.deliveryFee > 0 && (session._count?.orders ?? 0) > 0 && (
                        <div className="flex items-center justify-between text-sm">
                          <span className="flex items-center gap-1 text-stone-500">
                            <Truck className="h-3.5 w-3.5" />
                            {text.deliveryPerPerson}
                          </span>
                          <span className="font-medium text-stone-900">{formatCurrency(Math.ceil(session.deliveryFee / (session._count?.orders ?? 1)))}</span>
                        </div>
                      )}
                      <div className="flex items-center justify-between pt-1.5 border-t border-stone-50">
                        <span className="font-semibold text-stone-700">{text.total}</span>
                        <span className="text-lg font-bold text-stone-900">
                          {formatCurrency(totalCartPrice + (session.deliveryFee && (session._count?.orders ?? 0) > 0 ? Math.ceil(session.deliveryFee / (session._count?.orders ?? 1)) : 0))}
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
                        placeholder={text.specialRequests}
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
                          {myOrder ? text.updateOrder : text.placeOrder}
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
                      {text.orderPlaced} · {formatDate(myOrder.createdAt)}
                    </span>
                  </div>

                  {/* Payment Status */}
                  {myOrder.paymentStatus === "PAID" ? (
                    <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-2">
                      <p className="text-sm font-medium text-emerald-700 flex items-center gap-1.5">
                        <Check className="h-4 w-4" />
                        {text.paid} {myOrder.paidAmount ? formatCurrency(myOrder.paidAmount) : ""} {text.via} {myOrder.paymentMethod}
                      </p>
                    </div>
                  ) : myOrder.paymentStatus === "PENDING" ? (
                    <div className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2">
                      <p className="text-sm font-medium text-amber-700">{text.paymentPending}</p>
                      <p className="text-xs text-amber-600 mt-0.5">
                        {myOrder.paymentMethod === "INSTAPAY" ? text.screenshotSent : text.cash} - {text.waitingForAdmin}
                      </p>
                    </div>
                  ) : session.deliveryFee === null ? (
                    <div className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2">
                      <p className="text-sm font-medium text-amber-700">{text.waitingForDeliveryFee}</p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <p className="text-xs font-medium text-stone-500">{text.payForOrder}</p>
                      {instapayQr && (
                        <button
                          onClick={() => setShowPayment(true)}
                          className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand-50 px-4 py-2.5 text-sm font-semibold text-brand-700 hover:bg-brand-100 transition-colors"
                        >
                          <CreditCard className="h-4 w-4" />
                          {text.payInstapay}
                        </button>
                      )}
                      <button
                        onClick={handlePayCash}
                        disabled={submittingPayment}
                        className="flex w-full items-center justify-center gap-2 rounded-xl border border-stone-200 px-4 py-2.5 text-sm font-semibold text-stone-700 hover:bg-stone-50 transition-colors"
                      >
                        <Banknote className="h-4 w-4" />
                        {submittingPayment ? text.submitting : text.payCash}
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
                    {text.instapayPayment}
                  </h4>
                  {instapayQr && (
                    <div className="text-center">
                      <p className="text-sm text-stone-600 mb-2">{text.scanQr}</p>
                      <img src={getImageUrl(instapayQr)!} alt="InstaPay QR" className="mx-auto h-48 w-48 rounded-xl border border-stone-200 bg-white object-contain" />
                    </div>
                  )}
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-stone-700">{text.uploadScreenshot}</label>
                    <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-stone-300 bg-white px-4 py-6 hover:border-brand-400 transition-colors">
                      {screenshotPreview ? (
                        <img src={screenshotPreview} alt="Preview" className="h-32 rounded-lg object-contain" />
                      ) : (
                        <div className="text-center">
                          <Upload className="mx-auto h-6 w-6 text-stone-400" />
                          <p className="mt-1 text-sm text-stone-500">{text.clickUpload}</p>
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
                      {t.common.cancel}
                    </button>
                    <button
                      onClick={handlePayInstapay}
                      disabled={!paymentScreenshot || submittingPayment}
                      className="btn-primary flex-1 text-sm"
                    >
                      {submittingPayment ? text.sending : text.submitPayment}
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
