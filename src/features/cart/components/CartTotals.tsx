import { useAppSelector } from '@/store';
import { selectCartTotals } from '@/store/cartSlice';
import { formatCurrency } from '@/lib/format';

interface CartTotalsProps {
  /** The drawer hides the tax/shipping breakdown until checkout; the cart page shows it. */
  detailed?: boolean;
}

/**
 * These numbers are DISPLAY ONLY.
 *
 * The client computes them so the user gets an instant, offline-capable preview of what
 * they will pay — but the amount actually charged is recomputed server-side from the
 * product IDs and quantities in `POST /orders`. The client is an untrusted input device:
 * every number rendered here is reachable from the console. If the server ever trusted a
 * client-sent total, the price of any order would be whatever the buyer typed. Treat this
 * component as an estimate, and the Order returned by the server as the truth.
 */
export function CartTotals({ detailed = false }: CartTotalsProps) {
  const { subtotal, shipping, tax, total, count } = useAppSelector(selectCartTotals);

  return (
    <dl className="space-y-2 text-sm">
      <Row
        label={count === 1 ? 'Subtotal (1 item)' : `Subtotal (${count} items)`}
        value={formatCurrency(subtotal)}
      />

      {detailed && (
        <>
          <Row
            label="Shipping"
            value={shipping === 0 ? 'Free' : formatCurrency(shipping)}
            hint={shipping === 0 && subtotal > 0 ? 'Free over ₹999' : undefined}
          />
          <Row label="Tax (18% GST)" value={formatCurrency(tax)} />
        </>
      )}

      <div className="border-t border-slate-200 pt-2 dark:border-slate-800">
        <div className="flex items-baseline justify-between">
          <dt className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {detailed ? 'Total' : 'Estimated total'}
          </dt>
          <dd className="text-base font-semibold tabular-nums text-slate-900 dark:text-slate-100">
            {formatCurrency(detailed ? total : subtotal)}
          </dd>
        </div>
        {!detailed && (
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Shipping and tax calculated at checkout.
          </p>
        )}
      </div>
    </dl>
  );
}

function Row({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="text-slate-600 dark:text-slate-400">
        {label}
        {hint && (
          <span className="ml-1 text-xs text-emerald-600 dark:text-emerald-400">{hint}</span>
        )}
      </dt>
      <dd className="tabular-nums text-slate-900 dark:text-slate-100">{value}</dd>
    </div>
  );
}
