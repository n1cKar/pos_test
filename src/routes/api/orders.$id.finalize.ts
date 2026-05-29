import { createFileRoute } from "@tanstack/react-router";
import { mutateOrders, recalc, json, err } from "@/lib/local-store.server";

export const Route = createFileRoute("/api/orders/$id/finalize")({
  server: {
    handlers: {
      POST: async ({ request, params }) => {
        const body = (await request.json().catch(() => ({}))) as {
          cashier?: string;
          payment_method?: "cash" | "card";
        };
        return mutateOrders((db) => {
          const o = db.orders.find((x) => x.id === params.id);
          if (!o) return err("Not found", 404);
          if (o.status !== "open") return err("Order is closed");
          o.items.forEach((l) => (l.kot_status = "sent"));
          o.status = "completed";
          o.finalized_at = new Date().toISOString();
          o.updated_at = o.finalized_at;
          if (body.cashier && !o.cashier) o.cashier = body.cashier;
          if (body.payment_method) o.payment_method = body.payment_method;
          recalc(o);
          return json(o);
        });
      },
    },
  },
});
