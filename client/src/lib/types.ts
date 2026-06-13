export interface User {
  id: string;
  email: string;
  name: string;
  age: number | null;
  gender: string | null;
  company: string | null;
  photo: string | null;
  role: "ADMIN" | "USER";
  banned: boolean;
  createdAt: string;
}

export interface AppSettings {
  id: string;
  instapayQr: string | null;
  updatedAt: string;
}

export interface Notification {
  id: string;
  type: string;
  title: string;
  message: string;
  sessionId: string | null;
  read: boolean;
  createdAt: string;
}

export interface MenuItem {
  id: string;
  groupId: string | null;
  name: string;
  description: string | null;
  price: number | null;
  category: string | null;
  image: string | null;
}

export interface MenuItemRequest {
  id: string;
  groupId: string;
  userId: string;
  name: string;
  description: string | null;
  price: number | null;
  category: string | null;
  status: "PENDING" | "APPROVED" | "REJECTED";
  createdAt: string;
  user?: Pick<User, "id" | "name" | "photo">;
}

export interface MenuGroup {
  id: string;
  name: string;
  description: string | null;
  createdById: string;
  createdAt: string;
  updatedAt?: string;
  items: MenuItem[];
  requests: MenuItemRequest[];
  _count?: { items: number; sessions: number };
  createdBy?: Pick<User, "id" | "name">;
}

export interface PollVote {
  userId: string;
  optionId: string;
}

export interface PollOption {
  id: string;
  pollId: string;
  name: string;
  image: string | null;
  _count: { votes: number };
}

export interface Poll {
  id: string;
  sessionId: string | null;
  question: string;
  status: "OPEN" | "CLOSED";
  createdAt: string;
  options: PollOption[];
  votes: PollVote[];
}

export interface OrderItem {
  id: string;
  orderId: string;
  menuItemId: string;
  quantity: number;
  notes: string | null;
  menuItem: MenuItem;
}

export interface Order {
  id: string;
  sessionId: string;
  userId: string;
  notes: string | null;
  paymentStatus: "UNPAID" | "PENDING" | "PAID";
  paymentMethod: "INSTAPAY" | "CASH" | null;
  paidAmount: number | null;
  paymentScreenshot: string | null;
  createdAt: string;
  updatedAt?: string;
  user?: Pick<User, "id" | "name" | "photo">;
  items: OrderItem[];
}

export interface SessionSummaryItem {
  name: string;
  count: number;
  price: number;
}

export interface SessionSummary {
  totalUsers: number;
  orderedUsers: number;
  pendingUsers: number;
  totalCost: number;
  itemBreakdown: SessionSummaryItem[];
  orders: Order[];
}

export interface FoodSession {
  id: string;
  title: string;
  description: string | null;
  status: "ACTIVE" | "ORDERING" | "CLOSED";
  deliveryFee: number | null;
  createdById: string;
  menuGroupId: string | null;
  createdAt: string;
  updatedAt?: string;
  createdBy: Pick<User, "id" | "name">;
  menuGroup?: MenuGroup | null;
  polls?: Poll[];
  orders: Order[];
  _count?: { orders: number; polls?: number };
}

export interface RestaurantMenu {
  id: string;
  name: string;
  image: string;
  uploadedById?: string;
  uploadedBy?: Pick<User, "id" | "name" | "photo">;
  createdAt: string;
}

export interface RestaurantContact {
  id: string;
  restaurantName: string;
  phone: string;
  address: string | null;
  notes: string | null;
  createdById: string;
  createdBy: Pick<User, "id" | "name" | "photo">;
  createdAt: string;
  updatedAt: string;
}
