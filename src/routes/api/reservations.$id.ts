import { createFileRoute } from "@tanstack/react-router";
import {
  mutateReservations,
  readReservationsDb,
  json,
  err,
  type Reservation,
  type ReservationStatus,
} from "@/lib/local-store.server";

const VALID_STATUS: ReservationStatus[] = [
  "pending",
  "confirmed",
  "seated",
  "cancelled",
  "completed",
];

export const Route = createFileRoute("/api/reservations/$id")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const db = await readReservationsDb();
        const r = db.reservations.find((x) => x.id === params.id);
        if (!r) return err("Not found", 404);
        return json(r);
      },
      PATCH: async ({ params, request }) => {
        const patch = (await request.json().catch(() => ({}))) as Partial<Reservation>;
        return mutateReservations((db) => {
          const r = db.reservations.find((x) => x.id === params.id);
          if (!r) return err("Not found", 404);
          if (patch.customer_name !== undefined) r.customer_name = String(patch.customer_name).trim();
          if (patch.customer_phone !== undefined) r.customer_phone = String(patch.customer_phone).trim();
          if (patch.customer_email !== undefined)
            r.customer_email = patch.customer_email ? String(patch.customer_email).trim() : null;
          if (patch.party_size !== undefined) r.party_size = Number(patch.party_size) || r.party_size;
          if (patch.table_number !== undefined)
            r.table_number =
              patch.table_number === null ? null : Number(patch.table_number) || null;
          if (patch.reserved_at !== undefined) {
            const d = new Date(String(patch.reserved_at));
            if (!Number.isNaN(d.getTime())) r.reserved_at = d.toISOString();
          }
          if (patch.status !== undefined && VALID_STATUS.includes(patch.status as ReservationStatus)) {
            r.status = patch.status as ReservationStatus;
          }
          if (patch.notes !== undefined) r.notes = patch.notes ? String(patch.notes) : null;
          r.updated_at = new Date().toISOString();
          return json(r);
        });
      },
      DELETE: async ({ params }) => {
        return mutateReservations((db) => {
          const idx = db.reservations.findIndex((x) => x.id === params.id);
          if (idx === -1) return err("Not found", 404);
          db.reservations.splice(idx, 1);
          return json({ ok: true });
        });
      },
    },
  },
});