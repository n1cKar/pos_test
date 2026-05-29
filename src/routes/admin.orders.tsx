import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useI18n, formatBYN } from "@/lib/i18n";
import { Card } from "@/components/ui/card";
import { toast } from "sonner";

export const Route = createFileRoute("/admin/orders")({
  component: OrdersPage,
});

type Order = {
  id: string;
  order_number: number;
  total: number;
  subtotal: number;
  cashier: string | null;
  created_at: string;
  status: string;
  items: Array<{
    id: string;
    item_name_en: string;
    item_name_ru: string;
    variant_name_en: string | null;
    variant_name_ru: string | null;
    quantity: number;
    unit_price: number;
  }>;
};

function OrdersPage() {
  const { t, lang } = useI18n();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const data = await api.listOrders();
        setOrders(data as unknown as Order[]);
      } catch (e) {
        toast.error((e as Error).message);
      }
      setLoading(false);
    })();
  }, []);

  if (loading) return <div className="text-muted-foreground">Loading…</div>;
  if (orders.length === 0) return <div className="text-muted-foreground">{t.noOrders}</div>;

  return (
    <div className="space-y-3">
      {orders.map((o) => (
        <Card key={o.id} className="p-4 border-border/60">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-3">
              <span className="font-display text-gold">#{o.order_number}</span>
              <span className="text-xs text-muted-foreground">
                {new Date(o.created_at).toLocaleString()}
              </span>
              {o.cashier && <span className="text-xs text-muted-foreground">• {o.cashier}</span>}
              <span
                className={`text-[10px] uppercase px-1.5 py-0.5 rounded ${
                  o.status === "open"
                    ? "bg-amber-500/20 text-amber-400"
                    : "bg-emerald-500/20 text-emerald-400"
                }`}
              >
                {o.status}
              </span>
            </div>
            <span className="font-display text-lg text-gold-gradient">{formatBYN(Number(o.total))}</span>
          </div>
          <div className="space-y-1 text-sm">
            {o.items?.map((it) => {
              const name = lang === "ru" ? it.item_name_ru : it.item_name_en;
              const variant = lang === "ru" ? it.variant_name_ru : it.variant_name_en;
              return (
                <div key={it.id} className="flex justify-between text-muted-foreground">
                  <span>
                    {name}{variant ? ` — ${variant}` : ""} × {it.quantity}
                  </span>
                  <span className="text-foreground">{formatBYN(Number(it.unit_price) * it.quantity)}</span>
                </div>
              );
            })}
          </div>
        </Card>
      ))}
    </div>
  );
}