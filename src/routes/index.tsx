import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth";
import { useI18n, formatBYN } from "@/lib/i18n";
import { api, type ApiMenuItem, type ApiOrder, type ApiOrderLine } from "@/lib/api";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Minus, Plus, Trash2, Receipt, ChefHat, Loader2, X, CheckCircle2, Clock, Utensils, ShoppingBag, CreditCard, Banknote } from "lucide-react";
import { toast } from "sonner";
import { ReceiptView, type ReceiptLine } from "@/components/ReceiptView";

export const Route = createFileRoute("/")({
  component: POSPage,
});

const CATS = ["thai", "srilankan", "chinese", "western", "belarusian", "desserts", "drinks"] as const;
const TABLE_COUNT = 7;

function POSPage() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const { t, lang } = useI18n();
  const [items, setItems] = useState<ApiMenuItem[]>([]);
  const [cat, setCat] = useState<(typeof CATS)[number]>("thai");
  const [search, setSearch] = useState("");
  const [variantFor, setVariantFor] = useState<ApiMenuItem | null>(null);
  const [order, setOrder] = useState<ApiOrder | null>(null);
  const [openOrders, setOpenOrders] = useState<ApiOrder[]>([]);
  const [tableNumber, setTableNumber] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [printJob, setPrintJob] = useState<
    | null
    | {
      mode: "bill" | "kot";
      orderNumber: number;
      tableNumber?: number;
      lines: ReceiptLine[];
      subtotal: number;
      cashier: string;
      createdAt: string;
      isTakeaway?: boolean;
      customerName?: string | null;
      customerPhone?: string | null;
      paymentMethod?: "cash" | "card" | null;
      discountAmount?: number;
      discountLabel?: string | null;
      total?: number;
    }
  >(null);
  const [takeawayOpen, setTakeawayOpen] = useState(false);
  const [takeawayName, setTakeawayName] = useState("");
  const [takeawayPhone, setTakeawayPhone] = useState("");
  const [payOpen, setPayOpen] = useState(false);
  const [discountType, setDiscountType] = useState<"none" | "percent" | "amount">("none");
  const [discountValue, setDiscountValue] = useState<string>("");

  // Reset discount when switching orders
  useEffect(() => {
    setDiscountType("none");
    setDiscountValue("");
  }, [order?.id]);

  const subtotalNum = order ? Number(order.subtotal) : 0;
  const rawDiscount =
    discountType === "percent"
      ? (subtotalNum * (parseFloat(discountValue) || 0)) / 100
      : discountType === "amount"
        ? parseFloat(discountValue) || 0
        : 0;
  const discountAmount = Math.max(0, Math.min(rawDiscount, subtotalNum));
  const totalAfterDiscount = Math.max(0, subtotalNum - discountAmount);
  const discountLabel =
    discountType === "percent" && discountValue
      ? `${parseFloat(discountValue) || 0}%`
      : discountType === "amount" && discountValue
        ? formatBYN(discountAmount)
        : null;


  useEffect(() => {
    if (!loading && !user) navigate({ to: "/login" });
  }, [loading, user, navigate]);

  useEffect(() => {
    api.getMenu()
      .then((m) => setItems(m.filter((i) => i.is_active).sort((a, b) => a.sort_order - b.sort_order)))
      .catch((e) => toast.error(e.message));
    refreshOpenOrders();
  }, []);

  const refreshOpenOrders = async () => {
    try {
      setOpenOrders(await api.listOrders("open"));
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  // Map of table_number -> open order
  const tableOrders = new Map<number, ApiOrder>();
  openOrders.forEach((o) => {
    if (o.table_number) tableOrders.set(o.table_number, o);
  });

  const selectTable = async (n: number) => {
    if (order && order.id !== tableOrders.get(n)?.id && order.items.some((l) => l.kot_status === "new")) {
      if (!confirm("Current table has unsent items. Switch anyway?")) return;
    }
    setTableNumber(n);
    const existing = tableOrders.get(n);
    if (existing) {
      try {
        setOrder(await api.getOrder(existing.id));
      } catch (e) {
        toast.error((e as Error).message);
      }
    } else {
      setOrder(null);
    }
  };

  const takeawayOrders = openOrders.filter((o) => o.is_takeaway);

  const selectTakeaway = async (o: ApiOrder) => {
    if (order && order.id !== o.id && order.items.some((l) => l.kot_status === "new")) {
      if (!confirm("Current order has unsent items. Switch anyway?")) return;
    }
    setTableNumber(null);
    try {
      setOrder(await api.getOrder(o.id));
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  const startNewTakeaway = async () => {
    if (!takeawayName.trim() && !takeawayPhone.trim()) {
      toast.error("Enter customer name or phone");
      return;
    }
    try {
      const o = await api.openTakeaway(user!.username, takeawayName.trim(), takeawayPhone.trim());
      setOrder(o);
      setTableNumber(null);
      setTakeawayOpen(false);
      setTakeawayName("");
      setTakeawayPhone("");
      refreshOpenOrders();
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  if (!user) return null;

  const filtered = items
    .filter((i) => i.category === cat)
    .filter((i) =>
      search ? (i.name_en + i.name_ru).toLowerCase().includes(search.toLowerCase()) : true,
    );

  const onItemClick = async (item: ApiMenuItem) => {
    if (item.has_variants && item.variants.length > 0) {
      setVariantFor(item);
      return;
    }
    await addLine({
      menu_item_id: item.id,
      item_name_en: item.name_en,
      item_name_ru: item.name_ru,
      variant_id: null,
      variant_name_en: null,
      variant_name_ru: null,
      unit_price: Number(item.base_price),
      quantity: 1,
    });
    toast.success(`+ ${lang === "en" ? item.name_en : item.name_ru}`);
  };

  const ensureOrder = async (): Promise<ApiOrder> => {
    if (order && order.status === "open") return order;
    if (!tableNumber) throw new Error("Select a table first");
    const o = await api.openTable(tableNumber, user!.username);
    setOrder(o);
    refreshOpenOrders();
    return o;
  };

  const addLine = async (line: Partial<ApiOrderLine> & { quantity: number; unit_price: number }) => {
    setBusy(true);
    try {
      const cur = await ensureOrder();
      const updated = await api.addItems(cur.id, [line]);
      setOrder(updated);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const setQty = async (lineId: string, qty: number) => {
    if (!order) return;
    try {
      const updated =
        qty <= 0 ? await api.removeItem(order.id, lineId) : await api.updateItem(order.id, lineId, { quantity: qty });
      setOrder(updated);
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  const cancelOrder = async () => {
    if (!order) return;
    if (!confirm("Cancel this order? Only allowed if KOT was not sent.")) return;
    try {
      await api.cancel(order.id);
      setOrder(null);
      setTableNumber(null);
      refreshOpenOrders();
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  const sendKot = async () => {
    if (!order) return;
    const newOnes = order.items.filter((l) => l.kot_status === "new");
    if (newOnes.length === 0) {
      toast("Nothing new to send to kitchen");
      return;
    }
    setBusy(true);
    try {
      const { order: updated, kot_lines } = await api.sendKot(order.id);
      setOrder(updated);
      doPrint("kot", updated, kot_lines);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const finalizeOrder = async (paymentMethod: "cash" | "card") => {
    if (!order) return;
    if (order.items.length === 0) {
      toast.error("Add at least one item first");
      return;
    }
    setBusy(true);
    try {
      const updated = await api.finalize(order.id, user!.username, paymentMethod);
      doPrint("bill", updated, updated.items, paymentMethod);
      setOrder(null);
      setTableNumber(null);
      setPayOpen(false);
      refreshOpenOrders();
      toast.success(`Order #${updated.order_number} closed`);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const doPrint = (mode: "bill" | "kot", o: ApiOrder, lines: ApiOrderLine[], paymentMethod?: "cash" | "card") => {
    const subtotalCalc = lines.reduce((s, l) => s + Number(l.unit_price) * l.quantity, 0);
    const billSubtotal = mode === "bill" ? Number(o.subtotal) : subtotalCalc;
    const disc = mode === "bill" ? discountAmount : 0;
    setPrintJob({
      mode,
      orderNumber: o.order_number,
      tableNumber: o.table_number || undefined,
      cashier: o.cashier || user!.username,
      createdAt: o.created_at,
      subtotal: billSubtotal,
      discountAmount: disc,
      discountLabel: mode === "bill" ? discountLabel : null,
      total: mode === "bill" ? Math.max(0, billSubtotal - disc) : billSubtotal,
      isTakeaway: !!o.is_takeaway,
      customerName: o.customer_name ?? null,
      customerPhone: o.customer_phone ?? null,
      paymentMethod: paymentMethod ?? o.payment_method ?? null,
      lines: lines.map((l) => ({
        id: l.id,
        name_en: l.item_name_en,
        name_ru: l.item_name_ru,
        variant_en: l.variant_name_en,
        variant_ru: l.variant_name_ru,
        unit_price: Number(l.unit_price),
        quantity: l.quantity,
      })),
    });
    setTimeout(() => {
      window.print();
      setTimeout(() => setPrintJob(null), 300);
    }, 100);
  };


  const orderHasNew = !!order && order.items.some((l) => l.kot_status === "new");
  const orderHasSent = !!order && order.items.some((l) => l.kot_status === "sent");

  return (
    <AppShell>
      <div className="mx-auto max-w-[1400px] px-4 sm:px-6 py-6 space-y-4">
        {/* Tables strip */}
        <Card className="p-3 bg-card border-border">
          <div className="flex items-center gap-2 mb-2">
            <Utensils className="h-3.5 w-3.5 text-gold" />
            <span className="text-xs uppercase tracking-wider text-muted-foreground">Tables</span>
          </div>
          <div className="grid grid-cols-6 sm:grid-cols-8 lg:grid-cols-12 gap-2">
            {Array.from({ length: TABLE_COUNT }, (_, i) => i + 1).map((n) => {
              const occ = tableOrders.get(n);
              const active = tableNumber === n;
              return (
                <button
                  key={n}
                  onClick={() => selectTable(n)}
                  className={`relative h-16 rounded-lg border text-sm font-bold flex flex-col items-center justify-center transition ${active
                      ? "bg-gold-gradient text-primary-foreground border-transparent shadow-gold"
                      : occ
                        ? "bg-[var(--gold)]/10 text-foreground border-[var(--gold)]/50 hover:border-[var(--gold)]"
                        : "bg-card text-muted-foreground border-border hover:border-[var(--gold)]/40 hover:text-foreground"
                    }`}
                >
                  <span className="font-display text-base leading-none">T{n}</span>
                  {occ ? (
                    <span className="text-[10px] opacity-80 mt-1">{formatBYN(Number(occ.total))}</span>
                  ) : (
                    <span className="text-[9px] opacity-60 uppercase mt-1">free</span>
                  )}
                </button>
              );
            })}
            <button
              onClick={() => setTakeawayOpen(true)}
              className="relative h-16 rounded-lg border-2 border-dashed text-sm font-bold flex flex-col items-center justify-center transition bg-card text-foreground border-[var(--gold)]/60 hover:border-[var(--gold)] hover:bg-[var(--gold)]/10"
            >
              <ShoppingBag className="h-4 w-4 mb-0.5" />
              <span className="text-[10px] uppercase">Takeaway+</span>
            </button>
            {takeawayOrders.map((o) => {
              const active = order?.id === o.id;
              return (
                <button
                  key={o.id}
                  onClick={() => selectTakeaway(o)}
                  className={`relative h-16 rounded-lg border text-sm font-bold flex flex-col items-center justify-center transition px-1 ${active
                      ? "bg-gold-gradient text-primary-foreground border-transparent shadow-gold"
                      : "bg-[var(--gold)]/10 text-foreground border-[var(--gold)]/50 hover:border-[var(--gold)]"
                    }`}
                  title={`${o.customer_name || ""} ${o.customer_phone || ""}`.trim()}
                >
                  <span className="text-[10px] leading-none">TA#{o.order_number}</span>
                  <span className="text-[9px] opacity-80 truncate max-w-full">
                    {o.customer_name || o.customer_phone || "—"}
                  </span>
                  <span className="text-[10px] opacity-80">{formatBYN(Number(o.total))}</span>
                </button>
              );
            })}
          </div>
        </Card>

        <div className="grid grid-cols-1 lg:grid-cols-[1fr_400px] gap-6">
          {/* Menu */}
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row gap-3 sm:items-center justify-between">
              <h1 className="font-display text-3xl text-gold-gradient">{t.menu}</h1>
              <Input
                placeholder="Search…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="sm:max-w-xs bg-card"
              />
            </div>

            <div className="flex gap-2 overflow-x-auto pb-2 -mx-1 px-1">
              {CATS.map((c) => (
                <button
                  key={c}
                  onClick={() => setCat(c)}
                  className={`px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition border ${cat === c
                      ? "bg-gold-gradient text-primary-foreground border-transparent shadow-gold"
                      : "bg-card text-muted-foreground border-border hover:text-foreground hover:border-[var(--gold)]/40"
                    }`}
                >
                  {t.categories[c]}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3">
              {filtered.map((item) => {
                const name = lang === "en" ? item.name_en : item.name_ru;
                const minPrice = item.has_variants && item.variants.length
                  ? Math.min(...item.variants.map((v) => Number(v.price)))
                  : Number(item.base_price);
                return (
                  <button
                    key={item.id}
                    onClick={() => onItemClick(item)}
                    disabled={busy || (!tableNumber && !order?.is_takeaway)}
                    className="group text-left p-4 rounded-xl bg-card border border-border hover:border-[var(--gold)] hover:-translate-y-0.5 transition-all duration-200 hover:shadow-gold disabled:opacity-50"
                  >
                    <div className="font-medium text-sm leading-snug mb-2 line-clamp-2 min-h-[2.5rem]">
                      {name}
                    </div>
                    <div className="flex items-end justify-between">
                      <span className="text-gold-gradient font-bold text-lg">
                        {item.has_variants ? `${minPrice.toFixed(2)}+` : minPrice.toFixed(2)}
                      </span>
                      <span className="text-[10px] uppercase tracking-wider text-muted-foreground">BYN</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Current Order */}
          <Card className="p-5 bg-card border-border h-fit lg:sticky lg:top-20">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="font-display text-2xl text-gold">
                  {order?.is_takeaway
                    ? `Takeaway #${order.order_number}`
                    : tableNumber
                      ? `Table ${tableNumber}`
                      : "Pick a table"}
                </h2>
                {order?.is_takeaway && (order.customer_name || order.customer_phone) && (
                  <div className="text-xs text-muted-foreground mt-0.5">
                    {order.customer_name}{order.customer_name && order.customer_phone ? " · " : ""}{order.customer_phone}
                  </div>
                )}
                {order && (
                  <div className="text-[10px] uppercase tracking-wider text-muted-foreground mt-0.5">
                    Order #{order.order_number} · {orderHasSent ? "Bill in progress" : "Building order"}
                  </div>
                )}
                {tableNumber && !order && (
                  <div className="text-[10px] uppercase tracking-wider text-muted-foreground mt-0.5">
                    Tap a menu item to open this table
                  </div>
                )}
              </div>
              {order && (
                <button
                  onClick={cancelOrder}
                  disabled={orderHasSent}
                  title={orderHasSent ? "KOT already sent" : "Cancel order"}
                  className="text-xs text-muted-foreground hover:text-destructive flex items-center gap-1 disabled:opacity-30 disabled:hover:text-muted-foreground"
                >
                  <X className="h-3 w-3" /> Cancel
                </button>
              )}
            </div>

            {!order && !tableNumber ? (
              <p className="text-sm text-muted-foreground text-center py-8">
                Select a table above or create a takeaway order
              </p>
            ) : !order || order.items.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">
                {order ? "Tap a menu item to add" : "Tap a menu item to start an order"}
              </p>
            ) : (
              <div className="space-y-2 max-h-[50vh] overflow-y-auto pr-1">
                {order.items.map((l) => {
                  const isNew = l.kot_status === "new";
                  return (
                    <div
                      key={l.id}
                      className={`flex gap-2 items-start p-2 rounded-lg ${isNew ? "bg-[var(--gold)]/5 border border-[var(--gold)]/30" : "border border-border"
                        }`}
                    >
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          {isNew ? (
                            <Clock className="h-3 w-3 text-gold flex-shrink-0" />
                          ) : (
                            <CheckCircle2 className="h-3 w-3 text-emerald-500 flex-shrink-0" />
                          )}
                          <div className="text-sm font-medium truncate">
                            {lang === "en" ? l.item_name_en : l.item_name_ru}
                          </div>
                        </div>
                        {l.variant_name_en && (
                          <div className="text-xs text-gold/80 ml-4">
                            {lang === "en" ? l.variant_name_en : l.variant_name_ru}
                          </div>
                        )}
                        <div className="text-xs text-muted-foreground ml-4">{formatBYN(Number(l.unit_price))}</div>
                      </div>
                      <div className="flex items-center gap-1">
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7"
                          disabled={!isNew}
                          onClick={() => setQty(l.id, l.quantity - 1)}
                        >
                          <Minus className="h-3 w-3" />
                        </Button>
                        <span className="w-6 text-center text-sm font-semibold">{l.quantity}</span>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7"
                          disabled={!isNew}
                          onClick={() => setQty(l.id, l.quantity + 1)}
                        >
                          <Plus className="h-3 w-3" />
                        </Button>
                      </div>
                      <div className="text-sm font-bold text-gold w-16 text-right">
                        {(Number(l.unit_price) * l.quantity).toFixed(2)}
                      </div>
                      {isNew && (
                        <button
                          onClick={() => setQty(l.id, 0)}
                          className="text-muted-foreground hover:text-destructive p-1"
                          title="Remove"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {order && order.items.length > 0 && (
              <>
                <div className="border-t border-border my-4" />
                <div className="space-y-2 mb-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="uppercase tracking-wider text-muted-foreground">Subtotal</span>
                    <span className="font-semibold">{formatBYN(subtotalNum)}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] uppercase tracking-wider text-muted-foreground mr-auto">Discount</span>
                    {(["none", "percent", "amount"] as const).map((dt) => (
                      <button
                        key={dt}
                        onClick={() => { setDiscountType(dt); if (dt === "none") setDiscountValue(""); }}
                        className={`px-2 py-1 rounded text-[10px] uppercase tracking-wider border transition ${discountType === dt
                            ? "bg-gold-gradient text-primary-foreground border-transparent"
                            : "bg-card text-muted-foreground border-border hover:text-foreground"
                          }`}
                      >
                        {dt === "none" ? "Off" : dt === "percent" ? "%" : "BYN"}
                      </button>
                    ))}
                  </div>
                  {discountType !== "none" && (
                    <Input
                      type="number"
                      min="0"
                      step={discountType === "percent" ? "1" : "0.01"}
                      placeholder={discountType === "percent" ? "e.g. 10" : "e.g. 5.00"}
                      value={discountValue}
                      onChange={(e) => setDiscountValue(e.target.value)}
                      className="h-8 bg-card"
                    />
                  )}
                  {discountAmount > 0 && (
                    <div className="flex items-center justify-between text-xs text-emerald-500">
                      <span>− Discount{discountLabel ? ` (${discountLabel})` : ""}</span>
                      <span className="font-semibold">−{formatBYN(discountAmount)}</span>
                    </div>
                  )}
                </div>
                <div className="flex items-center justify-between mb-4">
                  <span className="text-sm uppercase tracking-wider text-muted-foreground">{t.total}</span>
                  <span className="font-display text-3xl text-gold-gradient font-bold">
                    {formatBYN(totalAfterDiscount)}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <Button
                    onClick={sendKot}
                    disabled={busy || !orderHasNew}
                    variant="outline"
                    className="h-11 gap-2 border-[var(--gold)]/40 hover:border-[var(--gold)]"
                  >
                    {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ChefHat className="h-4 w-4" />}
                    Send KOT
                  </Button>
                  <Button
                    onClick={() => setPayOpen(true)}
                    disabled={busy}
                    className="h-11 gap-2 bg-gold-gradient text-primary-foreground hover:opacity-90 shadow-gold font-semibold"
                  >
                    {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Receipt className="h-4 w-4" />}
                    Final Bill
                  </Button>
                </div>
                {orderHasNew && (
                  <p className="text-[10px] text-muted-foreground mt-2 text-center">
                    Send KOT first so the kitchen knows about new items
                  </p>
                )}
              </>
            )}
          </Card>
        </div>
      </div>

      {/* Variant picker */}
      <Dialog open={!!variantFor} onOpenChange={(o) => !o && setVariantFor(null)}>
        <DialogContent className="bg-card border-border">
          <DialogHeader>
            <DialogTitle className="font-display text-gold">
              {variantFor && (lang === "en" ? variantFor.name_en : variantFor.name_ru)}
            </DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">{t.selectVariant}</p>
          <div className="grid gap-2 mt-2">
            {variantFor?.variants
              .slice()
              .sort((a, b) => a.sort_order - b.sort_order)
              .map((v) => (
                <button
                  key={v.id}
                  onClick={async () => {
                    const item = variantFor;
                    setVariantFor(null);
                    await addLine({
                      menu_item_id: item.id,
                      item_name_en: item.name_en,
                      item_name_ru: item.name_ru,
                      variant_id: v.id,
                      variant_name_en: v.name_en,
                      variant_name_ru: v.name_ru,
                      unit_price: Number(v.price),
                      quantity: 1,
                    });
                    toast.success(`+ ${lang === "en" ? v.name_en : v.name_ru}`);
                  }}
                  className="flex items-center justify-between p-3 rounded-lg border border-border hover:border-[var(--gold)] hover:bg-secondary transition"
                >
                  <span className="font-medium">{lang === "en" ? v.name_en : v.name_ru}</span>
                  <span className="text-gold font-bold">{formatBYN(Number(v.price))}</span>
                </button>
              ))}
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setVariantFor(null)}>
              {t.cancel}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {printJob && <ReceiptView mode={printJob.mode} receipt={printJob} />}

      {/* Takeaway customer dialog */}
      <Dialog open={takeawayOpen} onOpenChange={setTakeawayOpen}>
        <DialogContent className="bg-card border-border">
          <DialogHeader>
            <DialogTitle className="font-display text-gold">New Takeaway Order</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <label className="text-xs uppercase tracking-wider text-muted-foreground">Customer name</label>
              <Input value={takeawayName} onChange={(e) => setTakeawayName(e.target.value)} placeholder="e.g. John" />
            </div>
            <div>
              <label className="text-xs uppercase tracking-wider text-muted-foreground">Contact number</label>
              <Input value={takeawayPhone} onChange={(e) => setTakeawayPhone(e.target.value)} placeholder="+375…" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setTakeawayOpen(false)}>{t.cancel}</Button>
            <Button onClick={startNewTakeaway} className="bg-gold-gradient text-primary-foreground">Create</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Payment method dialog */}
      <Dialog open={payOpen} onOpenChange={setPayOpen}>
        <DialogContent className="bg-card border-border">
          <DialogHeader>
            <DialogTitle className="font-display text-gold">Select Payment Method</DialogTitle>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-3 mt-2">
            <button
              disabled={busy}
              onClick={() => finalizeOrder("cash")}
              className="flex flex-col items-center justify-center gap-2 p-6 rounded-xl border-2 border-[var(--gold)]/40 hover:border-[var(--gold)] hover:bg-[var(--gold)]/10 transition disabled:opacity-50"
            >
              <Banknote className="h-8 w-8 text-gold" />
              <span className="font-bold">CASH</span>
            </button>
            <button
              disabled={busy}
              onClick={() => finalizeOrder("card")}
              className="flex flex-col items-center justify-center gap-2 p-6 rounded-xl border-2 border-[var(--gold)]/40 hover:border-[var(--gold)] hover:bg-[var(--gold)]/10 transition disabled:opacity-50"
            >
              <CreditCard className="h-8 w-8 text-gold" />
              <span className="font-bold">CARD</span>
            </button>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setPayOpen(false)}>{t.cancel}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
