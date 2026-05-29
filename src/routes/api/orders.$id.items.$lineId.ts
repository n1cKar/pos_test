import { createFileRoute } from "@tanstack/react-router";
import { mutateOrders, recalc, json, err } from "@/lib/local-store.server";

export const Route = createFileRoute("/api/orders/$id/items/$lineId")({
  server: {
    handlers: {
      PATCH: async ({ request, params }) => {
        const body = (await request.json().catch(() => ({}))) as { quantity?: number };
        return mutateOrders((db) => {
          const o = db.orders.find((x) => x.id === params.id);
          if (!o) return err("Not found", 404);
          if (o.status !== "open") return err("Order is closed");
          const line = o.items.find((l) => l.id === params.lineId);
          if (!line) return err("Line not found", 404);
          if (line.kot_status === "sent") return err("KOT already sent");
          if (typeof body.quantity === "number") line.quantity = Math.max(1, body.quantity);
          recalc(o);
          o.updated_at = new Date().toISOString();
          return json(o);
        });
      },
      DELETE: async ({ params }) => {
        return mutateOrders((db) => {
          const o = db.orders.find((x) => x.id === params.id);
          if (!o) return err("Not found", 404);
          if (o.status !== "open") return err("Order is closed");
          const line = o.items.find((l) => l.id === params.lineId);
          if (!line) return err("Line not found", 404);
          if (line.kot_status === "sent") {
            return err("Cannot remove items already sent to kitchen");
          }
          o.items = o.items.filter((l) => l.id !== params.lineId);
          recalc(o);
          o.updated_at = new Date().toISOString();
          return json(o);
        });
      },
    },
  },
});
