import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useI18n, formatBYN } from "@/lib/i18n";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Pencil, Trash2, Plus, Search, X } from "lucide-react";
import { toast } from "sonner";

export const Route = createFileRoute("/admin/menu")({
  component: MenuPage,
});

type Variant = {
  id?: string;
  name_en: string;
  name_ru: string;
  price: number;
  sort_order: number;
};

type MenuItem = {
  id: string;
  category: string;
  name_en: string;
  name_ru: string;
  base_price: number;
  has_variants: boolean;
  is_active: boolean;
  sort_order: number;
  variants: Variant[];
};

const CATEGORIES = [
  { value: "thai", label: "Thai" },
  { value: "srilankan", label: "Sri Lankan / Indian" },
  { value: "chinese", label: "Chinese" },
  { value: "western", label: "Western" },
  { value: "belarusian", label: "Belarusian" },
  { value: "desserts", label: "Desserts" },
  { value: "drinks", label: "Drinks" },
];

const empty: Omit<MenuItem, "id"> = {
  category: "thai",
  name_en: "",
  name_ru: "",
  base_price: 0,
  has_variants: false,
  is_active: true,
  sort_order: 0,
  variants: [],
};

function MenuPage() {
  const { t, lang } = useI18n();
  const [items, setItems] = useState<MenuItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<MenuItem | null>(null);
  const [form, setForm] = useState<Omit<MenuItem, "id">>(empty);
  const [query, setQuery] = useState("");

  const load = async () => {
    try {
      const data = await api.getMenu();
      setItems(
        data
          .map((d) => ({
            id: d.id,
            category: d.category,
            name_en: d.name_en,
            name_ru: d.name_ru,
            base_price: Number(d.base_price),
            has_variants: d.has_variants,
            is_active: d.is_active,
            sort_order: d.sort_order,
            variants: (d.variants || []).map((v) => ({
              id: v.id,
              name_en: v.name_en,
              name_ru: v.name_ru,
              price: Number(v.price),
              sort_order: v.sort_order,
            })),
          }))
          .sort((a, b) =>
            a.category === b.category ? a.sort_order - b.sort_order : a.category.localeCompare(b.category),
          ),
      );
    } catch (e) {
      toast.error((e as Error).message);
    }
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const startNew = () => {
    setEditing(null);
    setForm(empty);
    setOpen(true);
  };

  const startEdit = (item: MenuItem) => {
    setEditing(item);
    const { id: _id, ...rest } = item;
    setForm({ ...rest, variants: rest.variants ?? [] });
    setOpen(true);
  };

  const save = async () => {
    if (!form.name_en || !form.name_ru) {
      toast.error("Name required");
      return;
    }
    const payload = {
      ...form,
      variants: form.has_variants
        ? form.variants
            .filter((v) => v.name_en || v.name_ru)
            .map((v, i) => ({ ...v, price: Number(v.price) || 0, sort_order: i }))
        : [],
    };
    try {
      if (editing) {
        await api.saveMenuItem({ ...payload, id: editing.id });
        toast.success("Saved");
      } else {
        await api.saveMenuItem(payload);
        toast.success("Created");
      }
    } catch (e) {
      return toast.error((e as Error).message);
    }
    setOpen(false);
    load();
  };

  const remove = async (item: MenuItem) => {
    if (!confirm(t.confirmDelete)) return;
    try {
      await api.deleteMenuItem(item.id);
      toast.success("Deleted");
      load();
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  if (loading) return <div className="text-muted-foreground">Loading…</div>;

  const q = query.trim().toLowerCase();
  const filtered = q
    ? items.filter(
        (i) =>
          i.name_en.toLowerCase().includes(q) ||
          i.name_ru.toLowerCase().includes(q) ||
          i.category.toLowerCase().includes(q),
      )
    : items;
  const grouped = filtered.reduce<Record<string, MenuItem[]>>((acc, it) => {
    (acc[it.category] ||= []).push(it);
    return acc;
  }, {});

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search items, category…"
            className="pl-9 pr-9"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-muted-foreground hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        <Button onClick={startNew} className="gap-2">
          <Plus className="h-4 w-4" /> {t.addItem}
        </Button>
      </div>

      {filtered.length === 0 && (
        <div className="text-center text-muted-foreground py-8 text-sm">No items match “{query}”.</div>
      )}

      {Object.entries(grouped).map(([cat, list]) => (
        <Card key={cat} className="p-5 border-border/60">
          <h2 className="font-display text-xl text-gold mb-4 capitalize">{cat}</h2>
          <div className="divide-y divide-border/50">
            {list.map((item) => (
              <div key={item.id} className="flex items-center justify-between py-2 text-sm">
                <div className="flex-1">
                  <div className={item.is_active ? "" : "text-muted-foreground line-through"}>
                    {lang === "ru" ? item.name_ru : item.name_en}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {item.has_variants
                      ? `${t.variants} · ${item.variants.length}`
                      : formatBYN(Number(item.base_price))}
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <Button variant="ghost" size="icon" onClick={() => startEdit(item)}>
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="icon" onClick={() => remove(item)}>
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      ))}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? t.edit : t.addItem}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>{t.nameEn}</Label>
              <Input value={form.name_en} onChange={(e) => setForm({ ...form, name_en: e.target.value })} />
            </div>
            <div>
              <Label>{t.nameRu}</Label>
              <Input value={form.name_ru} onChange={(e) => setForm({ ...form, name_ru: e.target.value })} />
            </div>
            <div>
              <Label>{t.category}</Label>
              <Select value={form.category} onValueChange={(v) => setForm({ ...form, category: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {CATEGORIES.map((c) => (
                    <SelectItem key={c.value} value={c.value}>{c.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>{t.basePrice}</Label>
              <Input
                type="number"
                step="0.01"
                value={form.base_price}
                onChange={(e) => setForm({ ...form, base_price: Number(e.target.value) })}
              />
            </div>
            <div className="flex items-center justify-between">
              <Label>{t.active}</Label>
              <Switch
                checked={form.is_active}
                onCheckedChange={(v) => setForm({ ...form, is_active: v })}
              />
            </div>
            <div className="flex items-center justify-between">
              <Label>{t.variants}</Label>
              <Switch
                checked={form.has_variants}
                onCheckedChange={(v) => setForm({ ...form, has_variants: v })}
              />
            </div>

            {form.has_variants && (
              <div className="space-y-2 pt-2 border-t border-border/50">
                <div className="flex items-center justify-between">
                  <Label>{t.variants}</Label>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="gap-1 h-8"
                    onClick={() =>
                      setForm({
                        ...form,
                        variants: [
                          ...form.variants,
                          { name_en: "", name_ru: "", price: 0, sort_order: form.variants.length },
                        ],
                      })
                    }
                  >
                    <Plus className="h-3.5 w-3.5" /> {t.addVariant}
                  </Button>
                </div>
                {form.variants.length === 0 && (
                  <p className="text-xs text-muted-foreground">No variants yet. Click “{t.addVariant}”.</p>
                )}
                {form.variants.map((v, idx) => (
                  <div key={idx} className="grid grid-cols-[1fr_1fr_90px_auto] gap-2 items-center">
                    <Input
                      placeholder="EN"
                      value={v.name_en}
                      onChange={(e) => {
                        const next = [...form.variants];
                        next[idx] = { ...next[idx], name_en: e.target.value };
                        setForm({ ...form, variants: next });
                      }}
                    />
                    <Input
                      placeholder="RU"
                      value={v.name_ru}
                      onChange={(e) => {
                        const next = [...form.variants];
                        next[idx] = { ...next[idx], name_ru: e.target.value };
                        setForm({ ...form, variants: next });
                      }}
                    />
                    <Input
                      type="number"
                      step="0.01"
                      value={v.price}
                      onChange={(e) => {
                        const next = [...form.variants];
                        next[idx] = { ...next[idx], price: Number(e.target.value) };
                        setForm({ ...form, variants: next });
                      }}
                    />
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      onClick={() =>
                        setForm({ ...form, variants: form.variants.filter((_, i) => i !== idx) })
                      }
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)}>{t.cancel}</Button>
            <Button onClick={save}>{t.save}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}