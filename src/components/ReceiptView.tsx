import { useI18n, formatBYN } from "@/lib/i18n";
import logo from "@/assets/logo.jpg";

export type ReceiptLine = {
  id: string;
  name_en: string;
  name_ru: string;
  variant_en: string | null;
  variant_ru: string | null;
  unit_price: number;
  quantity: number;
};

export type ReceiptData = {
  orderNumber: number;
  tableNumber?: number;
  lines: ReceiptLine[];
  subtotal: number;
  cashier: string;
  createdAt: string;
  isTakeaway?: boolean;
  customerName?: string | null;
  customerPhone?: string | null;
  paymentMethod?: "cash" | "card" | null;
  discountLabel?: string | null;
  discountAmount?: number;
  total?: number;
};


export function ReceiptView({ mode, receipt }: { mode: "bill" | "kot"; receipt: ReceiptData }) {
  const { t, lang } = useI18n();
  const date = new Date(receipt.createdAt);
  const dateStr = date.toLocaleString();

  return (
    <div className="print-area p-4 font-mono text-[12px] text-black bg-white" style={{ width: "80mm" }}>
      <div className="text-center mb-2">
        <img src={logo} alt="SSB" className="h-14 w-14 mx-auto rounded-full" />
        <div className="font-bold text-base mt-1" style={{ fontFamily: "Georgia, serif" }}>
          Spicy Serendib Bites
        </div>
        <div className="text-[10px]">{t.address}</div>
      </div>
      <div className="border-t border-b border-dashed border-black py-1 my-2 text-center font-bold">
        {mode === "bill" ? t.bill : t.kot}
      </div>
      <div className="text-center text-[12px] font-bold mb-1">#{receipt.orderNumber}</div>
      {receipt.isTakeaway ? (
        <div className="text-center text-[14px] font-bold mb-1">TAKEAWAY</div>
      ) : receipt.tableNumber ? (
        <div className="text-center text-[14px] font-bold mb-1">Table {receipt.tableNumber}</div>
      ) : null}
      {receipt.isTakeaway && (receipt.customerName || receipt.customerPhone) && (
        <div className="text-center text-[11px] mb-1">
          {receipt.customerName ? <div>{receipt.customerName}</div> : null}
          {receipt.customerPhone ? <div>{receipt.customerPhone}</div> : null}
        </div>
      )}
      <div className="flex justify-between text-[11px]">
        <span>{dateStr}</span>
      </div>
      <div className="text-[11px] mb-2">{t.cashier}: {receipt.cashier}</div>
      <div className="border-t border-dashed border-black my-1" />

      {receipt.lines.map((l) => {
        const name = lang === "en" ? l.name_en : l.name_ru;
        const variant = l.variant_en ? (lang === "en" ? l.variant_en : l.variant_ru) : null;
        const displayName = variant ? `${variant} ${name}` : name;
        return (
          <div key={l.id} className="mb-1">
            <div className="flex justify-between">
              <span className="flex-1 pr-2">
                {l.quantity}× {displayName}
              </span>
              {mode === "bill" && (
                <span className="font-semibold">{(l.unit_price * l.quantity).toFixed(2)}</span>
              )}
            </div>
            {mode === "bill" && (
              <div className="text-[10px] text-gray-600 pl-2">
                {l.quantity} × {formatBYN(l.unit_price)}
              </div>
            )}
          </div>
        );
      })}

      <div className="border-t border-dashed border-black my-1" />
      {mode === "bill" ? (
        <>
          <div className="flex justify-between text-[12px]">
            <span>Subtotal</span>
            <span>{formatBYN(receipt.subtotal)}</span>
          </div>
          {receipt.discountAmount && receipt.discountAmount > 0 ? (
            <div className="flex justify-between text-[12px]">
              <span>Discount{receipt.discountLabel ? ` (${receipt.discountLabel})` : ""}</span>
              <span>-{formatBYN(receipt.discountAmount)}</span>
            </div>
          ) : null}
          <div className="flex justify-between font-bold text-base mt-1">
            <span>{t.total}</span>
            <span>{formatBYN(receipt.total ?? receipt.subtotal)}</span>
          </div>
          {receipt.paymentMethod && (
            <div className="flex justify-between text-[12px] mt-1 font-bold">
              <span>Payment</span>
              <span>{receipt.paymentMethod === "cash" ? "CASH" : "CARD"}</span>
            </div>
          )}
          <div className="text-center mt-3 text-[11px] italic">{t.thankYou}</div>
        </>

      ) : (
        <div className="text-center mt-2 text-[11px]">*** {t.kot} ***</div>
      )}
    </div>
  );
}