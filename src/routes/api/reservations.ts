import { createFileRoute } from "@tanstack/react-router";
import {
  mutateReservations,
  readReservationsDb,
  uid,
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

export const Route = createFileRoute("/api/reservations")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const status = url.searchParams.get("status") as ReservationStatus | null;
        const db = await readReservationsDb();
        let list = db.reservations;
        if (status && VALID_STATUS.includes(status)) {
          list = list.filter((r) => r.status === status);
        }
        list = list.slice().sort(
          (a, b) => new Date(a.reserved_at).getTime() - new Date(b.reserved_at).getTime(),
        );
        return json(list);
      },
      POST: async ({ request }) => {
        const body = (await request.json().catch(() => ({}))) as Partial<Reservation>;
        const name = (body.customer_name || "").toString().trim();
        const phone = (body.customer_phone || "").toString().trim();
        const party = Number(body.party_size) || 0;
        const reservedAt = (body.reserved_at || "").toString();
        if (!name) return err("customer_name is required");
        if (!phone) return err("customer_phone is required");
        if (party < 1) return err("party_size must be >= 1");
        if (!reservedAt || Number.isNaN(new Date(reservedAt).getTime())) {
          return err("reserved_at must be a valid date/time");
        }
        return mutateReservations((db) => {
          const now = new Date().toISOString();
          const r: Reservation = {
            id: uid(),
            customer_name: name,
            customer_phone: phone,
            customer_email: body.customer_email?.toString().trim() || null,
            party_size: party,
            table_number:
              body.table_number === null || body.table_number === undefined
                ? null
                : Number(body.table_number) || null,
            reserved_at: new Date(reservedAt).toISOString(),
            status:
              body.status && VALID_STATUS.includes(body.status as ReservationStatus)
                ? (body.status as ReservationStatus)
                : "pending",
            notes: body.notes?.toString() || null,
            created_at: now,
            updated_at: now,
          };
          db.reservations.push(r);
          return json(r, 201);
        });
      },
    },
  },
});