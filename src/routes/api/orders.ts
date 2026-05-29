import { createFileRoute } from "@tanstack/react-router";
import { mutateOrders, readOrdersDb, uid, recalc, json, type Order } from "@/lib/local-store.server";

export const Route = createFileRoute("/api/orders")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const status = url.searchParams.get("status");
        const db = await readOrdersDb();
        let list = db.orders;
        if (status) list = list.filter((o) => o.status === status);
        list = list.slice().sort((a, b) => b.order_number - a.order_number);
        return json(list);
      },
      POST: async ({ request }) => {
        const body = (await request.json().catch(() => ({}))) as {
          cashier?: string;
          table_number?: number;
          is_takeaway?: boolean;
          customer_name?: string;
          customer_phone?: string;
        };
        return mutateOrders((db) => {
          const is_takeaway = !!body.is_takeaway;
          const table_number = is_takeaway ? 0 : Number(body.table_number) || 0;
          if (!is_takeaway && table_number > 0) {
            const existing = db.orders.find(
              (x) => x.status === "open" && x.table_number === table_number,
            );
            if (existing) return json(existing);
          }

          const o: Order = {
            id: uid(),
            order_number: db.nextOrderNumber++,
            table_number,
            status: "open",
            cashier: body.cashier || null,
            items: [],
            subtotal: 0,
            total: 0,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
            finalized_at: null,
            is_takeaway,
            customer_name: is_takeaway ? body.customer_name || null : null,
            customer_phone: is_takeaway ? body.customer_phone || null : null,
            payment_method: null,
          };
          recalc(o);
          db.orders.push(o);
          return json(o);
        });
      },
    },
  },
});
