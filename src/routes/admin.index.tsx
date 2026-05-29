import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import { useI18n, formatBYN } from "@/lib/i18n";
import { Card } from "@/components/ui/card";
import { toast } from "sonner";

export const Route = createFileRoute("/admin/")({
  component: StatsPage,
});

type ItemRow = { 
  item_name_en: string; 
  item_name_ru: string; 
  variant_name_en?: string;
  variant_name_ru?: string;
  quantity: number; 
  unit_price: number; 
};

type OrderRow = { 
  id: string; 
  total: number; 
  created_at: string; 
  status: string;
  payment_method: string;
  is_takeaway: boolean;
  table_number?: number;
  items: ItemRow[];
};

type FilterPeriod = "today" | "week" | "month" | "allTime";

function StatsPage() {
  const { t, lang } = useI18n();
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Interactive period filter state for the deeper breakdowns
  const [selectedPeriod, setSelectedPeriod] = useState<FilterPeriod>("allTime");

  useEffect(() => {
    (async () => {
      try {
        const all = await api.listOrders();
        const completed = all.filter((o: any) => o.status === "completed");
        
        setOrders(completed.map((o: any) => ({
          id: o.id,
          total: Number(o.total),
          created_at: o.created_at,
          status: o.status,
          payment_method: o.payment_method || "cash",
          is_takeaway: !!o.is_takeaway,
          table_number: o.table_number != null ? Number(o.table_number) : undefined,
          items: (o.items || []).map((l: any) => ({
            item_name_en: l.item_name_en,
            item_name_ru: l.item_name_ru,
            variant_name_en: l.variant_name_en,
            variant_name_ru: l.variant_name_ru,
            quantity: l.quantity,
            unit_price: Number(l.unit_price),
          }))
        })));
      } catch (e) {
        toast.error((e as Error).message);
      }
      setLoading(false);
    })();
  }, []);

  const analytics = useMemo(() => {
    const now = Date.now();
    const day = 24 * 60 * 60 * 1000;
    
    // Time boundaries definitions
    const periods = {
      today: { ms: day, sum: 0, count: 0 },
      week: { ms: 7 * day, sum: 0, count: 0 },
      month: { ms: 30 * day, sum: 0, count: 0 },
      allTime: { ms: Infinity, sum: 0, count: 0 },
    };

    const paymentMethods: Record<string, number> = {};
    const diningTypes = { dineIn: 0, takeaway: 0 };
    const tableSales: Record<number, { revenue: number; count: number }> = {};
    const itemMap = new Map<string, { name: string; qty: number; revenue: number }>();

    for (const o of orders) {
      const age = now - new Date(o.created_at).getTime();
      
      // 1. Compute high-level overview cards (always captures all intervals)
      for (const k of Object.keys(periods) as (keyof typeof periods)[]) {
        if (age <= periods[k].ms) {
          periods[k].sum += o.total;
          periods[k].count += 1;
        }
      }

      // 2. Filter deeper breakdowns according to your active selection switcher button
      const activeMsLimit = periods[selectedPeriod].ms;
      if (age <= activeMsLimit) {
        // Payment Processing
        const pm = o.payment_method.toLowerCase();
        paymentMethods[pm] = (paymentMethods[pm] || 0) + o.total;

        // Dine-In vs Takeaway Processing
        if (o.is_takeaway) {
          diningTypes.takeaway += o.total;
        } else {
          diningTypes.dineIn += o.total;
        }

        // Table Volume Processing
        if (o.table_number !== undefined && o.table_number !== null) {
          if (!tableSales[o.table_number]) {
            tableSales[o.table_number] = { revenue: 0, count: 0 };
          }
          tableSales[o.table_number].revenue += o.total;
          tableSales[o.table_number].count += 1;
        }

        // Deep Item Processing
        for (const it of o.items) {
          const baseName = lang === "ru" ? it.item_name_ru : it.item_name_en;
          const varName = lang === "ru" ? it.variant_name_ru : it.variant_name_en;
          const displayName = varName ? `${baseName} (${varName})` : baseName;

          const cur = itemMap.get(displayName) || { name: displayName, qty: 0, revenue: 0 };
          cur.qty += it.quantity;
          cur.revenue += it.unit_price * it.quantity;
          itemMap.set(displayName, cur);
        }
      }
    }

    const topItems = Array.from(itemMap.values())
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 10);

    return { periods, paymentMethods, diningTypes, tableSales, topItems };
  }, [orders, lang, selectedPeriod]);

  if (loading) return <div className="text-muted-foreground">Loading…</div>;

  const summaryCards: Array<[string, keyof typeof analytics.periods]> = [
    [t.today, "today"],
    [t.week, "week"],
    [t.month, "month"],
    [t.allTime, "allTime"],
  ];

  const filterButtons: Array<{ label: string; value: FilterPeriod }> = [
    { label: t.today || "Today", value: "today" },
    { label: t.week || "This Week", value: "week" },
    { label: t.month || "This Month", value: "month" },
    { label: t.allTime || "All Time", value: "allTime" },
  ];

  return (
    <div className="space-y-6">
      {/* 4 Core Quick Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {summaryCards.map(([label, key]) => {
          const b = analytics.periods[key];
          const avg = b.count ? b.sum / b.count : 0;
          return (
            <Card key={key} className="p-5 border-border/60 bg-card">
              <div className="text-xs uppercase tracking-wider text-muted-foreground">{label}</div>
              <div className="mt-2 font-display text-2xl text-gold-gradient font-bold">{formatBYN(b.sum)}</div>
              <div className="mt-3 flex justify-between text-xs text-muted-foreground">
                <span>{t.orderCount}: {b.count}</span>
                <span>{t.avgOrder}: {formatBYN(avg)}</span>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Interactive Time Frame Switcher Button Row */}
      <div className="flex items-center justify-between border-b border-border/40 pb-4 mt-8">
        <div>
          <h2 className="font-display text-xl text-gold">Deep Analytics</h2>
          <p className="text-xs text-muted-foreground mt-0.5">Viewing breakdowns filtered by selected interval</p>
        </div>
        <div className="flex p-1 bg-zinc-900/80 border border-border/40 rounded-lg gap-1">
          {filterButtons.map((btn) => (
            <button
              key={btn.value}
              onClick={() => setSelectedPeriod(btn.value)}
              className={`px-4 py-1.5 rounded-md text-xs font-medium transition-all duration-200 ${
                selectedPeriod === btn.value
                  ? "bg-amber-500/20 text-gold border border-amber-500/30 shadow-sm"
                  : "text-muted-foreground hover:text-foreground hover:bg-zinc-800/50 border border-transparent"
              }`}
            >
              {btn.label}
            </button>
          ))}
        </div>
      </div>

      {/* Breakdown Metrics Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Payment Methods Breakdown */}
        <Card className="p-5 border-border/60">
          <h3 className="font-display text-lg text-gold mb-4">Payment Methods</h3>
          <div className="space-y-3">
            {Object.keys(analytics.paymentMethods).length === 0 ? (
              <div className="text-muted-foreground text-sm py-4">No payment metrics in selected interval</div>
            ) : (
              Object.entries(analytics.paymentMethods).map(([method, amount]) => (
                <div key={method} className="flex justify-between items-center text-sm border-b border-border/30 pb-2">
                  <span className="capitalize font-medium text-foreground">{method}</span>
                  <span className="font-semibold">{formatBYN(amount)}</span>
                </div>
              ))
            )}
          </div>
        </Card>

        {/* Order Dining Types Breakdown */}
        <Card className="p-5 border-border/60">
          <h3 className="font-display text-lg text-gold mb-4">Order Types</h3>
          <div className="space-y-3">
            {analytics.diningTypes.dineIn === 0 && analytics.diningTypes.takeaway === 0 ? (
              <div className="text-muted-foreground text-sm py-4">No ordering metrics in selected interval</div>
            ) : (
              <>
                <div className="flex justify-between items-center text-sm border-b border-border/30 pb-2">
                  <span className="font-medium text-foreground">Dine-In</span>
                  <span className="font-semibold">{formatBYN(analytics.diningTypes.dineIn)}</span>
                </div>
                <div className="flex justify-between items-center text-sm border-b border-border/30 pb-2">
                  <span className="font-medium text-foreground">Takeaway</span>
                  <span className="font-semibold">{formatBYN(analytics.diningTypes.takeaway)}</span>
                </div>
              </>
            )}
          </div>
        </Card>

        {/* Table Floor Analytics */}
        <Card className="p-5 border-border/60">
          <h3 className="font-display text-lg text-gold mb-4">Table Performance</h3>
          <div className="space-y-3 max-h-[220px] overflow-y-auto pr-1">
            {Object.keys(analytics.tableSales).length === 0 ? (
              <div className="text-muted-foreground text-sm py-4">No table data in selected interval</div>
            ) : (
              Object.entries(analytics.tableSales)
                .sort((a, b) => b[1].revenue - a[1].revenue)
                .map(([tableNum, data]) => {
                  const avgPerTable = data.count ? data.revenue / data.count : 0;
                  return (
                    <div key={tableNum} className="flex justify-between items-center text-sm border-b border-border/30 pb-2">
                      <div>
                        <span className="font-medium text-foreground">Table {tableNum}</span>
                        <span className="text-xs text-muted-foreground block">
                          {data.count} orders · Avg: {formatBYN(avgPerTable)}
                        </span>
                      </div>
                      <span className="font-semibold text-gold">{formatBYN(data.revenue)}</span>
                    </div>
                  );
                })
            )}
          </div>
        </Card>
      </div>

      {/* Top Selling Items (Filtered by Time Switcher too) */}
      <Card className="p-5 border-border/60">
        <h2 className="font-display text-xl text-gold mb-4">{t.topItems}</h2>
        {analytics.topItems.length === 0 ? (
          <div className="text-muted-foreground text-sm py-4">{t.noOrders || "No orders found for this selection"}</div>
        ) : (
          <div className="divide-y divide-border/50">
            {analytics.topItems.map((row, idx) => (
              <div key={row.name} className="flex items-center justify-between py-2 text-sm">
                <span className="flex items-center gap-3">
                  <span className="text-gold font-semibold w-6">{idx + 1}</span>
                  <span>{row.name}</span>
                </span>
                <span className="flex items-center gap-6 text-muted-foreground">
                  <span>×{row.qty}</span>
                  <span className="text-foreground font-medium">{formatBYN(row.revenue)}</span>
                </span>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}