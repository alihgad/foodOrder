import type {
  AppSettings,
  FoodSession,
  MenuGroup,
  MenuItem,
  MenuItemRequest,
  Notification,
  Order,
  Poll,
  RestaurantMenu,
  RestaurantContact,
  SessionSummary,
  User,
} from "./types";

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
    return this.request<{ user: User; token: string }>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
  }

  getMe() {
    return this.request<{ user: User }>("/auth/me");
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
    return this.request<{ users: User[] }>("/users");
  }

  updateProfile(formData: FormData) {
    return this.request<{ user: User }>("/users/profile", {
      method: "PUT",
      body: formData,
    });
  }

  deleteProfilePhoto() {
    return this.request<{ success: boolean }>("/users/profile/photo", {
      method: "DELETE",
    });
  }

  banUser(id: string) {
    return this.request<{ user: User }>(`/users/${id}/ban`, { method: "PUT" });
  }

  unbanUser(id: string) {
    return this.request<{ user: User }>(`/users/${id}/unban`, { method: "PUT" });
  }

  updateUserRole(id: string, role: User["role"]) {
    return this.request<{ user: User }>(`/users/${id}/role`, {
      method: "PUT",
      body: JSON.stringify({ role }),
    });
  }

  deleteUser(id: string) {
    return this.request<{ success: boolean }>(`/users/${id}`, { method: "DELETE" });
  }

  // Sessions
  createSession(data: { title: string; description?: string; menuGroupId?: string }) {
    return this.request<{ session: FoodSession }>("/sessions", {
      method: "POST",
      body: JSON.stringify(data),
    });
  }

  getSessions() {
    return this.request<{ sessions: FoodSession[] }>("/sessions");
  }

  getSession(id: string) {
    return this.request<{ session: FoodSession }>(`/sessions/${id}`);
  }

  updateSession(id: string, data: Record<string, unknown>) {
    return this.request<{ session: FoodSession }>(`/sessions/${id}`, {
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

  broadcastNotification(message?: string, title?: string) {
    return this.request<{ success: boolean; notified: number }>(
      "/notifications/broadcast",
      { method: "POST", body: JSON.stringify({ message, title }) }
    );
  }

  // Polls
  getPolls() {
    return this.request<{ polls: Poll[] }>("/polls");
  }

  createPoll(data: { question: string; options: string[] }) {
    return this.request<{ poll: Poll }>("/polls", {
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
    return this.request<{ vote: { id: string; pollId: string; optionId: string; userId: string } }>(`/polls/${pollId}/vote`, {
      method: "POST",
      body: JSON.stringify({ optionId }),
    });
  }

  closePoll(pollId: string) {
    return this.request<{ poll: Poll }>(`/polls/${pollId}/close`, {
      method: "PUT",
    });
  }

  // Menu Groups
  getMenuGroups() {
    return this.request<{ groups: MenuGroup[] }>("/menu-groups");
  }

  getMenuGroup(id: string) {
    return this.request<{ group: MenuGroup }>(`/menu-groups/${id}`);
  }

  createMenuGroup(data: { name: string; description?: string }) {
    return this.request<{ group: MenuGroup }>("/menu-groups", {
      method: "POST",
      body: JSON.stringify(data),
    });
  }

  updateMenuGroup(id: string, data: { name?: string; description?: string }) {
    return this.request<{ group: MenuGroup }>(`/menu-groups/${id}`, {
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
    return this.request<{ item: MenuItem }>(`/menu-groups/${groupId}/items`, {
      method: "POST",
      body: formData,
    });
  }

  updateGroupMenuItem(id: string, formData: FormData) {
    return this.request<{ item: MenuItem }>(`/menu-groups/items/${id}`, {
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
    return this.request<{ request: MenuItemRequest }>(`/menu-groups/${groupId}/requests`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  }

  handleMenuItemRequest(requestId: string, status: "APPROVED" | "REJECTED") {
    return this.request<{ request: MenuItemRequest }>(`/menu-groups/requests/${requestId}`, {
      method: "PUT",
      body: JSON.stringify({ status }),
    });
  }

  // Orders
  placeOrder(
    sessionId: string,
    data: { items: { menuItemId: string; quantity: number; notes?: string }[]; notes?: string }
  ) {
    return this.request<{ order: Order }>(`/sessions/${sessionId}/orders`, {
      method: "POST",
      body: JSON.stringify(data),
    });
  }

  getOrders(sessionId: string) {
    return this.request<{ orders: Order[] }>(`/sessions/${sessionId}/orders`);
  }

  getOrderSummary(sessionId: string) {
    return this.request<{ summary: SessionSummary }>(`/sessions/${sessionId}/summary`);
  }

  deleteOrder(orderId: string) {
    return this.request<{ success: boolean }>(`/orders/${orderId}`, {
      method: "DELETE",
    });
  }

  // Settings
  getSettings() {
    return this.request<{ settings: AppSettings }>("/settings");
  }

  updateInstapayQr(formData: FormData) {
    return this.request<{ settings: AppSettings }>("/settings/instapay", {
      method: "PUT",
      body: formData,
    });
  }

  // Payments
  submitPayment(orderId: string, formData: FormData) {
    return this.request<{ order: Order }>(`/orders/${orderId}/pay`, {
      method: "POST",
      body: formData,
    });
  }

  confirmPayment(orderId: string, data: { status: string; paidAmount?: number; paymentMethod?: string }) {
    return this.request<{ order: Order }>(`/orders/${orderId}/payment`, {
      method: "PUT",
      body: JSON.stringify(data),
    });
  }

  // Restaurant Menus
  getRestaurantMenus() {
    return this.request<{ menus: RestaurantMenu[] }>("/restaurant-menus");
  }

  uploadRestaurantMenu(formData: FormData) {
    return this.request<{ menu: RestaurantMenu }>("/restaurant-menus", {
      method: "POST",
      body: formData,
    });
  }

  deleteRestaurantMenu(id: string) {
    return this.request<{ success: boolean }>(`/restaurant-menus/${id}`, {
      method: "DELETE",
    });
  }

  // Restaurant Contacts
  getRestaurantContacts() {
    return this.request<{ contacts: RestaurantContact[] }>("/restaurant-contacts");
  }

  createRestaurantContact(data: {
    restaurantName: string;
    phone: string;
    address?: string;
    notes?: string;
  }) {
    return this.request<{ contact: RestaurantContact }>("/restaurant-contacts", {
      method: "POST",
      body: JSON.stringify(data),
    });
  }

  updateRestaurantContact(
    id: string,
    data: { restaurantName: string; phone: string; address?: string; notes?: string }
  ) {
    return this.request<{ contact: RestaurantContact }>(`/restaurant-contacts/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    });
  }

  deleteRestaurantContact(id: string) {
    return this.request<{ success: boolean }>(`/restaurant-contacts/${id}`, {
      method: "DELETE",
    });
  }

  // Notifications
  getNotifications() {
    return this.request<{ notifications: Notification[]; unreadCount: number }>("/notifications");
  }

  markNotificationRead(id: string) {
    return this.request<{ notification: Notification }>(`/notifications/${id}/read`, {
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
  
  const cleanBase = base.endsWith("/") ? base.slice(0, -1) : base;
  let cleanPath = path.startsWith("/") ? path.slice(1) : path;
  
  if (cleanBase.endsWith("uploads") && cleanPath.startsWith("uploads/")) {
    cleanPath = cleanPath.replace(/^uploads\//, "");
  }
  
  return cleanBase ? `${cleanBase}/${cleanPath}` : `/${cleanPath}`;
};
