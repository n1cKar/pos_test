import { createFileRoute } from "@tanstack/react-router";
import { mutateMenu, json } from "@/lib/local-store.server";

export const Route = createFileRoute("/api/menu/items/$id")({
  server: {
    handlers: {
      DELETE: async ({ params }) => {
        return mutateMenu((menu) => {
          const next = menu.filter((m) => m.id !== params.id);
          menu.splice(0, menu.length, ...next);
          return json({ ok: true });
        });
      },
    },
  },
});
