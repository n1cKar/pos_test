import { createFileRoute } from "@tanstack/react-router";
import { json, readMenu } from "@/lib/local-store.server";

export const Route = createFileRoute("/api/menu")({
  server: {
    handlers: {
      GET: async () => json(await readMenu()),
    },
  },
});
