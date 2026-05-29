import { createFileRoute } from "@tanstack/react-router";
import { mutateMenu, uid, json, err, type MenuItem } from "@/lib/local-store.server";

export const Route = createFileRoute("/api/menu/items")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const body = (await request.json().catch(() => ({}))) as Partial<MenuItem>;
        return mutateMenu((menu) => {
          if (body.id) {
            const idx = menu.findIndex((m) => m.id === body.id);
            if (idx === -1) return err("Not found", 404);
            menu[idx] = { ...menu[idx], ...body } as MenuItem;
            return json(menu[idx]);
          }

          const item: MenuItem = {
            id: uid(),
            category: body.category || "thai",
            name_en: body.name_en || "",
            name_ru: body.name_ru || "",
            base_price: Number(body.base_price) || 0,
            has_variants: !!body.has_variants,
            is_active: body.is_active !== false,
            sort_order: Number(body.sort_order) || 0,
            variants: Array.isArray(body.variants) ? body.variants : [],
          };
          menu.push(item);
          return json(item);
        });
      },
    },
  },
});
