/**
 * Every Recharts part the site draws with, in ONE module that is only ever loaded with
 * `import()` (see `loadRecharts` in LazyResponsiveContainer.tsx).
 *
 * ⚡ 2026-12-20 (owner: "load it faster on a slow phone"). Recharts was about 150 KB of the
 * stock page's first download, though the page's first screen draws nothing with it: the
 * price and drawdown charts use lightweight-charts, and every Recharts chart sits lower
 * down or in another tab. Loading it here, when a chart is about to be drawn, takes it off
 * the path to the page's first screen.
 *
 * ⚠️ Import a part from here only through `loadRecharts` / the `(R) => …` children of
 * `LazyResponsiveContainer` and `WithRecharts`. A static `import … from 'recharts'` anywhere
 * on a page puts the whole library back on that page's first download, and nothing errors:
 * `e2e/recharts-lazy.spec.ts` reads the source and fails on one.
 */
export {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  Pie,
  PieChart,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts';
