import { promises as fs } from "node:fs";
import path from "node:path";

export type Variant = {
  id: string;
  name_en: string;
  name_ru: string;
  price: number;
  sort_order: number;
};

export type MenuItem = {
  id: string;
  category: string;
  name_en: string;
  name_ru: string;
  base_price: number;
  has_variants: boolean;
  is_active: boolean;
  sort_order: number;
  variants: Variant[];
};

export type OrderLine = {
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

export type Order = {
  id: string;
  order_number: number;
  table_number: number;
  status: "open" | "completed";
  cashier: string | null;
  items: OrderLine[];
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

type Store = {
  menu: MenuItem[];
  orders: Order[];
  nextOrderNumber: number;
};

export type OrdersDb = Pick<Store, "orders" | "nextOrderNumber">;

const DATA_DIR = path.resolve(process.cwd(), "local-server", "data");
const MENU_FILE = path.join(DATA_DIR, "menu.json");
const ORDERS_FILE = path.join(DATA_DIR, "orders.json");
const RESERVATIONS_FILE = path.join(DATA_DIR, "reservations.json");

const locks = new Map<string, Promise<void>>();

async function withLock<T>(file: string, fn: () => Promise<T>) {
  const previous = locks.get(file) ?? Promise.resolve();
  let release!: () => void;
  const next = new Promise<void>((resolve) => {
    release = resolve;
  });
  locks.set(file, previous.then(() => next));
  await previous;
  try {
    return await fn();
  } finally {
    release();
    if (locks.get(file) === next) {
      locks.delete(file);
    }
  }
}

async function readJson<T>(file: string, fallback: T): Promise<T> {
  try {
    const text = await fs.readFile(file, "utf8");
    return JSON.parse(text) as T;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return fallback;
    }
    throw error;
  }
}

async function writeJson(file: string, data: unknown) {
  const tempFile = `${file}.tmp`;
  await fs.writeFile(tempFile, JSON.stringify(data, null, 2));
  await fs.rename(tempFile, file);
}

const ensureFilesPromise = (async () => {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const menu = await readJson<MenuItem[] | null>(MENU_FILE, null);
  if (!menu) {
    await writeJson(MENU_FILE, []);
  }
  const orders = await readJson<OrdersDb | null>(ORDERS_FILE, null);
  if (!orders) {
    await writeJson(ORDERS_FILE, { orders: [], nextOrderNumber: 1 });
  }
  const reservations = await readJson<ReservationsDb | null>(RESERVATIONS_FILE, null);
  if (!reservations) {
    await writeJson(RESERVATIONS_FILE, { reservations: [] });
  }
})();

async function ensureFiles() {
  await ensureFilesPromise;
}

export async function readMenu() {
  await ensureFiles();
  return readJson<MenuItem[]>(MENU_FILE, []);
}

export async function mutateMenu<T>(mutate: (menu: MenuItem[]) => Promise<T> | T) {
  await ensureFiles();
  return withLock(MENU_FILE, async () => {
    const menu = await readJson<MenuItem[]>(MENU_FILE, []);
    const result = await mutate(menu);
    await writeJson(MENU_FILE, menu);
    return result;
  });
}

export async function readOrdersDb() {
  await ensureFiles();
  return readJson<OrdersDb>(ORDERS_FILE, { orders: [], nextOrderNumber: 1 });
}

export async function mutateOrders<T>(mutate: (db: OrdersDb) => Promise<T> | T) {
  await ensureFiles();
  return withLock(ORDERS_FILE, async () => {
    const db = await readJson<OrdersDb>(ORDERS_FILE, { orders: [], nextOrderNumber: 1 });
    const result = await mutate(db);
    await writeJson(ORDERS_FILE, db);
    return result;
  });
}

export const uid = () =>
  (globalThis.crypto?.randomUUID?.() as string | undefined) ??
  Math.random().toString(36).slice(2) + Date.now().toString(36);

export function recalc(o: Order) {
  o.subtotal = o.items.reduce((s, l) => s + Number(l.unit_price) * l.quantity, 0);
  o.total = o.subtotal;
}

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

export const err = (msg: string, status = 400) => json({ error: msg }, status);

// ============ Reservations ============

export type ReservationStatus = "pending" | "confirmed" | "seated" | "cancelled" | "completed";

export type Reservation = {
  id: string;
  customer_name: string;
  customer_phone: string;
  customer_email?: string | null;
  party_size: number;
  table_number?: number | null;
  reserved_at: string; // ISO datetime for the booking
  status: ReservationStatus;
  notes?: string | null;
  created_at: string;
  updated_at: string;
};

export type ReservationsDb = { reservations: Reservation[] };

export async function readReservationsDb() {
  await ensureFiles();
  return readJson<ReservationsDb>(RESERVATIONS_FILE, { reservations: [] });
}

export async function mutateReservations<T>(
  mutate: (db: ReservationsDb) => Promise<T> | T,
) {
  await ensureFiles();
  return withLock(RESERVATIONS_FILE, async () => {
    const db = await readJson<ReservationsDb>(RESERVATIONS_FILE, { reservations: [] });
    const result = await mutate(db);
    await writeJson(RESERVATIONS_FILE, db);
    return result;
  });
}