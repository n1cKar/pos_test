import { createFileRoute } from "@tanstack/react-router";
import { mutateOrders, readOrdersDb, json, err } from "@/lib/local-store.server";

export const Route = createFileRoute("/api/orders/$id")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const db = await readOrdersDb();
        const o = db.orders.find((x) => x.id === params.id);
        return o ? json(o) : err("Not found", 404);
      },
      DELETE: async ({ params }) => {
        return mutateOrders((db) => {
          const o = db.orders.find((x) => x.id === params.id);
          if (!o) return err("Not found", 404);
          if (o.status === "open" && o.items.some((l) => l.kot_status === "sent")) {
            return err("Cannot cancel: KOT already sent. Use Final Bill instead.");
          }
          db.orders = db.orders.filter((x) => x.id !== params.id);
          return json({ ok: true });
        });
      },
    },
  },
});
