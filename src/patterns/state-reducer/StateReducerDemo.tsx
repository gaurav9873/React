import { useState } from 'react';
import { DemoPanel, DemoSection, SplitView, Takeaway } from '../_shared/DemoShell';
import {
  QuantityStepper,
  type StepperAction,
  type StepperState,
} from './QuantityStepper';

interface LogLine {
  id: number;
  text: string;
}

function useActionLog() {
  const [lines, setLines] = useState<LogLine[]>([]);
  const push = (text: string) =>
    setLines((prev) => [...prev.slice(-5), { id: Date.now() + Math.random(), text }]);
  return { lines, push };
}

function Log({ lines }: { lines: LogLine[] }) {
  return (
    <pre
      aria-live="polite"
      className="mt-3 max-h-32 overflow-auto rounded-lg bg-slate-950 p-3 font-mono text-[0.6875rem] leading-relaxed text-slate-300"
    >
      {lines.length === 0 ? '// press the +/- buttons' : lines.map((l) => l.text).join('\n')}
    </pre>
  );
}

/* ------------------------------------------------------------------ */

export function StateReducerDemo() {
  const defaultLog = useActionLog();
  const customLog = useActionLog();
  const sixPackLog = useActionLog();

  const [removed, setRemoved] = useState(false);

  const report = (push: (text: string) => void) => (state: StepperState, action: StepperAction) =>
    push(`${action.type.padEnd(10)} → quantity: ${state.quantity}${state.removed ? ', REMOVED' : ''}`);

  return (
    <div className="space-y-8">
      <Takeaway title="Inversion of control: hand the consumer the state transitions">
        <p>
          Every stepper below is <strong>the same component with the same props</strong>. The only
          difference is the <code>stateReducer</code> each consumer passed. The component proposes
          a next state; the consumer&apos;s reducer gets the last word.
        </p>
        <p>
          The alternative — a new boolean prop per requirement (<code>allowZero</code>,{' '}
          <code>step</code>, <code>confirmOnZero</code>, <code>removeAtZero</code>) — is how
          components rot. Each request is individually reasonable and the fifteenth one is
          unmaintainable.
        </p>
      </Takeaway>

      <DemoSection
        title="One component, three behaviours"
        description="Take each one down to 1, then press minus again. Watch them disagree."
      >
        <SplitView>
          <DemoPanel
            title="Default — no stateReducer"
            footer="Clamps at min = 0. The component's own reducer wins because the default consumer reducer just accepts the proposal."
          >
            <QuantityStepper
              min={0}
              max={10}
              initialQuantity={2}
              onChange={report(defaultLog.push)}
            />
            <Log lines={defaultLog.lines} />
          </DemoPanel>

          <DemoPanel
            tone="good"
            title="Consumer: “decrementing past 1 REMOVES the line”"
            footer="The consumer intercepts the transition — not the value. It needs to know the action was a `decrement`, which is exactly what a plain onChange cannot tell it."
          >
            <QuantityStepper
              min={0}
              max={10}
              initialQuantity={2}
              onChange={(state, action) => {
                report(customLog.push)(state, action);
                if (state.removed) setRemoved(true);
              }}
              /*
               * THE WHOLE PATTERN, IN FOUR LINES.
               *
               * The component proposed `quantity: 0`. We reject that proposal and substitute a
               * completely different state — `removed: true` — because in OUR cart, 0 is not a
               * quantity, it is a deletion.
               *
               * Crucially we branch on the ACTION: only a `decrement` that would land on 0 means
               * "remove". A `set` action landing on 0 (a user typing 0 into a box) is a different
               * intent and is handled differently. A plain `onChange(value)` API cannot express
               * this distinction — it only tells you the number, not the reason.
               */
              stateReducer={(state, proposed, action) => {
                if (action.type === 'decrement' && state.quantity === 1) {
                  return { ...proposed, quantity: 0, removed: true };
                }
                // Skip 0 in every other direction: incrementing from 0 goes straight to 1.
                if (proposed.quantity === 0 && action.type === 'increment') {
                  return { ...proposed, quantity: 1 };
                }
                return proposed;
              }}
            />
            {removed ? (
              <p className="mt-2 text-xs text-emerald-600 dark:text-emerald-400">
                Cart line deleted. (In the real cart this would dispatch a Redux action.)
              </p>
            ) : null}
            <Log lines={customLog.lines} />
          </DemoPanel>
        </SplitView>

        <DemoPanel
          title="Consumer: “we sell beer in six-packs”"
          footer="Same component again. The consumer rewrote the step size without the component ever growing a `step` prop."
        >
          <QuantityStepper
            min={0}
            max={36}
            initialQuantity={6}
            onChange={report(sixPackLog.push)}
            stateReducer={(state, proposed, action) => {
              if (action.type === 'increment') {
                return { ...proposed, quantity: Math.min(36, state.quantity + 6) };
              }
              if (action.type === 'decrement') {
                return { ...proposed, quantity: Math.max(0, state.quantity - 6) };
              }
              return proposed;
            }}
          />
          <Log lines={sixPackLog.lines} />
        </DemoPanel>
      </DemoSection>

      <Takeaway variant="warning" title="The price you pay">
        <p>
          <strong>Your internal state shape and action types become public API.</strong> Every
          consumer&apos;s <code>stateReducer</code> is written against them. Rename{' '}
          <code>&apos;decrement&apos;</code> to <code>&apos;dec&apos;</code> and you have shipped a
          silent breaking change to code you cannot see. That is permanent, and it is the reason
          this pattern belongs in libraries with many consumers, not in a component two screens
          use.
        </p>
        <p>
          <strong>Try the cheaper inversion first.</strong> A controlled component with{' '}
          <code>value</code> + <code>onChange</code> already lets the parent reject or transform a
          value. Reach for the state reducer only when the consumer must branch on{' '}
          <em>which action</em> caused the change — as “decrement at 1 means delete, but typing 0
          means clamp” does.
        </p>
      </Takeaway>
    </div>
  );
}

export default StateReducerDemo;
