import { createFileRoute } from "@tanstack/react-router";
import { mutateOrders, json, err } from "@/lib/local-store.server";

export const Route = createFileRoute("/api/orders/$id/kot")({
  server: {
    handlers: {
      POST: async ({ params }) => {
        return mutateOrders((db) => {
          const o = db.orders.find((x) => x.id === params.id);
          if (!o) return err("Not found", 404);
          if (o.status !== "open") return err("Order is closed");
          const fresh = o.items.filter((l) => l.kot_status === "new");
          fresh.forEach((l) => (l.kot_status = "sent"));
          o.updated_at = new Date().toISOString();
          return json({ order: o, kot_lines: fresh });
        });
      },
    },
  },
});
