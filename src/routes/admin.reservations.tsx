import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { reservationsApi, type ApiReservation, type ReservationStatus } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Plus, Pencil, Trash2, Loader2, Phone, Users, Calendar } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/admin/reservations")({
  component: ReservationsAdminPage,
});

const STATUSES: ReservationStatus[] = [
  "pending",
  "confirmed",
  "seated",
  "completed",
  "cancelled",
];

const STATUS_COLORS: Record<ReservationStatus, string> = {
  pending: "bg-yellow-500/15 text-yellow-600 border-yellow-500/30",
  confirmed: "bg-blue-500/15 text-blue-600 border-blue-500/30",
  seated: "bg-green-500/15 text-green-600 border-green-500/30",
  completed: "bg-muted text-muted-foreground border-border",
  cancelled: "bg-red-500/15 text-red-600 border-red-500/30",
};

type FormState = {
  customer_name: string;
  customer_phone: string;
  customer_email: string;
  party_size: number;
  table_number: string;
  reserved_at: string;
  status: ReservationStatus;
  notes: string;
};

const emptyForm = (): FormState => {
  const d = new Date();
  d.setMinutes(0, 0, 0);
  d.setHours(d.getHours() + 1);
  return {
    customer_name: "",
    customer_phone: "",
    customer_email: "",
    party_size: 2,
    table_number: "",
    reserved_at: toLocalInput(d),
    status: "pending",
    notes: "",
  };
};

