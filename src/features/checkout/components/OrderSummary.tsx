import { Card } from '@/components/ui';
import { formatCurrency } from '@/lib/format';
import type { CartLine } from '@/store/cartSlice';

interface Totals {
  subtotal: number;
  shipping: number;
  tax: number;
  total: number;
  count: number;
}

interface OrderSummaryProps {
  lines: CartLine[];
  totals: Totals;
  /** Once the server has spoken, we say so — see the comment below. */
  authoritative?: boolean;
}

/**
 * The order summary, rendered both BEFORE the order exists (from the Redux cart, with
 * client-computed totals) and AFTER (from the Order the server returned).
 *
 * The `authoritative` flag is not cosmetic. Before submit these numbers are an ESTIMATE
 * computed in the browser: they are what we *expect* to be charged. After submit they are
 * the server's own arithmetic, echoed back in the Order. Rendering both through the same
 * component while being explicit about which is which keeps the team honest about the one
 * rule that matters: the client never decides the price.
 */
export function OrderSummary({ lines, totals, authoritative = false }: OrderSummaryProps) {
  return (
    <Card>
      <Card.Header>
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          Order summary
        </h2>
      </Card.Header>

      <Card.Body>
        <ul className="mb-4 space-y-3">
          {lines.map((line) => (
            <li key={line.productId} className="flex gap-3">
              <img
                src={line.imageUrl}
                alt=""
                width={48}
                height={48}
                loading="lazy"
                className="size-12 shrink-0 rounded-md object-cover"
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                  {line.title}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Qty {line.quantity}
                </p>
              </div>
              <p className="shrink-0 text-sm tabular-nums text-slate-900 dark:text-slate-100">
                {formatCurrency(line.price * line.quantity)}
              </p>
            </li>
          ))}
        </ul>

        <dl className="space-y-2 border-t border-slate-200 pt-4 text-sm dark:border-slate-800">
          <SummaryRow label="Subtotal" value={formatCurrency(totals.subtotal)} />
          <SummaryRow
            label="Shipping"
            value={totals.shipping === 0 ? 'Free' : formatCurrency(totals.shipping)}
          />
          <SummaryRow label="Tax (18% GST)" value={formatCurrency(totals.tax)} />

          <div className="flex items-baseline justify-between border-t border-slate-200 pt-2 dark:border-slate-800">
            <dt className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Total
            </dt>
            <dd className="text-base font-semibold tabular-nums text-slate-900 dark:text-slate-100">
              {formatCurrency(totals.total)}
            </dd>
          </div>
        </dl>

        {!authoritative && (
          <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
            Estimated. Your final total is calculated and confirmed by our servers when you
            place the order.
          </p>
        )}
      </Card.Body>
    </Card>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="text-slate-600 dark:text-slate-400">{label}</dt>
      <dd className="tabular-nums text-slate-900 dark:text-slate-100">{value}</dd>
    </div>
  );
}
