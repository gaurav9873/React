import { useState } from 'react';
import { ArrowUp, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui';
import { DemoPanel, DemoSection, SplitView, Takeaway } from '../_shared/DemoShell';

/**
 * ============================================================================
 *  KEYS AND RECONCILIATION — why `key={index}` is a bug, demonstrated
 * ============================================================================
 *
 * HOW REACT DIFFS CHILDREN (the reconciliation algorithm, in the only detail that matters):
 *
 * A general tree-diff is O(n³). React gets to O(n) by making two assumptions:
 *   1. Two elements of DIFFERENT TYPES produce different trees. `<div>` → `<span>`? Do not diff;
 *      throw the whole subtree away and build a new one. (This is why creating a component type
 *      inside render destroys state — see the HOC demo.)
 *   2. The developer can hint which children are STABLE across renders — with `key`.
 *
 * Inside a list, React walks the old children and the new children and pairs them up BY KEY.
 *   - Same key in both  → it is the SAME component instance. Keep its fiber, keep its state,
 *                         keep its DOM node, just update the props.
 *   - Key only in old   → unmount it, destroy its state.
 *   - Key only in new   → mount it fresh.
 *
 * The key is React's answer to "is this the same thing as before?" — it is an IDENTITY, and
 * identity is a property of the DATA, not of the position in an array.
 *
 * ☠️  SO `key={index}` IS A LIE. It says "identity = position". Insert an item at the front and
 *     every subsequent item's key shifts by one. React concludes that the component at key 0 is
 *     STILL THE COMPONENT AT KEY 0 — same instance, just different props — so it keeps that
 *     instance's STATE and hands it the next item's data.
 *
 *     Result: the state stays put while the data slides underneath it. The text you typed into
 *     row 1 is now attached to row 2's product. The checkbox you ticked for "Nova Laptop" is now
 *     ticked for "Atlas Camera". Purely-presentational rows hide the bug; the moment a row has
 *     state (an input, a checkbox, focus, an animation, an uncontrolled DOM node), it appears.
 *
 * ✅ `key={item.id}` — a stable identity that travels with the data. Reorder, insert, delete: the
 *    state follows its row, because React can still find it.
 *
 * WHEN IS `key={index}` ACTUALLY SAFE? When ALL of these hold: the list never reorders, never has
 * items inserted or removed except at the end, AND the items have no state. That is a narrow set
 * of conditions and it tends to stop being true six months later. Use the id.
 *
 * (And never `key={Math.random()}`: a new key every render means React unmounts and remounts
 * every row, every time. It "fixes" duplicate-key warnings by making everything maximally slow
 * and destroying all state.)
 */

interface Row {
  id: number;
  product: string;
}

const INITIAL: Row[] = [
  { id: 1, product: 'Nova Laptop 512' },
  { id: 2, product: 'Atlas Camera 240' },
  { id: 3, product: 'Pulse Earbuds 118' },
];

let nextId = 100;

/**
 * A row WITH STATE. The gift note is stored in the component's own `useState`, not in the list
 * data — exactly like a real cart row with a quantity input, a checkbox or a focused field.
 * That state lives in the FIBER, and the key is what decides which fiber a row gets.
 */
function GiftNoteRow({ product, tone }: { product: string; tone: 'good' | 'bad' }) {
  const [note, setNote] = useState('');

  return (
    <li className="flex items-center gap-2 rounded-lg bg-slate-50 px-2 py-1.5 dark:bg-slate-950/50">
      <span className="w-36 shrink-0 truncate text-xs text-slate-700 dark:text-slate-300">
        {product}
      </span>
      <input
        value={note}
        onChange={(event) => setNote(event.target.value)}
        placeholder="gift note…"
        aria-label={`Gift note for ${product}`}
        className={`w-full rounded-md border px-2 py-1 text-xs dark:bg-slate-950 ${
          tone === 'bad'
            ? 'border-red-300 dark:border-red-800'
            : 'border-emerald-300 dark:border-emerald-800'
        }`}
      />
    </li>
  );
}

export function KeyDemo() {
  const [rows, setRows] = useState<Row[]>(INITIAL);

  const prepend = () =>
    setRows((prev) => [{ id: ++nextId, product: `Zenith Headset ${nextId}` }, ...prev]);

  const removeFirst = () => setRows((prev) => prev.slice(1));

  const shuffle = () =>
    setRows((prev) => {
      const next = [...prev];
      next.unshift(next.pop()!); // move the last row to the front
      return next;
    });

  const reset = () => setRows(INITIAL);

  return (
    <div className="space-y-6">
      <Takeaway title="Type a gift note into EVERY row of both lists first. Then press “Add to top”.">
        <p>
          Both lists render the same three rows with the same component. The only difference is the{' '}
          <code>key</code>.
        </p>
        <p>
          On the left (<code>key=&#123;index&#125;</code>), the notes <strong>stay where they
          are</strong> while the products slide down underneath them — your note for the laptop is
          now attached to the new headset. On the right (<code>key=&#123;item.id&#125;</code>), each
          note travels with its product.
        </p>
      </Takeaway>

      <div className="flex flex-wrap gap-2">
        <Button size="sm" leftIcon={<ArrowUp aria-hidden="true" className="size-3.5" />} onClick={prepend}>
          Add to top
        </Button>
        <Button size="sm" variant="outline" onClick={shuffle}>
          Move last → first
        </Button>
        <Button
          size="sm"
          variant="outline"
          leftIcon={<Trash2 aria-hidden="true" className="size-3.5" />}
          onClick={removeFirst}
        >
          Delete first
        </Button>
        <Button size="sm" variant="ghost" onClick={reset}>
          Reset
        </Button>
      </div>

      <DemoSection title="The same list, two keys">
        <SplitView>
          <DemoPanel
            tone="bad"
            title={<code className="font-mono text-xs">key=&#123;index&#125;</code>}
            footer="“Identity = position.” Insert at the front and every key shifts: React thinks row 0 is still row 0, keeps its state, and gives it the NEW product's props."
          >
            <ul className="space-y-1">
              {rows.map((row, index) => (
                // ☠️ THE BUG. `index` is not an identity — it is an address.
                <GiftNoteRow key={index} product={row.product} tone="bad" />
              ))}
            </ul>
          </DemoPanel>

          <DemoPanel
            tone="good"
            title={<code className="font-mono text-xs">key=&#123;row.id&#125;</code>}
            footer="A stable identity that travels with the data. React finds each row's fiber wherever it moved to, so the state moves with it."
          >
            <ul className="space-y-1">
              {rows.map((row) => (
                <GiftNoteRow key={row.id} product={row.product} tone="good" />
              ))}
            </ul>
          </DemoPanel>
        </SplitView>
      </DemoSection>

      <Takeaway variant="warning" title="Three things people get wrong about keys">
        <p>
          <strong>1. “It only matters for performance.”</strong> No — it is a{' '}
          <em>correctness</em> bug, as the left-hand column just showed. The performance cost
          (unnecessary DOM mutations on reorder) is the lesser problem.
        </p>
        <p>
          <strong>2. “My list has no state, so index keys are fine.”</strong> True today. But{' '}
          <em>uncontrolled</em> DOM state counts too — focus, text selection, scroll position
          inside a row, a playing &lt;video&gt;, a CSS animation mid-flight. And the day someone
          adds a checkbox, the bug appears in a component they never touched.
        </p>
        <p>
          <strong>3. “I&apos;ll use Math.random() to silence the duplicate-key warning.”</strong>{' '}
          That gives every row a new key on every render, so React unmounts and remounts the entire
          list every time. Maximally slow, and it destroys all state — you have turned a warning
          into two bugs.
        </p>
        <p>
          Bonus, and it is the flip side of the same rule:{' '}
          <strong>a changing <code>key</code> is also a tool.</strong> Put{' '}
          <code>key=&#123;productId&#125;</code> on a component and React will remount it — and
          reset its state — whenever you navigate to a different product. That is the idiomatic
          way to reset state on a prop change, and it is far better than a{' '}
          <code>useEffect</code> that reaches in and clears things.
        </p>
      </Takeaway>
    </div>
  );
}

export default KeyDemo;