function toLocalInput(d: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function fromIso(iso: string) {
  return toLocalInput(new Date(iso));
}

function ReservationsAdminPage() {
  const [items, setItems] = useState<ApiReservation[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | ReservationStatus>("all");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<ApiReservation | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm());
  const [busy, setBusy] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const list = await reservationsApi.list();
      setItems(list);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const filtered = useMemo(
    () => (filter === "all" ? items : items.filter((r) => r.status === filter)),
    [items, filter],
  );

  const openNew = () => {
    setEditing(null);
    setForm(emptyForm());
    setOpen(true);
  };

  const openEdit = (r: ApiReservation) => {
    setEditing(r);
    setForm({
      customer_name: r.customer_name,
      customer_phone: r.customer_phone,
      customer_email: r.customer_email ?? "",
      party_size: r.party_size,
      table_number: r.table_number ? String(r.table_number) : "",
      reserved_at: fromIso(r.reserved_at),
      status: r.status,
      notes: r.notes ?? "",
    });
    setOpen(true);
  };

  const submit = async () => {
    if (!form.customer_name.trim()) return toast.error("Name is required");
    if (!form.customer_phone.trim()) return toast.error("Phone is required");
    if (form.party_size < 1) return toast.error("Party size must be at least 1");
    if (!form.reserved_at) return toast.error("Date/time is required");

    const payload = {
      customer_name: form.customer_name.trim(),
      customer_phone: form.customer_phone.trim(),
      customer_email: form.customer_email.trim() || null,
      party_size: Number(form.party_size),
      table_number: form.table_number ? Number(form.table_number) : null,
      reserved_at: new Date(form.reserved_at).toISOString(),
      status: form.status,
      notes: form.notes.trim() || null,
    };

    setBusy(true);
    try {
      if (editing) {
        await reservationsApi.update(editing.id, payload);
        toast.success("Reservation updated");
      } else {
        await reservationsApi.create(payload);
        toast.success("Reservation created");
      }
      setOpen(false);
      await load();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const changeStatus = async (r: ApiReservation, status: ReservationStatus) => {
    try {
      await reservationsApi.update(r.id, { status });
      setItems((prev) => prev.map((x) => (x.id === r.id ? { ...x, status } : x)));
      toast.success(`Marked ${status}`);
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  const remove = async (r: ApiReservation) => {
    if (!confirm(`Delete reservation for ${r.customer_name}?`)) return;
    try {
      await reservationsApi.remove(r.id);
      setItems((prev) => prev.filter((x) => x.id !== r.id));
      toast.success("Reservation deleted");
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant={filter === "all" ? "default" : "outline"}
            onClick={() => setFilter("all")}
          >
            All
          </Button>
          {STATUSES.map((s) => (
            <Button
              key={s}
              size="sm"
              variant={filter === s ? "default" : "outline"}
              onClick={() => setFilter(s)}
              className="capitalize"
            >
              {s}
            </Button>
          ))}
        </div>
        <Button onClick={openNew} className="gap-2">
          <Plus className="h-4 w-4" />
          New reservation
        </Button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16 text-muted-foreground">
          <Loader2 className="h-5 w-5 animate-spin" />
        </div>
      ) : filtered.length === 0 ? (
        <Card className="p-10 text-center text-muted-foreground">
          No reservations
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((r) => {
            const dt = new Date(r.reserved_at);
            return (
              <Card key={r.id} className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-semibold text-base">{r.customer_name}</div>
                    <div className="flex items-center gap-1 text-xs text-muted-foreground">
                      <Phone className="h-3 w-3" />
                      {r.customer_phone}
                    </div>
                  </div>
                  <Badge variant="outline" className={`capitalize ${STATUS_COLORS[r.status]}`}>
                    {r.status}
                  </Badge>
                </div>

                <div className="space-y-1 text-sm">
                  <div className="flex items-center gap-2">
                    <Calendar className="h-4 w-4 text-muted-foreground" />
                    <span>
                      {dt.toLocaleDateString()} ·{" "}
                      {dt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Users className="h-4 w-4 text-muted-foreground" />
                    <span>
                      {r.party_size} guest{r.party_size === 1 ? "" : "s"}
                      {r.table_number ? ` · Table ${r.table_number}` : ""}
                    </span>
                  </div>
                  {r.notes ? (
                    <div className="text-xs text-muted-foreground line-clamp-2">{r.notes}</div>
                  ) : null}
                </div>

                <div className="flex flex-wrap gap-2 pt-1">
                  <Select
                    value={r.status}
                    onValueChange={(v) => changeStatus(r, v as ReservationStatus)}
                  >
                    <SelectTrigger className="h-8 w-[130px] text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {STATUSES.map((s) => (
                        <SelectItem key={s} value={s} className="capitalize">
                          {s}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button size="sm" variant="outline" onClick={() => openEdit(r)} className="gap-1">
                    <Pencil className="h-3.5 w-3.5" /> Edit
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => remove(r)}
                    className="gap-1 text-destructive hover:text-destructive"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {editing ? "Edit reservation" : "New reservation"}
            </DialogTitle>
          </DialogHeader>
          <div className="grid gap-3 py-2">
            <div className="grid gap-1.5">
              <Label htmlFor="r-name">Customer name *</Label>
              <Input
                id="r-name"
                value={form.customer_name}
                onChange={(e) => setForm({ ...form, customer_name: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label htmlFor="r-phone">Phone *</Label>
                <Input
                  id="r-phone"
                  value={form.customer_phone}
                  onChange={(e) => setForm({ ...form, customer_phone: e.target.value })}
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="r-email">Email</Label>
                <Input
                  id="r-email"
                  type="email"
                  value={form.customer_email}
                  onChange={(e) => setForm({ ...form, customer_email: e.target.value })}
                />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="grid gap-1.5">
                <Label htmlFor="r-party">Party size *</Label>
                <Input
                  id="r-party"
                  type="number"
                  min={1}
                  value={form.party_size}
                  onChange={(e) => setForm({ ...form, party_size: Number(e.target.value) })}
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="r-table">Table #</Label>
                <Input
                  id="r-table"
                  type="number"
                  min={1}
                  value={form.table_number}
                  onChange={(e) => setForm({ ...form, table_number: e.target.value })}
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="r-status">Status</Label>
                <Select
                  value={form.status}
                  onValueChange={(v) => setForm({ ...form, status: v as ReservationStatus })}
                >
                  <SelectTrigger id="r-status" className="capitalize">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {STATUSES.map((s) => (
                      <SelectItem key={s} value={s} className="capitalize">
                        {s}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="r-when">Date & time *</Label>
              <Input
                id="r-when"
                type="datetime-local"
                value={form.reserved_at}
                onChange={(e) => setForm({ ...form, reserved_at: e.target.value })}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="r-notes">Notes</Label>
              <Textarea
                id="r-notes"
                rows={3}
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                placeholder="Allergies, special requests…"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)} disabled={busy}>
              Cancel
            </Button>
            <Button onClick={submit} disabled={busy}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : editing ? "Save" : "Create"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}