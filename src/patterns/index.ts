/**
 * The React Patterns & Concepts Lab.
 *
 * Every pattern here is demonstrated with a working e-commerce example and carries an honest
 * "when to use / when NOT to" comment — including saying plainly when a pattern is legacy and
 * what replaced it.
 *
 * The registry (`./registry`) is what a shell page maps over to build its nav; its `Component`
 * fields are `lazy()` so each demo is its own chunk. Import the pieces directly from here when
 * you want the implementation rather than the demo.
 */

/* Registry — for the shell page. */
export {
  PATTERN_REGISTRY,
  PATTERN_CATEGORIES,
  getPatternById,
  getPatternsByCategory,
  type PatternEntry,
  type PatternCategory,
} from './registry';

/* Component patterns */
export * from './hoc';
export * from './render-props';
export * from './compound';

/* State patterns */
export * from './controlled-uncontrolled';
export * from './state-reducer';
export * from './provider';

/* Performance */
export * from './performance';

/* Error handling */
export * from './error-handling';

/* Hooks showcase */
export * from './hooks-showcase';

/* Shared demo furniture (local to the lab — deliberately NOT in @/components/ui). */
export {
  DemoSection,
  DemoPanel,
  Metric,
  MetricGrid,
  SplitView,
  Takeaway,
} from './_shared/DemoShell';
export {
  makeProducts,
  SMALL_CATALOGUE,
  LARGE_CATALOGUE,
  CATEGORY_OPTIONS,
  formatPrice,
  type DemoProduct,
} from './_shared/demoData';
