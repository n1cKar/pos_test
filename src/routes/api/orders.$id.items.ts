import { createFileRoute } from "@tanstack/react-router";
import { mutateOrders, uid, recalc, json, err, type OrderLine } from "@/lib/local-store.server";

export const Route = createFileRoute("/api/orders/$id/items")({
  server: {
    handlers: {
      POST: async ({ request, params }) => {
        const body = (await request.json().catch(() => ({}))) as { items?: Partial<OrderLine & { name_en: string; name_ru: string; variant_en: string; variant_ru: string }>[] } | Partial<OrderLine>;
        const incoming = Array.isArray((body as { items?: unknown[] }).items)
          ? (body as { items: Partial<OrderLine & { name_en: string; name_ru: string; variant_en: string; variant_ru: string }>[] }).items
          : [body as Partial<OrderLine & { name_en: string; name_ru: string; variant_en: string; variant_ru: string }>];
        return mutateOrders((db) => {
          const o = db.orders.find((x) => x.id === params.id);
          if (!o) return err("Not found", 404);
          if (o.status !== "open") return err("Order is closed");
          for (const raw of incoming) {
            o.items.push({
              id: uid(),
              menu_item_id: raw.menu_item_id ?? null,
              item_name_en: raw.name_en || raw.item_name_en || "",
              item_name_ru: raw.name_ru || raw.item_name_ru || "",
              variant_id: raw.variant_id ?? null,
              variant_name_en: raw.variant_en || raw.variant_name_en || null,
              variant_name_ru: raw.variant_ru || raw.variant_name_ru || null,
              unit_price: Number(raw.unit_price) || 0,
              quantity: Number(raw.quantity) || 1,
              kot_status: "new",
              added_at: new Date().toISOString(),
            });
          }
          recalc(o);
          o.updated_at = new Date().toISOString();
          return json(o);
        });
      },
    },
  },
});
