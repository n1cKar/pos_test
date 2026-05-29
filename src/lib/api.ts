// Tiny client for the local Node server in /local-server.
// Base path defaults to /api (same origin when served by the local server).
const API = (import.meta.env.VITE_API_BASE as string | undefined) ?? "/api";

async function req<T>(method: string, url: string, body?: unknown): Promise<T> {
  const res = await fetch(API + url, {
    method,
    headers: body ? { "Content-Type": "application/json" } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) {
    const txt = await res.text().catch(() => "");
    let msg = txt;
    try {
      msg = JSON.parse(txt).error || txt;
    } catch {}
    throw new Error(msg || `HTTP ${res.status}`);
  }
  return res.json();
}

export type ApiVariant = {
  id?: string;
  name_en: string;
  name_ru: string;
  price: number;
  sort_order: number;
};

export type ApiMenuItem = {
  id: string;
  category: string;
  name_en: string;
  name_ru: string;
  base_price: number;
  has_variants: boolean;
  is_active: boolean;
  sort_order: number;
  variants: ApiVariant[];
};

export type ApiOrderLine = {
  id: string;
  menu_item_id: string | null;
  item_name_en: string;
  item_name_ru: string;
  variant_id: string | null;
  variant_name_en: string | null;
  variant_name_ru: string | null;
  unit_price: number;
  quantity: number;
  kot_status: "new" | "sent";
  added_at: string;
};

export type ApiOrder = {
  id: string;
  order_number: number;
  table_number: number;
  status: "open" | "completed";
  cashier: string | null;
  items: ApiOrderLine[];
  subtotal: number;
  total: number;
  created_at: string;
  updated_at: string;
  finalized_at: string | null;
  is_takeaway?: boolean;
  customer_name?: string | null;
  customer_phone?: string | null;
  payment_method?: "cash" | "card" | null;
};

export const api = {
  // menu
  getMenu: () => req<ApiMenuItem[]>("GET", "/menu"),
  saveMenuItem: (item: Partial<ApiMenuItem>) => req<ApiMenuItem>("POST", "/menu/items", item),
  deleteMenuItem: (id: string) => req<{ ok: true }>("DELETE", `/menu/items/${id}`),

  // orders
  listOrders: (status?: "open" | "completed") =>
    req<ApiOrder[]>("GET", `/orders${status ? `?status=${status}` : ""}`),
  getOrder: (id: string) => req<ApiOrder>("GET", `/orders/${id}`),
  createOrder: (cashier: string) => req<ApiOrder>("POST", "/orders", { cashier }),
  openTable: (table_number: number, cashier: string) =>
    req<ApiOrder>("POST", "/orders", { table_number, cashier }),
  openTakeaway: (cashier: string, customer_name: string, customer_phone: string) =>
    req<ApiOrder>("POST", "/orders", {
      cashier,
      is_takeaway: true,
      customer_name,
      customer_phone,
    }),
  addItems: (id: string, items: Array<Partial<ApiOrderLine> & { quantity: number; unit_price: number }>) =>
    req<ApiOrder>("POST", `/orders/${id}/items`, { items }),
  updateItem: (id: string, lineId: string, patch: { quantity?: number }) =>
    req<ApiOrder>("PATCH", `/orders/${id}/items/${lineId}`, patch),
  removeItem: (id: string, lineId: string) =>
    req<ApiOrder>("DELETE", `/orders/${id}/items/${lineId}`),
  sendKot: (id: string) =>
    req<{ order: ApiOrder; kot_lines: ApiOrderLine[] }>("POST", `/orders/${id}/kot`),
  finalize: (id: string, cashier?: string, payment_method?: "cash" | "card") =>
    req<ApiOrder>("POST", `/orders/${id}/finalize`, { cashier, payment_method }),
  cancel: (id: string) => req<{ ok: true }>("DELETE", `/orders/${id}`),
};

export type ReservationStatus =
  | "pending"
  | "confirmed"
  | "seated"
  | "cancelled"
  | "completed";

export type ApiReservation = {
  id: string;
  customer_name: string;
  customer_phone: string;
  customer_email?: string | null;
  party_size: number;
  table_number?: number | null;
  reserved_at: string;
  status: ReservationStatus;
  notes?: string | null;
  created_at: string;
  updated_at: string;
};

export const reservationsApi = {
  list: (status?: ReservationStatus) =>
    req<ApiReservation[]>(
      "GET",
      `/reservations${status ? `?status=${status}` : ""}`,
    ),
  get: (id: string) => req<ApiReservation>("GET", `/reservations/${id}`),
  create: (data: Omit<Partial<ApiReservation>, "id" | "created_at" | "updated_at">) =>
    req<ApiReservation>("POST", "/reservations", data),
  update: (id: string, patch: Partial<ApiReservation>) =>
    req<ApiReservation>("PATCH", `/reservations/${id}`, patch),
  remove: (id: string) => req<{ ok: true }>("DELETE", `/reservations/${id}`),
};