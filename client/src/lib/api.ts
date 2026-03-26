const API_URL = process.env.NEXT_PUBLIC_API_URL || "/api";

class ApiClient {
  private getToken(): string | null {
    if (typeof window === "undefined") return null;
    return localStorage.getItem("token");
  }

  private async request<T>(
    path: string,
    options: RequestInit = {}
  ): Promise<T> {
    const token = this.getToken();
    const headers: Record<string, string> = {
      ...(options.headers as Record<string, string>),
    };

    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
    }

    if (!(options.body instanceof FormData)) {
      headers["Content-Type"] = "application/json";
    }

    const res = await fetch(`${API_URL}${path}`, {
      ...options,
      headers,
    });

    if (res.status === 401) {
      localStorage.removeItem("token");
      if (typeof window !== "undefined" && !window.location.pathname.includes("/login")) {
        window.location.href = "/login";
      }
      throw new Error("Unauthorized");
    }

    const data = await res.json();

    if (!res.ok) {
      throw new Error(data.error || "Request failed");
    }

    return data;
  }

  // Auth
  register(formData: FormData) {
    return this.request<{ message: string }>("/auth/register", {
      method: "POST",
      body: formData,
    });
  }

  login(email: string, password: string) {
    return this.request<{ user: any; token: string }>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
  }

  getMe() {
    return this.request<{ user: any }>("/auth/me");
  }

  verifyEmail(token: string) {
    return this.request<{ message: string }>("/auth/verify-email", {
      method: "POST",
      body: JSON.stringify({ token }),
    });
  }

  resendVerification(email: string) {
    return this.request<{ message: string }>("/auth/resend-verification", {
      method: "POST",
      body: JSON.stringify({ email }),
    });
  }

  forgotPassword(email: string) {
    return this.request<{ message: string }>("/auth/forgot-password", {
      method: "POST",
      body: JSON.stringify({ email }),
    });
  }

  resetPassword(token: string, password: string) {
    return this.request<{ message: string }>("/auth/reset-password", {
      method: "POST",
      body: JSON.stringify({ token, password }),
    });
  }

  // Users
  getUsers() {
    return this.request<{ users: any[] }>("/users");
  }

  updateProfile(formData: FormData) {
    return this.request<{ user: any }>("/users/profile", {
      method: "PUT",
      body: formData,
    });
  }

  banUser(id: string) {
    return this.request<{ user: any }>(`/users/${id}/ban`, { method: "PUT" });
  }

  unbanUser(id: string) {
    return this.request<{ user: any }>(`/users/${id}/unban`, { method: "PUT" });
  }

  deleteUser(id: string) {
    return this.request<{ success: boolean }>(`/users/${id}`, { method: "DELETE" });
  }

  // Sessions
  createSession(data: { title: string; description?: string; menuGroupId?: string }) {
    return this.request<{ session: any }>("/sessions", {
      method: "POST",
      body: JSON.stringify(data),
    });
  }

  getSessions() {
    return this.request<{ sessions: any[] }>("/sessions");
  }

  getSession(id: string) {
    return this.request<{ session: any }>(`/sessions/${id}`);
  }

  updateSession(id: string, data: Record<string, unknown>) {
    return this.request<{ session: any }>(`/sessions/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    });
  }

  deleteSession(id: string) {
    return this.request<{ success: boolean }>(`/sessions/${id}`, {
      method: "DELETE",
    });
  }

  notifyUsers(sessionId: string, message?: string) {
    return this.request<{ success: boolean; notified: number }>(
      `/sessions/${sessionId}/notify`,
      { method: "POST", body: JSON.stringify({ message }) }
    );
  }

  // Polls
  getPolls() {
    return this.request<{ polls: any[] }>("/polls");
  }

  createPoll(data: { question: string; options: string[] }) {
    return this.request<{ poll: any }>("/polls", {
      method: "POST",
      body: JSON.stringify(data),
    });
  }

  deletePoll(pollId: string) {
    return this.request<{ success: boolean }>(`/polls/${pollId}`, {
      method: "DELETE",
    });
  }

  vote(pollId: string, optionId: string) {
    return this.request<{ vote: any }>(`/polls/${pollId}/vote`, {
      method: "POST",
      body: JSON.stringify({ optionId }),
    });
  }

  closePoll(pollId: string) {
    return this.request<{ poll: any }>(`/polls/${pollId}/close`, {
      method: "PUT",
    });
  }

  // Menu Groups
  getMenuGroups() {
    return this.request<{ groups: any[] }>("/menu-groups");
  }

  getMenuGroup(id: string) {
    return this.request<{ group: any }>(`/menu-groups/${id}`);
  }

  createMenuGroup(data: { name: string; description?: string }) {
    return this.request<{ group: any }>("/menu-groups", {
      method: "POST",
      body: JSON.stringify(data),
    });
  }

  updateMenuGroup(id: string, data: { name?: string; description?: string }) {
    return this.request<{ group: any }>(`/menu-groups/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    });
  }

  deleteMenuGroup(id: string) {
    return this.request<{ success: boolean }>(`/menu-groups/${id}`, {
      method: "DELETE",
    });
  }

  addGroupMenuItem(groupId: string, formData: FormData) {
    return this.request<{ item: any }>(`/menu-groups/${groupId}/items`, {
      method: "POST",
      body: formData,
    });
  }

  updateGroupMenuItem(id: string, formData: FormData) {
    return this.request<{ item: any }>(`/menu-groups/items/${id}`, {
      method: "PUT",
      body: formData,
    });
  }

  deleteGroupMenuItem(id: string) {
    return this.request<{ success: boolean }>(`/menu-groups/items/${id}`, {
      method: "DELETE",
    });
  }

  requestMenuItem(groupId: string, data: { name: string; description?: string; price?: number; category?: string }) {
    return this.request<{ request: any }>(`/menu-groups/${groupId}/requests`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  }

  handleMenuItemRequest(requestId: string, status: "APPROVED" | "REJECTED") {
    return this.request<{ request: any }>(`/menu-groups/requests/${requestId}`, {
      method: "PUT",
      body: JSON.stringify({ status }),
    });
  }

  // Orders
  placeOrder(
    sessionId: string,
    data: { items: { menuItemId: string; quantity: number; notes?: string }[]; notes?: string }
  ) {
    return this.request<{ order: any }>(`/sessions/${sessionId}/orders`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  }

  getOrders(sessionId: string) {
    return this.request<{ orders: any[] }>(`/sessions/${sessionId}/orders`);
  }

  getOrderSummary(sessionId: string) {
    return this.request<{ summary: any }>(`/sessions/${sessionId}/summary`);
  }

  // Settings
  getSettings() {
    return this.request<{ settings: any }>("/settings");
  }

  updateInstapayQr(formData: FormData) {
    return this.request<{ settings: any }>("/settings/instapay", {
      method: "PUT",
      body: formData,
    });
  }

  // Payments
  submitPayment(orderId: string, formData: FormData) {
    return this.request<{ order: any }>(`/orders/${orderId}/pay`, {
      method: "POST",
      body: formData,
    });
  }

  confirmPayment(orderId: string, data: { status: string; paidAmount?: number; paymentMethod?: string }) {
    return this.request<{ order: any }>(`/orders/${orderId}/payment`, {
      method: "PUT",
      body: JSON.stringify(data),
    });
  }

  // Restaurant Menus
  getRestaurantMenus() {
    return this.request<{ menus: any[] }>("/restaurant-menus");
  }

  uploadRestaurantMenu(formData: FormData) {
    return this.request<{ menu: any }>("/restaurant-menus", {
      method: "POST",
      body: formData,
    });
  }

  deleteRestaurantMenu(id: string) {
    return this.request<{ success: boolean }>(`/restaurant-menus/${id}`, {
      method: "DELETE",
    });
  }

  // Notifications
  getNotifications() {
    return this.request<{ notifications: any[]; unreadCount: number }>("/notifications");
  }

  markNotificationRead(id: string) {
    return this.request<{ notification: any }>(`/notifications/${id}/read`, {
      method: "PUT",
    });
  }

  markAllNotificationsRead() {
    return this.request<{ success: boolean }>("/notifications/read-all", {
      method: "PUT",
    });
  }
}

export const api = new ApiClient();
export const getImageUrl = (path: string | null) => {
  if (!path) return null;
  const base = process.env.NEXT_PUBLIC_UPLOADS_URL || "";
  return `${base}${path}`;
};
