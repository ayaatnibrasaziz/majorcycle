import Link from 'next/link';

import { DataTable } from '@/components/articles/DataTable';
import { FallByMarketFigure } from '@/components/articles/FallByMarketFigure';
import type { ArticleSlug } from '@/lib/articles';

/**
 * Article bodies and figures, keyed by slug.
 *
 * ⚠️ **`Record<ArticleSlug, …>` is the guard.** Register an article in
 * `lib/articles.ts` and forget to write its body, and this file stops compiling.
 * The failure that prevents is a page which renders its heading, its answer and
 * its disclaimer perfectly and then simply stops — the shape CLAUDE.md 11j is
 * about, where a missing section looks entirely deliberate and no assertion
 * fires. Here it is a type error before anything ships.
 *
 * ⚠️ **TSX, never parsed HTML.** No `dangerouslySetInnerHTML` and no Markdown
 * renderer anywhere near this file. An article is a React module, so there is no
 * string of markup for anything to be injected into.
 *
 * ── Why the numbers here are HARD-CODED, which is the opposite of the Learn rule
 *
 * `learn/content.tsx` reads every figure from the nightly snapshot, because an
 * explainer describes how the product behaves TODAY and a typed-in number would
 * quietly go stale. An article is the other thing: a measurement taken on a
 * stated day, published with that day beside it. If these figures moved with the
 * market the piece would stop being a record of anything — and the sentence
 * "as at 27 August 2026" would become false while every number still looked
 * plausible.
 *
 * ⚠️ So the guarantee is different in kind, and it is a WORKBOOK rather than a
 * live read: `reference/how-far-do-asx-shares-fall-WORKING.xlsx` (removed 2026-11-13 by the owner; still in git history) holds the full
 * study, every published figure as a live formula over the underlying rows, so
 * each one can be re-derived rather than taken on trust. Re-taking a measurement
 * is an edit to the article, never a data refresh (CLAUDE.md 11k).
 *
 * ⚠️ **No italics anywhere in a body** (owner, 2026-08-29): emphasis is carried
 * by `<strong>` and by sentence construction. Long runs of italic prose read as
 * machine-written.
 */

/** The window every figure in the first article is measured over. */
const STUDY_START = '1 January 2000';
const STUDY_END = '27 August 2026';

/**
 * The ASX depth ladder — ONE copy, printed by two articles.
 *
 * ⚠️ CLAUDE.md 11c. The recovery article prints all five columns; the ASX
 * ranking article prints two of them as the base rate under its table. Typed
 * twice, they would be two copies of one measurement free to drift — and they
 * already did once in the drafts, where the same band read 20.5 in one file and
 * 20.4 in the other. Nothing about that looks wrong on either page.
 *
 * `back` and `down` are the same falls counted two ways and must sum to 100.
 * Only the falls with a full five years behind them are counted: 374 of the 490
 * shallowest down to 153 of the deepest.
 */
const ASX_DEPTH_LADDER = [
  { depth: '20% to 30%', n: '489', wait: '4 months', back: '100%', down: '0%' },
  { depth: '30% to 40%', n: '254', wait: '9 months', back: '99%', down: '1%' },
  { depth: '40% to 50%', n: '157', wait: '1.5 years', back: '94%', down: '6%' },
  { depth: '50% to 70%', n: '190', wait: '2.9 years', back: '73%', down: '27%' },
  { depth: 'More than 70%', n: '170', wait: '8.3 years', back: '33%', down: '67%' },
] as const;

/**
 * The ASX tech article (2026-10-17) — its own measurement date.
 *
 * ⚠️ A DIFFERENT study from the four above, taken seven weeks later, so it has
 * its own date constant rather than borrowing `STUDY_END`. Every figure below is
 * asserted against the draft by `reference/article-drafts/verify/assert_tech.py`,
 * which re-derives it from `reference/asx-tech-2026-10-15-DATA.json.gz`.
 *
 * ⚠️ These are NOT the `ASX_DEPTH_LADDER` figures and must not be merged with
 * them: same method, different date and different index membership, so the
 * whole-index columns differ slightly (CLAUDE.md 11k).
 */
const TECH_AS_AT = '15 October 2026';

/**
 * The Netflix results piece: share prices are at the close of the first full session
 * after the results. Netflix's own figures (revenue, forecasts, buybacks) are from its
 * letter of 20 October and do not move with this date.
 */
const NFLX_AS_AT = '21 October 2026';

/** [company, below its one-year high, normally falls, times its normal, deepest on record] */
const TECH_NORMAL_FALLS = [
  ['Netwealth', '−53.2%', '−20.7%', '2.6×', '−49.4%'],
  ['Xero', '−63.3%', '−25.2%', '2.5×', '−67.4%'],
  ['PEXA', '−60.4%', '−24.4%', '2.5×', '−61.4%'],
  ['NEXTDC', '−47.2%', '−19.8%', '2.4×', '−48.8%'],
  ['Iress', '−45.4%', '−19.6%', '2.3×', '−55.1%'],
  ['WiseTech Global', '−60.1%', '−26.6%', '2.3×', '−76.2%'],
  ['Life360', '−63.1%', '−32.6%', '1.9×', '−82.8%'],
  ['Silex Systems', '−67.9%', '−40.3%', '1.7×', '−87.4%'],
  ['Elsight', '−63.9%', '−39.5%', '1.6×', '−76.6%'],
  ['Weebit Nano', '−72.3%', '−47.1%', '1.5×', '−81.2%'],
  ['Technology One', '−22.4%', '−19.6%', '1.1×', '−73.9%'],
  ['Megaport', '−32.6%', '−30.1%', '1.1×', '−78.0%'],
  ['Codan', '−13.5%', '−24.5%', '0.5×', '−83.2%'],
  ['Block', '−12.0%', '−32.0%', '0.4×', '−58.7%'],
  ['Data#3', '−5.7%', '−20.6%', '0.3×', '−83.1%'],
] as const;

/** [company, 20% falls, came back, typical wait, longest wait, now below record, record set] */
const TECH_RECOVERIES = [
  ['Block', '2', '1', '1 month', '1 month', '−44.2%', 'Mar 2022'],
  ['Codan', '9', '9', '5 months', '5.4 years', '—', '—'],
  ['Data#3', '11', '11', '1.2 years', '4.9 years', '—', '—'],
  ['Elsight', '7', '6', '1 month', '7.6 years', '−63.1%', 'Jun 2026'],
  ['Iress', '9', '8', '1.4 years', '2.1 years', '−58.4%', 'Aug 2021'],
  ['Life360', '4', '3', '1.9 years', '2.3 years', '−65.9%', 'Oct 2025'],
  ['Megaport', '9', '8', '4 months', '4.8 years', '−30.0%', 'Oct 2026'],
  ['NEXTDC', '8', '7', '1.0 years', '2.9 years', '−52.0%', 'Jul 2024'],
  ['Netwealth', '6', '5', '9 months', '3.0 years', '−58.1%', 'Aug 2025'],
  ['PEXA', '1', '0', '—', '—', '−68.7%', 'Jan 2022'],
  ['Silex Systems', '5', '4', '6 months', '5.3 years', '−73.0%', 'Jun 2007'],
  ['Technology One', '11', '10', '8 months', '6.6 years', '−27.2%', 'Jun 2025'],
  ['Weebit Nano', '7', '6', '8 months', '2.8 years', '−71.9%', 'Mar 2023'],
  ['WiseTech Global', '8', '7', '6 months', '1.9 years', '−75.0%', 'Nov 2024'],
  ['Xero', '7', '6', '7 months', '4.2 years', '−70.3%', 'Jun 2025'],
] as const;

/** [how far it fell, tech typical wait, tech back within 5y, whole typical wait, whole back within 5y] */
const TECH_DEPTH_LADDER = [
  ['20% to 30%', '3 months', '100%', '3 months', '100%'],
  ['30% to 40%', '6 months', '100%', '8 months', '99%'],
  ['40% to 50%', '8 months', '100%', '1.4 years', '94%'],
  ['50% to 70%', '2.8 years', '89%', '3.0 years', '72%'],
  ['More than 70%', '4.9 years', '58%', '7.7 years', '33%'],
] as const;

export const ARTICLE_BODIES: Record<ArticleSlug, () => React.ReactNode> = {
  'how-far-do-asx-shares-fall': () => (
    <>
      <p>
        You have probably read a frightening statistic about shares. That the typical
        company’s worst fall runs to <strong>85%</strong>. That{' '}
        <strong>more than half</strong> never get back to their old high.
      </p>
      <p>
        Both come from a Morgan Stanley study of more than 6,500 US companies, and
        both are true. The comforting explanation — that numbers like these must be
        dragged down by tiny speculative businesses — is not. The same study found
        that America’s six greatest wealth creators, Apple and Microsoft and
        Nvidia among them, averaged a worst fall of <strong>80.3%</strong>. Almost
        exactly everybody else. Our own figures agree: Apple fell 81%, Nvidia 90%.
      </p>
      <p>The giants are not exempt.</p>
      <p>
        But that statistic answers a question you are probably not asking. It answers
        how bad it has ever got — one catastrophe per company, measured from an
        all-time peak. When something you own drops 12% over a few weeks, you are
        asking something much smaller and far more useful:{' '}
        <strong>is this normal?</strong>
      </p>
      <p>Nobody had answered that for Australian shares. So we did.</p>

      <h2>What we measured</h2>
      <p>
        Every company in the <strong>ASX 200</strong>, the <strong>S&P 500</strong>{' '}
        and the <strong>S&P/TSX 60</strong> — 761 in all — using daily prices from{' '}
        {STUDY_START} to {STUDY_END}.
      </p>
      <p>
        For each one we found every pullback deeper than 5% and took the average
        depth. One number per company: its <strong>typical fall</strong>.
      </p>
      <p>Two things are worth being precise about, because they change what the number means:</p>
      <ul>
        <li>
          A fall is measured from the company’s highest point in the previous
          year, not from an all-time record. That makes it a question about ordinary
          setbacks, and therefore not the same measure as the 85% above.
        </li>
        <li>
          We start in 2000 because that is where our price history is complete for all
          three countries. It still covers the dot-com crash, the global financial
          crisis and COVID.
        </li>
      </ul>

      <h2>The headline number</h2>
      <DataTable
        caption="Typical fall, whole index, 2000 to 2026"
        columns={[
          { key: 'index', label: 'Index' },
          { key: 'fall', label: 'Typical fall', numeric: true },
        ]}
        rows={[
          { cells: { index: 'ASX 200', fall: '−21.7%' }, emphasis: true },
          { cells: { index: 'S&P 500', fall: '−18.9%' } },
          { cells: { index: 'S&P/TSX 60', fall: '−15.7%' } },
        ]}
      />
      <p>
        Read plainly, that says Australian shares fall harder than American ones, and
        a lot harder than Canadian ones.
      </p>
      <p>It is the wrong conclusion, and the reason is worth more than the number.</p>

      <h2>Why the headline misleads</h2>
      <p>
        The three indexes are not the same shape. The TSX 60 holds sixty of
        Canada’s largest companies; the ASX 200 holds two hundred, reaching much
        further down into mid-sized businesses — and smaller companies fall harder
        everywhere.
      </p>
      <p>So we compared like with like: the sixty largest companies in each index.</p>
      <DataTable
        caption="Typical fall, sixty largest companies only"
        columns={[
          { key: 'index', label: 'Largest 60 only' },
          { key: 'fall', label: 'Typical fall', numeric: true },
        ]}
        rows={[
          { cells: { index: 'ASX 200', fall: '−18.5%' }, emphasis: true },
          { cells: { index: 'S&P 500', fall: '−19.2%' } },
          { cells: { index: 'S&P/TSX 60', fall: '−15.7%' } },
        ]}
      />
      <p>
        The gap does not narrow. It <strong>reverses.</strong> Australia’s sixty
        biggest listed companies have fallen slightly less than America’s sixty
        biggest.
      </p>
      <p>
        The difference was never really about Australia. It was about what the ASX 200
        holds.
      </p>

      <h2>Where Australia is genuinely different</h2>
      <p>
        One difference survives the like-for-like test, and it is much larger than the
        rest.
      </p>
      <DataTable
        caption="Typical fall by sector, whole index. A dash means the index holds too few companies in that sector for a median worth printing."
        columns={[
          { key: 'sector', label: 'Sector' },
          { key: 'au', label: 'ASX 200', numeric: true },
          { key: 'us', label: 'S&P 500', numeric: true },
          { key: 'ca', label: 'TSX 60', numeric: true },
        ]}
        rows={[
          { cells: { sector: 'Real Estate', au: '−16.0%', us: '−17.3%', ca: '—' } },
          { cells: { sector: 'Financial Services', au: '−18.5%', us: '−18.3%', ca: '−14.8%' } },
          { cells: { sector: 'Healthcare', au: '−19.1%', us: '−18.5%', ca: '—' } },
          { cells: { sector: 'Consumer Cyclical', au: '−19.7%', us: '−21.7%', ca: '−16.3%' } },
          { cells: { sector: 'Communication Services', au: '−20.3%', us: '−21.4%', ca: '—' } },
          { cells: { sector: 'Consumer Defensive', au: '−20.4%', us: '−15.0%', ca: '−13.4%' } },
          { cells: { sector: 'Industrials', au: '−21.7%', us: '−17.8%', ca: '−14.2%' } },
          { cells: { sector: 'Technology', au: '−24.6%', us: '−22.1%', ca: '−23.0%' } },
          { cells: { sector: 'Energy', au: '−25.5%', us: '−21.3%', ca: '−19.2%' } },
          {
            cells: { sector: 'Basic Materials', au: '−30.7%', us: '−19.7%', ca: '−23.8%' },
            emphasis: true,
          },
          // Last, because the column the table is sorted on is empty: the ASX 200
          // holds three utilities, below the five-company floor. Printed rather
          // than dropped, so a reader can see the sector exists and that
          // Australia is the market too small to answer for it.
          { cells: { sector: 'Utilities', au: '—', us: '−14.8%', ca: '—' } },
        ]}
      />
      <p>
        Most of these rows are ordinary differences. Australia runs a little deeper
        in about half of them — two to five points — and shallower in property,
        consumer cyclicals and communication services. Financial services land
        within a fifth of a point of each other.
      </p>
      <p>
        Two rows are not ordinary. In both, the sector label is describing
        something other than what a reader would assume.
      </p>

      <h3>Basic Materials is not comparing the same thing</h3>
      <p>
        Basic Materials looks like the big one, and the sector label hides why. In
        Australia it is 50 of the 201 companies, and{' '}
        <strong>44 of those 50 are miners</strong>. In the S&P 500 the same sector
        is 20 companies out of 500, and <strong>only two of them are miners</strong> —
        Freeport-McMoRan and Newmont. The rest make paint, fertiliser, industrial
        gases, cement and packaging.
      </p>
      <p>
        So −30.7% against −19.7% is not Australian miners against American miners. It
        is Australian miners against American chemical companies.
      </p>
      <p>
        Counted properly — every company that digs ore, coal or uranium out of the
        ground, wherever the sector labels happen to file it — the three indexes look
        like this:
      </p>
      <DataTable
        caption="Mining companies in each index. Coal and uranium miners are filed under Energy rather than Basic Materials, and are counted here."
        columns={[
          { key: 'index', label: 'Index' },
          { key: 'n', label: 'Miners', numeric: true },
          { key: 'fall', label: 'Typical fall', numeric: true },
        ]}
        rows={[
          { cells: { index: 'ASX 200', n: '50 of 201', fall: '−31.8%' }, emphasis: true },
          { cells: { index: 'S&P/TSX 60', n: '8 of 60', fall: '−23.8%' } },
          { cells: { index: 'S&P 500', n: '2 of 500', fall: 'too few to average' } },
        ]}
      />
      <p>
        The two fifties are a coincidence rather than the same fifty. Six of the
        Basic Materials companies do not mine anything — two make explosives and sell
        them to miners, the others make steel, building products or recycle metal —
        and six miners sit under Energy instead: three coal, three uranium.
      </p>
      <p>
        A quarter of the Australian index is mining. Four in a thousand of the
        American one is. That is the difference the headline was picking up — not a
        national temperament, but a stock exchange built on top of a resources
        economy.
      </p>
      <p>
        It also explains the Energy row above. Three of Australia’s coal miners
        and three of its uranium companies sit there rather than in Basic Materials,
        which is why that row runs deeper than America’s too.
      </p>

      <h3>Financial Services is not the banks</h3>
      <p>
        Financial Services reads as “the banks”. Mostly it is not. In the ASX 200 it
        is 28 companies, of which <strong>seven are banks</strong>; the rest are
        insurers, fund managers, an exchange, a share registry and a buy-now-pay-later
        lender. In the S&P 500 it is 70 companies, of which{' '}
        <strong>fourteen are banks</strong> — the others include Visa, Mastercard,
        Berkshire Hathaway and every large American insurer.
      </p>
      <p>
        So −18.5% against −18.3% is not a fact about banks. Counted as banks alone,
        the three markets separate:
      </p>
      <DataTable
        caption="Banks only — the companies our data files under Banks, rather than the whole Financial Services sector. National Bank of Canada is absent because the provider no longer classifies it; including it at −12.9% would make the Canadian figure −13.7%."
        columns={[
          { key: 'index', label: 'Index' },
          { key: 'n', label: 'Banks', numeric: true },
          { key: 'fall', label: 'Typical fall', numeric: true },
        ]}
        rows={[
          { cells: { index: 'ASX 200', n: '7 of 201', fall: '−15.6%' }, emphasis: true },
          { cells: { index: 'S&P 500', n: '14 of 500', fall: '−20.2%' } },
          { cells: { index: 'S&P/TSX 60', n: '5 of 60', fall: '−14.0%' } },
        ]}
      />
      <p>
        Australian banks fall about four and a half points less than American ones in
        an ordinary pullback, and Canadian banks less again. That is the opposite of
        what the Financial Services row suggests, and it is the sector label doing the
        misleading rather than the data.
      </p>
      <p>
        Two names are arguable. Macquarie is filed under capital markets rather than
        banks, and Judo Capital under banks. Swap either for the other and the
        Australian figure does not move: it stays on NAB at −15.6%.
      </p>

      <h2>Banks and miners, side by side</h2>
      <p>The clearest view is inside Australia alone. First the banks:</p>
      <DataTable
        // ⚠️ The SAME widths as the miners table below, and that is the point:
        // the prose says "on the same scale", and a reader cannot run their eye
        // down two columns that do not line up. Left to size themselves, these
        // two put Typical fall 43.6px apart.
        wrapHeaders
        minWidth="440px"
        caption="Australian banks, typical fall and worst fall since 2000"
        columns={[
          { key: 'name', label: 'Bank', width: '46%' },
          { key: 'typical', label: 'Typical fall', numeric: true, width: '27%' },
          { key: 'worst', label: 'Worst since 2000', numeric: true, width: '27%' },
        ]}
        rows={[
          { cells: { name: 'Commonwealth Bank', typical: '−14.3%', worst: '−52.7%' } },
          { cells: { name: 'Westpac', typical: '−14.8%', worst: '−51.7%' } },
          { cells: { name: 'ANZ', typical: '−15.5%', worst: '−53.1%' } },
          {
            cells: { name: 'NAB — median', typical: '−15.6%', worst: '−53.9%' },
            emphasis: true,
          },
          { cells: { name: 'Bendigo & Adelaide', typical: '−16.9%', worst: '−56.4%' } },
          { cells: { name: 'Bank of Queensland', typical: '−18.5%', worst: '−62.0%' } },
          { cells: { name: 'Macquarie', typical: '−19.0%', worst: '−74.2%' } },
        ]}
      />
      <p>And then the miners, on the same scale:</p>
      <DataTable
        // The same three widths as the banks table above — see the note there.
        wrapHeaders
        minWidth="440px"
        caption="Australian miners, typical fall and worst fall since 2000"
        columns={[
          { key: 'name', label: 'Miner', width: '46%' },
          { key: 'typical', label: 'Typical fall', numeric: true, width: '27%' },
          { key: 'worst', label: 'Worst since 2000', numeric: true, width: '27%' },
        ]}
        rows={[
          { cells: { name: 'BHP', typical: '−16.9%', worst: '−57.2%' } },
          { cells: { name: 'Rio Tinto', typical: '−17.0%', worst: '−80.4%' } },
          { cells: { name: 'South32', typical: '−23.4%', worst: '−63.7%' } },
          {
            cells: { name: 'Mineral Resources — median', typical: '−25.6%', worst: '−81.9%' },
            emphasis: true,
          },
          { cells: { name: 'Northern Star', typical: '−27.0%', worst: '−83.3%' } },
          { cells: { name: 'Fortescue', typical: '−27.8%', worst: '−90.2%' } },
          { cells: { name: 'IGO', typical: '−28.4%', worst: '−86.8%' } },
        ]}
      />
      <p>
        A typical mining pullback is about <strong>1.6 times</strong> as deep as a
        typical banking one.
      </p>
      <p>
        The wrinkle is at the top of that second table.{' '}
        <strong>BHP and Rio Tinto sit with the banks, not with the miners</strong> —
        both around −17%. The two giant diversified miners have been far steadier than
        the pure-play producers beneath them. “Mining is volatile” is true
        of the sector, and not especially true of its two largest members.
      </p>

      <h2>What this does not tell you</h2>
      <p>
        A great deal. These are averages over twenty-six years, and an average is not
        a forecast. Every bank above typically falls around 15%, and every one of them
        has at some point fallen more than 50%.
      </p>
      <p>
        When those falls happened is worth noticing too. Six of those seven worst
        falls came in the global financial crisis.{' '}
        <strong>Westpac’s came in March 2020</strong>, in the COVID crash — the
        worst moment in a company’s history is not always the one you would
        guess.
      </p>
      <p>
        Nor does a deeper typical fall mean a worse investment. It means a bumpier
        one. Fortescue has the deepest single fall in that table, −90.2%. It has also
        compounded at roughly <strong>37% a year</strong> since 2000, more than
        anything else named here — though from a very low base, since it began the
        period as a small explorer rather than the iron ore producer it is today.
      </p>
      <p>
        What the typical fall gives you is <strong>context for a fall in progress</strong>.
        A share down 12% is doing something ordinary if it usually falls 20%, and
        something unusual if it usually falls 6%. That is the one thing a headline
        percentage can never tell you.
      </p>
      <p>
        That idea has a little more behind it. We have unpacked it in{' '}
        <Link href="/learn/what-is-a-drawdown">what a drawdown is</Link> and{' '}
        <Link href="/learn/own-history-vs-market-average">
          why a company’s own history beats the market average
        </Link>
        .
      </p>
    </>
  ),
  'how-long-does-an-asx-share-take-to-recover': () => (
    <>
      <h2>Half get back inside a year</h2>
      <p>
        We took the 201 companies in the ASX 200 today and read every daily price
        back to January 2000. Whenever a company’s share price dropped 20% or more
        below its own previous high, we started a clock and stopped it on the day
        the price got back to that high.
      </p>
      <p>
        That happened <strong>1,260 times</strong> across <strong>198</strong> of
        the 201 companies. Only three have never once been 20% below their own
        high — Coles, Dalrymple Bay Infrastructure and The Lottery Corporation,
        all of which listed recently enough that they have not yet met a bad year.
      </p>
      <p>Of those 1,260 falls:</p>
      <DataTable
        caption={`Share of ASX 200 falls back at the old price, ${STUDY_START} to ${STUDY_END}`}
        columns={[
          { key: 'within', label: 'Back to the old price within' },
          { key: 'share', label: 'Share of falls', numeric: true },
        ]}
        rows={[
          { cells: { within: '1 year', share: '51.7%' }, emphasis: true },
          { cells: { within: '2 years', share: '68.5%' } },
          { cells: { within: '3 years', share: '75.9%' } },
          { cells: { within: '5 years', share: '84.4%' } },
          { cells: { within: '10 years', share: '91.2%' } },
        ]}
      />
      <p>
        Each row only counts falls that have had that much time to run. A fall that
        started in 2024 cannot tell you anything about ten-year recoveries, so it is
        left out of the ten-year row rather than counted as a failure. The rows are
        built from 1,170 falls, then 1,107, 1,072, 946 and 650.
      </p>
      <p>
        <strong>And 156 falls, 12.4% of them, are still below their old price today.</strong>{' '}
        That number needs care, because most of those are simply recent. Sixty-three
        of the 156 began less than a year ago and have not had time to do anything
        yet. The ones worth worrying about are the old ones:{' '}
        <strong>
          45 falls, 3.6% of the total, have been under water for more than five
          years.
        </strong>
      </p>

      <h2>The depth of the fall decides almost everything</h2>
      <p>
        The single most useful thing in this study is not the average. It is how
        fast the odds change with the size of the fall.
      </p>
      <DataTable
        wrapHeaders
        caption="Every ASX 200 fall since 2000, grouped by how far it fell. The last two columns are the same falls counted two ways, so they add to 100%."
        columns={[
          { key: 'depth', label: 'How far it fell' },
          { key: 'n', label: 'Falls', numeric: true },
          { key: 'wait', label: 'Typical wait', numeric: true },
          { key: 'back', label: 'Back within 5 years', numeric: true },
          { key: 'down', label: 'Still down 5 years on', numeric: true },
        ]}
        rows={ASX_DEPTH_LADDER.map((r, i) => ({
          cells: r,
          emphasis: i === ASX_DEPTH_LADDER.length - 1,
        }))}
      />
      <p>
        The last two columns are the same falls counted two ways, so they add to
        100%. They cover only the falls old enough to be judged — those with a
        full five years of history behind them, which is 376 of the 489 shallow
        ones down to 153 of the deepest.
      </p>
      <p>
        A 25% fall is close to routine: every single one that had five years to
        recover, did. Not one exception in 376. A fall past 70% is a different
        animal — two thirds of those were still below the old price five years
        later.
      </p>
      <p>
        This is also where the “still under water” falls are concentrated. Of the
        45 Australian falls that have been under water for more than five years,{' '}
        <strong>38 of them are falls of more than 70%</strong>, and not a single
        one is a fall of less than 40%.
      </p>
      <p>
        The useful way to read this is that the first half of a big fall and the
        second half are not the same event. Going from down 20% to down 50%
        stretches the typical wait about four times, from 4 months to 1.5 years.
        Going past 70% nearly triples it again, from 2.9 years to 8.3 years.
      </p>

      <h2>Australian shares take longer than American ones</h2>
      <p>Australia is the slowest of the three markets we cover, on both measures.</p>
      <DataTable
        wrapHeaders
        minWidth="600px"
        caption="Every 20% fall in each index since 2000. “Down over 5 years” counts the falls that have been below their old price for more than five years."
        columns={[
          { key: 'index', label: 'Index', width: '17%' },
          { key: 'wait', label: 'Typical wait', numeric: true, width: '23%' },
          { key: 'y1', label: 'Back within 1 year', numeric: true, width: '20%' },
          { key: 'now', label: 'Still down today', numeric: true, width: '20%' },
          { key: 'old', label: 'Down over 5 years', numeric: true, width: '20%' },
        ]}
        rows={[
          {
            cells: {
              index: 'ASX 200',
              wait: 'about 11 months',
              y1: '51.7%',
              now: '12.4%',
              old: '3.6%',
            },
            emphasis: true,
          },
          {
            cells: {
              index: 'S&P 500',
              wait: 'about 10 months',
              y1: '54.1%',
              now: '8.5%',
              old: '0.8%',
            },
          },
          {
            cells: {
              index: 'TSX 60',
              wait: 'about 10 months',
              y1: '55.9%',
              now: '6.2%',
              old: '0.3%',
            },
          },
        ]}
      />
      <p>
        The last column is the one that separates the three markets. Australia has
        45 falls that have stayed under water for more than five years; the United
        States, with three times as many falls in the sample, has 32.
      </p>
      <p>
        The obvious suspicion is that this is really about company size, and in{' '}
        <Link href="/articles/how-far-do-asx-shares-fall">
          How far do ASX shares actually fall?
        </Link>{' '}
        that turned out to be the whole story: Australian shares look like they
        fall harder than American ones, and once you compare the sixty biggest in
        each, the gap reverses.
      </p>
      <p>
        <strong>Here it does not reverse.</strong> Comparing the sixty largest
        companies in each index, the Australian ones still take longer and still
        leave more falls unrecovered — a typical wait of 0.82 years against 0.71
        in the United States, and 10.1% still down against 7.1%. Matching for size
        narrows the gap. It does not close it.
      </p>

      <h2>Property is where falls go to die</h2>
      <p>
        Inside the Australian market, the differences between industries are far
        larger than the difference between countries.
      </p>
      <DataTable
        wrapHeaders
        caption="Australian groups compared. Miners are counted as the companies that actually mine, which is not the same as the Basic Materials sector."
        columns={[
          { key: 'group', label: 'Group' },
          { key: 'n', label: 'Companies', numeric: true },
          { key: 'wait', label: 'Typical wait', numeric: true },
          { key: 'back', label: 'Back within 5 years', numeric: true },
          { key: 'now', label: 'Still down today', numeric: true },
        ]}
        rows={[
          {
            cells: { group: 'Miners', n: '50', wait: '6 months', back: '84%', now: '11.8%' },
          },
          { cells: { group: 'Banks', n: '7', wait: '1.4 years', back: '84%', now: '14.0%' } },
          {
            cells: {
              group: 'Listed property',
              n: '19',
              wait: '2.9 years',
              back: '61%',
              now: '19.6%',
            },
            emphasis: true,
          },
        ]}
      />
      <p>
        Miners fall the furthest of any Australian group, which is what{' '}
        <Link href="/articles/how-far-do-asx-shares-fall">
          How far do ASX shares actually fall?
        </Link>{' '}
        measured, and they also climb back the fastest. Commodity prices turn, and
        the share price turns with them.
      </p>
      <p>
        Property does the opposite. Eleven property falls of 20% or more are still
        below their old price, and four of those have been that way for more than
        five years — the highest rate of any Australian group. The GPT Group
        peaked in February 2007, fell 93%, and is still about 18% below that price
        more than nineteen years later. Lendlease peaked in August 2018 and now
        trades 83% below it. The reason is that property trusts answer a crash by
        issuing new shares, often at a heavy discount, and an investor who owned
        the shares before that cannot get back to where they started no matter
        what the buildings are worth afterwards.
      </p>

      <h2>What “recovered” means here, exactly</h2>
      <p>
        Two things are worth being precise about, because they change the answer.
      </p>
      <p>
        <strong>Dividends count.</strong> Our prices are adjusted for dividends, so
        “back to the old price” means back to where you started including the
        income along the way. That matters most for the highest-yielding shares.
        Across the largest ASX companies, 86.7% of falls recovered on that basis
        against 81.8% on the share price alone. Westpac’s typical fall took 2.1
        years to recover with dividends counted and 5.1 years without. If you check
        one of these against a price chart, the chart will show a later date,
        because the chart does not show the income.
      </p>
      <p>
        <strong>We measure from the day it was 20% down</strong>, not from the peak
        — that is the day a holder actually notices, and the more useful clock.
      </p>

      <h2>What this cannot tell you</h2>
      <p>
        These are the 201 companies in the ASX 200 <strong>today</strong>.
        Companies that fell and were dropped from the index are not here, and they
        did worse than the ones that stayed. So read this as “what the history of
        today’s large Australian companies looks like”, not as the odds facing any
        share you might buy. The true never-recovered figure across all Australian
        shares is certainly worse than 12.4%.
      </p>
      <p>
        It is also a description of the past, and the past has no obligation to
        repeat. Nothing here is advice about any particular company.
      </p>
    </>
  ),
  'asx-200-shares-furthest-below-their-highs': () => (
    <>
      <h2>Nearly half the index is down more than 20%</h2>
      <p>
        As at {STUDY_END}, the middle company in the ASX 200 sat{' '}
        <strong>17.5% below its own highest price of the past year</strong>. That
        is not a market-wide crash — the index itself is nowhere near down that
        much, because the largest companies are holding up better than the rest —
        but it does mean the typical listed Australian company has given back a
        meaningful part of its last year.
      </p>
      <DataTable
        caption={`How far the 201 ASX 200 companies sit below their own one-year highs, as at ${STUDY_END}`}
        columns={[
          { key: 'band', label: 'How far below its own one-year high' },
          { key: 'n', label: 'Companies', numeric: true },
        ]}
        rows={[
          { cells: { band: 'More than 10%', n: '144 of 201' } },
          { cells: { band: 'More than 20%', n: '88' }, emphasis: true },
          { cells: { band: 'More than 30%', n: '46' } },
          { cells: { band: 'More than 50%', n: '16' } },
          { cells: { band: 'Within 2% of the high', n: '6' } },
        ]}
      />
      <p>
        Six companies out of 201 are near their high. That is the number worth
        sitting with.
      </p>

      <h2>The fifteen furthest down</h2>
      <DataTable
        wrapHeaders
        minWidth="560px"
        caption="The fifteen ASX 200 companies furthest below their own one-year high. The second column measures the same close against the company’s best price since 2000."
        columns={[
          { key: 'rank', label: '#', width: '7%' },
          { key: 'name', label: 'Company', width: '29%' },
          { key: 'y1', label: 'Below its 1-year high', numeric: true, width: '20%' },
          { key: 'all', label: 'Below its best since 2000', numeric: true, width: '24%' },
          { key: 'when', label: 'That peak was', alignRight: true, width: '20%' },
        ]}
        rows={[
          { cells: { rank: '1', name: 'Tuas', y1: '−74.0%', all: '−74.0%', when: 'Sep 2025' } },
          { cells: { rank: '2', name: 'DroneShield', y1: '−73.2%', all: '−73.2%', when: 'Oct 2025' } },
          { cells: { rank: '3', name: 'IperionX', y1: '−68.2%', all: '−68.2%', when: 'Oct 2025' } },
          { cells: { rank: '4', name: 'Vulcan Energy', y1: '−65.7%', all: '−84.5%', when: 'Sep 2021' } },
          { cells: { rank: '5', name: 'Life360', y1: '−64.2%', all: '−64.2%', when: 'Oct 2025' } },
          { cells: { rank: '6', name: 'WiseTech Global', y1: '−60.4%', all: '−71.9%', when: 'Nov 2024' } },
          { cells: { rank: '7', name: 'Pantoro Gold', y1: '−58.9%', all: '−68.0%', when: 'Mar 2011' } },
          { cells: { rank: '8', name: 'Generation Development', y1: '−58.1%', all: '−58.1%', when: 'Oct 2025' } },
          { cells: { rank: '9', name: 'Liontown', y1: '−56.8%', all: '−64.2%', when: 'Jun 2023' } },
          { cells: { rank: '10', name: 'Cochlear', y1: '−53.7%', all: '−59.3%', when: 'Jul 2024' } },
          { cells: { rank: '11', name: 'Austal', y1: '−53.4%', all: '−53.4%', when: 'Jan 2026' } },
          { cells: { rank: '12', name: 'PEXA Group', y1: '−52.1%', all: '−61.1%', when: 'Jan 2022' } },
          { cells: { rank: '13', name: '4DMedical', y1: '−51.8%', all: '−51.8%', when: 'Mar 2026' } },
          { cells: { rank: '14', name: 'Judo Capital', y1: '−51.0%', all: '−60.2%', when: 'Nov 2021' } },
          { cells: { rank: '15', name: 'Xero', y1: '−50.8%', all: '−58.4%', when: 'Jun 2025' } },
        ]}
      />
      <p>
        Fifteenth place is a coin toss: Xero and ARB Corporation are separated by
        seven hundredths of a percentage point, so read the bottom of
        this table as a group rather than as an order.
      </p>
      <p>
        The two columns say different things and the gap between them is the
        interesting part. Where they are identical — Tuas, DroneShield, IperionX,
        Life360, Generation Development, Austal and 4DMedical — the company’s best
        price ever was set within the last year, so the whole fall is recent. Where
        they differ, the company had already fallen before this year began: Vulcan
        Energy is 66% below its one-year high and 85% below its 2021 peak.
      </p>
      <p>
        Cochlear is the one most Australian readers will not expect. It is one of
        the country’s best-known medical device makers rather than a speculative
        miner, and it lost about 40% of its value in a single trading day on 22
        April 2026. Its market value now stands at about A$8.9 billion.
      </p>

      <h2>No industry was spared</h2>
      <p>
        This is what makes the current run different from an ordinary rotation. In
        most pullbacks one or two sectors carry the damage. Here almost every part
        of the market has a substantial share of its companies down more than 20%.
      </p>
      <p>
        The table below groups companies by their standard sector classification. A
        sector is a filing category, not a description of what a company actually
        does, so the commentary underneath names the companies rather than trusting
        the grouping.
      </p>
      <DataTable
        wrapHeaders
        caption="ASX 200 companies more than 20% below their own one-year high, by sector label. Two companies carry no sector in our data and are left out of this table only."
        columns={[
          { key: 'sector', label: 'Sector' },
          { key: 'n', label: 'In the index', numeric: true },
          { key: 'down', label: 'More than 20% down', numeric: true },
          { key: 'rate', label: 'Rate', numeric: true },
        ]}
        rows={[
          { cells: { sector: 'Technology', n: '13', down: '9', rate: '69%' }, emphasis: true },
          { cells: { sector: 'Communication Services', n: '12', down: '8', rate: '67%' } },
          { cells: { sector: 'Consumer Defensive', n: '9', down: '6', rate: '67%' } },
          { cells: { sector: 'Consumer Cyclical', n: '19', down: '11', rate: '58%' } },
          { cells: { sector: 'Real Estate', n: '19', down: '8', rate: '42%' } },
          { cells: { sector: 'Energy', n: '13', down: '6', rate: '46%' } },
          { cells: { sector: 'Healthcare', n: '13', down: '6', rate: '46%' } },
          { cells: { sector: 'Basic Materials', n: '50', down: '20', rate: '40%' } },
          { cells: { sector: 'Financial Services', n: '27', down: '8', rate: '30%' } },
          { cells: { sector: 'Industrials', n: '21', down: '5', rate: '24%' } },
          { cells: { sector: 'Utilities', n: '3', down: '0', rate: '0%' } },
        ]}
      />
      <p>Two of those rows are misleading if you read the label and stop there.</p>
      <p>
        <strong>Consumer Defensive is not the supermarkets.</strong> Six of its
        nine members are down more than 20%, which sounds like a warning about the
        most reliable corner of the market. The six are GrainCorp, a2 Milk,
        Treasury Wine Estates, Metcash, Endeavour and Elders — agriculture, dairy,
        wine and liquor. The two actual supermarkets are Woolworths, 4.0% below its
        high, and Coles, 3.5% below. They are among the steadiest shares in the
        entire index, and the sector label hides that completely.
      </p>
      <p>
        <strong>Financial Services is not the banks.</strong> The sector looks
        resilient at 30%, and the resilience belongs to the insurers: of the nine
        insurance companies, only one is more than 20% down. The banks are in the
        middle of the pack, with three of seven down more than a fifth — National
        Australia Bank, Westpac, and Judo Capital, which is much the smallest and
        much the worst at 51%. Commonwealth Bank is 15.1% below its own high.
      </p>
      <p>
        And on the mining sector, which is the largest single block in the market:
        counting the fifty companies that actually mine things — which is not the
        same as the fifty classified under Basic Materials —{' '}
        <strong>22 are more than 20% below their highs</strong>, a rate of 44%.
        That is at the index average rather than above or below it, which is itself
        worth noticing in a market this concentrated in mining.
      </p>

      <h2>What the history says about shares in this position</h2>
      <p>
        <Link href="/articles/how-long-does-an-asx-share-take-to-recover">
          How long does an ASX share take to recover?
        </Link>{' '}
        measured every 20% fall in this index since 2000 and how long each took to
        come back. That gives a base rate for the companies in the table above.
      </p>
      <DataTable
        caption="Every ASX 200 fall since 2000 with five full years of history behind it, grouped by how far it fell."
        columns={[
          { key: 'depth', label: 'The size of the fall' },
          { key: 'back', label: 'Back within 5 years', numeric: true },
          { key: 'down', label: 'Still down 5 years on', numeric: true },
        ]}
        rows={ASX_DEPTH_LADDER.map((r) => ({
          cells: { depth: r.depth, back: r.back, down: r.down },
        }))}
      />
      <p>
        The two columns are the same falls counted two ways, so they add to 100%.
        Both cover only the falls old enough to be judged — the ones with five full
        years of history behind them.
      </p>
      <p>
        Every company in the fifteen above sits in one of the bottom two rows:
        thirteen in the 50-to-70% band and two past 70%. On the record of the past
        twenty-six years, about a third of a group like that would still be below
        its old price five years from now, and most of the rest would take years
        rather than months.
      </p>
      <p>
        That cuts both ways, and it is the reason this list is a starting point for
        work rather than a conclusion. A deep fall is where the better
        opportunities have historically been found, and it is also where the
        permanent losses are. The list cannot tell you which of the two any
        particular company is. Only the business can.
      </p>

      <h2>How to read the numbers</h2>
      <p>
        The “one-year high” is the highest price the share actually traded at in
        the past 252 trading days. For a few companies on this list that high was
        set on a single day, so the fall looks larger than the experience of anyone
        who held through it. Where that matters, the second column — the distance
        below the best close since 2000 — is the steadier figure.
      </p>
      <p>Prices include dividends. Nothing here is advice about any company.</p>
    </>
  ),
  'sp-500-shares-furthest-below-their-highs': () => (
    <>
      <h2>An index near its high, holding a lot of companies that are not</h2>
      <p>
        As at {STUDY_END}, the middle company in the S&P 500 sat{' '}
        <strong>11.7% below its own highest price of the past year</strong>.
        Twenty-five companies were within 2% of their high.
      </p>
      <DataTable
        caption={`How far the S&P 500 companies sit below their own one-year highs, as at ${STUDY_END}`}
        columns={[
          { key: 'band', label: 'How far below its own one-year high' },
          { key: 'n', label: 'Companies', numeric: true },
        ]}
        rows={[
          { cells: { band: 'More than 10%', n: '283 of 499' } },
          { cells: { band: 'More than 20%', n: '143' }, emphasis: true },
          { cells: { band: 'More than 30%', n: '63' } },
          { cells: { band: 'More than 50%', n: '12' } },
          { cells: { band: 'Within 2% of the high', n: '25' } },
        ]}
      />
      <p>
        That is a much healthier picture than{' '}
        <Link href="/articles/asx-200-shares-furthest-below-their-highs">
          the ASX 200
        </Link>
        , where 44% of the index is more than 20% down against 29% here. But the
        American average conceals a bigger split than the Australian one.
      </p>

      <h2>The fifteen furthest down</h2>
      <DataTable
        wrapHeaders
        minWidth="560px"
        caption="The fifteen S&P 500 companies furthest below their own one-year high. The second column measures the same close against the company’s best price since 2000."
        columns={[
          { key: 'rank', label: '#', width: '7%' },
          { key: 'name', label: 'Company', width: '29%' },
          { key: 'y1', label: 'Below its 1-year high', numeric: true, width: '20%' },
          { key: 'all', label: 'Below its best since 2000', numeric: true, width: '24%' },
          { key: 'when', label: 'That peak was', alignRight: true, width: '20%' },
        ]}
        rows={[
          { cells: { rank: '1', name: 'The Trade Desk', y1: '−76.2%', all: '−90.5%', when: 'Dec 2024' } },
          { cells: { rank: '2', name: 'CoStar Group', y1: '−65.9%', all: '−69.0%', when: 'Oct 2021' } },
          { cells: { rank: '3', name: 'Fiserv', y1: '−62.1%', all: '−78.0%', when: 'Mar 2025' } },
          { cells: { rank: '4', name: 'Insulet', y1: '−59.6%', all: '−59.6%', when: 'Nov 2025' } },
          { cells: { rank: '5', name: 'AppLovin', y1: '−58.1%', all: '−58.1%', when: 'Sep 2025' } },
          { cells: { rank: '6', name: 'Boston Scientific', y1: '−57.4%', all: '−57.4%', when: 'Sep 2025' } },
          { cells: { rank: '7', name: 'Oracle', y1: '−55.6%', all: '−55.6%', when: 'Sep 2025' } },
          { cells: { rank: '8', name: 'Builders FirstSource', y1: '−55.5%', all: '−68.7%', when: 'Mar 2024' } },
          { cells: { rank: '9', name: 'Coinbase', y1: '−52.6%', all: '−57.1%', when: 'Jul 2025' } },
          { cells: { rank: '10', name: 'Zoetis', y1: '−51.1%', all: '−68.2%', when: 'Dec 2021' } },
          { cells: { rank: '11', name: 'Nike', y1: '−50.3%', all: '−76.7%', when: 'Nov 2021' } },
          { cells: { rank: '12', name: 'Intuit', y1: '−50.1%', all: '−56.8%', when: 'Jul 2025' } },
          { cells: { rank: '13', name: 'Lululemon', y1: '−49.1%', all: '−77.7%', when: 'Dec 2023' } },
          { cells: { rank: '14', name: 'Aptiv', y1: '−48.9%', all: '−74.9%', when: 'Nov 2021' } },
          { cells: { rank: '15', name: 'Charter Communications', y1: '−48.1%', all: '−82.0%', when: 'Sep 2021' } },
        ]}
      />
      <p>
        Two things stand out. The first is how many are household names rather than
        speculative small companies: Oracle, Nike, Intuit, Boston Scientific and
        Charter are among the largest businesses in the United States.
      </p>
      <p>
        The second is the gap between the columns. Nike is 50% below its one-year
        high and 77% below its 2021 peak, so this year’s fall is the latest
        instalment of a four-year decline rather than a new event. Oracle is the
        opposite: the two figures are identical because Oracle’s highest price ever
        was September 2025. It went up a very long way and gave all of it back
        inside twelve months.
      </p>

      <h2>The split is technology, and it is not the giants</h2>
      <DataTable
        wrapHeaders
        caption="S&P 500 companies more than 20% below their own one-year high, by sector label. One company carries no sector in our data and is left out of this table only."
        columns={[
          { key: 'sector', label: 'Sector' },
          { key: 'n', label: 'In the index', numeric: true },
          { key: 'down', label: 'More than 20% down', numeric: true },
          { key: 'rate', label: 'Rate', numeric: true },
        ]}
        rows={[
          { cells: { sector: 'Technology', n: '83', down: '44', rate: '53%' }, emphasis: true },
          { cells: { sector: 'Consumer Cyclical', n: '54', down: '25', rate: '46%' } },
          { cells: { sector: 'Communication Services', n: '24', down: '9', rate: '38%' } },
          { cells: { sector: 'Industrials', n: '74', down: '25', rate: '34%' } },
          { cells: { sector: 'Basic Materials', n: '20', down: '6', rate: '30%' } },
          { cells: { sector: 'Consumer Defensive', n: '32', down: '7', rate: '22%' } },
          { cells: { sector: 'Healthcare', n: '59', down: '10', rate: '17%' } },
          { cells: { sector: 'Real Estate', n: '30', down: '3', rate: '10%' } },
          { cells: { sector: 'Financial Services', n: '70', down: '8', rate: '11%' } },
          { cells: { sector: 'Utilities', n: '31', down: '3', rate: '10%' } },
          { cells: { sector: 'Energy', n: '21', down: '2', rate: '10%' } },
        ]}
      />
      <p>
        The obvious reading is that this is an artificial intelligence unwind, and
        the obvious reading is wrong. The companies most associated with that trade
        are holding up: Nvidia is 3.5% below its high, Microsoft 8.0%, Apple 8.6%,
        Amazon 10.8%. The damage is in the tier below them. Oracle is down 56%,
        Intuit 50%, Intel 35%.
      </p>
      <p>
        Of the fifty largest listings in the index, fourteen are more than 20% below
        their own high — so this is not only a small-company story either. Meta is
        27.5% below, Tesla 28.9%, Broadcom 24.8%.
      </p>
      <p>
        Meanwhile the oldest parts of the market are at their peaks. Visa is 1.5%
        below its high, Mastercard 1.6%, Marathon Petroleum 1.1%. Only two of
        twenty-one energy companies and three of thirty-one utilities are down more
        than 20%.
      </p>
      <p>
        Those three utilities are worth a sentence, because they are the exception
        that explains the rule. NRG, Vistra and Constellation Energy are
        independent power producers, and each had more than doubled in the two
        years before this fall — Vistra was up 162% and is now 36% below its high.
        They fell furthest because they had risen furthest, which is a different
        thing from a sector in trouble.
      </p>

      <h2>What the history says about shares in this position</h2>
      <p>
        <Link href="/articles/how-long-does-an-asx-share-take-to-recover">
          How long does an ASX share take to recover?
        </Link>{' '}
        measured every 20% fall in these indices since 2000 and how long it took to
        come back. For the S&P 500, 54% of falls were back within a year and 90%
        within five, and <strong>8.5% are still below their old price today</strong>.
      </p>
      <p>
        American falls have recovered faster and more reliably than Australian
        ones. The clearest version of that is the long stragglers: 0.8% of American
        falls have been under water for more than five years against 3.6% of
        Australian ones, and the gap survives matching the two markets for company
        size.
      </p>
      <p>
        But the base rate that matters for the table above is the one for deep
        falls rather than average ones. Within the S&P 500 itself:
      </p>
      <DataTable
        wrapHeaders
        caption="Every S&P 500 fall since 2000 with five full years of history behind it, grouped by how far it fell. The last two columns are the same falls counted two ways."
        columns={[
          { key: 'depth', label: 'The size of the fall' },
          { key: 'n', label: 'Falls', numeric: true },
          { key: 'back', label: 'Back within 5 years', numeric: true },
          { key: 'down', label: 'Still down 5 years on', numeric: true },
        ]}
        rows={[
          { cells: { depth: '20% to 30%', n: '1,630', back: '100%', down: '0%' } },
          { cells: { depth: '30% to 40%', n: '877', back: '99%', down: '1%' } },
          { cells: { depth: '40% to 50%', n: '512', back: '97%', down: '3%' } },
          { cells: { depth: '50% to 70%', n: '537', back: '79%', down: '21%' } },
          { cells: { depth: 'More than 70%', n: '296', back: '34%', down: '66%' }, emphasis: true },
        ]}
      />
      <p>
        The last two columns are the same falls counted two ways and add to 100%.
        Both use only the falls with five full years of history behind them.
      </p>
      <p>
        America’s advantage sits in the shallow and middle falls, not the deep
        ones. Once a company has fallen more than 70% the three markets look almost
        identical: about a third are back within five years in each of them, and
        the American edge only reappears over ten years, at 61% against Australia’s
        56%.
      </p>
      <p>
        Every company in the fifteen above has fallen more than 48%. Whatever else
        is true of them, they are in the part of the distribution where the
        outcomes are widest — both the best recoveries and the permanent losses
        live there. A list like this is a place to start reading company filings,
        not a conclusion.
      </p>

      <h2>How to read the numbers</h2>
      <p>
        The one-year high is the highest price actually traded in the past 252
        trading days; for a few companies here it was set on a single day. Prices
        include dividends. Figures are as at {STUDY_END} and will be out of date
        the moment the market opens again. Nothing here is advice about any
        company.
      </p>
    </>
  ),
  'tsx-60-shares-furthest-below-their-highs': () => (
    <>
      <h2>The calmest of the three markets</h2>
      <p>
        As at {STUDY_END}, the middle company in the S&P/TSX 60 sat{' '}
        <strong>10.2% below its own highest price of the past year</strong>.
      </p>
      <DataTable
        wrapHeaders
        caption={`The three markets on the same day, ${STUDY_END}`}
        columns={[
          { key: 'measure', label: 'Measure' },
          { key: 'au', label: 'ASX 200', numeric: true },
          { key: 'us', label: 'S&P 500', numeric: true },
          { key: 'ca', label: 'S&P/TSX 60', numeric: true },
        ]}
        rows={[
          {
            cells: {
              measure: 'Middle company is below its high by',
              au: '17.5%',
              us: '11.7%',
              ca: '10.2%',
            },
          },
          { cells: { measure: 'More than 20% below', au: '44%', us: '29%', ca: '17%' } },
          {
            cells: {
              measure: 'More than 50% below',
              au: '16 companies',
              us: '12 companies',
              ca: 'none',
            },
          },
          {
            cells: { measure: 'Deepest single fall', au: '−74.0%', us: '−76.2%', ca: '−39.1%' },
            emphasis: true,
          },
        ]}
      />
      <p>
        The last row is the one that matters. Australia has sixteen companies more
        than half below their own high and the United States has twelve. Canada’s
        worst performer, Thomson Reuters, is down 39.1%, and nothing else in the
        index is below 36%.
      </p>
      <p>
        Part of that is simply that sixty of a country’s largest companies are a
        narrower and steadier group than two hundred of them. But it is not only
        size: comparing the sixty largest companies in each market, Canada still
        comes out the steadiest.
      </p>

      <h2>The ten that are down more than 20%</h2>
      <DataTable
        wrapHeaders
        minWidth="600px"
        caption="Every S&P/TSX 60 company more than 20% below its own one-year high. Nothing else in the index qualifies."
        /* ⚠️ THE ONE RANKED TABLE WITH ITS OWN WIDTHS, and the reason is data, not
           taste. Its last column holds sector NAMES where the AU and US tables hold
           dates: "Communication Services" needs 165px against "Nov 2024"'s 76px, so
           the shared 20% (123px at the 614px reading width) broke TELUS's label over
           two lines and left "Consumer Cyclical" hard against the edge. Owner review,
           2026-08-30: "it looks very squished".

           Re-allocated from MEASUREMENT rather than by trying percentages until it
           looked right. Every column's true need, at the 614px reading width:

             #        27px    Company  176px   (Constellation Software)
             1-year  101px    best     123px   (both bound by their HEADER, not their
             Sector  165px            figures: -35.8% is 61px, but "Below its best
                                      since 2000" only fits two lines from 111px)

           So the slack was never in the sector column — it was the two percentage
           columns holding 270px for content needing 61px each. 5/29/17/21/28 gives
           every column its measured need plus a margin.

           ⚠️ Shortening the headers would have been the easy fix and is forbidden:
           they are the words the piece was approved with, and this file already
           records that trade-off being refused once.

           minWidth 600px, not 614px: at the reading width the table fills its
           wrapper, and a minWidth ABOVE that would make the table scroll on a full
           desktop — the exact defect wrapHeaders was added to cure. At 600px the
           sector column still clears its 165px; "Constellation Software" wraps to two
           lines, which is ordinary for a company name on a phone and is not what was
           being complained about. */
        columns={[
          { key: 'rank', label: '#', width: '5%' },
          { key: 'name', label: 'Company', width: '29%' },
          { key: 'y1', label: 'Below its 1-year high', numeric: true, width: '17%' },
          { key: 'all', label: 'Below its best since 2000', numeric: true, width: '21%' },
          { key: 'sector', label: 'Sector label', alignRight: true, width: '28%' },
        ]}
        rows={[
          { cells: { rank: '1', name: 'Thomson Reuters', y1: '−39.1%', all: '−49.3%', sector: 'Industrials' } },
          { cells: { rank: '2', name: 'Open Text', y1: '−35.8%', all: '−41.9%', sector: 'Technology' } },
          { cells: { rank: '3', name: 'TELUS', y1: '−35.6%', all: '−48.0%', sector: 'Communication Services' } },
          { cells: { rank: '4', name: 'WSP Global', y1: '−34.4%', all: '−34.4%', sector: 'Industrials' } },
          { cells: { rank: '5', name: 'Celestica', y1: '−32.9%', all: '−32.9%', sector: 'Technology' } },
          { cells: { rank: '6', name: 'Constellation Software', y1: '−32.4%', all: '−40.9%', sector: 'Technology' } },
          { cells: { rank: '7', name: 'FirstService', y1: '−32.2%', all: '−32.2%', sector: 'Real Estate' } },
          { cells: { rank: '8', name: 'CAE', y1: '−27.6%', all: '−27.6%', sector: 'Industrials' } },
          { cells: { rank: '9', name: 'Gildan Activewear', y1: '−25.5%', all: '−25.5%', sector: 'Consumer Cyclical' } },
          { cells: { rank: '10', name: 'CGI', y1: '−22.9%', all: '−40.6%', sector: 'Technology' } },
        ]}
      />
      <p>
        Four of the ten are technology companies, and Canada only has five
        technology companies in this index. The fifth, Shopify, is 15.6% below its
        high.{' '}
        <strong>
          Every single technology company in the S&P/TSX 60 is meaningfully below
          its own peak, and four of the five are down more than 20%.
        </strong>
      </p>
      <p>
        The two sector labels that would mislead you here are the first and the
        fifth. Thomson Reuters is filed under Industrials but sells legal and
        financial information, and Celestica is filed under Technology but
        manufactures electronics to order. If you read the sector column as a
        description of the business, you would draw the wrong conclusion about
        both.
      </p>

      <h2>Everything Canada is famous for is near its high</h2>
      <p>
        The mirror image of that concentration is how completely untouched the rest
        of the index is.
      </p>
      <ul>
        <li>
          <strong>Five of the six banks</strong> are within 8% of their own highs —
          Royal Bank 6.9% below, Toronto-Dominion 4.3%, Bank of Nova Scotia 2.2%,
          Bank of Montreal and CIBC 7.9% each — and the sixth, National Bank, is
          10.2% below.
        </li>
        <li>
          <strong>All five gold companies</strong> are near their peaks:
          Franco-Nevada 2.7% below, Wheaton 3.4%, Barrick 10.2%, Agnico Eagle
          14.5%, Kinross 15.5%.
        </li>
        <li>
          <strong>Every oil and gas producer</strong> is within 11%: Canadian
          Natural 2.6% below, Suncor 4.0%, Imperial Oil 4.2%, Cenovus 4.4%,
          Tourmaline 10.6%.
        </li>
        <li>
          The two copper miners, Teck and First Quantum, are 2.0% and 1.8% below —
          First Quantum is the only company in the whole index within 2% of its
          high.
        </li>
      </ul>
      <p>
        Not one company in financial services, energy, basic materials, consumer
        staples or utilities is more than 20% below its high. Between them those
        five groups are 38 of the 60.
      </p>
      <p>
        This is a very unusual shape for a market to be in. The parts of the
        Canadian index that people think of as cyclical and risky — banks, oil,
        mining — are the parts holding up, and the damage sits almost entirely in
        software and services.
      </p>

      <h2>What the history says about falls this size</h2>
      <p>
        Because nothing in this index has fallen more than 40%, the relevant
        history is the shallow end of the range, and it is comparatively
        reassuring. Measuring every 20% fall in the TSX 60 since 2000:
      </p>
      <DataTable
        wrapHeaders
        caption="Every TSX 60 fall since 2000 with five full years of history behind it. Nothing in the current index has fallen far enough to need a deeper row."
        columns={[
          { key: 'depth', label: 'The size of the fall' },
          { key: 'n', label: 'Falls', numeric: true },
          { key: 'back', label: 'Back within 5 years', numeric: true },
          { key: 'down', label: 'Still down 5 years on', numeric: true },
        ]}
        rows={[
          { cells: { depth: '20% to 30%', n: '195', back: '100%', down: '0%' } },
          { cells: { depth: '30% to 40%', n: '74', back: '100%', down: '0%' } },
        ]}
      />
      <p>
        Every Canadian fall of between 20% and 40% that has had five years to
        recover, has recovered. Not one exception in 206 of them. That is a
        completely different picture from a fall past 70%, where only about a third
        were back inside five years.
      </p>
      <p>
        It is not a promise. Those are 269 past falls in a specific set of large
        companies, not a rule about the future, and eleven Canadian falls are below
        their old price as we write — all of them recent. But the size of a fall is
        the strongest single predictor we have found of how it ends, and on that
        measure Canada’s ten are in the mildest part of the range.
      </p>
      <p>
        The same measurement across all three markets is in{' '}
        <Link href="/articles/how-long-does-an-asx-share-take-to-recover">
          How long does an ASX share take to recover?
        </Link>
        , and the two companion rankings are{' '}
        <Link href="/articles/asx-200-shares-furthest-below-their-highs">the ASX 200</Link>{' '}
        and{' '}
        <Link href="/articles/sp-500-shares-furthest-below-their-highs">the S&P 500</Link>.
      </p>

      <h2>How to read the numbers</h2>
      <p>
        The one-year high is the highest price actually traded in the past 252
        trading days. Prices include dividends, which matters in Canada, where the
        banks and pipelines pay a large part of their return that way. Figures are
        as at {STUDY_END}. Nothing here is advice about any company.
      </p>
    </>
  ),
  'asx-tech-shares-how-far-have-they-fallen': () => (
    <>
      <h2>The index looks calm. Most of the market does not</h2>
      <p>
        As at {TECH_AS_AT}, the ASX 200 index sat{' '}
        <strong>6.2% below its high of 6 August</strong>. That is a smaller dip than
        usual: measured the same way across its history, the index normally falls
        12.8% before it turns.
      </p>
      <p>
        The companies inside it tell a different story. The middle company in the ASX
        200 sat <strong>22.1% below its own one-year high</strong>, and 109 of the 200
        were down more than 20%. The index holds up because it is weighted by size,
        and its largest companies have fallen far less — Commonwealth Bank 14.4%, BHP
        13.8%, CSL 13.5%.
      </p>
      <DataTable
        caption={`The middle ASX 200 company in each sector, below its own one-year high, as at ${TECH_AS_AT}`}
        columns={[
          { key: 'sector', label: 'Sector' },
          { key: 'n', label: 'Companies', numeric: true },
          { key: 'mid', label: 'Middle company, below its one-year high', numeric: true },
        ]}
        rows={[
          { cells: { sector: 'Technology', n: '15', mid: '−53.2%' }, emphasis: true },
          { cells: { sector: 'Communication Services', n: '10', mid: '−32.3%' } },
          { cells: { sector: 'Consumer Cyclical', n: '18', mid: '−31.6%' } },
          { cells: { sector: 'Basic Materials', n: '49', mid: '−30.1%' } },
          { cells: { sector: 'Energy', n: '13', mid: '−25.8%' } },
          { cells: { sector: 'Real Estate', n: '19', mid: '−20.8%' } },
          { cells: { sector: 'Industrials', n: '24', mid: '−19.4%' } },
          { cells: { sector: 'Healthcare', n: '13', mid: '−18.5%' } },
          { cells: { sector: 'Consumer Defensive', n: '8', mid: '−12.8%' } },
          { cells: { sector: 'Financial Services', n: '26', mid: '−10.8%' } },
          { cells: { sector: 'Utilities', n: '3', mid: '−4.8%' } },
        ]}
      />
      <p>
        Twelve of the fifteen technology companies are more than 20% below their high,
        and eight are more than half below. No other sector is close.
      </p>

      <h2>Down a lot is not the same as down a lot for them</h2>
      <p>
        A 50% fall means something different for a small chip developer than for an
        accounting-software company. Some shares routinely halve and come back; others
        almost never move that far. So for every company we also measured{' '}
        <strong>how far it normally falls</strong>: the average of every dip of more
        than 5% in its own price history, each measured from its highest price of the
        year before.
      </p>
      <DataTable
        wrapHeaders
        minWidth="560px"
        caption={`The fifteen ASX 200 technology companies, each against its own history, as at ${TECH_AS_AT}`}
        columns={[
          { key: 'name', label: 'Company', width: '28%' },
          { key: 'now', label: 'Below its one-year high', numeric: true, width: '18%' },
          { key: 'normal', label: 'Normally falls', numeric: true, width: '17%' },
          { key: 'x', label: 'Times its normal fall', numeric: true, width: '17%' },
          { key: 'record', label: 'Deepest fall on record', numeric: true, width: '20%' },
        ]}
        rows={TECH_NORMAL_FALLS.map(([name, now, normal, x, record]) => ({
          cells: { name, now, normal, x, record },
        }))}
      />
      <p>Three things stand out.</p>
      <p>
        <strong>The deepest falls are not the most unusual ones.</strong> Weebit Nano is
        down the most, 72.3%, but it normally falls 47.1%. It is a small semiconductor
        developer whose shares have always moved violently. The most unusual falls
        belong to steadier businesses — Netwealth, Xero, PEXA, NEXTDC, Iress and
        WiseTech are each down more than twice their normal amount.
      </p>
      <p>
        <strong>One is past anything in its record.</strong> Netwealth is 53.2% below
        its high, and the deepest fall in its listed history before this one was
        49.4%. PEXA (−60.4% against a record of −61.4%) and NEXTDC (−47.2% against
        −48.8%) are within two points of theirs.
      </p>
      <p>
        <strong>It is not the whole sector.</strong> Codan, Block and Data#3 sit well
        inside their normal range, and Technology One and Megaport only just past it.
      </p>

      <h2>Technology is the outlier this year</h2>
      <p>
        Across the whole ASX 200, 99 of the 200 companies are past their own normal
        fall, which shows how broad this year’s weakness has been. Being more than
        twice past it is rarer — 21 companies — and six of those 21 are technology
        companies, from a sector of fifteen.
      </p>
      <DataTable
        caption={`Technology against the rest of the ASX 200, as at ${TECH_AS_AT}`}
        columns={[
          { key: 'what', label: 'Measure' },
          { key: 'tech', label: 'Technology', numeric: true },
          { key: 'rest', label: 'Rest of the ASX 200', numeric: true },
        ]}
        rows={[
          { cells: { what: 'Companies', tech: '15', rest: '185' } },
          { cells: { what: 'Past their normal fall', tech: '12 (80%)', rest: '87 (47%)' } },
          {
            cells: { what: 'More than twice their normal fall', tech: '6 (40%)', rest: '15 (8%)' },
            emphasis: true,
          },
          { cells: { what: 'Middle company, below its one-year high', tech: '−53.2%', rest: '−20.8%' } },
          { cells: { what: 'Middle company, normal fall', tech: '−25.2%', rest: '−21.4%' } },
        ]}
      />
      <p>
        The last row is the one worth sitting with. Technology companies do not
        normally fall much further than the rest of the market, 25.2% against 21.4%.
        This year the middle one is down 53.2%, two and a half times the rest of the
        market’s 20.8%.
      </p>

      <h2>Technology falls have usually come back faster</h2>
      <p>
        For the history, we used the same method as{' '}
        <Link href="/articles/how-long-does-an-asx-share-take-to-recover">
          How long does an ASX share take to recover?
        </Link>{' '}
        The clock starts when a share is 20% below its high and stops only when it
        closes back at that high. We ran it again on these fifteen companies and on
        the whole index, to the same date as everything above.
      </p>
      <DataTable
        caption={`Every 20% fall since 2000, as at ${TECH_AS_AT}`}
        columns={[
          { key: 'what', label: 'Every 20% fall since 2000' },
          { key: 'tech', label: 'Technology', numeric: true },
          { key: 'all', label: 'Whole ASX 200', numeric: true },
        ]}
        rows={[
          { cells: { what: 'Falls measured', tech: '104', all: '1,265' } },
          { cells: { what: 'Typical wait to get back', tech: '9 months', all: '11 months' }, emphasis: true },
          { cells: { what: 'Back within 1 year', tech: '52.6%', all: '51.9%' } },
          { cells: { what: 'Back within 3 years', tech: '81.0%', all: '75.7%' } },
          { cells: { what: 'Back within 5 years', tech: '91.8%', all: '84.3%' } },
          { cells: { what: 'Not back yet', tech: '13', all: '159' } },
        ]}
      />
      <p>
        On this record, a 20% fall in an ASX technology share has come back a little
        faster and a little more often than one in the rest of the market. It is the
        only good news in this article, and the next two sections explain why it should
        be held loosely.
      </p>

      <h2>How each of the fifteen has come back before</h2>
      <DataTable
        wrapHeaders
        minWidth="600px"
        caption={`Every 20% fall each company has had since 2000, or since it listed, as at ${TECH_AS_AT}`}
        columns={[
          { key: 'name', label: 'Company', width: '20%' },
          { key: 'falls', label: '20% falls', numeric: true, width: '10%' },
          { key: 'back', label: 'Came back', numeric: true, width: '10%' },
          { key: 'wait', label: 'Typical wait', numeric: true, width: '14%' },
          { key: 'longest', label: 'Longest wait', numeric: true, width: '14%' },
          { key: 'now', label: 'Now, below its record high', numeric: true, width: '18%' },
          { key: 'when', label: 'Record set', alignRight: true, width: '14%' },
        ]}
        rows={TECH_RECOVERIES.map(([name, falls, back, wait, longest, now, when]) => ({
          cells: { name, falls, back, wait, longest, now, when },
        }))}
      />
      <p>
        The waits count only the falls that came back, from the day each was first 20%
        down. Thirteen of the fifteen are in a fall of 20% or more right now. Only Codan
        and Data#3 are not.
      </p>
      <p>Two things in this table matter more than the waits.</p>
      <p>
        <strong>Eight of the fifteen are already deeper than any fall they have come
        back from.</strong> WiseTech’s worst recovered fall was 72.7% and it has now
        been 79.2% down. Netwealth’s was 44.9% against 58.1% now, NEXTDC’s 48.4%
        against 52.0%, Iress’s 58.1% against 64.7%, and Block’s 34.3% against 68.8%.
        Xero’s current fall has gone just past the 71.1% fall it came back from in
        2018, to 71.5%. Silex has been down 98.8% in a fall that began in 2007, and
        PEXA has not come back from the only 20% fall it has had since listing in 2021.
        For these eight, the company’s own history has no precedent for a recovery from
        here.
      </p>
      <p>
        <strong>Some of these falls are already old.</strong> Silex has waited 19.3
        years and is still 73.0% below its 2007 record. Iress has waited 5.1 years,
        PEXA 4.6 and Block 4.5. Each is longer than any wait those companies have come
        through before.
      </p>

      <h2>The deeper the fall, the longer the wait</h2>
      <DataTable
        wrapHeaders
        minWidth="600px"
        caption={`Every 20% fall since 2000, grouped by how far it fell, as at ${TECH_AS_AT}`}
        columns={[
          { key: 'depth', label: 'How far it fell', width: '20%' },
          { key: 'tw', label: 'Technology: typical wait', numeric: true, width: '20%' },
          { key: 't5', label: 'Technology: back within 5 years', numeric: true, width: '20%' },
          { key: 'aw', label: 'Whole ASX 200: typical wait', numeric: true, width: '20%' },
          { key: 'a5', label: 'Whole ASX 200: back within 5 years', numeric: true, width: '20%' },
        ]}
        rows={TECH_DEPTH_LADDER.map(([depth, tw, t5, aw, a5]) => ({
          cells: { depth, tw, t5, aw, a5 },
        }))}
      />
      <p>
        “Back within 5 years” counts only falls with five full years of history behind
        them. For technology that is a small number in the bottom two rows — 9 falls of
        50% to 70%, and 12 past 70% — so those figures could move a long way on one or
        two companies.
      </p>
      <p>
        The thirteen technology companies in a fall today sit mostly in those bottom two
        rows. Measured from each company’s record high, eight have been between 50% and
        70% down at their worst, and four — Silex, Weebit Nano, WiseTech and Xero — more
        than 70%. Across the whole market, about two in three falls past 70% were still
        not back five years later.
      </p>

      <h2>What this cannot tell you</h2>
      <p>
        These are the fifteen technology companies in the ASX 200{' '}
        <strong>today</strong>. Technology companies that fell and were dropped from the
        index are not here, and they did worse than the ones that stayed. That flatters
        the recovery figures above, probably more for technology than for the market as
        a whole, because a company that falls far enough leaves the index. Read them as
        “what the history of today’s large Australian technology companies looks like”,
        not as the odds facing any particular share.
      </p>
      <p>
        It is also a description of the past, and the past has no obligation to repeat.
        A deep fall is where the better opportunities have historically been found, and
        it is also where the permanent losses are. This cannot tell you which of the two
        any particular company is. Only the business can.
      </p>

      <h2>How to read the numbers</h2>
      <p>
        Two different highs are used here, on purpose. The first tables measure each
        company against its <strong>one-year high</strong>, the highest price traded in
        the past 252 trading days, which is the “current drawdown” on every stock page.
        The recovery tables measure from the <strong>record high</strong>, the highest
        close since 2000 or since listing, because a fall has only recovered when the
        price is back above the last peak. That is why Xero is 63.3% below its one-year
        high and 70.3% below its record.
      </p>
      <p>
        Eight of the fifteen set their one-year high in October or November 2025, so
        those highs are about to drop out of the one-year window. When they do, each
        will be measured from a lower high and its fall will look smaller, without the
        share price moving. That is why this article is dated and will not be updated in
        place.
      </p>
      <p>
        “Technology” is each company’s standard sector classification, not our
        judgement. It includes Netwealth, PEXA and Iress, which some would call
        financial or property services, and two US-based companies listed in Australia,
        Block and Life360. Weebit Nano listed in August 2016 through Radar Iron, an
        iron-ore company, so its figures start on 3 August 2016, its first day of trading
        as Weebit. This is the one place our figures differ from its stock page, which
        still includes the older history.
      </p>
      <p>Prices include dividends. Nothing here is advice about any company.</p>
    </>
  ),
  'netflix-q3-2026-results': () => (
    <>
      <h2>The short version</h2>
      <p>
        Netflix reported its results for the three months to 30 September after the US
        market closed on 20 October 2026. In short:
      </p>
      <ul>
        <li>
          <strong>Revenue:</strong> $12.87 billion, up 12% on a year earlier, and within
          0.1% of the $12.86 billion Netflix had forecast in July.
        </li>
        <li>
          <strong>Profit:</strong> operating income of $4.46 billion, 4.5% above the
          company’s own forecast, giving an operating margin of 34.6% against the 33.2% it
          expected. Netflix says this was mainly the timing of expenses, and its full-year
          margin forecast is unchanged at 31.5%.
        </li>
        <li>
          <strong>Earnings per share:</strong> $0.87, against Netflix’s forecast of $0.82
          and $0.59 a year earlier.
        </li>
        <li>
          <strong>The full-year outlook:</strong> revenue of $51.1 billion, at the lower
          half of the $51.0–51.4 billion range it gave in July, with an unchanged operating
          margin of 31.5%.
        </li>
        <li>
          <strong>What changed:</strong> advertising revenue for 2026 is now expected to be
          about <strong>$2.7 billion</strong>, not about $3 billion, and free cash flow
          about <strong>$12.0 billion</strong>, not $12.5 billion.
        </li>
      </ul>
      <p>
        All figures are in US dollars. Share prices and earnings per share are on the basis
        of Netflix’s ten-for-one share split of November 2025, as Netflix itself reports
        them.
      </p>

      <h2>The quarter against Netflix’s own forecast</h2>
      <p>
        Netflix publishes its own forecast for the next quarter with every set of results,
        and says it is its “actual internal forecast”, so the cleanest test of a quarter is
        against that number.
      </p>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="Q3 2026 against Netflix’s own July forecast"
        columns={[
          { key: 'what', label: 'Measure', width: '31%' },
          { key: 'fc', label: 'Netflix’s forecast (July)', numeric: true, width: '23%' },
          { key: 'rep', label: 'Reported', numeric: true, width: '23%' },
          { key: 'yago', label: 'A year earlier', numeric: true, width: '23%' },
        ]}
        rows={[
          { cells: { what: 'Revenue', fc: '$12.86B', rep: '$12.87B', yago: '$11.51B' } },
          { cells: { what: 'Revenue growth', fc: '11.7%', rep: '11.8%', yago: '17.2%' } },
          { cells: { what: 'Operating income', fc: '$4.27B', rep: '$4.46B', yago: '$3.25B' }, emphasis: true },
          { cells: { what: 'Operating margin', fc: '33.2%', rep: '34.6%', yago: '28.2%' } },
          { cells: { what: 'Net income', fc: '$3.45B', rep: '$3.66B', yago: '$2.55B' } },
          { cells: { what: 'Diluted earnings per share', fc: '$0.82', rep: '$0.87', yago: '$0.59' } },
        ]}
      />
      <p>
        Growth is slowing. Revenue grew 17.2% in the third quarter of 2025, 16.2% in the
        first quarter of 2026, 13.4% in the second, and 11.8% now. Netflix forecasts 11.5%
        for the fourth quarter. That slowdown was in Netflix’s forecast and is not a
        surprise in itself.
      </p>
      <p>By region, measured in US dollars, every part of the business grew by more than 10%:</p>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="Netflix’s revenue by region, third quarter of 2026"
        columns={[
          { key: 'region', label: 'Region', width: '37%' },
          { key: 'rev', label: 'Revenue', numeric: true, width: '19%' },
          { key: 'g', label: 'Growth', numeric: true, width: '19%' },
          { key: 'fx', label: 'Growth without currency moves', numeric: true, width: '25%' },
        ]}
        rows={[
          { cells: { region: 'US and Canada', rev: '$5.63B', g: '11%', fx: '11%' } },
          { cells: { region: 'Europe, Middle East and Africa', rev: '$4.11B', g: '11%', fx: '9%' } },
          { cells: { region: 'Latin America', rev: '$1.60B', g: '17%', fx: '12%' } },
          { cells: { region: 'Asia-Pacific', rev: '$1.54B', g: '12%', fx: '15%' } },
        ]}
      />
      <p>
        Netflix no longer publishes its number of subscribers each quarter: it stopped with
        its first-quarter 2025 results, and now announces only milestones. The last was 325
        million paid memberships, passed in the fourth quarter of 2025. Instead, it says
        that in the third quarter churn, the rate at which members cancel, improved on a
        year earlier and was better than forecast, globally and in the US.
      </p>

      <h2>What changed: the advertising forecast</h2>
      <p>
        The biggest change was to advertising. Netflix started selling ads in November
        2022, and its ad revenue grew more than two and a half times to over $1.5 billion in
        2025. In January it said it expected ad revenue to roughly double in 2026, and in
        April and July it put that at about $3 billion.
      </p>
      <p>
        It now expects <strong>about $2.7 billion</strong>. That is around 10% below what it
        had said, though co-CEO Greg Peters said in the earnings interview that the ads
        business is still growing by “over 80% this year”. Netflix’s explanation is a
        “slightly slower than expected rollout of some ad product capabilities”. It also
        said subscription revenue had done better than it expected. Full-year revenue moved
        only slightly: $51.1 billion is 0.2% below the middle of its July range.
      </p>
      <p>
        Netflix also confirmed that its cheaper plan with ads will launch in 15 more
        countries in 2027, starting in March with nine in Europe, the Middle East and
        Africa, plus Colombia, Peru and <strong>New Zealand</strong>. Australia has had an
        ads plan since November 2022.
      </p>
      <p>
        In the interview, Peters said Netflix had set itself an “aggressive product road
        map” and was “currently a bit behind our aggressive target for the year”, because of
        “delays in the rollout and partner integrations for some of those new ads
        products”.
      </p>

      <h2>The layoffs, and a new head of content</h2>
      <p>In the week before the results, Netflix made two big staff changes.</p>
      <ul>
        <li>
          <strong>Job cuts.</strong> On 14 October, Netflix told staff it would cut about
          1,000 jobs, around 6% of its workforce, mostly in product, technology, legal and
          human resources, as reported by{' '}
          <a href="https://www.nbcnews.com/business/media/netflix-layoffs-rcna603454">NBC News</a> and{' '}
          <a href="https://techcrunch.com/2026/10/14/netflix-to-lay-off-1000-staff-amid-intensifying-competition-for-user-attention/">
            TechCrunch
          </a>
          , to which Netflix confirmed the cuts. The shareholder letter refers to the
          “recently announced headcount reductions” and gives their cost: about 1.2
          percentage points off its fourth-quarter operating margin, which on its revenue
          forecast is roughly $160 million, and about 0.3 points off the full year.
        </li>
        <li>
          <strong>A new chief content officer.</strong> On 15 October Netflix announced that
          Peter Rice, formerly chairman of Walt Disney Television, will run its global
          content team from 26 October. He replaces Bela Bajaria, who is leaving after
          nearly 10 years (
          <a href="https://about.netflix.com/en/news/peter-rice-named-netflix-chief-content-officer">
            Netflix
          </a>
          ).
        </li>
      </ul>
      <p>
        Netflix’s fourth-quarter operating margin forecast is 26.0%, including the cost of
        the cuts, against 24.5% a year earlier. The letter says the changes let it “continue
        to aggressively invest in high impact areas”.
      </p>
      <p>
        Asked why, Peters said that after years of fast growth “there are some areas that we
        built quickly and we ended up over invested in”. CFO Spence Neumann said Netflix will
        not put a number on the savings, and will give its 2027 forecasts, including its
        margin, in January.
      </p>

      <h2>The question about viewing</h2>
      <p>
        The concern investors had been raising before the results was viewing time. In July
        Netflix said view hours grew 2% in the first half of 2026, after 1.5% growth in 2025.
        This letter gives no global figure for the third quarter. It addresses the concern
        directly instead: “We know there’s some investor concern about our view hours
        growth. … But we do seek to accelerate growth in view hours as well.”
      </p>
      <p>
        Its evidence that members are still engaged is that its 2026 price rises have landed
        the way past ones did. It gives India as an example, where view hours grew 24% on a
        year earlier and revenue grew about 18% excluding currency moves.
      </p>
      <p>
        The interview was more direct than the letter. Neumann: “we want to grow view hours
        faster. We’re not satisfied. We’re working on it”. And the weak spot is the US.
        Co-CEO Ted Sarandos: “We do need better execution in the U.S. … It’s just not
        growing as fast as it could or as fast as we’d like”. He described bringing in Peter
        Rice as a chance to take Netflix’s slate “to the next level, especially in the
        U.S.”.
      </p>
      <p>
        One remark matters for Australian readers. Asked where growth will come from, Peters
        named the US, the UK and <strong>Australia</strong> as Netflix’s “most mature
        markets”, where it is “more deeply penetrated”, so its growth there is “going to
        skew towards” higher revenue per member and advertising. In newer markets such as
        India, he said, more members will be the biggest driver.
      </p>

      <h2>Where the cash went</h2>
      <p>
        Netflix generated $2.9 billion of free cash flow in the quarter and spent $4.8
        billion buying back 63.9 million of its own shares, its largest quarter of buybacks
        ever, at an average of about $75 a share. It has $22.3 billion left under its
        buyback authorisations. Its average diluted share count was 3.3% lower than a year
        earlier.
      </p>
      <p>
        It ended September with $8.2 billion of cash and $15.3 billion of debt. The $1
        billion it borrowed in the quarter is to repay a $1 billion bond falling due in the
        fourth quarter.
      </p>
      <p>
        It now expects about $12.0 billion of free cash flow for 2026, down from $12.5
        billion, which it puts mainly down to a real estate transaction it expects to
        complete in the fourth quarter.
      </p>

      <h2>How the shares reacted</h2>
      <p>
        On {NFLX_AS_AT}, the first full trading day after the results, Netflix closed at
        $65.04, down 5.3% from $68.69 the day before. It was its lowest close since August
        2024. At that close, the shares were:
      </p>
      <ul>
        <li>
          <strong>51.4% below their record close</strong> of $133.91 on 30 June 2025,
        </li>
        <li>
          <strong>44.3% below their</strong>{' '}
          <Link href="/learn/52-week-high">
            <strong>highest price of the past year</strong>
          </Link>
          , $116.73 on 13 November 2025,
        </li>
        <li>
          <strong>30.6% lower than at the start of 2026.</strong>
        </li>
      </ul>
      <p>
        The US market has not fallen with it. On the same day the{' '}
        <Link href="/articles/sp-500-shares-furthest-below-their-highs">S&P 500</Link>{' '}
        rose 0.6%, closing 0.8% below its record close, set on 6 October.
      </p>

      <h2>How Netflix shares usually react to results</h2>
      <p>
        Big moves the day after results are normal for Netflix. We measured all 44 regular
        results releases from January 2016 to October 2026, comparing the close on the day
        after with the close on the day Netflix reported:
      </p>
      <ul>
        <li>
          The middle move, up or down, was <strong>7.3%</strong>. Since 2022 it was{' '}
          <strong>8.8%</strong>.
        </li>
        <li>
          13 of the 44 moved by 10% or more. The largest fall was <strong>35.1%</strong> in
          April 2022, when Netflix reported a loss of 200,000 paid memberships against its
          own forecast of a gain of 2.5 million. The largest rise was{' '}
          <strong>19.0%</strong> in October 2016.
        </li>
        <li>The shares fell after 28 of the 44.</li>
        <li>
          <strong>They have now fallen after each of the last six</strong>: July 2025
          (−5.1%), October 2025 (−10.1%), January 2026 (−2.2%), April 2026 (−9.7%), July
          2026 (−7.3%) and October 2026 (−5.3%).
        </li>
      </ul>

      <h2>How this fall compares with Netflix’s past falls</h2>
      <p>
        Netflix has fallen this far before, several times. These are{' '}
        <Link href="/learn/what-is-a-drawdown">every fall of 40% or more</Link>, measured
        from a record close to the lowest close before the shares got back to it:
      </p>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption={`Netflix’s falls of 40% or more, as at ${NFLX_AS_AT}`}
        columns={[
          { key: 'peak', label: 'Record close', width: '24%' },
          { key: 'low', label: 'Lowest point', width: '28%' },
          { key: 'fall', label: 'Fall', numeric: true, width: '18%' },
          { key: 'back', label: 'Back at the record', alignRight: true, width: '30%' },
        ]}
        rows={[
          { cells: { peak: 'July 2002', low: 'October 2002', fall: '−70.8%', back: 'March 2003' } },
          { cells: { peak: 'January 2004', low: 'March 2005', fall: '−76.7%', back: 'April 2008' } },
          { cells: { peak: 'April 2008', low: 'October 2008', fall: '−55.9%', back: 'March 2009' } },
          { cells: { peak: 'July 2011', low: 'September 2012', fall: '−82.0%', back: 'September 2013' } },
          { cells: { peak: 'July 2018', low: 'December 2018', fall: '−44.2%', back: 'April 2020' } },
          { cells: { peak: 'November 2021', low: 'May 2022', fall: '−75.9%', back: 'August 2024' } },
          {
            cells: { peak: 'June 2025', low: 'October 2026 (so far)', fall: '−51.4%', back: 'Not yet' },
            emphasis: true,
          },
        ]}
      />
      <p>
        The current fall reached its deepest point so far on {NFLX_AS_AT}, the day after the
        results, 51.4% below the record. It is the sixth-deepest of Netflix’s seven falls of
        40% or more since it listed in 2002. Each of the earlier six got back to its record,
        taking between about five months and just over three years from the low. That is a
        record of what happened, not a guide to what will.
      </p>
      <p>
        Our stock page measures a fall from the highest price of the last 252 trading days,
        which on {NFLX_AS_AT} still included last year’s results day, 21 October 2025, at
        $124.86. On that setting, Netflix{' '}
        <Link href="/learn/own-history-vs-market-average">normally falls</Link> about 26.9%
        below that high before turning. On {NFLX_AS_AT} it was 47.9% below.
      </p>

      <h2>What comes next</h2>
      <ul>
        <li>
          <strong>The fourth quarter.</strong> Netflix forecasts revenue of $13.44 billion
          and earnings of $0.67 a share. Its slate includes three NFL games (Thanksgiving Eve
          and a Christmas Day doubleheader), the Tyson Fury vs Anthony Joshua fight, the
          final season of Emily in Paris, and the film The Further Mis-Adventures of Cliff
          Booth.
        </li>
        <li>
          <strong>The next results.</strong> Netflix said it will report next in January,
          and Neumann said it will give its 2027 forecasts then. It has not set a date. Its
          fourth-quarter results came out on 23 January 2024, 21 January 2025 and 20 January
          2026.
        </li>
        <li>
          <strong>Ads in 15 more countries,</strong> from March 2027.
        </li>
      </ul>

      <h2>What this cannot tell you</h2>
      <p>
        These are results for one quarter and Netflix’s own forecasts for the next. A
        forecast is a company’s estimate and can be wrong, as the advertising number shows.
        The share-price history is a record of what happened before, not a prediction. This
        article is general information and does not take into account your objectives,
        financial situation or needs.
      </p>
    </>
  ),
  'meta-q3-2026-results': () => (
    <>

      <h2>The short version</h2>
      <p>
        Meta reported its results for the three months to 30 September after the US market
        closed on 21 October 2026. In short:
      </p>
      <ul>
        <li>
          <strong>Revenue:</strong> $64.60 billion, up 26% on a year earlier, and above the
          $61–64 billion Meta had forecast in July.
        </li>
        <li>
          <strong>Profit:</strong> operating income of $12.99 billion, down 37%, after a $9.89
          billion charge for its agreement with US state attorneys general over teen mental
          health. Without that charge, Meta says operating income would have been $22.88
          billion, up 11%.
        </li>
        <li>
          <strong>Earnings per share:</strong> $3.83, or $7.40 without the charge.
        </li>
        <li>
          <strong>Spending:</strong> $34.91 billion of capital expenditure in the quarter,
          mostly servers, data centres and network infrastructure, which left free cash flow at{' '}
          <strong>negative $2.12 billion</strong>.
        </li>
        <li>
          <strong>What’s new:</strong> a non-voting Class C share, to be given to every
          shareholder, one for each share they own, after the new class takes effect on 19
          January 2027.
        </li>
      </ul>
      <p>
        All figures are in US dollars.
      </p>

      <h2>The quarter against Meta’s own forecast</h2>
      <p>
        Since October 2021, Meta has given a revenue range for the next quarter with each set of
        results, so the cleanest test of a quarter is against that range.
      </p>
      <DataTable
        minWidth="612px"
        caption="The quarter against Meta’s own forecast"
        columns={[
          { key: 'c0', label: 'Measure', width: '32.6%' },
          { key: 'c1', label: 'Meta’s forecast (July)', numeric: true, width: '32.7%' },
          { key: 'c2', label: 'Reported', numeric: true, width: '15.2%' },
          { key: 'c3', label: 'A year earlier', numeric: true, width: '19.5%' },
        ]}
        rows={[
          { cells: { c0: 'Revenue', c1: '$61–64B', c2: '$64.60B', c3: '$51.24B' } },
          { cells: { c0: 'Revenue growth', c1: '19–25%', c2: '26%', c3: '26%' } },
          { cells: { c0: 'Operating income', c1: '—', c2: '$12.99B', c3: '$20.54B' } },
          { cells: { c0: 'Operating margin', c1: '—', c2: '20%', c3: '40%' } },
          { cells: { c0: 'Net income', c1: '—', c2: '$9.86B', c3: '$2.71B' } },
          { cells: { c0: 'Diluted earnings per share', c1: '—', c2: '$3.83', c3: '$1.05' } },
        ]}
      />
      <p>
        The forecast growth of 19–25% is what that range implied. Revenue came in 0.9% above the
        top of the range. Meta’s quarterly forecast covers revenue, not profit, so the profit
        lines have no forecast to test against.
      </p>
      <p>
        The year-earlier profit figures need a warning. Both quarters carry a large one-off
        cost, on different lines:
      </p>
      <ul>
        <li>
          <strong>This year,</strong> the $9.89 billion legal charge sits in expenses. Without
          it, earnings per share would have been $7.40.
        </li>
        <li>
          <strong>A year ago,</strong> a one-time, non-cash tax charge of $15.93 billion, from
          changes to US tax law, cut net income to $2.71 billion. Without it, earnings per share
          would have been $7.25.
        </li>
      </ul>
      <p>
        So the reported 265% rise in earnings per share is mostly those two charges. On Meta’s
        own figures without them, earnings per share grew by about 2%, from $7.25 to $7.40.
      </p>
      <p>
        Revenue growth has held up. It was 24% in the fourth quarter of 2025, 33% in the first
        quarter of 2026, 28% in the second, and 26% now. Advertising, almost all of Meta’s
        revenue, grew 26%: Meta showed 10% more ads and charged 14% more for each one on
        average. On average, 3.64 billion people used at least one of its apps each day in
        September, 3% more than a year earlier.
      </p>

      <h2>The legal charge</h2>
      <p>
        In August, Meta reached an agreement with 52 attorneys general across US states,
        territories and the District of Columbia to settle their lawsuits over teen mental
        health and social media. It provides for payments of up to about $18.59 billion over ten
        years, part of which depends on other companies, such as YouTube and TikTok, agreeing to
        similar terms, and changes to how Facebook and Instagram work for US users under 18.
      </p>
      <p>
        Meta booked a $9.89 billion charge for the agreement in the third quarter. It also
        warned that it has “a number of youth-related trials scheduled in the coming months” in
        the US.
      </p>

      <h2>Where the money is going</h2>
      <p>
        Meta’s spending on computing power keeps rising. In the third quarter, capital
        expenditure was $34.91 billion, against $31.08 billion in the second quarter and $19.37
        billion a year earlier. Cash from operations was $32.79 billion, so spending ran ahead
        of it and free cash flow was negative.
      </p>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="Where the money is going"
        columns={[
          { key: 'c0', label: 'Measure', width: '40%' },
          { key: 'c1', label: 'Third quarter 2026', numeric: true, width: '30%' },
          { key: 'c2', label: 'A year earlier', numeric: true, width: '30%' },
        ]}
        rows={[
          { cells: { c0: 'Cash from operations', c1: '$32.79B', c2: '$30.00B' } },
          { cells: { c0: 'Capital expenditure', c1: '$34.91B', c2: '$19.37B' } },
          { cells: { c0: 'Free cash flow', c1: '−$2.12B', c2: '$10.62B' } },
        ]}
      />
      <p>
        To pay for it, Meta borrowed $25.00 billion in May, and it did not buy back any of its
        own shares in the first nine months of the year: $25.03 billion of its buyback
        authorisation is still unused. It still pays a quarterly dividend of $0.525 a share. It
        ended September with $82.45 billion of cash and marketable securities and $84.00 billion
        of bonds outstanding.
      </p>
      <p>
        Its full-year capital expenditure forecast is now $135–145 billion, narrowed from
        $130–145 billion. Its 2026 expense forecast rose to $175–179 billion, from $165–169
        billion, an increase of $10 billion that Meta says takes in the legal charge. Meta
        usually gives the next year’s forecasts with its fourth-quarter results, and says it
        expects “to continue investing aggressively”.
      </p>

      <h2>Muse, and why Australia does not have it yet</h2>
      <p>
        Most of the call was about Muse, a personal AI agent that can shop, book and manage
        tasks for its user. CEO Mark Zuckerberg said that in a month and a half, “more than 10
        million people in the US and Canada have set up Muse personal agents”, and that about a
        quarter of them use it on any given day.
      </p>
      <p>
        It is not available in Australia. CFO Susan Li: “today Muse is only available in the
        U.S. and Canada”. Muse takes a lot of computing power to run, which Zuckerberg named as
        one reason it has not launched more widely, and Meta expects to make it more than ten
        times more cost-efficient over the next year. For now it makes money only from
        subscriptions.
      </p>

      <h2>Is Meta splitting its stock?</h2>
      <p>
        In effect, yes. Meta is creating a new class of shares, Class C, which carry no votes.
        Every shareholder will receive one Class C share for each Class A or Class B share they
        hold. Li called it “effectively resulting in a two-for-one stock split”.
      </p>
      <ul>
        <li>
          <strong>When:</strong> the new share class takes effect on 19 January 2027, and Meta
          expects Class C trading to “begin in late January 2027”. The exact record and payment
          dates are still to be set.
        </li>
        <li>
          <strong>What happens to the price:</strong> after the payment date, Meta expects the
          Class A share price to reflect a two-for-one split. In principle a shareholder’s
          holding is worth the same, spread over twice as many shares.
        </li>
        <li>
          <strong>Votes:</strong> no shareholder’s voting power changes. Class C shares have
          none.
        </li>
        <li>
          <strong>Why:</strong> Meta says it wants a share it can use to raise money, pay
          employees and make acquisitions without changing who controls the votes. Li: “We don’t
          have any specific financing plans to announce at this time”.
        </li>
      </ul>
      <p>
        How much money might be raised is the open question. The information statement Meta
        filed with the results says forecasts management showed the board in May pointed to “the
        Company’s need to raise hundreds of billions of dollars over a period of several years
        beginning as early as fall 2026”. Asked about it on the follow-up call, Li said the
        reference was “a theoretical maximum” and “not actually a description of our present
        equity financing needs or plans”.
      </p>
      <p>
        Zuckerberg holds about 56.1% of the votes, through his Class B shares. Under a separate
        agreement, he can sell 20% of the Class C shares he receives freely, but for the other
        80% each sale must be matched by selling or converting one of his voting shares.
      </p>

      <h2>Two things for Australian readers</h2>
      <p>
        Beyond Muse, Meta’s quarterly report names Australia twice as a risk:
      </p>
      <ul>
        <li>
          <strong>The under-16 social media ban.</strong> It lists “recent legislation in
          Australia” that “imposes a social media ban for users under 16 years old” among the
          youth rules it must comply with.
        </li>
        <li>
          <strong>Paying for news.</strong> It notes that “Australia has enacted a tax on
          revenue to incentivize payments to news publishers”.
        </li>
      </ul>

      <h2>How the shares reacted</h2>
      <p>
        On 22 October, the first full day of trading after the results, Meta closed at $648.85,
        down 7.0% from $697.52 the day before. The shares had risen in after-hours trading on 21
        October, by about 3.8% according to Investing.com, before the full session’s fall. The
        wider market fell too: the S&P 500 lost 1.2% and the Nasdaq Composite 2.6% that day.
      </p>
      <p>
        It was the third results day in a row on which Meta’s shares fell. After the fall, Meta
        was:
      </p>
      <ul>
        <li>
          <strong>17.9% below its record close</strong> of $790.00 on 12 August 2025,
        </li>
        <li>
          <strong>16.8% below its highest price of the past year</strong>, $779.82 on 24
          September 2026,
        </li>
        <li>
          <strong>1.7% lower than at the start of 2026.</strong>
        </li>
      </ul>
      <p>
        The current dip has already been deeper. From that August record, Meta fell as far as
        $525.72 on 27 March 2026, 33.5% below.
      </p>
      <p>
        The US market is still near its high: on 22 October the S&P 500 was 2.0% below its
        record close, set on 6 October.
      </p>

      <h2>How Meta shares usually react to results</h2>
      <p>
        Results days have become bigger events for Meta. We measured all 44 regular results
        releases from January 2016 to October 2026, comparing the close on the day after with
        the close on the day Meta reported:
      </p>
      <ul>
        <li>
          The middle move, up or down, was <strong>6.0%</strong>. Since 2022 it was{' '}
          <strong>9.5%</strong>.
        </li>
        <li>
          13 of the 44 moved by 10% or more.
        </li>
        <li>
          The largest fall was <strong>26.4%</strong> in February 2022, when Meta forecast
          revenue growth of just 3–11% for the next quarter and pointed to competition for
          people’s time, the shift to Reels, which earn less, and Apple’s iOS changes. It fell{' '}
          <strong>24.6%</strong> again in October 2022.
        </li>
        <li>
          The largest rise was <strong>23.3%</strong> in February 2023, when Meta added $40
          billion to its buyback and cut its expense forecast.
        </li>
        <li>
          The shares fell after 21 of the 44. The last four: January 2026 (+10.4%), April 2026
          (−8.6%), July 2026 (−8.0%) and October 2026 (−7.0%).
        </li>
      </ul>

      <h2>How far Meta has fallen before</h2>
      <p>
        Meta has fallen 30% or more six times since it listed in May 2012, counting the current
        fall. These are measured from a record close to the lowest close before the shares got
        back to it:
      </p>
      <DataTable
        minWidth="534px"
        caption="How far Meta has fallen before"
        columns={[
          { key: 'c0', label: 'Record close', width: '24.5%' },
          { key: 'c1', label: 'Lowest point', width: '32.4%' },
          { key: 'c2', label: 'Fall', numeric: true, width: '12.3%' },
          { key: 'c3', label: 'Back at the record', width: '30.8%' },
        ]}
        rows={[
          { cells: { c0: 'May 2012', c1: 'September 2012', c2: '−53.6%', c3: 'August 2013' } },
          { cells: { c0: 'July 2018', c1: 'December 2018', c2: '−43.0%', c3: 'January 2020' } },
          { cells: { c0: 'January 2020', c1: 'March 2020', c2: '−34.6%', c3: 'May 2020' } },
          { cells: { c0: 'September 2021', c1: 'November 2022', c2: '−76.7%', c3: 'January 2024' } },
          { cells: { c0: 'February 2025', c1: 'April 2025', c2: '−34.2%', c3: 'June 2025' } },
          { cells: { c0: 'August 2025', c1: 'March 2026 (deepest so far)', c2: '−33.5%', c3: 'Not yet' } },
        ]}
      />
      <p>
        The first was the slide after its listing; the 2018 fall began with the results day of
        July 2018 (−19.0%); the 2020 fall came in the market crash of March 2020; and the
        2021–22 fall took in both of the 2022 results-day falls above.
      </p>
      <p>
        The first five all got back to their record, and how long it took followed how far they
        fell. The two falls of about a third, in 2020 and 2025, were back about two months after
        the low. The three deeper ones, of 43% to 77%, took between 11 and 15 months. The
        current fall is, so far, about the size of the two quick ones. That is a record of what
        happened, not a guide to what will.
      </p>
      <p>
        Measured on our stock page’s setting, Meta normally falls about 21.7% below its one-year
        high before turning. On 22 October it was 16.8% below, inside its normal range.
      </p>

      <h2>What comes next</h2>
      <ul>
        <li>
          <strong>The fourth quarter.</strong> Meta forecasts revenue of $73–76 billion, 22–27%
          more than a year earlier, and a tax rate of 15–17%.
        </li>
        <li>
          <strong>2027.</strong> No revenue forecast yet. Meta says it expects to “sustain
          strong overall revenue growth throughout 2027”, and that Reality Labs, its glasses and
          headsets unit, will lose about $15 billion, down from $18–19 billion in 2026.
        </li>
        <li>
          <strong>The share split.</strong> The Class C shares take effect on 19 January 2027.
        </li>
        <li>
          <strong>The next results.</strong> Meta has not set a date. Its fourth-quarter results
          came out on 1 February 2024, 29 January 2025 and 28 January 2026.
        </li>
      </ul>

      <h2>What this cannot tell you</h2>
      <p>
        These are results for one quarter and Meta’s own forecasts for the next. A forecast is a
        company’s estimate and can be wrong. The share-price history is a record of what
        happened before, not a prediction. This article is general information and does not take
        into account your objectives, financial situation or needs.
      </p>
    </>
  ),
  'tesla-q3-2026-results': () => (
    <>

      <h2>The short version</h2>
      <p>
        Tesla reported its results for the three months to 30 September after the US market
        closed on 21 October 2026. In short:
      </p>
      <ul>
        <li>
          <strong>Revenue:</strong> $28.05 billion, against $28.10 billion a year earlier.
        </li>
        <li>
          <strong>Profit:</strong> operating income of $718 million, down 56% from $1.62
          billion. Net income was $787 million, down 43%.
        </li>
        <li>
          <strong>Earnings per share:</strong> $0.22, or $0.48 on Tesla’s adjusted measure,
          which leaves out share-based pay and some investment gains and losses.
        </li>
        <li>
          <strong>Cash:</strong> $1.53 billion of free cash flow, and $45.45 billion of cash and
          investments.
        </li>
        <li>
          <strong>Cars:</strong> 486,532 delivered, 2% fewer than a year earlier. Production
          rose 4%, to 464,391.
        </li>
        <li>
          <strong>What’s new:</strong> a board committee to explore a deeper relationship with
          SpaceX, and a lower spending forecast for 2026.
        </li>
      </ul>
      <p>
        All figures are in US dollars.
      </p>

      <h2>The quarter against a year earlier</h2>
      <p>
        Tesla does not give a revenue forecast, so the cleanest test is against the same quarter
        a year earlier.
      </p>
      <DataTable
        minWidth="576px"
        caption="The quarter against a year earlier"
        columns={[
          { key: 'c0', label: 'Measure', width: '34.6%' },
          { key: 'c1', label: 'Third quarter 2026', numeric: true, width: '30.7%' },
          { key: 'c2', label: 'A year earlier', numeric: true, width: '23%' },
          { key: 'c3', label: 'Change', numeric: true, width: '11.7%' },
        ]}
        rows={[
          { cells: { c0: 'Revenue', c1: '$28.05B', c2: '$28.10B', c3: '−0.2%' } },
          { cells: { c0: 'Car sales and leasing', c1: '$20.56B', c2: '$21.21B', c3: '−3.0%' } },
          { cells: { c0: 'Energy storage and solar', c1: '$2.88B', c2: '$3.42B', c3: '−15.6%' } },
          { cells: { c0: 'Services and other', c1: '$4.61B', c2: '$3.48B', c3: '+32.5%' } },
          { cells: { c0: 'Gross profit', c1: '$5.49B', c2: '$5.05B', c3: '+8.7%' } },
          { cells: { c0: 'Operating expenses', c1: '$4.78B', c2: '$3.43B', c3: '+39.2%' } },
          { cells: { c0: 'Operating income', c1: '$0.72B', c2: '$1.62B', c3: '−55.8%' } },
          { cells: { c0: 'Operating margin', c1: '2.6%', c2: '5.8%', c3: '' } },
          { cells: { c0: 'Diluted earnings per share', c1: '$0.22', c2: '$0.39', c3: '' } },
        ]}
      />
      <p>
        Tesla made more on each sale: its gross margin rose to 19.6%, from 18.0%. The profit
        went on spending. Operating expenses rose 39%, which Tesla puts down to its AI work,
        which it calls Super Intelligence, and other research projects, to share-based pay,
        including its CEO’s 2025 pay award, and to overheads. Research and development alone
        cost $2.76 billion, up from $1.63 billion, a rise of 69%.
      </p>
      <p>
        Energy storage revenue fell, which Tesla says was partly due to “tariff-related customer
        refunds”. It also says it has its “highest-ever order rate and backlog” for storage.
        Services and other grew 32.5%. Within car revenue, Tesla points to higher sales of Full
        Self-Driving: its active customers, counting both one-off purchases and monthly
        subscriptions, reached 1.74 million, up from 1.04 million a year earlier.
      </p>

      <h2>Where the money is going</h2>
      <p>
        Tesla’s spending is rising quickly, but less quickly than it said in July.
      </p>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="Where the money is going"
        columns={[
          { key: 'c0', label: 'Measure', width: '40%' },
          { key: 'c1', label: 'Third quarter 2026', numeric: true, width: '30%' },
          { key: 'c2', label: 'A year earlier', numeric: true, width: '30%' },
        ]}
        rows={[
          { cells: { c0: 'Cash from operations', c1: '$6.26B', c2: '$6.24B' } },
          { cells: { c0: 'Capital expenditure', c1: '$4.73B', c2: '$2.25B' } },
          { cells: { c0: 'Free cash flow', c1: '$1.53B', c2: '$3.99B' } },
        ]}
      />
      <p>
        In its second-quarter report, Tesla said it expected capital expenditure of “in excess
        of $25 billion in 2026”. In this quarter’s report the figure is “in excess of $20
        billion in 2026”. It has spent $13.01 billion in the first nine months, so the new
        figure points to about $7 billion or more in the last three.
      </p>
      <p>
        Tesla says the spending is driven by its Super Intelligence projects: computing power
        and data centres, new manufacturing and research production lines, and the fleet of cars
        and other assets it runs itself. It plans to take its computing power for training its
        driving and robot software to 400 megawatts by the end of the year, and to start
        commissioning equipment in 2027 at a chip factory it is building in Austin.
      </p>

      <h2>Robotaxi, Optimus and the Semi</h2>
      <ul>
        <li>
          <strong>Robotaxi.</strong> Tesla started giving Robotaxi rides in Cybercabs in Austin
          on 3 September. Its Robotaxi service had driven nearly two million miles unsupervised
          by the end of September.
        </li>
        <li>
          <strong>Optimus.</strong> Production of its humanoid robot began on Tesla’s
          high-volume line in Fremont.
        </li>
        <li>
          <strong>Tesla Semi.</strong> Volume production of its heavy truck began in Nevada.
        </li>
      </ul>

      <h2>SpaceX</h2>
      <p>
        Tesla’s quarterly report, filed the day after the results, says its board “has formed a
        special committee … comprising disinterested directors to explore deepening Tesla’s
        relationship with SpaceX, which could be through certain arrangements including without
        limitation a business combination”. It adds that “there is no assurance that any such
        Transaction will be consummated”, and that one would need the committee’s recommendation
        and, if agreed, shareholder approval.
      </p>
      <p>
        Tesla already owns a small part of SpaceX: it invested $2.00 billion in SpaceX shares in
        March 2026, a stake of less than 1%. Elon Musk is the chief executive of both companies.
      </p>

      <h2>For Australian readers</h2>
      <p>
        Tesla says it achieved “record quarterly deliveries in several markets, including
        Canada, Australia, Japan and Taiwan”. It does not give a figure for Australia.
      </p>

      <h2>How the shares reacted</h2>
      <p>
        On 22 October, the first full day of trading after the results, Tesla closed at $374.58,
        down 3.1% from $386.47 the day before. The wider market fell too: the S&P 500 lost 1.2%
        and the Nasdaq Composite 2.6% that day.
      </p>
      <p>
        It was the fourth results day in a row on which Tesla’s shares fell. After the fall,
        Tesla was:
      </p>
      <ul>
        <li>
          <strong>23.5% below its record close</strong> of $489.88 on 16 December 2025,
        </li>
        <li>
          <strong>24.9% below its highest price of the past year</strong>, $498.83 on 22
          December 2025,
        </li>
        <li>
          <strong>16.7% lower than at the start of 2026.</strong>
        </li>
      </ul>
      <p>
        The current dip has already been deeper. From that December record, Tesla fell as far as
        $298.32 on 29 July 2026, 39.1% below.
      </p>
      <p>
        The US market is still near its high: on 22 October the S&P 500 was 2.0% below its
        record close, set on 6 October.
      </p>

      <h2>How Tesla shares usually react to results</h2>
      <p>
        Tesla’s results days are big events. We measured all 44 regular results releases from
        February 2016 to October 2026, comparing the close on the day after with the close on
        the day Tesla reported:
      </p>
      <ul>
        <li>
          The middle move, up or down, was <strong>6.0%</strong>. Since 2022 it was{' '}
          <strong>9.5%</strong>.
        </li>
        <li>
          11 of the 44 moved by 10% or more.
        </li>
        <li>
          The largest fall was <strong>14.5%</strong> in July 2026. That quarter, free cash flow
          was negative $1.09 billion, the first negative quarter since early 2024.
        </li>
        <li>
          The largest rise was <strong>21.9%</strong> in October 2024.
        </li>
        <li>
          The shares fell after 26 of the 44. The last four: January 2026 (−3.5%), April 2026
          (−3.6%), July 2026 (−14.5%) and October 2026 (−3.1%).
        </li>
      </ul>

      <h2>How far Tesla has fallen before</h2>
      <p>
        Tesla has fallen 35% or more nine times since it listed in June 2010, counting the
        current fall. These are measured from a record close to the lowest close before the
        shares got back to it:
      </p>
      <DataTable
        minWidth="534px"
        caption="How far Tesla has fallen before"
        columns={[
          { key: 'c0', label: 'Record close', width: '24.5%' },
          { key: 'c1', label: 'Lowest point', width: '32.4%' },
          { key: 'c2', label: 'Fall', numeric: true, width: '12.3%' },
          { key: 'c3', label: 'Back at the record', width: '30.8%' },
        ]}
        rows={[
          { cells: { c0: 'November 2010', c1: 'February 2011', c2: '−38.5%', c3: 'March 2012' } },
          { cells: { c0: 'September 2013', c1: 'November 2013', c2: '−37.7%', c3: 'February 2014' } },
          { cells: { c0: 'September 2014', c1: 'February 2016', c2: '−49.8%', c3: 'April 2017' } },
          { cells: { c0: 'September 2017', c1: 'June 2019', c2: '−53.5%', c3: 'December 2019' } },
          { cells: { c0: 'February 2020', c1: 'March 2020', c2: '−60.6%', c3: 'June 2020' } },
          { cells: { c0: 'January 2021', c1: 'March 2021', c2: '−36.2%', c3: 'October 2021' } },
          { cells: { c0: 'November 2021', c1: 'January 2023', c2: '−73.6%', c3: 'December 2024' } },
          { cells: { c0: 'December 2024', c1: 'April 2025', c2: '−53.8%', c3: 'December 2025' } },
          { cells: { c0: 'December 2025', c1: 'July 2026 (deepest so far)', c2: '−39.1%', c3: 'Not yet' } },
        ]}
      />
      <p>
        The first eight all got back to their record. How long it took did not follow how far
        they fell: the 60.6% fall of 2020 was back about three months after its low, while the
        73.6% fall of 2021–23 took almost two years. At 39.1%, the current fall is, so far,
        smaller than five of the eight before it. That is a record of what happened, not a guide
        to what will.
      </p>
      <p>
        Measured on our stock page’s setting, Tesla normally falls about 27.3% below its
        one-year high before turning. On 22 October it was 24.9% below, inside its normal range.
      </p>

      <h2>What comes next</h2>
      <ul>
        <li>
          <strong>Spending.</strong> Tesla expects capital expenditure of more than $20 billion
          in 2026.
        </li>
        <li>
          <strong>SpaceX.</strong> The board committee’s work has no stated end date.
        </li>
        <li>
          <strong>Robotaxi.</strong> Tesla says it expects to reduce wait times in Austin with
          more cars in the fleet.
        </li>
        <li>
          <strong>The next results.</strong> Tesla has not set a date. Its fourth-quarter
          results came out on 29 January 2025 and 28 January 2026.
        </li>
      </ul>

      <h2>What this cannot tell you</h2>
      <p>
        These are results for one quarter. The share-price history is a record of what happened
        before, not a prediction. This article is general information and does not take into
        account your objectives, financial situation or needs.
      </p>
    </>
  ),
  'nextdc-shares-power-poles': () => (
    <>

      <h2>The short version</h2>
      <ul>
        <li>
          <strong>The fall:</strong> NEXTDC’s shares were halted on Monday 19 October. When they
          traded again on Wednesday, they closed at <strong>$5.35</strong>, down{' '}
          <strong>41.7%</strong> from <strong>$9.18</strong>. It was the company’s worst day
          since it listed in December 2010.
        </li>
        <li>
          <strong>The money:</strong> with 759.6 million shares on issue, that is about{' '}
          <strong>A$2.9 billion</strong> of market value gone in a day, from about A$7.0 billion
          to A$4.1 billion.
        </li>
        <li>
          <strong>The cause:</strong> Jemena, the electricity distributor that supplies M3 in
          West Footscray, has suspended part of the 66,000-volt line work needed to bring it
          more power. NEXTDC says Jemena blamed safety concerns and lost access to work sites
          because of community opposition, and the absence of council consent, and does not
          expect to restart before February 2027.
        </li>
        <li>
          <strong>What NEXTDC changed:</strong> it took the affected M3 contracts out of its
          forecast for the year to June 2027. Underlying EBITDA is now forecast at{' '}
          <strong>A$245–265 million</strong>, down from A$385–410 million, and it has put all
          new projects and land purchases on hold.
        </li>
      </ul>
      <p>
        All figures are in Australian dollars.
      </p>

      <h2>What happened on the street</h2>
      <p>
        The new poles are the most visible part of the work. Jemena has been replacing 7-metre
        wooden poles with 15-metre poles rated for up to 66,000 volts, about 160 times the
        voltage previously on one resident’s street, the ABC reported in September. That
        resident told the ABC he learned what the poles were for only when they went up.
      </p>
      <p>
        In Sanderson Street, Yarraville, the suburb next to West Footscray, residents had
        watched the poles go up a few blocks away. The ABC reported that on the day Jemena’s
        crews arrived in August, residents left their cars and bins in the street so the
        equipment could not be put in position, and some taped notes to their car windows
        explaining why. The crews filled in the holes they had dug and left. They had not been
        back by late October.
      </p>
      <p>
        “Everyone decided this is not happening on our watch,” resident Milco Bogoevski told the
        ABC.
      </p>
      <p>
        Maribyrnong City Council says the poles did not need a planning permit, but Jemena
        needed its consent to work in the road reserve (the footpaths and nature strips), and
        that the permits it was contacted about earlier this year were not approved. The council
        has said it wants the lines put underground. Jemena told the ABC that underground cables
        cost more and are more complex, and that its communication “could have been better”.
      </p>
      <p>
        One caution on the story as it is often told. The council describes two sets of works in
        the area: lines for the data centre in West Footscray, and upgrades to ageing power
        infrastructure in Yarraville. The ABC’s reporting links the Sanderson Street blockade to
        the power for NEXTDC’s next stage. NEXTDC’s own release does not mention any street; it
        says Jemena suspended parts of its works in September, citing safety concerns and lack
        of access to work sites arising from “community and stakeholder opposition”, and the
        lack of council consent.
      </p>

      <h2>Why the power matters so much</h2>
      <p>
        A data centre is a building full of computers that companies rent. Its product is, in
        effect, electricity delivered safely to those computers, so a data centre can only
        charge for the space its power supply can run.
      </p>
      <p>
        That is why NEXTDC’s results in August mattered. At 30 June 2026 it had signed customers
        for <strong>740.1 megawatts</strong> of capacity but was billing for <strong>175.0
        megawatts</strong>. The difference, <strong>565.1 megawatts</strong>, more than three
        times what it bills today, is contracted revenue that only starts once the capacity is
        built and powered. Much of the company’s value rests on that backlog turning into
        billing.
      </p>
      <p>
        M3 in West Footscray is part of that backlog. NEXTDC added 42 megawatts there in the
        year to June and had another 165 megawatts in progress. The ABC describes the site as
        about 15 metres from homes, with planned capacity of 225 megawatts. When the next
        increase in its power supply slipped, so did the date NEXTDC can bill for it.
      </p>

      <h2>What NEXTDC changed on 21 October</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="What NEXTDC changed on 21 October"
        columns={[
          { key: 'c0', label: 'Measure', width: '40%' },
          { key: 'c1', label: 'Forecast in August', width: '30%' },
          { key: 'c2', label: 'Forecast now', width: '30%' },
        ]}
        rows={[
          { cells: { c0: 'Net revenue, year to June 2027', c1: 'A$615–640M', c2: 'A$475–500M' } },
          { cells: { c0: 'Underlying EBITDA', c1: 'A$385–410M', c2: 'A$245–265M' } },
          { cells: { c0: 'Capital expenditure', c1: 'A$5.25–5.75B', c2: 'A$4.5–5.0B' } },
        ]}
      />
      <ul>
        <li>
          <strong>Why:</strong> the August forecast included about <strong>A$140
          million</strong> each of net revenue and underlying EBITDA from the affected M3
          contracts. NEXTDC has taken them out until it can estimate them reliably. That is
          about a third of the earnings forecast at the midpoints.
        </li>
        <li>
          <strong>The customer:</strong> the capacity “remains under contract, subject to the
          customer’s rights”. Those contracts allow credits if capacity is late, and in some
          circumstances let the customer terminate. NEXTDC is considering whether force majeure
          relief applies. It has not named the customer.
        </li>
        <li>
          <strong>Spending:</strong> all new development projects and land acquisitions are on
          hold “for the foreseeable future”, and the board will look at selling some development
          sites it does not need soon.
        </li>
        <li>
          <strong>Debt:</strong> NEXTDC had <strong>A$8.7 billion</strong> of cash and undrawn
          facilities at 30 September and says it meets its covenants. It also warned that a
          material change to when customers start paying could limit how much of its A$6.7
          billion of undrawn senior debt it can draw.
        </li>
        <li>
          <strong>More delay:</strong> later power increases at M3 depend on new transformers at
          Brooklyn Terminal Station, now expected later than planned, and NEXTDC no longer
          expects the Victorian government’s decision on a permit for M3’s next two stages until
          2027, after the state election on 28 November.
        </li>
      </ul>

      <h2>How the shares reacted</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="How the shares reacted"
        columns={[
          { key: 'c0', label: 'Date', width: '40%' },
          { key: 'c1', label: 'Close', numeric: true, width: '30%' },
          { key: 'c2', label: 'Change', width: '30%' },
        ]}
        rows={[
          { cells: { c0: 'Fri 16 Oct', c1: '$9.18', c2: 'last close before the halt' } },
          { cells: { c0: 'Wed 21 Oct', c1: '$5.35', c2: '−41.7% (low of the day $5.07, −44.8%)' } },
          { cells: { c0: 'Thu 22 Oct', c1: '$5.75', c2: '+7.5%' } },
          { cells: { c0: 'Fri 23 Oct', c1: '$5.61', c2: '−2.4%' } },
        ]}
      />
      <p>
        Two prices from this year put the fall in context. In April and May, NEXTDC sold new
        shares to its existing investors at <strong>$12.70</strong> to raise about A$1.5
        billion. In September, it raised A$1.1 billion of convertible notes against a share
        price of <strong>$12.60</strong>. On 23 October the shares were <strong>$5.61</strong>,
        more than 55% below both.
      </p>

      <h2>The worst day in its history</h2>
      <p>
        We measured every trading day since NEXTDC listed in December 2010, close to close.
        Before 21 October, it had fallen 10% or more in a day only once: <strong>13.9%</strong>{' '}
        in November 2020. The 41.7% fall is three times that.
      </p>

      <h2>How far NEXTDC has fallen before</h2>
      <p>
        Measured from a record close to the lowest close before the shares got back to it,
        NEXTDC has had seven falls of 20% or more before this one, and came back from all seven:
      </p>
      <DataTable
        minWidth="496px"
        caption="How far NEXTDC has fallen before"
        columns={[
          { key: 'c0', label: 'Record close', width: '26.5%' },
          { key: 'c1', label: 'Lowest point', width: '26.7%' },
          { key: 'c2', label: 'Fall', width: '13.7%' },
          { key: 'c3', label: 'Back at the record', width: '33.1%' },
        ]}
        rows={[
          { cells: { c0: 'Jul 2011', c1: 'Sep 2011', c2: '−30.5%', c3: 'Mar 2012' } },
          { cells: { c0: 'Mar 2012', c1: 'Jan 2013', c2: '−27.9%', c3: 'May 2013' } },
          { cells: { c0: 'Jul 2013', c1: 'Jul 2014', c2: '−48.4%', c3: 'Apr 2016' } },
          { cells: { c0: 'Sep 2016', c1: 'Dec 2016', c2: '−36.5%', c3: 'May 2017' } },
          { cells: { c0: 'Jun 2018', c1: 'Nov 2018', c2: '−29.0%', c3: 'Mar 2020' } },
          { cells: { c0: 'Mar 2020', c1: 'Mar 2020', c2: '−23.9%', c3: 'Mar 2020' } },
          { cells: { c0: 'Nov 2020', c1: 'Oct 2022', c2: '−40.8%', c3: 'Jan 2024' } },
          { cells: { c0: 'Jul 2024', c1: 'Oct 2026 (so far)', c2: '−71.0%', c3: 'Not yet' } },
        ]}
      />
      <p>
        The record close was <strong>$18.44</strong> on 9 July 2024. On 21 October the shares
        were 71.0% below it, and 69.6% below on 23 October. The deepest fall NEXTDC had come
        back from before was 48.4%, in 2013–14, and that took until April 2016. So the current
        fall has no precedent in its own history.
      </p>
      <p>
        This was already unusual before the halt. Our article of 15 October found NEXTDC 52.0%
        below its record, past the deepest fall it had recovered from. That is a record of what
        happened, not a guide to what will.
      </p>
      <p>
        Measured on our stock page’s setting, NEXTDC normally falls about <strong>19.8%</strong>{' '}
        below its one-year high before turning. On 23 October it was <strong>66.6%</strong>{' '}
        below.
      </p>

      <h2>Is this about AI?</h2>
      <p>
        That is the question many readers are asking, and the evidence points both ways.
      </p>
      <ul>
        <li>
          <strong>Against a demand problem:</strong> NEXTDC says the capacity is still under
          contract and construction of the data halls continues. Luke Laretive of Seneca
          Financial Solutions told SBS the episode probably says little about AI demand.
        </li>
        <li>
          <strong>For a wider worry:</strong> the same month, the AI data centre company Firmus
          withdrew its planned ASX listing, and on 22 October the Nasdaq fell 2.6% on what
          reports put down to worries about AI spending.
        </li>
        <li>
          <strong>What is clearly new</strong> is the risk itself: the ABC called it a dispute
          in a suburban street wiping A$3 billion off a listed company in a day, and in
          September the Victorian government announced rules to ban data centres in residential
          areas, with a 150-metre buffer from homes. NEXTDC’s chief executive, Craig Scroggie,
          also chairs the industry body, Data Centres Australia.
        </li>
      </ul>

      <h2>What comes next</h2>
      <ul>
        <li>
          <strong>3 November:</strong> Victoria’s caretaker period begins ahead of the 28
          November election.
        </li>
        <li>
          <strong>20 November:</strong> NEXTDC’s AGM, where it has promised the outcome of its
          spending review.
        </li>
        <li>
          <strong>February 2027:</strong> the earliest Jemena expects to restart the suspended
          works.
        </li>
        <li>
          <strong>The year to June 2028:</strong> when NEXTDC now expects the next increase in
          power at M3.
        </li>
      </ul>

      <h2>What this cannot tell you</h2>
      <p>
        These are NEXTDC’s own forecasts and Jemena’s estimate, as reported by NEXTDC; both can
        change. The share-price history is a record of what happened before, not a prediction.
        This article is general information and does not take into account your objectives,
        financial situation or needs.
      </p>
    </>
  ),
  'rba-rate-rises-asx-bank-shares': () => (
    <>

      <h2>The short version</h2>
      <ul>
        <li>
          <strong>Rates have gone up four times this year.</strong> The Reserve Bank of
          Australia (RBA) raised its cash rate in February, March, May and September 2026, from{' '}
          <strong>3.60%</strong> to <strong>4.60%</strong>. Counting the 13 rises of 2022–23,
          that is <strong>17 rises</strong> since May 2022.
        </li>
        <li>
          <strong>On the day of a rise, the banks barely moved.</strong> We took the average of
          the four big banks’ share prices on each decision day. They closed higher on{' '}
          <strong>6</strong> of the 17 days and lower on <strong>11</strong>, and the average
          move was <strong>+0.04%</strong>, close to nothing.
        </li>
        <li>
          <strong>The reason: by 2:30pm the news was usually old.</strong> The RBA announces at
          2:30pm on decision day. When nearly everyone expects a rise, share prices have already
          adjusted in the days or weeks before, so the announcement itself changes little.
        </li>
        <li>
          <strong>The big days were the surprises.</strong> The banks’ worst decision day
          (<strong>−2.37%</strong>) was in June 2022, when the RBA raised rates by more than
          expected. Their best (<strong>+4.39%</strong>) was in October 2022, when it raised by
          less than expected.
        </li>
        <li>
          <strong>This year, each bank’s own results mattered more than the RBA.</strong>{' '}
          Westpac fell <strong>5.88%</strong> on the day of its August update and ANZ{' '}
          <strong>2.84%</strong> on its results day. No 2026 rate decision moved any of the four
          by as much.
        </li>
        <li>
          <strong>Rate rises cut both ways for a bank.</strong> All four say higher rates help
          them earn more on some of their customers’ savings. All four also say competition for
          loans takes much of that back, and they have set more money aside in case borrowers
          struggle.
        </li>
      </ul>

      <h2>Five terms used in this article</h2>
      <ul>
        <li>
          <strong>Cash rate:</strong> the interest rate the RBA sets. Banks’ own rates, on home
          loans and savings accounts, tend to follow it. It is now 4.60%.
        </li>
        <li>
          <strong>Percentage point:</strong> a rise from 4.35% to 4.60% is a rise of 0.25
          percentage points. You will also see this called “25 basis points”; 100 basis points
          make one percentage point.
        </li>
        <li>
          <strong>The big four:</strong> Commonwealth Bank (CBA), Westpac, National Australia
          Bank (NAB) and ANZ, Australia’s four largest banks.
        </li>
        <li>
          <strong>ASX 200:</strong> an index of about 200 of the largest companies on the
          Australian share market. When people say “the market rose 1%”, they usually mean this
          index. The big four are part of it.
        </li>
        <li>
          <strong>“Priced in”:</strong> when investors already expect something, they trade on
          that expectation before it happens, so the share price already reflects it. When it
          then happens, the price has little left to adjust.
        </li>
      </ul>

      <h2>Why would interest rates matter to a bank?</h2>
      <p>
        A bank makes most of its money from the gap between the interest it earns and the
        interest it pays. It pays interest to savers and to the investors it borrows from, and
        it earns interest on the home loans and business loans it makes. That gap is called the{' '}
        <strong>net interest margin</strong>.
      </p>
      <p>
        CBA’s net interest margin in the year to June 2026 was <strong>2.05%</strong>. Put
        simply, for every $100 it has lent out or invested, it kept about $2.05 over the year
        after paying interest on the money it used. The other three banks’ latest figures:
        Westpac <strong>1.89%</strong> (three months to June 2026), NAB <strong>1.81%</strong>{' '}
        and ANZ <strong>1.53%</strong> (both the six months to March 2026).
      </p>
      <p>
        When the RBA raises rates, three things happen to that margin, and they pull in
        different directions:
      </p>
      <ol>
        <li>
          <strong>Some savings earn the bank more.</strong> Part of the money customers keep in
          everyday accounts earns them little or no interest. The bank invests that money, and
          when rates go up it earns more on it. All four banks named this as a benefit in their
          latest results.
        </li>
        <li>
          <strong>Competition takes some of it back.</strong> Banks compete hard for loans by
          offering lower rates, and savers move money into accounts that pay bonus interest. All
          four named competition as a pressure on their margin.
        </li>
        <li>
          <strong>More borrowers may struggle.</strong> Higher repayments make it harder for
          some customers to keep up, so banks set money aside for loans that may not be repaid.
          These are called <strong>provisions</strong>, and they reduce profit.
        </li>
      </ol>
      <p>
        Here is what each bank said about those three things in its latest results:
      </p>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="Why would interest rates matter to a bank?"
        columns={[
          { key: 'c0', label: 'Bank', width: '40%' },
          { key: 'c1', label: 'Benefit from higher rates', width: '20%' },
          { key: 'c2', label: 'Pressure', width: '20%' },
          { key: 'c3', label: 'Money set aside', width: '20%' },
        ]}
        rows={[
          { cells: { c0: 'CBA (year to June 2026)', c1: '“higher earnings on replicating portfolio and capital hedges”', c2: '“largely offset by lower lending margins”', c3: 'Loan impairment expense up 9% to $788 million; “arrears rose in some consumer portfolios”' } },
          { cells: { c0: 'Westpac (quarter to June 2026)', c1: '“benefits from the higher interest rate environment”', c2: '“competitive pressures in lending, deposit mix and a higher proportion of customers qualifying for saving bonus rates”', c3: 'Provisions above its central forecast rose to $2.0 billion' } },
          { cells: { c0: 'NAB (half to March 2026)', c1: '“higher earnings from the deposit replicating portfolio”', c2: '“offset by lending competition”', c3: 'An extra $300 million of forward-looking provisions, for “potential stress related to the Middle East conflict”' } },
          { cells: { c0: 'ANZ (half to March 2026)', c1: 'Replicating portfolios added 0.02 percentage points to the margin, “benefiting from higher rates”', c2: '“continued Australia home loan pricing competition”', c3: 'A $175 million charge for “the potential impacts of the Middle East conflict”' } },
        ]}
      />
      <p>
        (A “replicating portfolio” is the bank’s name for the way it invests that low-interest
        savings money.)
      </p>
      <p>
        <strong>What happened last time.</strong> CBA’s results show how these forces played out
        over the 2022–23 rises:
      </p>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="Why would interest rates matter to a bank?"
        columns={[
          { key: 'c0', label: 'CBA’s results for', width: '40%' },
          { key: 'c1', label: 'Net interest margin', numeric: true, width: '30%' },
          { key: 'c2', label: 'Cash rate at the end of the period', numeric: true, width: '30%' },
        ]}
        rows={[
          { cells: { c0: 'Year to June 2022', c1: '1.90%', c2: '0.85%' } },
          { cells: { c0: 'Six months to December 2022', c1: '2.10%', c2: '3.10%' } },
          { cells: { c0: 'Year to June 2023', c1: '2.07%', c2: '4.10%' } },
          { cells: { c0: 'Year to June 2024', c1: '1.99%', c2: '4.35%' } },
          { cells: { c0: 'Year to June 2025', c1: '2.08%', c2: '3.85%' } },
          { cells: { c0: 'Year to June 2026', c1: '2.05%', c2: '4.35%' } },
        ]}
      />
      <p>
        The first rises lifted CBA’s margin by about 0.2 percentage points within six months.
        After that, rates kept rising but the margin did not: CBA said its monthly margins
        peaked in late 2022 and blamed competition for home loans and customers switching their
        savings. So higher rates helped, but only for a while, and not by much.
      </p>

      <h2>What we measured, and how to read the table</h2>
      <p>
        For each of the 17 rises, we compared each bank’s closing share price on decision day
        with its closing price the trading day before. The RBA announces at 2:30pm Sydney time
        and the ASX’s trading day ends just after 4pm, so the decision-day close includes the
        market’s reaction.
      </p>
      <p>
        The table’s columns:
      </p>
      <ul>
        <li>
          <strong>Decision:</strong> the day the RBA announced the rise.
        </li>
        <li>
          <strong>Rise:</strong> how much the cash rate went up, in percentage points.
        </li>
        <li>
          <strong>New cash rate:</strong> the cash rate after the rise.
        </li>
        <li>
          <strong>Big four banks:</strong> how much the four banks’ share prices moved that day,
          on average. A minus sign means they fell.
        </li>
        <li>
          <strong>ASX 200:</strong> how much the whole market moved that day, for comparison.
        </li>
      </ul>
      <p>
        <strong>Reading one row:</strong> on 7 June 2022, the RBA raised the cash rate by 0.50
        percentage points, to 0.85%. That day, the big four’s shares fell 2.37% on average,
        while the market as a whole fell 1.53%. So the banks fell, and by more than the market.
      </p>
      <DataTable
        minWidth="505px"
        caption="What we measured, and how to read the table"
        columns={[
          { key: 'c0', label: 'Decision', width: '20.7%' },
          { key: 'c1', label: 'Rise', numeric: true, width: '11.3%' },
          { key: 'c2', label: 'New cash rate', numeric: true, width: '27.1%' },
          { key: 'c3', label: 'Big four banks', numeric: true, width: '27.9%' },
          { key: 'c4', label: 'ASX 200', numeric: true, width: '13%' },
        ]}
        rows={[
          { cells: { c0: '3 May 2022', c1: '+0.25', c2: '0.35%', c3: '−0.35%', c4: '−0.42%' } },
          { cells: { c0: '7 Jun 2022', c1: '+0.50', c2: '0.85%', c3: '−2.37%', c4: '−1.53%' } },
          { cells: { c0: '5 Jul 2022', c1: '+0.50', c2: '1.35%', c3: '−0.23%', c4: '+0.25%' } },
          { cells: { c0: '2 Aug 2022', c1: '+0.50', c2: '1.85%', c3: '+1.00%', c4: '+0.07%' } },
          { cells: { c0: '6 Sep 2022', c1: '+0.50', c2: '2.35%', c3: '−0.32%', c4: '−0.38%' } },
          { cells: { c0: '4 Oct 2022', c1: '+0.25', c2: '2.60%', c3: '+4.39%', c4: '+3.75%' } },
          { cells: { c0: '1 Nov 2022', c1: '+0.25', c2: '2.85%', c3: '+1.15%', c4: '+1.65%' } },
          { cells: { c0: '6 Dec 2022', c1: '+0.25', c2: '3.10%', c3: '−0.46%', c4: '−0.47%' } },
          { cells: { c0: '7 Feb 2023', c1: '+0.25', c2: '3.35%', c3: '−0.27%', c4: '−0.46%' } },
          { cells: { c0: '7 Mar 2023', c1: '+0.25', c2: '3.60%', c3: '+0.90%', c4: '+0.49%' } },
          { cells: { c0: '2 May 2023', c1: '+0.25', c2: '3.85%', c3: '−0.28%', c4: '−0.92%' } },
          { cells: { c0: '6 Jun 2023', c1: '+0.25', c2: '4.10%', c3: '−1.45%', c4: '−1.20%' } },
          { cells: { c0: '7 Nov 2023', c1: '+0.25', c2: '4.35%', c3: '−1.29%', c4: '−0.29%' } },
          { cells: { c0: '3 Feb 2026', c1: '+0.25', c2: '3.85%', c3: '+0.59%', c4: '+0.89%' } },
          { cells: { c0: '17 Mar 2026', c1: '+0.25', c2: '4.10%', c3: '+0.70%', c4: '+0.36%' } },
          { cells: { c0: '5 May 2026', c1: '+0.25', c2: '4.35%', c3: '−0.86%', c4: '−0.19%' } },
          { cells: { c0: '29 Sep 2026', c1: '+0.25', c2: '4.60%', c3: '−0.21%', c4: '+0.34%' } },
        ]}
      />
      <p>
        <strong>What the table shows:</strong>
      </p>
      <ul>
        <li>
          The banks fell on 11 of the 17 days and rose on 6. A rate rise was not reliably good
          or bad news for their shares on the day.
        </li>
        <li>
          On 11 of the 17 days the banks moved by less than 1% either way, and on 15 of the 17
          they moved in the same direction as the market.
        </li>
        <li>
          The banks did better than the market on 9 days and worse on 8, so a rise did not
          reliably favour them over other companies either.
        </li>
        <li>
          The reactions look much the same whether rates were rising from near zero, as in 2022,
          or from 3.60%, as in 2026.
        </li>
      </ul>

      <h2>Why the day itself is usually quiet</h2>
      <p>
        By 2:30pm on decision day, the news was usually out. September 2026 shows how.
      </p>
      <ul>
        <li>
          <strong>On Tuesday 8 September,</strong> Westpac’s economists said they now expected
          the RBA to raise rates again this year, which meant all four big banks’ economists
          did, the Motley Fool reported. That day the four banks’ shares fell{' '}
          <strong>1.77%</strong> on average and the ASX 200 fell <strong>1.00%</strong>.
        </li>
        <li>
          <strong>The day before the decision,</strong> the ABC reported that markets put the
          chance of a rise at about 90%, and that all 29 economists surveyed by Bloomberg
          expected one.
        </li>
        <li>
          <strong>On Tuesday 29 September,</strong> the RBA raised the cash rate to 4.60%. The
          four banks’ shares moved <strong>−0.21%</strong> on average that day, while the ASX
          200 rose 0.34%.
        </li>
      </ul>
      <p>
        So the banks’ bigger move came three weeks before the rise, on the day the expectation
        formed, not on the day the rise was announced.
      </p>

      <h2>The two days that were different</h2>
      <p>
        <strong>7 June 2022: a bigger rise than expected.</strong> Reuters reported that markets
        had been split between a rise of 0.25 and 0.40 percentage points. The RBA raised by
        0.50. The ASX 200 fell 1.53% and the four banks fell 2.37% on average, their worst
        decision day in the run.
      </p>
      <p>
        <strong>4 October 2022: a smaller rise than expected.</strong> After four rises of 0.50
        points in a row, Market Index reported that the market widely expected a fifth. The RBA
        raised by 0.25. The ASX 200 rose 3.75% and the four banks rose 4.39% on average, their
        best decision day in the run. Asia Financial (Reuters) reported it was the market’s best
        session since June 2020.
      </p>
      <p>
        Both days had a rate rise. What made them different was how the rise compared with what
        investors had expected.
      </p>

      <h2>This year, bank by bank</h2>
      <p>
        Each bank’s share price on the four decision days of 2026:
      </p>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="This year, bank by bank"
        columns={[
          { key: 'c0', label: 'Decision', width: '28%' },
          { key: 'c1', label: 'CBA', numeric: true, width: '18%' },
          { key: 'c2', label: 'Westpac', numeric: true, width: '18%' },
          { key: 'c3', label: 'NAB', numeric: true, width: '18%' },
          { key: 'c4', label: 'ANZ', numeric: true, width: '18%' },
        ]}
        rows={[
          { cells: { c0: '3 Feb 2026', c1: '+1.06%', c2: '+1.03%', c3: '+0.19%', c4: '+0.08%' } },
          { cells: { c0: '17 Mar 2026', c1: '+0.34%', c2: '+1.39%', c3: '+0.85%', c4: '+0.21%' } },
          { cells: { c0: '5 May 2026', c1: '+0.38%', c2: '−2.26%', c3: '−0.64%', c4: '−0.94%' } },
          { cells: { c0: '29 Sep 2026', c1: '−0.82%', c2: '−0.06%', c3: '−0.03%', c4: '+0.05%' } },
        ]}
      />
      <p>
        Westpac’s fall on 5 May came on the same day it released its half-year results, so that
        day’s move reflects more than the RBA.
      </p>
      <p>
        Now compare the days each bank reported its own results:
      </p>
      <DataTable
        minWidth="578px"
        caption="This year, bank by bank"
        columns={[
          { key: 'c0', label: 'Bank', width: '13.5%' },
          { key: 'c1', label: 'Results day', width: '29.9%' },
          { key: 'c2', label: 'Share price that day', numeric: true, width: '32.4%' },
          { key: 'c3', label: 'ASX 200 that day', numeric: true, width: '24.2%' },
        ]}
        rows={[
          { cells: { c0: 'ANZ', c1: 'Fri 1 May 2026 (half-year results)', c2: '−2.84%', c3: '+0.74%' } },
          { cells: { c0: 'NAB', c1: 'Mon 4 May 2026 (half-year results)', c2: '−1.58%', c3: '−0.37%' } },
          { cells: { c0: 'Westpac', c1: 'Tue 5 May 2026 (half-year results)', c2: '−2.26%', c3: '−0.19%' } },
          { cells: { c0: 'Westpac', c1: 'Mon 10 Aug 2026 (quarterly update)', c2: '−5.88%', c3: '−0.33%' } },
          { cells: { c0: 'CBA', c1: 'Wed 12 Aug 2026 (full-year results)', c2: '−0.69%', c3: '−0.45%' } },
        ]}
      />
      <p>
        Westpac’s 5.88% fall on 10 August is bigger than any move by any of the four on a 2026
        decision day. In the update released that day, Westpac said its provisions above its
        central forecast had risen to $2.0 billion. A share price on one day reflects many
        things, and we cannot say for certain what any one move was about, but the pattern is
        clear: in 2026, news about each bank moved its shares more than news about rates.
      </p>

      <h2>How the big four have done this year</h2>
      <p>
        From the last close of 2025 to 27 October 2026:
      </p>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="How the big four have done this year"
        columns={[
          { key: 'c0', label: 'Measure', width: '40%' },
          { key: 'c1', label: 'Share price', numeric: true, width: '30%' },
          { key: 'c2', label: 'Including dividends', numeric: true, width: '30%' },
        ]}
        rows={[
          { cells: { c0: 'ANZ', c1: '+9.7%', c2: '+12.2%' } },
          { cells: { c0: 'CBA', c1: '+0.9%', c2: '+4.0%' } },
          { cells: { c0: 'NAB', c1: '−4.8%', c2: '−2.7%' } },
          { cells: { c0: 'Westpac', c1: '−6.3%', c2: '−4.4%' } },
          { cells: { c0: 'S&P/ASX 200', c1: '+1.6%', c2: '' } },
        ]}
      />
      <p>
        “Including dividends” adds back the dividends each bank paid this year, for someone who
        held the shares all year. The ASX 200 figure is the index itself, which does not include
        dividends.
      </p>
      <p>
        Four rate rises, and four different results. Each bank had the same rate rises; what
        differed was what each told investors about its own business this year:
      </p>
      <ul>
        <li>
          <strong>ANZ</strong> said it had cut costs sharply: operating expenses fell 9% in the
          half to March, as part of a plan that removes 3,500 roles. Its cash profit rose 14% on
          the previous half, excluding one-off items.
        </li>
        <li>
          <strong>CBA</strong> said its cash profit rose 7% to $11.0 billion in the year to
          June, and that it grew at or above the market in all five of its main lending and
          deposit businesses for the first time.
        </li>
        <li>
          <strong>NAB</strong> said its cash profit, excluding a one-off accounting charge for
          software, rose 2.3% in the half to March, and it set aside an extra $300 million for
          the Middle East conflict.
        </li>
        <li>
          <strong>Westpac</strong> said its margin fell 0.06 percentage points to 1.89% in the
          half to March, naming competition as a cause, and its provisions above its central
          forecast reached $2.0 billion by June.
        </li>
      </ul>
      <p>
        These are the banks’ own statements. We report them beside the share prices; we do not
        claim any one of them caused a particular move.
      </p>

      <h2>What comes next</h2>
      <p>
        <strong>Inflation, Wednesday 28 October, 11:30am.</strong> Inflation is how fast prices
        are rising. The RBA raises interest rates to slow it down, and it aims to keep inflation
        within its target range of 2–3% a year. On 28 October the ABS (the Australian Bureau of
        Statistics) reported that inflation is now <strong>4.3%</strong>, meaning prices in
        September were 4.3% higher than a year earlier. A month ago, inflation was{' '}
        <strong>4.0%</strong>. So inflation is above the RBA’s target, and it went up rather
        than down.
      </p>
      <p>
        <strong>The RBA, Tuesday 3 November, 2:30pm.</strong> Melbourne Cup day. On the evidence
        above, what matters for bank shares on the day is less whether rates rise than whether
        the decision matches what investors expect by then.
      </p>
      <p>
        <strong>The banks’ own results, the same fortnight.</strong> Westpac reports its
        full-year results on Monday 2 November, NAB on Thursday 5 November and ANZ on Monday 9
        November, according to their financial calendars. This year, results days moved the
        banks more than decision days did.
      </p>

      <h2>What this does not tell you</h2>
      <ul>
        <li>
          <strong>Seventeen days is a small sample</strong>, and 13 of them came in one run of
          rises in 2022–23, which started from a cash rate of 0.10%.
        </li>
        <li>
          <strong>A share price moves for many reasons at once.</strong> A decision day can also
          carry company news or news from overseas, as 5 May 2026 did.
        </li>
        <li>
          <strong>The past is a record, not a forecast.</strong> None of this tells you what
          bank shares will do on 3 November.
        </li>
      </ul>
      <p>
        This article is general information only, not financial advice. It does not take into
        account your objectives, financial situation or needs.
      </p>
    </>
  ),
  'microsoft-q1-fy27-results': () => (
    <>

      <h2>The short version</h2>
      <p>
        Microsoft reported its results for the three months to 30 September 2026, the first
        quarter of its 2027 financial year, after the US market closed on 28 October 2026. In
        short:
      </p>
      <ul>
        <li>
          <strong>Against its own forecast:</strong> revenue of $92.3 billion was $1.3 billion
          above the top of the range Microsoft gave in July, and Azure grew 48% against a
          forecast of about 45%.
        </li>
        <li>
          <strong>Profit:</strong> operating income of $45.9 billion, up 21%. Net income was
          $36.6 billion, up 32%, or up 18% without the effect of its investment in OpenAI.
        </li>
        <li>
          <strong>Spending:</strong> $39.4 billion of cash spent on property and equipment,
          double the $19.4 billion of a year earlier. Counting new data centre leases,
          Microsoft’s own capital spending figure was $45.2 billion, up 30%.
        </li>
        <li>
          <strong>Cash:</strong> free cash flow fell 27%, to $18.6 billion.
        </li>
        <li>
          <strong>Orders:</strong> contracted revenue not yet counted rose 73%, to $677 billion.
        </li>
        <li>
          <strong>Next quarter:</strong> Microsoft expects revenue of $96 billion to $97.1
          billion, Azure growth of 49% to 50%, and more than $50 billion of capital spending.
        </li>
      </ul>
      <p>
        All figures are in US dollars.
      </p>

      <h2>Against Microsoft’s own forecast</h2>
      <p>
        In July, on its previous results call, Microsoft gave a forecast for this quarter. That
        is the test the company sets itself, so it is the one we start with.
      </p>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="Against Microsoft’s own forecast"
        columns={[
          { key: 'c0', label: 'Measure', width: '40%' },
          { key: 'c1', label: 'July forecast', width: '30%' },
          { key: 'c2', label: 'Result', numeric: true, width: '30%' },
        ]}
        rows={[
          { cells: { c0: 'Revenue', c1: '$89.85B to $90.95B', c2: '$92.28B' } },
          { cells: { c0: 'Azure revenue growth', c1: 'about 45% (constant currency)', c2: '48%' } },
          { cells: { c0: 'Operating expenses', c1: '$16.8B to $16.9B', c2: '$16.64B' } },
          { cells: { c0: 'Capital spending', c1: 'over $50B', c2: '$45.2B' } },
        ]}
      />
      <p>
        Revenue and Azure came in above the forecast and costs below it. Capital spending was
        the one line short of it: Microsoft’s finance chief, Amy Hood, said “some third-party
        capacity deliveries we expected in Q1 were delayed”. So the spending doubled in cash
        terms and still came in under plan.
      </p>

      <h2>The quarter against a year earlier</h2>
      <p>
        Microsoft now reports two segments, Agents and Infra and Devices and Consumer, and has
        recast the year-earlier figures to match.
      </p>
      <DataTable
        minWidth="595px"
        caption="The quarter against a year earlier"
        columns={[
          { key: 'c0', label: 'Measure', width: '39.9%' },
          { key: 'c1', label: 'Sep quarter 2026', numeric: true, width: '26.5%' },
          { key: 'c2', label: 'A year earlier', numeric: true, width: '22.2%' },
          { key: 'c3', label: 'Change', numeric: true, width: '11.4%' },
        ]}
        rows={[
          { cells: { c0: 'Revenue', c1: '$92.3B', c2: '$77.7B', c3: '+18.8%' } },
          { cells: { c0: 'Agents and Infra', c1: '$76.8B', c2: '$61.7B', c3: '+24.5%' } },
          { cells: { c0: 'Devices and Consumer', c1: '$15.5B', c2: '$16.0B', c3: '−3.2%' } },
          { cells: { c0: 'Gross margin', c1: '$62.6B', c2: '$53.6B', c3: '+16.6%' } },
          { cells: { c0: 'Operating income', c1: '$45.9B', c2: '$38.0B', c3: '+21.0%' } },
          { cells: { c0: 'Operating margin', c1: '49.8%', c2: '48.9%', c3: '' } },
          { cells: { c0: 'Net income', c1: '$36.6B', c2: '$27.7B', c3: '+32.0%' } },
          { cells: { c0: 'Net income, excluding OpenAI', c1: '$36.4B', c2: '$30.8B', c3: '+18.1%' } },
          { cells: { c0: 'Diluted earnings per share', c1: '$4.92', c2: '$3.72', c3: '' } },
        ]}
      />
      <p>
        Operating expenses rose 6% while revenue rose 19%, and Microsoft’s 10-Q says its total
        headcount fell 2%. That is how the operating margin edged up to almost 50% even as the
        cost of running Azure rose.
      </p>

      <h2>Where the revenue came from</h2>
      <DataTable
        minWidth="595px"
        caption="Where the revenue came from"
        columns={[
          { key: 'c0', label: 'Measure', width: '39.9%' },
          { key: 'c1', label: 'Sep quarter 2026', numeric: true, width: '26.5%' },
          { key: 'c2', label: 'A year earlier', numeric: true, width: '22.2%' },
          { key: 'c3', label: 'Change', numeric: true, width: '11.4%' },
        ]}
        rows={[
          { cells: { c0: 'Azure', c1: '$33.2B', c2: '$22.4B', c3: '+48.2%' } },
          { cells: { c0: 'Microsoft 365 cloud', c1: '$27.8B', c2: '$23.7B', c3: '+17.2%' } },
          { cells: { c0: 'Productivity and server licensing', c1: '$8.4B', c2: '$8.7B', c3: '−3.1%' } },
          { cells: { c0: 'Search and advertising', c1: '$6.6B', c2: '$5.9B', c3: '+10.3%' } },
          { cells: { c0: 'Xbox', c1: '$5.4B', c2: '$5.5B', c3: '−2.3%' } },
          { cells: { c0: 'Industry solutions', c1: '$5.3B', c2: '$4.9B', c3: '+9.1%' } },
          { cells: { c0: 'Windows OEM and devices', c1: '$3.6B', c2: '$4.6B', c3: '−22.0%' } },
          { cells: { c0: 'Frontier and support services', c1: '$2.1B', c2: '$2.0B', c3: '+4.3%' } },
        ]}
      />
      <p>
        Azure is now Microsoft’s largest single revenue line, and under the new reporting it has
        a dollar figure of its own each quarter. In the June quarter, when Microsoft reported it
        as “Azure and other cloud services”, it grew 43%. Microsoft Cloud revenue, a wider
        measure that includes Azure, was $63.9 billion, up 30%.
      </p>

      <h2>Devices and Consumer, line by line</h2>
      <p>
        The Devices and Consumer segment fell 3%, to $15.5 billion. Its parts moved in different
        directions:
      </p>
      <ul>
        <li>
          <strong>Search and advertising</strong> grew 10% in total, or 12% after the traffic
          acquisition costs Microsoft pays to partners. Microsoft says Bing and Edge took share.
        </li>
        <li>
          <strong>Xbox</strong> revenue fell 2%. Content and services fell 2%, with declines in
          third-party games and Game Pass.
        </li>
        <li>
          <strong>Windows OEM and devices</strong> fell 22%. Within it, Windows OEM revenue, the
          Windows licences sold with new PCs, fell 27%. Microsoft puts this down to strong
          demand a year earlier, when Windows 10 support was ending, to PC makers running down
          their stock, and to weaker PC demand. It says inventory levels “remain elevated” and
          expects the line to fall again next quarter, by a percentage in the mid-thirties.
        </li>
      </ul>
      <p>
        So the segment’s 3% fall is the sum of a growing advertising business and a shrinking
        Windows one.
      </p>

      <h2>The OpenAI effect</h2>
      <p>
        OpenAI touches Microsoft’s results in three places:
      </p>
      <ul>
        <li>
          <strong>Profit.</strong> Microsoft owns about 24% of OpenAI, accounted for under the
          equity method. A year ago, that investment cut its net income by $3.1 billion. This
          quarter it added $207 million. Leave it out, as Microsoft’s own adjusted figures do,
          and net income grew 18% rather than 32%.
        </li>
        <li>
          <strong>Revenue.</strong> Microsoft’s 10-Q says it recorded $10.0 billion of revenue
          from commercial arrangements with OpenAI, including revenue-sharing payments, in the
          quarter. That is about 11% of Microsoft’s revenue.
        </li>
        <li>
          <strong>Money owed.</strong> OpenAI owed Microsoft $7.2 billion at the end of
          September, up from $6.0 billion in June. Microsoft has committed $13.0 billion of
          funding to the investment, of which $12.0 billion has been paid.
        </li>
      </ul>

      <h2>Where the money is going</h2>
      <p>
        Microsoft gives two measures of its spending, and they tell different stories:
      </p>
      <DataTable
        minWidth="595px"
        caption="Where the money is going"
        columns={[
          { key: 'c0', label: 'Measure', width: '39.9%' },
          { key: 'c1', label: 'Sep quarter 2026', numeric: true, width: '26.5%' },
          { key: 'c2', label: 'A year earlier', numeric: true, width: '22.2%' },
          { key: 'c3', label: 'Change', numeric: true, width: '11.4%' },
        ]}
        rows={[
          { cells: { c0: 'Cash spent on property and equipment', c1: '$39.4B', c2: '$19.4B', c3: '+103%' } },
          { cells: { c0: 'Capital spending, including finance leases', c1: '$45.2B', c2: '$34.9B', c3: '+30%' } },
          { cells: { c0: 'Cash from operations', c1: '$58.0B', c2: '$45.1B', c3: '+29%' } },
          { cells: { c0: 'Free cash flow', c1: '$18.6B', c2: '$25.7B', c3: '−27%' } },
        ]}
      />
      <p>
        The cash figure doubled; the wider figure, which counts the full value of a data centre
        lease when it starts, rose 30%. Hood said roughly three quarters of the spending was on
        “short-lived assets, primarily CPUs and GPUs”, the chips that run AI and cloud
        workloads, and the rest on long-lived assets. Free cash flow is cash from operations
        less the cash spent on property and equipment.
      </p>
      <p>
        The spending is set to rise from here:
      </p>
      <ul>
        <li>
          <strong>Next quarter:</strong> “over $50 billion”.
        </li>
        <li>
          <strong>Calendar 2026:</strong> “approximately $170 billion”.
        </li>
        <li>
          <strong>Leases not yet started:</strong> Microsoft’s 10-Q says it has signed further
          leases, “primarily for datacenters”, worth $364.6 billion that have not yet commenced.
          They start between fiscal 2027 and fiscal 2034, some subject to conditions being met.
        </li>
      </ul>
      <p>
        The reason Microsoft gives is demand: “Customer demand continues to exceed available
        supply.” Hood said Microsoft expects to “remain free cash flow positive in FY27”, and
        that it will “access additional sources of funding” when it is attractive to do so.
      </p>

      <h2>The order book</h2>
      <p>
        Microsoft’s commercial remaining performance obligation, the revenue customers have
        contracted for that it has not yet recognised, rose 73% to $677 billion. Microsoft
        expects about 30% of it to be recognised within the next 12 months, and the weighted
        average duration is about 2.3 years.
      </p>
      <p>
        Not every order measure grew. Commercial bookings fell 12%, which Hood put down to
        “large Azure commitments in the prior year”. She also pointed to “weaker sales
        execution” in some Microsoft 365 products, the E3 plans and standalone products.
      </p>

      <h2>What Microsoft expects next quarter</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="What Microsoft expects next quarter"
        columns={[
          { key: 'c0', label: 'Measure', width: '50%' },
          { key: 'c1', label: 'Forecast for the December quarter', width: '50%' },
        ]}
        rows={[
          { cells: { c0: 'Revenue', c1: '$96.0B to $97.1B (growth of 18% to 19%)' } },
          { cells: { c0: 'Agents and Infra', c1: '$80.1B to $80.7B' } },
          { cells: { c0: 'Devices and Consumer', c1: '$15.9B to $16.4B' } },
          { cells: { c0: 'Azure revenue growth', c1: '49% to 50% (constant currency)' } },
          { cells: { c0: 'Windows OEM and devices', c1: 'a decline in the mid-thirties' } },
          { cells: { c0: 'Capital spending', c1: 'over $50B' } },
          { cells: { c0: 'Operating margin', c1: 'down slightly on a year earlier' } },
        ]}
      />
      <p>
        Microsoft’s cost forecast includes an estimate for an employee voluntary exit offer it
        announced recently.
      </p>

      <h2>What management said</h2>
      <p>
        Hood: “Results exceeded expectations across revenue, operating income, and earnings per
        share.”
      </p>
      <p>
        Chief executive Satya Nadella closed his remarks by saying that, “based on the demand we
        see, the strength of our products, and the efficiencies we are driving across the stack,
        I have never been more confident in the long-term returns on our investments.”
      </p>

      <h2>How the shares reacted</h2>
      <p>
        Microsoft closed at $531.01 on 28 October, before the results came out. In after-hours
        trading, at 6:47pm New York time, the shares were at $546.35, up 2.9%. By the close on
        29 October that gain had gone: they finished at $530.14, down 0.2%. Of the 43 earlier
        results measured below, only two were followed by a smaller move, in either direction.
      </p>

      <h2>How Microsoft shares usually react to results</h2>
      <p>
        We measured all 43 regular results releases from January 2016 to July 2026, comparing
        the close on the day after with the close on the day Microsoft reported:
      </p>
      <ul>
        <li>
          The middle move, up or down, was <strong>3.3%</strong>.
        </li>
        <li>
          13 of the 43 moved by 5% or more, and one by 10% or more.
        </li>
        <li>
          The largest fall was <strong>10.0%</strong> in January 2026.
        </li>
        <li>
          The largest rise was <strong>15.5%</strong> in July 2026.
        </li>
        <li>
          The shares rose after 25 of the 43 and fell after 18.
        </li>
      </ul>

      <h2>How far Microsoft has fallen before</h2>
      <p>
        Counting dividends, Microsoft has fallen 30% or more five times since it listed in March
        1986. These are measured from a record close to the lowest close before the shares got
        back to it:
      </p>
      <DataTable
        minWidth="489px"
        caption="How far Microsoft has fallen before"
        columns={[
          { key: 'c0', label: 'Record close', width: '26.8%' },
          { key: 'c1', label: 'Lowest point', width: '26.2%' },
          { key: 'c2', label: 'Fall', numeric: true, width: '13.4%' },
          { key: 'c3', label: 'Back at the record', width: '33.6%' },
        ]}
        rows={[
          { cells: { c0: 'October 1987', c1: 'October 1987', c2: '−50.3%', c3: 'October 1989' } },
          { cells: { c0: 'July 1990', c1: 'August 1990', c2: '−34.7%', c3: 'January 1991' } },
          { cells: { c0: 'December 1999', c1: 'March 2009', c2: '−69.4%', c3: 'July 2014' } },
          { cells: { c0: 'November 2021', c1: 'November 2022', c2: '−37.1%', c3: 'June 2023' } },
          { cells: { c0: 'October 2025', c1: 'June 2026', c2: '−34.5%', c3: 'October 2026' } },
        ]}
      />
      <p>
        All five got back to their record. The quickest was back about four months after its
        low, in October 2026; the slowest, after the dot-com fall, took about five years from
        its 2009 low. That is a record of what happened, not a guide to what will.
      </p>
      <p>
        Measured on our stock page’s setting, Microsoft normally falls about 17.1% below its
        one-year high before turning. On 29 October, it was 3.8% below.
      </p>

      <h2>What comes next</h2>
      <ul>
        <li>
          <strong>Azure.</strong> Microsoft expects growth of 49% to 50% next quarter, and says
          capacity, not demand, is the limit.
        </li>
        <li>
          <strong>Spending.</strong> Over $50 billion next quarter and about $170 billion for
          calendar 2026, with $364.6 billion of signed leases still to start.
        </li>
        <li>
          <strong>Cash.</strong> Whether free cash flow stays positive for the year, as
          Microsoft expects.
        </li>
        <li>
          <strong>OpenAI.</strong> The investment can move reported profit either way from
          quarter to quarter.
        </li>
      </ul>

      <h2>What this cannot tell you</h2>
      <p>
        These are results for one quarter. Forecasts are Microsoft’s own, not ours. The
        share-price history is a record of what happened before, not a prediction. This article
        is general information and does not take into account your objectives, financial
        situation or needs.
      </p>
    </>
  ),
  'alphabet-q3-2026-results': () => (
    <>

      <h2>The short version</h2>
      <p>
        Alphabet reported its results for the three months to 30 September after the US market
        closed on 28 October 2026. In short:
      </p>
      <ul>
        <li>
          <strong>Revenue:</strong> $127.6 billion, up 25% from $102.3 billion a year earlier.
          Alphabet says it is now on a “half-trillion dollar revenue run rate”.
        </li>
        <li>
          <strong>Google Cloud:</strong> revenue of $30.7 billion, up 103%, and operating income
          of $11.1 billion, up from $3.6 billion.
        </li>
        <li>
          <strong>Profit:</strong> operating income of $40.6 billion, up 30%. Net income was
          $26.5 billion, down 24%, because of an $8.7 billion loss on shares Alphabet holds,
          which its 10-Q says came largely from SpaceX.
        </li>
        <li>
          <strong>Spending:</strong> $51.4 billion of cash spent on property and equipment,
          against $24.0 billion a year earlier.
        </li>
        <li>
          <strong>Free cash flow:</strong> negative $9.1 billion, after negative $5.9 billion
          the quarter before.
        </li>
        <li>
          <strong>Backlog:</strong> $567.7 billion of signed revenue not yet recognised, $560.8
          billion of it in Google Cloud.
        </li>
      </ul>
      <p>
        All figures are in US dollars.
      </p>

      <h2>The quarter against a year earlier</h2>
      <DataTable
        minWidth="614px"
        caption="The quarter against a year earlier"
        columns={[
          { key: 'c0', label: 'Measure', width: '38.7%' },
          { key: 'c1', label: 'Third quarter 2026', numeric: true, width: '28.8%' },
          { key: 'c2', label: 'A year earlier', numeric: true, width: '21.5%' },
          { key: 'c3', label: 'Change', numeric: true, width: '11%' },
        ]}
        rows={[
          { cells: { c0: 'Revenue', c1: '$127.6B', c2: '$102.3B', c3: '+24.7%' } },
          { cells: { c0: 'Google Services', c1: '$96.3B', c2: '$87.1B', c3: '+10.6%' } },
          { cells: { c0: 'Google Cloud', c1: '$30.7B', c2: '$15.2B', c3: '+102.6%' } },
          { cells: { c0: 'Operating income', c1: '$40.6B', c2: '$31.2B', c3: '+29.9%' } },
          { cells: { c0: 'Operating margin', c1: '31.8%', c2: '30.5%', c3: '' } },
          { cells: { c0: 'Net income', c1: '$26.5B', c2: '$35.0B', c3: '−24.3%' } },
          { cells: { c0: 'Diluted earnings per share', c1: '$2.12', c2: '$2.87', c3: '' } },
        ]}
      />
      <p>
        Costs grew more slowly than revenue: total costs and expenses rose 22%, with research
        and development up 36%. Alphabet had 204,757 employees at the end of September, 8% more
        than a year earlier.
      </p>

      <h2>Where the revenue came from</h2>
      <DataTable
        minWidth="614px"
        caption="Where the revenue came from"
        columns={[
          { key: 'c0', label: 'Measure', width: '38.7%' },
          { key: 'c1', label: 'Third quarter 2026', numeric: true, width: '28.8%' },
          { key: 'c2', label: 'A year earlier', numeric: true, width: '21.5%' },
          { key: 'c3', label: 'Change', numeric: true, width: '11%' },
        ]}
        rows={[
          { cells: { c0: 'Google Search & other', c1: '$63.4B', c2: '$56.6B', c3: '+12.0%' } },
          { cells: { c0: 'YouTube ads', c1: '$11.2B', c2: '$10.3B', c3: '+9.2%' } },
          { cells: { c0: 'Google Network', c1: '$7.5B', c2: '$7.4B', c3: '+1.4%' } },
          { cells: { c0: 'Google subscriptions, platforms and devices', c1: '$14.3B', c2: '$12.9B', c3: '+11.0%' } },
          { cells: { c0: 'Google Cloud', c1: '$30.7B', c2: '$15.2B', c3: '+102.6%' } },
          { cells: { c0: 'Other Bets', c1: '$0.4B', c2: '$0.3B', c3: '+8.1%' } },
        ]}
      />
      <p>
        Alphabet says Search query growth was the highest it has been in the last five years,
        and that it passed 150 million YouTube Music and Premium subscribers, including trials.
        Google Cloud is now almost a quarter of Alphabet’s revenue, up from about 15% a year
        earlier.
      </p>

      <h2>Google Cloud</h2>
      <p>
        Cloud’s revenue doubled, and its profit rose faster. Operating income more than tripled,
        from $3.6 billion to $11.1 billion, so its operating margin rose to 36.2%, from 23.7%.
      </p>
      <p>
        Alphabet says sales of TPU systems, built on its own Tensor Processing Unit chips, “were
        also a meaningful contributor to revenue growth”. Its 10-Q describes these as hardware,
        software, installation and support sold to enterprise customers. Chief executive Sundar
        Pichai said Alphabet’s own AI models are processing “nearly 32 billion tokens per
        minute, more than four times what we processed a year ago”, and that the Gemini app “has
        reached one billion users”.
      </p>

      <h2>Why profit fell: SpaceX</h2>
      <p>
        The fall in net income came from below the operating line. Alphabet’s 10-Q shows it held
        $75.2 billion of SpaceX shares at the end of September, subject to short-term limits on
        selling them. SpaceX went public this year, so the value of those shares now moves with
        its share price, and every move runs through Alphabet’s profit.
      </p>
      <p>
        A year earlier, gains on the shares Alphabet holds added $10.7 billion. This quarter
        they lost $8.7 billion, and Alphabet says that loss cut its net income by $6.7 billion
        after tax. Its 10-Q says the swing in other income came from “net unrealized losses in
        our marketable equity securities largely from SpaceX”. Operating income, which leaves
        investments out, rose 30%.
      </p>

      <h2>Where the money is going</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="Where the money is going"
        columns={[
          { key: 'c0', label: 'Measure', width: '40%' },
          { key: 'c1', label: 'Third quarter 2026', numeric: true, width: '30%' },
          { key: 'c2', label: 'A year earlier', numeric: true, width: '30%' },
        ]}
        rows={[
          { cells: { c0: 'Cash from operations', c1: '$42.3B', c2: '$48.4B' } },
          { cells: { c0: 'Cash spent on property and equipment', c1: '$51.4B', c2: '$24.0B' } },
          { cells: { c0: 'Free cash flow', c1: '−$9.1B', c2: '$24.5B' } },
          { cells: { c0: 'Depreciation of property and equipment', c1: '$8.4B', c2: '$5.6B' } },
        ]}
      />
      <p>
        Alphabet defines free cash flow as cash from operations less capital spending. Spending
        rose 114%, and for the second quarter in a row it was more than the business brought in.
        The depreciation charge, which spreads the cost of that equipment over its life, rose
        49%.
      </p>
      <p>
        In July, Alphabet said it expected 2026 capital spending of $195 billion to $205
        billion. It spent $132.0 billion in the first nine months, which leaves $63 billion to
        $73 billion for the last three, more than in any quarter so far. In July it also said
        spending would “increase significantly in 2027”. And it warned that renting outside
        computing capacity while it builds its own would “create modest margin pressure in the
        near-term”.
      </p>
      <p>
        Its 10-Q adds a commitment that is not yet on the balance sheet: leases, “primarily
        related to data centers and energy infrastructure”, with future payments of $130.5
        billion that have not yet commenced. They start between 2026 and 2031.
      </p>

      <h2>How Alphabet is paying for it</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="How Alphabet is paying for it"
        columns={[
          { key: 'c0', label: 'Measure', width: '40%' },
          { key: 'c1', label: 'Third quarter 2026', numeric: true, width: '30%' },
          { key: 'c2', label: 'A year earlier', numeric: true, width: '30%' },
        ]}
        rows={[
          { cells: { c0: 'New debt raised', c1: '$29.0B', c2: '$6.6B' } },
          { cells: { c0: 'New shares sold', c1: '$12.4B', c2: '$0' } },
          { cells: { c0: 'Shares bought back', c1: '$0', c2: '$11.5B' } },
        ]}
      />
      <p>
        In the quarter, Alphabet issued senior unsecured notes for net proceeds of $28.7 billion
        and sold $12.4 billion of new shares through its at-the-market program. That follows its
        June announcement of an $84.75 billion equity raise to expand its AI infrastructure and
        computing capacity, which included a $10 billion investment by Berkshire Hathaway. It
        still pays a dividend: $0.22 a share on its common stock, payable on 14 December.
      </p>

      <h2>The backlog</h2>
      <p>
        At the end of September, Alphabet had $567.7 billion of revenue backlog, contracts
        signed but not yet recognised, of which $560.8 billion was Google Cloud. It expects to
        recognise just over 55% of it over the next 24 months. In July, Google Cloud’s backlog
        was $514 billion.
      </p>

      <h2>Other Bets and Waymo</h2>
      <p>
        Other Bets, which earns its revenue primarily from autonomous transportation and
        internet services, brought in $372 million and lost $2.0 billion, against a $1.4 billion
        loss a year earlier. In October, Waymo took out a $5.0 billion senior secured loan
        maturing in October 2032, at Term SOFR plus 5.25%. Alphabet’s 10-Q says the loan is not
        guaranteed by Alphabet or any of its other subsidiaries.
      </p>

      <h2>What management said</h2>
      <p>
        Pichai: “We had a strong quarter and are now on a half-trillion dollar revenue run rate.
        Our deep full stack approach is driving momentum across the business,” with revenue up
        25%.
      </p>

      <h2>How the shares reacted</h2>
      <p>
        Alphabet’s Class A shares closed at $324.89 on 28 October, before the results came out.
        By the close on 29 October they were at $283.82, down 12.6%. Of the 43 earlier results
        measured below, going back to February 2016, none was followed by a move that large in
        either direction: the largest fall was 9.5%, in October 2023, and the largest rise
        10.2%, in April 2024.
      </p>

      <h2>How Alphabet shares usually react to results</h2>
      <p>
        We measured all 43 regular results releases from February 2016 to July 2026, comparing
        the close on the day after with the close on the day Alphabet reported:
      </p>
      <ul>
        <li>
          The middle move, up or down, was <strong>3.8%</strong>.
        </li>
        <li>
          17 of the 43 moved by 5% or more, and one by 10% or more.
        </li>
        <li>
          The largest fall was <strong>9.5%</strong> in October 2023.
        </li>
        <li>
          The largest rise was <strong>10.2%</strong> in April 2024.
        </li>
        <li>
          The shares rose after 23 of the 43 and fell after 20.
        </li>
      </ul>

      <h2>How far Alphabet has fallen before</h2>
      <p>
        Counting dividends, Alphabet has fallen 20% or more nine times since it listed in August
        2004, counting the current fall. These are measured from a record close to the lowest
        close before the shares got back to it:
      </p>
      <DataTable
        minWidth="534px"
        caption="How far Alphabet has fallen before"
        columns={[
          { key: 'c0', label: 'Record close', width: '24.5%' },
          { key: 'c1', label: 'Lowest point', width: '32.4%' },
          { key: 'c2', label: 'Fall', numeric: true, width: '12.3%' },
          { key: 'c3', label: 'Back at the record', width: '30.8%' },
        ]}
        rows={[
          { cells: { c0: 'January 2006', c1: 'March 2006', c2: '−28.5%', c3: 'October 2006' } },
          { cells: { c0: 'November 2007', c1: 'November 2008', c2: '−65.3%', c3: 'September 2012' } },
          { cells: { c0: 'July 2018', c1: 'December 2018', c2: '−23.4%', c3: 'April 2019' } },
          { cells: { c0: 'February 2020', c1: 'March 2020', c2: '−30.9%', c3: 'July 2020' } },
          { cells: { c0: 'November 2021', c1: 'November 2022', c2: '−44.3%', c3: 'January 2024' } },
          { cells: { c0: 'July 2024', c1: 'September 2024', c2: '−22.1%', c3: 'December 2024' } },
          { cells: { c0: 'February 2025', c1: 'April 2025', c2: '−29.8%', c3: 'August 2025' } },
          { cells: { c0: 'February 2026', c1: 'March 2026', c2: '−20.4%', c3: 'April 2026' } },
          { cells: { c0: 'May 2026', c1: '29 October 2026, the day after these results', c2: '−29.4%', c3: 'Not yet' } },
        ]}
      />
      <p>
        The first eight all got back to their record. The quickest was back about a month after
        its low, in April 2026; the slowest, after the 2008 fall, took almost four years. That
        is a record of what happened, not a guide to what will.
      </p>
      <p>
        Measured on our stock page’s setting, Alphabet normally falls about 15.8% below its
        one-year high before turning. On 29 October, it was 30.5% below, past its normal fall.
      </p>

      <h2>What comes next</h2>
      <ul>
        <li>
          <strong>Spending.</strong> Whether the last three months of 2026 come in at the $63
          billion to $73 billion that Alphabet’s range implies, and what it says about 2027.
        </li>
        <li>
          <strong>Cash.</strong> Whether free cash flow turns positive again.
        </li>
        <li>
          <strong>SpaceX.</strong> The value of Alphabet’s stake now moves Alphabet’s profit, in
          either direction.
        </li>
        <li>
          <strong>Google Cloud.</strong> Whether growth near 100% holds as the backlog is
          delivered.
        </li>
      </ul>

      <h2>What this cannot tell you</h2>
      <p>
        These are results for one quarter. Forecasts are Alphabet’s own, not ours. The
        share-price history is a record of what happened before, not a prediction. This article
        is general information and does not take into account your objectives, financial
        situation or needs.
      </p>
    </>
  ),
  'eli-lilly-q3-2026-results': () => (
    <>

      <h2>The short version</h2>
      <p>
        Eli Lilly reported its results for the three months to 30 September before the US market
        opened on 29 October 2026. In short:
      </p>
      <ul>
        <li>
          <strong>Revenue:</strong> $24.4 billion, up 39% from $17.6 billion a year earlier.
          Volume rose 53% and realized prices fell 15%.
        </li>
        <li>
          <strong>Mounjaro and Zepbound:</strong> $10.7 billion and $5.4 billion, up 65% and
          49%. On their own they brought in two dollars of every three Lilly earned.
        </li>
        <li>
          <strong>Profit:</strong> net income of $6.5 billion, up 16%. Non-GAAP earnings per
          share rose only 7%, to $7.48, after $4.57 a share of charges for research Lilly bought
          from other companies.
        </li>
        <li>
          <strong>The outlook:</strong> 2026 revenue of $91 billion to $92 billion, up from $85
          billion to $87 billion in August and $80 billion to $83 billion in February.
        </li>
        <li>
          <strong>The shares:</strong> up 6.6% on the day, to a record close of $1,373.70.
        </li>
      </ul>
      <p>
        All figures are in US dollars.
      </p>

      <h2>The quarter against a year earlier</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="The quarter against a year earlier"
        columns={[
          { key: 'c0', label: 'Measure', width: '40%' },
          { key: 'c1', label: 'Third quarter 2026', numeric: true, width: '20%' },
          { key: 'c2', label: 'A year earlier', numeric: true, width: '20%' },
          { key: 'c3', label: 'Change', numeric: true, width: '20%' },
        ]}
        rows={[
          { cells: { c0: 'Revenue', c1: '$24.4B', c2: '$17.6B', c3: '+39%' } },
          { cells: { c0: 'Gross margin', c1: '83.9%', c2: '82.9%', c3: '+1.0 points' } },
          { cells: { c0: 'Research and development', c1: '$4.2B', c2: '$3.5B', c3: '+23%' } },
          { cells: { c0: 'Marketing, selling and administrative', c1: '$3.1B', c2: '$2.7B', c3: '+14%' } },
          { cells: { c0: 'Acquired research (IPR&D) charges', c1: '$4.2B', c2: '$0.7B', c3: '' } },
          { cells: { c0: 'Operating income', c1: '$8.6B', c2: '$7.4B', c3: '+17%' } },
          { cells: { c0: 'Net income', c1: '$6.5B', c2: '$5.6B', c3: '+16%' } },
          { cells: { c0: 'Earnings per share, reported', c1: '$7.22', c2: '$6.21', c3: '+16%' } },
          { cells: { c0: 'Earnings per share, non-GAAP', c1: '$7.48', c2: '$7.02', c3: '+7%' } },
        ]}
      />
      <p>
        Revenue grew more than twice as fast as profit. The gap is the line Lilly calls acquired
        in-process research and development: when it buys a company or a drug that is still in
        trials, it charges the cost straight to profit. That charge was $4.2 billion this
        quarter, mostly for AtaiBeckley and Curevo, against $656 million a year earlier. It cost
        $4.57 a share, and Lilly does not add it back in its non-GAAP figures.
      </p>
      <p>
        Lilly also says the quarter’s revenue included about $900 million of benefits, mainly
        $410 million of milestone payments on Jardiance, a diabetes medicine it sells with
        Boehringer Ingelheim, and “favorable adjustments to rebate and discount estimates”. It
        says no further Jardiance milestones remain.
      </p>

      <h2>Selling more, for less</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="Selling more, for less"
        columns={[
          { key: 'c0', label: 'Measure', width: '28%' },
          { key: 'c1', label: 'Revenue', numeric: true, width: '18%' },
          { key: 'c2', label: 'Change', numeric: true, width: '18%' },
          { key: 'c3', label: 'Price', numeric: true, width: '18%' },
          { key: 'c4', label: 'Volume', numeric: true, width: '18%' },
        ]}
        rows={[
          { cells: { c0: 'United States', c1: '$15.1B', c2: '+34%', c3: '−7%', c4: '+41%' } },
          { cells: { c0: 'Outside the United States', c1: '$9.3B', c2: '+47%', c3: '−29%', c4: '+76%' } },
          { cells: { c0: 'Total', c1: '$24.4B', c2: '+39%', c3: '−15%', c4: '+53%' } },
        ]}
      />
      <p>
        Lilly sold more of its medicines for less money each. Outside the US, prices fell 29%,
        mostly because China added Mounjaro to its national reimbursement drug list, which
        lowers the price and raises the number of patients. In the US, prices fell 7%, which
        Lilly puts mainly down to Zepbound.
      </p>
      <p>
        This is not new. Lilly’s realized prices have been lower than a year earlier in each of
        the last five quarters:
      </p>
      <DataTable
        minWidth="445px"
        caption="Selling more, for less"
        columns={[
          { key: 'c0', label: 'Quarter', width: '36.9%' },
          { key: 'c1', label: 'Revenue growth', numeric: true, width: '34.8%' },
          { key: 'c2', label: 'Volume', numeric: true, width: '17.6%' },
          { key: 'c3', label: 'Price', numeric: true, width: '10.7%' },
        ]}
        rows={[
          { cells: { c0: 'Third quarter 2025', c1: '+54%', c2: '+62%', c3: '−10%' } },
          { cells: { c0: 'Fourth quarter 2025', c1: '+43%', c2: '+46%', c3: '−5%' } },
          { cells: { c0: 'First quarter 2026', c1: '+56%', c2: '+65%', c3: '−13%' } },
          { cells: { c0: 'Second quarter 2026', c1: '+48%', c2: '+60%', c3: '−13%' } },
          { cells: { c0: 'Third quarter 2026', c1: '+39%', c2: '+53%', c3: '−15%' } },
        ]}
      />
      <p>
        Growth is still very fast, but it has come down from 56% in the first quarter, and the
        fall in prices is the deepest of the five.
      </p>

      <h2>Mounjaro, Zepbound and the rest</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="Mounjaro, Zepbound and the rest"
        columns={[
          { key: 'c0', label: 'Measure', width: '40%' },
          { key: 'c1', label: 'Third quarter 2026', numeric: true, width: '20%' },
          { key: 'c2', label: 'A year earlier', width: '20%' },
          { key: 'c3', label: 'Change', width: '20%' },
        ]}
        rows={[
          { cells: { c0: 'Mounjaro', c1: '$10.7B', c2: '$6.5B', c3: '+65%' } },
          { cells: { c0: 'Zepbound', c1: '$5.4B', c2: '$3.6B', c3: '+49%' } },
          { cells: { c0: 'Foundayo', c1: '$184M', c2: 'none', c3: 'new' } },
          { cells: { c0: 'Kisunla', c1: '$193M', c2: '$70M', c3: '+175%' } },
          { cells: { c0: 'Jaypirca', c1: '$228M', c2: '$143M', c3: '+59%' } },
          { cells: { c0: 'Ebglyss', c1: '$202M', c2: '$127M', c3: '+59%' } },
        ]}
      />
      <p>
        Mounjaro, for type 2 diabetes, brought in $5.0 billion in the US, up 41%, and $5.7
        billion elsewhere, up 93%. Zepbound, the same medicine, tirzepatide, sold for weight
        loss, brought in $5.3 billion in the US, up 48%. Foundayo is Lilly’s weight-loss pill,
        launched in the US in the second quarter; Lilly says it is the only approved GLP-1 pill
        “that can be taken any time of day, without food and water restrictions”. Its slides say
        Foundayo’s “share of new patient starts exited Q3 at ~40%”.
      </p>
      <p>
        Its 10-Q puts the concentration plainly: Mounjaro, Zepbound and Foundayo “accounted for
        66 percent of our total revenue for the nine months ended September 30, 2026”.
      </p>

      <h2>Against Novo Nordisk</h2>
      <p>
        Lilly’s slides, using IQVIA prescription data, put its share of US prescriptions for
        this class of medicines, the incretins, at 63.0% in the four weeks to 25 September,
        against 36.6% for Novo Nordisk, which makes Ozempic and Wegovy. Outside the US, measured
        by sales over July and August, Lilly’s share was 58.4%. The US market grew 32% in the
        quarter and the international market 53%.
      </p>
      <p>
        In the US, a Medicare program, the Medicare GLP-1 Bridge, that opened on 1 July lets
        Medicare patients buy Lilly’s weight-loss medicines at a discount until the end of 2027.
        Lilly says more than 500,000 patients are using its medicines through it, and that 7 in
        10 new patients in the program chose Lilly. Monthly prescriptions rose from 222,000 in
        July to 527,000 in September.
      </p>

      <h2>The outlook, raised again</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="The outlook, raised again"
        columns={[
          { key: 'c0', label: 'Released', width: '50%' },
          { key: 'c1', label: '2026 revenue outlook', numeric: true, width: '50%' },
        ]}
        rows={[
          { cells: { c0: 'February', c1: '$80 to $83 billion' } },
          { cells: { c0: 'April', c1: '$82 to $85 billion' } },
          { cells: { c0: 'August', c1: '$85 to $87 billion' } },
          { cells: { c0: 'October', c1: '$91 to $92 billion' } },
        ]}
      />
      <p>
        Lilly has raised its revenue outlook at every results release this year, three times in
        all. The middle of the range is now $91.5 billion, $10 billion higher than in February.
        Its outlook for non-GAAP earnings per share went the other way, to $35.00 to $36.00,
        from $35.50 to $36.50: it raised the underlying figure by $4.07 at the midpoint, then
        took off the $4.57 of acquired research charges. The outlook leaves out any such charges
        after 30 September.
      </p>

      <h2>Where the money is going</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="Where the money is going"
        columns={[
          { key: 'c0', label: 'First nine months', width: '40%' },
          { key: 'c1', label: '2026', numeric: true, width: '30%' },
          { key: 'c2', label: '2025', numeric: true, width: '30%' },
        ]}
        rows={[
          { cells: { c0: 'Cash from operations', c1: '$27.4B', c2: '$13.6B' } },
          { cells: { c0: 'Spent on property and equipment', c1: '$8.4B', c2: '$5.3B' } },
          { cells: { c0: 'Paid for acquisitions and research deals', c1: '$18.2B', c2: '' } },
          { cells: { c0: 'Dividends', c1: '$4.6B', c2: '$4.0B' } },
          { cells: { c0: 'Shares bought back', c1: '$4.3B', c2: '$2.6B' } },
        ]}
      />
      <p>
        Cash from operations doubled. But Lilly spent more than it brought in. Its 10-Q says it
        paid $18.2 billion for business development in the first nine months, “primarily driven
        by the acquisitions of” Centessa, Kelonia, AtaiBeckley and Orna, among others. On top of
        that came $8.4 billion on property and equipment, and $9.0 billion returned to
        shareholders as dividends and buybacks.
      </p>
      <p>
        The gap was borrowed. Total debt rose $7.0 billion this year, to $49.5 billion, and cash
        fell to $4.9 billion. Lilly started building a $6.5 billion plant in Houston and a $5
        billion plant in Richmond, Virginia, this quarter, two of the ten US sites it has
        announced since 2020.
      </p>

      <h2>The pipeline</h2>
      <p>
        Lilly’s next weight-loss medicine, retatrutide, was tested head to head against Ozempic
        at its highest approved dose, 2 mg, in adults with type 2 diabetes. After 80 weeks, its
        slides show weight loss of 20.1 kg and 21.5 kg on the two retatrutide doses against 9.5
        kg on Ozempic, and a fall in blood sugar, measured as A1C, of 2.2 points against 1.8.
        More people stopped taking retatrutide because of side effects: 5% to 8%, against 3% on
        Ozempic.
      </p>
      <p>
        The FDA also approved Mounjaro to reduce cardiovascular risk in adults with type 2
        diabetes, and a once-weekly insulin, Onswik.
      </p>

      <h2>Risks Lilly names</h2>
      <ul>
        <li>
          <strong>Prices.</strong> The 10-Q says US efforts to align drug prices “with
          international benchmarks” “may result in reduced revenue in certain markets”. The US
          government has already picked Jardiance for set prices from 2026, and Trulicity and
          Verzenio from 2028.
        </li>
        <li>
          <strong>Concentration.</strong> Two thirds of revenue comes from three medicines built
          on the same idea.
        </li>
        <li>
          <strong>Copies.</strong> Lilly says it continues to see counterfeit and
          “mass-compounded” versions of its medicines sold.
        </li>
      </ul>

      <h2>How the shares reacted</h2>
      <p>
        Lilly closed at $1,288.30 on 28 October. It reported before the market opened the next
        day, and by the close on 29 October the shares were at $1,373.70, up 6.6%, a record
        close. Of the 41 earlier results measured below, seven were followed by a bigger move,
        in either direction.
      </p>

      <h2>How Lilly shares usually react to results</h2>
      <p>
        We measured all 41 regular results releases from July 2016 to August 2026, comparing the
        close on the day Lilly reported, before the market opened, with the close the day
        before:
      </p>
      <ul>
        <li>
          The middle move, up or down, was <strong>3.3%</strong>.
        </li>
        <li>
          12 of the 41 moved by 5% or more, and four by 10% or more.
        </li>
        <li>
          The largest fall was <strong>14.1%</strong> in August 2025.
        </li>
        <li>
          The largest rise was <strong>14.9%</strong> in August 2023.
        </li>
        <li>
          The shares rose after 19 of the 41 and fell after 22.
        </li>
      </ul>

      <h2>How far Lilly has fallen before</h2>
      <p>
        Counting dividends, Lilly has fallen 35% or more five times since 1972, the start of our
        price history. These are measured from a record close to the lowest close before the
        shares got back to it:
      </p>
      <DataTable
        minWidth="489px"
        caption="How far Lilly has fallen before"
        columns={[
          { key: 'c0', label: 'Record close', width: '26.8%' },
          { key: 'c1', label: 'Lowest point', width: '26.2%' },
          { key: 'c2', label: 'Fall', numeric: true, width: '13.4%' },
          { key: 'c3', label: 'Back at the record', width: '33.6%' },
        ]}
        rows={[
          { cells: { c0: 'July 1973', c1: 'September 1977', c2: '−60.8%', c3: 'June 1983' } },
          { cells: { c0: 'September 1987', c1: 'October 1987', c2: '−40.7%', c3: 'March 1989' } },
          { cells: { c0: 'January 1992', c1: 'August 1993', c2: '−46.4%', c3: 'March 1995' } },
          { cells: { c0: 'March 1999', c1: 'March 2000', c2: '−43.3%', c3: 'June 2000' } },
          { cells: { c0: 'August 2000', c1: 'March 2009', c2: '−68.3%', c3: 'October 2014' } },
        ]}
      />
      <p>
        All five got back to their record. The quickest was back about four months after its
        low, in 2000; the slowest, after the 1977 low, took almost six years. That is a record
        of what happened, not a guide to what will.
      </p>

      <h2>What comes next</h2>
      <ul>
        <li>
          <strong>Prices against volume.</strong> Whether volume keeps growing faster than
          prices fall, as the Medicare program and Foundayo add patients.
        </li>
        <li>
          <strong>Foundayo.</strong> Lilly expects a decision on its use in type 2 diabetes, and
          it is under review in more than 40 countries.
        </li>
        <li>
          <strong>Borrowing.</strong> How much more of the deal-making and building is funded
          with debt.
        </li>
        <li>
          <strong>Novo Nordisk.</strong> Its own third-quarter results, and whether Lilly keeps
          its lead.
        </li>
      </ul>

      <h2>What this cannot tell you</h2>
      <p>
        These are results for one quarter. Forecasts are Lilly’s own, not ours. The share-price
        history is a record of what happened before, not a prediction. This article is general
        information and does not take into account your objectives, financial situation or
        needs.
      </p>
    </>
  ),
  'intel-q3-2026-results': () => (
    <>

      <h2>The short version</h2>
      <p>
        Intel reported its results for the three months to 26 September after the US market
        closed on 29 October 2026. In short:
      </p>
      <ul>
        <li>
          <strong>Revenue:</strong> $16.5 billion, up 21% from $13.7 billion a year earlier, and
          $0.2 billion above the middle of Intel’s own July forecast.
        </li>
        <li>
          <strong>Data centre:</strong> $7.3 billion, up 78%. Intel’s chief executive called it
          “the strongest revenue growth for the segment in 15 years”.
        </li>
        <li>
          <strong>PCs:</strong> $8.1 billion, down 5%, which Intel puts down to higher memory
          prices and limited IT budgets.
        </li>
        <li>
          <strong>The forecast:</strong> fourth-quarter revenue of $15.0 billion to $16.0
          billion, a non-GAAP gross margin of 38.0% and non-GAAP earnings per share of $0.25,
          all below the third quarter.
        </li>
        <li>
          <strong>The shares:</strong> down 28.6% the next day, to $65.76, their worst day since
          at least 1980, when our price history starts.
        </li>
      </ul>
      <p>
        All figures are in US dollars.
      </p>

      <h2>The quarter against a year earlier</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="The quarter against a year earlier"
        columns={[
          { key: 'c0', label: 'Measure', width: '40%' },
          { key: 'c1', label: 'Third quarter 2026', numeric: true, width: '20%' },
          { key: 'c2', label: 'A year earlier', numeric: true, width: '20%' },
          { key: 'c3', label: 'Change', numeric: true, width: '20%' },
        ]}
        rows={[
          { cells: { c0: 'Revenue', c1: '$16.5B', c2: '$13.7B', c3: '+21%' } },
          { cells: { c0: 'Gross margin, non-GAAP', c1: '44.1%', c2: '40.0%', c3: '+4.1 points' } },
          { cells: { c0: 'Operating income, reported', c1: '$2.5B', c2: '$0.7B', c3: '' } },
          { cells: { c0: 'Net income, reported', c1: '$3.3B', c2: '$4.1B', c3: '−18%' } },
          { cells: { c0: 'Earnings per share, reported', c1: '$0.60', c2: '$0.90', c3: '−33%' } },
          { cells: { c0: 'Earnings per share, non-GAAP', c1: '$0.52', c2: '$0.23', c3: '+126%' } },
        ]}
      />
      <p>
        Two sets of earnings point in opposite directions. Reported earnings per share fell a
        third, because a year earlier Intel booked a large one-off gain, worth $1.20 a share,
        from selling 51% of its Altera business. Intel’s non-GAAP figure leaves out such gains
        and more than doubled.
      </p>

      <h2>Against Intel’s own July forecast</h2>
      <p>
        In July Intel forecast third-quarter revenue of $15.8 billion to $16.8 billion and
        non-GAAP earnings per share of $0.38. Its slides compare the outcome with the middle of
        that range:
      </p>
      <DataTable
        minWidth="549px"
        caption="Against Intel’s own July forecast"
        columns={[
          { key: 'c0', label: 'Measure', width: '41.1%' },
          { key: 'c1', label: 'Forecast in July', numeric: true, width: '28%' },
          { key: 'c2', label: 'Actual', numeric: true, width: '13.7%' },
          { key: 'c3', label: 'Difference', numeric: true, width: '17.2%' },
        ]}
        rows={[
          { cells: { c0: 'Revenue', c1: '$16.3B', c2: '$16.5B', c3: '+$0.2B' } },
          { cells: { c0: 'Gross margin, non-GAAP', c1: '42.0%', c2: '44.1%', c3: '+2.1 points' } },
          { cells: { c0: 'Earnings per share, non-GAAP', c1: '$0.38', c2: '$0.52', c3: '+$0.14' } },
        ]}
      />
      <p>
        Intel’s finance chief, Dave Zinsner, said on the call: “This marks the eighth
        consecutive quarter of exceeding our financial expectations.”
      </p>

      <h2>Data centres up, PCs down</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="Data centres up, PCs down"
        columns={[
          { key: 'c0', label: 'Quarter', width: '40%' },
          { key: 'c1', label: 'Data centre and AI', numeric: true, width: '20%' },
          { key: 'c2', label: 'Change on a year earlier', numeric: true, width: '20%' },
          { key: 'c3', label: 'PCs (CCPG)', numeric: true, width: '20%' },
        ]}
        rows={[
          { cells: { c0: 'Third quarter 2025', c1: '$4.1B', c2: '−1%', c3: '$8.5B' } },
          { cells: { c0: 'Fourth quarter 2025', c1: '$4.7B', c2: '+9%', c3: '$8.2B' } },
          { cells: { c0: 'First quarter 2026', c1: '$5.1B', c2: '+22%', c3: '$7.7B' } },
          { cells: { c0: 'Second quarter 2026', c1: '$6.3B', c2: '+59%', c3: '$8.9B' } },
          { cells: { c0: 'Third quarter 2026', c1: '$7.3B', c2: '+78%', c3: '$8.1B' } },
        ]}
      />
      <p>
        Data-centre growth has sped up in every one of the last five quarters, and its operating
        margin rose from 23.4% to 41.5% over the same five quarters. Intel’s 10-Q says that in
        the third quarter “demand for certain data center products continued to exceed available
        supply”, held back by an industry-wide shortage of the substrates its server chips are
        packaged on.
      </p>
      <p>
        PCs went the other way. The 10-Q says client demand fell “due to industry-wide impacts
        from higher component prices, particularly memory, constrained IT budgets and tighter
        inventory management”, and adds: “We expect these trends to worsen in Q4 2026 and
        persist in 2027.”
      </p>

      <h2>Why the forecast disappointed</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="Why the forecast disappointed"
        columns={[
          { key: 'c0', label: 'Measure', width: '40%' },
          { key: 'c1', label: 'Third quarter 2026', numeric: true, width: '30%' },
          { key: 'c2', label: 'Fourth-quarter forecast', numeric: true, width: '30%' },
        ]}
        rows={[
          { cells: { c0: 'Revenue', c1: '$16.5B', c2: '$15.0B to $16.0B' } },
          { cells: { c0: 'Gross margin, non-GAAP', c1: '44.1%', c2: '38.0%' } },
          { cells: { c0: 'Earnings per share, non-GAAP', c1: '$0.52', c2: '$0.25' } },
        ]}
      />
      <p>
        At the middle of the range, fourth-quarter revenue would be $1.0 billion lower than the
        third quarter’s, though still $1.8 billion higher than a year earlier. Intel gave three
        reasons on its call:
      </p>
      <ul>
        <li>
          <strong>The PC market.</strong> Intel now expects PC units to fall about 12% in 2026,
          with the second half “down more than 20%”, and “roughly 10%” in 2027. It expects PC
          revenue to fall more than 20% from the third quarter as computer makers cut their
          stock of chips.
        </li>
        <li>
          <strong>An accident in Israel.</strong> In mid-October, an accident at Intel’s factory
          in Kiryat Gat “resulted in employee casualties and injuries and halted manufacturing
          operations”, its 10-Q says. Intel puts the cost at about $300 million of
          fourth-quarter revenue and 2 points of gross margin, and expects a similar revenue hit
          in the first quarter of 2027.
        </li>
        <li>
          <strong>Factories running below capacity.</strong> Zinsner said the fall in gross
          margin “primarily reflects lower overall revenue against our fixed cost base”.
        </li>
      </ul>
      <p>
        Data centres are still expected to grow. Intel forecasts data-centre revenue up by a
        mid-teens percentage from the third quarter.
      </p>

      <h2>Intel Foundry</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="Intel Foundry"
        columns={[
          { key: 'c0', label: 'Measure', width: '40%' },
          { key: 'c1', label: 'Third quarter 2026', numeric: true, width: '30%' },
          { key: 'c2', label: 'A year earlier', numeric: true, width: '30%' },
        ]}
        rows={[
          { cells: { c0: 'Revenue', c1: '$6.7B', c2: '$4.2B' } },
          { cells: { c0: 'Operating loss', c1: '−$1.9B', c2: '−$2.3B' } },
          { cells: { c0: 'Sales to outside customers', c1: '$411M', c2: '' } },
        ]}
      />
      <p>
        Intel Foundry, which makes chips for Intel and, it hopes, for other companies, still
        lost $1.9 billion, though the loss has narrowed in each of the last three quarters. Most
        of its revenue comes from Intel itself; sales to outside customers were $411 million.
        Intel released the 0.9 version of the design kit for its next process, Intel 14A, in
        October, and says it will not name foundry customers.
      </p>

      <h2>Where the money is going</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="Where the money is going"
        columns={[
          { key: 'c0', label: 'Measure', width: '40%' },
          { key: 'c1', label: 'Third quarter 2026', numeric: true, width: '30%' },
          { key: 'c2', label: 'A year earlier', numeric: true, width: '30%' },
        ]}
        rows={[
          { cells: { c0: 'Cash from operations', c1: '$5.1B', c2: '$2.5B' } },
          { cells: { c0: 'Spent on property and equipment', c1: '$4.2B', c2: '$3.0B' } },
          { cells: { c0: 'Adjusted free cash flow (Intel’s measure)', c1: '$1.6B', c2: '$0.9B' } },
        ]}
      />
      <p>
        In August Intel sold about 242 million new shares at $95 each, raising $23.0 billion
        before costs, and $22.6 billion after. It ended September with $54.0 billion of cash and
        short-term investments, and $50.1 billion of debt.
      </p>
      <p>
        It plans to spend much more. Zinsner said 2026 capital spending is on track to be $20
        billion and 2027’s will be “up strongly”, and said of 2027: “So I don’t think that this
        will be a year in which we see positive cash flow.”
      </p>

      <h2>A profit that moves with Intel’s own share price</h2>
      <p>
        Intel has an unusual line in its results. Under its agreement with the US government,
        shares of Intel are held in escrow and released to the US Department of Commerce as
        Intel is paid under its Secure Enclave program. Intel counts those shares as a liability
        at their market value. So when its own share price rises, its reported profit falls, and
        the reverse. The 10-Q shows a $1.0 billion gain in the third quarter, “driven by a
        decrease in our stock price”, and a $12.6 billion loss for the first nine months, driven
        by the year’s rise. Intel’s non-GAAP figures leave this out.
      </p>

      <h2>How the shares reacted</h2>
      <p>
        Intel closed at $92.07 on 29 October. It reported after the market closed, and by the
        close on 30 October the shares were at $65.76, down 28.6%. That was Intel’s worst day
        since at least March 1980, the start of our price history; the previous worst was a
        26.1% fall on 2 August 2024. In August, investors paid $95 a share for $23.0 billion of
        new Intel stock.
      </p>

      <h2>How Intel shares usually react to results</h2>
      <p>
        We measured all 43 regular results releases from January 2016 to July 2026, comparing
        the close on the day after Intel reported with the close on the day it reported:
      </p>
      <ul>
        <li>
          The middle move, up or down, was <strong>7.4%</strong>.
        </li>
        <li>
          31 of the 43 moved by 5% or more, and nine by 10% or more.
        </li>
        <li>
          The largest fall was <strong>26.1%</strong> in August 2024.
        </li>
        <li>
          The largest rise was <strong>23.6%</strong> in April 2026.
        </li>
        <li>
          The shares rose after 16 of the 43 and fell after 27.
        </li>
      </ul>

      <h2>How far Intel has fallen before</h2>
      <p>
        Counting dividends, Intel has fallen 40% or more seven times since 1980, the start of
        our price history, counting the current fall. These are measured from a record close to
        the lowest close before the shares got back to it:
      </p>
      <DataTable
        minWidth="487px"
        caption="How far Intel has fallen before"
        columns={[
          { key: 'c0', label: 'Record close', width: '26.9%' },
          { key: 'c1', label: 'Lowest point', width: '25.9%' },
          { key: 'c2', label: 'Fall', numeric: true, width: '13.5%' },
          { key: 'c3', label: 'Back at the record', width: '33.7%' },
        ]}
        rows={[
          { cells: { c0: 'November 1980', c1: 'January 1982', c2: '−58.1%', c3: 'April 1983' } },
          { cells: { c0: 'July 1983', c1: 'August 1986', c2: '−63.3%', c3: 'April 1987' } },
          { cells: { c0: 'October 1987', c1: 'October 1987', c2: '−57.0%', c3: 'March 1990' } },
          { cells: { c0: 'July 1990', c1: 'October 1990', c2: '−43.2%', c3: 'March 1991' } },
          { cells: { c0: 'August 2000', c1: 'October 2002', c2: '−82.2%', c3: 'March 2018' } },
          { cells: { c0: 'April 2021', c1: 'April 2025', c2: '−70.8%', c3: 'April 2026' } },
          { cells: { c0: 'June 2026', c1: 'October 2026', c2: '−53.3%', c3: 'Not yet' } },
        ]}
      />
      <p>
        The first six all got back to their record. The quickest was back about five months
        after its low, in 1991; the slowest, after the 2002 low, took more than 15 years. The
        current fall began at a record close of $140.94 on 22 June 2026, and Intel is now 53.3%
        below it. That is a record of what happened, not a guide to what will.
      </p>

      <h2>What comes next</h2>
      <ul>
        <li>
          <strong>The PC market.</strong> Whether Intel’s forecast of a 10% fall in PC units in
          2027 holds, and when memory prices ease.
        </li>
        <li>
          <strong>Supply.</strong> Whether Intel can make enough server chips; it expects the
          industry “to remain supply constrained throughout 2027 and into 2028”.
        </li>
        <li>
          <strong>Israel.</strong> How long the Kiryat Gat factory takes to get back to full
          production, and what it finally costs.
        </li>
        <li>
          <strong>Cash.</strong> How much 2027 capital spending rises, with Intel not expecting
          positive free cash flow that year.
        </li>
      </ul>

      <h2>What this cannot tell you</h2>
      <p>
        These are results for one quarter. Forecasts are Intel’s own, not ours. The share-price
        history is a record of what happened before, not a prediction. This article is general
        information and does not take into account your objectives, financial situation or
        needs.
      </p>
    </>
  ),
  'amazon-q3-2026-results': () => (
    <>

      <h2>The short version</h2>
      <p>
        Amazon reported its results for the three months to 30 September after the US market
        closed on 29 October 2026. In short:
      </p>
      <ul>
        <li>
          <strong>Revenue:</strong> $201.9 billion, up 12% from $180.2 billion a year earlier.
          Amazon says moving Prime Day into the second quarter took about 4 points off the
          growth rate.
        </li>
        <li>
          <strong>AWS:</strong> $46.0 billion, up 39%, which Amazon calls “its fastest growth in
          nearly five years”.
        </li>
        <li>
          <strong>Profit:</strong> operating income of $28.1 billion, up from $17.4 billion, and
          an operating margin of 13.9%, “Amazon’s highest operating margin ever”.
        </li>
        <li>
          <strong>Spending:</strong> $77.3 billion on property and equipment in the quarter,
          more than double the $35.1 billion a year earlier.
        </li>
        <li>
          <strong>The shares:</strong> down 1.4% the next day, to $240.35.
        </li>
      </ul>
      <p>
        All figures are in US dollars.
      </p>

      <h2>The quarter against a year earlier</h2>
      <DataTable
        minWidth="522px"
        caption="The quarter against a year earlier"
        columns={[
          { key: 'c0', label: 'Measure', width: '27.7%' },
          { key: 'c1', label: 'Third quarter 2026', numeric: true, width: '33.9%' },
          { key: 'c2', label: 'A year earlier', numeric: true, width: '25.4%' },
          { key: 'c3', label: 'Change', numeric: true, width: '13%' },
        ]}
        rows={[
          { cells: { c0: 'Revenue', c1: '$201.9B', c2: '$180.2B', c3: '+12%' } },
          { cells: { c0: 'AWS', c1: '$46.0B', c2: '$33.0B', c3: '+39%' } },
          { cells: { c0: 'North America', c1: '$112.9B', c2: '$106.3B', c3: '+6%' } },
          { cells: { c0: 'International', c1: '$43.1B', c2: '$40.9B', c3: '+5%' } },
          { cells: { c0: 'Advertising', c1: '$19.6B', c2: '$17.7B', c3: '+11%' } },
          { cells: { c0: 'Operating income', c1: '$28.1B', c2: '$17.4B', c3: '+61%' } },
          { cells: { c0: 'Net income', c1: '$20.7B', c2: '$21.2B', c3: '−2%' } },
          { cells: { c0: 'Earnings per share', c1: '$1.89', c2: '$1.95', c3: '−3%' } },
        ]}
      />
      <p>
        Net income fell even though operating income rose 61%. A year earlier Amazon booked $9.5
        billion of pre-tax gains on its investment in Anthropic; this quarter it had none of
        that size.
      </p>

      <h2>Against Amazon’s own July forecast</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="Against Amazon’s own July forecast"
        columns={[
          { key: 'c0', label: 'Measure', width: '40%' },
          { key: 'c1', label: 'Forecast in July', numeric: true, width: '30%' },
          { key: 'c2', label: 'Actual', numeric: true, width: '30%' },
        ]}
        rows={[
          { cells: { c0: 'Revenue', c1: '$197.0B to $202.0B', c2: '$201.9B' } },
          { cells: { c0: 'Operating income', c1: '$22.5B to $26.5B', c2: '$28.1B' } },
        ]}
      />
      <p>
        Revenue came in near the top of Amazon’s range, and operating income $1.6 billion above
        the top of it.
      </p>

      <h2>AWS speeds up, cash runs out</h2>
      <DataTable
        minWidth="589px"
        caption="AWS speeds up, cash runs out"
        columns={[
          { key: 'c0', label: 'Quarter', width: '27.8%' },
          { key: 'c1', label: 'AWS growth', numeric: true, width: '20.5%' },
          { key: 'c2', label: 'Free cash flow, past twelve months', numeric: true, width: '51.7%' },
        ]}
        rows={[
          { cells: { c0: 'Third quarter 2025', c1: '+20%', c2: '$14.8B' } },
          { cells: { c0: 'Fourth quarter 2025', c1: '+24%', c2: '$11.2B' } },
          { cells: { c0: 'First quarter 2026', c1: '+28%', c2: '$1.2B' } },
          { cells: { c0: 'Second quarter 2026', c1: '+37%', c2: '−$7.6B' } },
          { cells: { c0: 'Third quarter 2026', c1: '+39%', c2: '−$42.4B' } },
        ]}
      />
      <p>
        AWS growth has sped up in every one of the last five quarters, and its operating margin
        was 38.7%. Over the same five quarters, free cash flow, Amazon’s own measure of cash
        from operations less spending on property and equipment, went from a $14.8 billion
        inflow to a $42.4 billion outflow. Amazon puts it down to a $94.8 billion rise in that
        spending, which it says “primarily reflects investments in artificial intelligence”.
      </p>
      <p>
        In the third quarter alone, cash from operations was $42.4 billion and spending on
        property and equipment, net of sales and incentives, was $75.9 billion. By Amazon’s own
        definition, that is an outflow of $33.5 billion in three months.
      </p>

      <h2>Where the money is going</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="Where the money is going"
        columns={[
          { key: 'c0', label: 'Measure', width: '40%' },
          { key: 'c1', label: '31 December 2025', numeric: true, width: '30%' },
          { key: 'c2', label: '30 September 2026', numeric: true, width: '30%' },
        ]}
        rows={[
          { cells: { c0: 'Long-term debt', c1: '$65.6B', c2: '$173.1B' } },
        ]}
      />
      <p>
        Amazon expects to spend about $220 billion on capital this year. To pay for it, it has
        borrowed: long-term debt rose $107.5 billion in nine months, and its 10-Q says: “We
        expect to undertake additional financing activities in 2026.”
      </p>
      <p>
        It is also investing in the AI companies it sells computing to. In the first nine months
        it put $50.0 billion into OpenAI and $10.0 billion into Anthropic. At 30 September its
        holdings in private companies, mainly those two, were carried at $143.7 billion.
      </p>

      <h2>The orders behind the spending</h2>
      <p>
        Amazon’s 10-Q puts the contracted revenue it has not yet earned, mostly at AWS, at about
        $578 billion, with an average remaining life of 6.1 years. Two deals this year added
        about $100 billion each: OpenAI expanded its commitment to AWS by $100.0 billion over
        8.0 years, and Anthropic expanded its commitment by more than $100.0 billion over 10.0
        years.
      </p>
      <p>
        Amazon’s chief executive, Andy Jassy, said in the release that AWS has “projected
        revenue growth rates of over 40% both in 2027 and in 2028”.
      </p>

      <h2>The outlook</h2>
      <DataTable
        minWidth="525px"
        caption="The outlook"
        columns={[
          { key: 'c0', label: 'Measure', width: '27.4%' },
          { key: 'c1', label: 'Fourth-quarter forecast', numeric: true, width: '44.6%' },
          { key: 'c2', label: 'A year earlier', width: '28%' },
        ]}
        rows={[
          { cells: { c0: 'Revenue', c1: '$240.0B to $247.0B', c2: 'growth of 12% to 16%' } },
          { cells: { c0: 'Operating income', c1: '$28.5B to $33.5B', c2: '$25.0B' } },
        ]}
      />
      <p>
        Amazon expects advertising revenue to grow “in the high teens” in the fourth quarter,
        after 12% growth this quarter, excluding currency moves, which it says was held back by
        the timing of Prime Day.
      </p>

      <h2>How the shares reacted</h2>
      <p>
        Amazon closed at $243.79 on 29 October. It reported after the market closed, and by the
        close on 30 October the shares were at $240.35, down 1.4%. Of the 43 earlier results
        measured below, 36 were followed by a bigger move, in either direction. Amazon is now
        15.4% below its record close of $284.02, set on 3 August 2026.
      </p>

      <h2>How Amazon shares usually react to results</h2>
      <p>
        We measured all 43 regular results releases before this one, from January 2016 to July
        2026, comparing the close on the day after Amazon reported, after the market closed,
        with the close on the day it reported:
      </p>
      <ul>
        <li>
          The middle move, up or down, was <strong>5.4%</strong>.
        </li>
        <li>
          24 of the 43 moved by 5% or more, and five by 10% or more.
        </li>
        <li>
          The largest fall was <strong>14.0%</strong> in April 2022.
        </li>
        <li>
          The largest rise was <strong>15.3%</strong> in July 2026.
        </li>
        <li>
          The shares rose after 20 of the 43 and fell after 23.
        </li>
      </ul>

      <h2>How far Amazon has fallen before</h2>
      <p>
        Amazon has fallen 40% or more five times since it listed in 1997. These are measured
        from a record close to the lowest close before the shares got back to it:
      </p>
      <DataTable
        minWidth="493px"
        caption="How far Amazon has fallen before"
        columns={[
          { key: 'c0', label: 'Record close', width: '26.6%' },
          { key: 'c1', label: 'Lowest point', width: '26.8%' },
          { key: 'c2', label: 'Fall', numeric: true, width: '13.3%' },
          { key: 'c3', label: 'Back at the record', width: '33.3%' },
        ]}
        rows={[
          { cells: { c0: 'July 1998', c1: 'September 1998', c2: '−47.7%', c3: 'November 1998' } },
          { cells: { c0: 'January 1999', c1: 'February 1999', c2: '−51.5%', c3: 'April 1999' } },
          { cells: { c0: 'April 1999', c1: 'August 1999', c2: '−59.3%', c3: 'December 1999' } },
          { cells: { c0: 'December 1999', c1: 'September 2001', c2: '−94.4%', c3: 'October 2009' } },
          { cells: { c0: 'July 2021', c1: 'December 2022', c2: '−56.1%', c3: 'April 2024' } },
        ]}
      />
      <p>
        All five got back to their record. The quickest, in 1999, was back within about two
        months of its low; the slowest, after the 2001 low, took eight years. That is a record
        of what happened, not a guide to what will.
      </p>

      <h2>What comes next</h2>
      <ul>
        <li>
          <strong>AWS.</strong> Whether growth keeps rising towards the “over 40%” Jassy has
          projected for 2027.
        </li>
        <li>
          <strong>Cash.</strong> How much of this year’s $220 billion of capital spending is
          paid for with new debt.
        </li>
        <li>
          <strong>AI investments.</strong> The value of the OpenAI and Anthropic holdings, which
          already swing Amazon’s net income.
        </li>
        <li>
          <strong>Advertising.</strong> Whether growth returns to the high teens in the fourth
          quarter, as Amazon expects.
        </li>
      </ul>

      <h2>What this cannot tell you</h2>
      <p>
        These are results for one quarter. Forecasts are Amazon’s own, not ours. The share-price
        history is a record of what happened before, not a prediction. This article is general
        information and does not take into account your objectives, financial situation or
        needs.
      </p>
    </>
  ),
  'sandisk-q1-fy27-results': () => (
    <>

      <h2>The short version</h2>
      <p>
        Sandisk, which makes flash memory and the drives built on it, reported results for its
        first quarter of fiscal 2027, the three months to 2 October 2026, after the US market
        closed on 29 October. In short:
      </p>
      <ul>
        <li>
          <strong>Revenue:</strong> $11.0 billion, up 378% from $2.3 billion a year earlier, and
          up 23% from $9.0 billion in the quarter before.
        </li>
        <li>
          <strong>Profit:</strong> a gross margin of 85.0%, against 29.8% a year earlier, and
          net income of $8.1 billion, against $112 million.
        </li>
        <li>
          <strong>Data centres:</strong> $4.8 billion of revenue, up 61% in three months, from
          $269 million a year earlier.
        </li>
        <li>
          <strong>The forecast:</strong> second-quarter revenue of $12.2 billion to $12.6
          billion.
        </li>
        <li>
          <strong>The split:</strong> eight shares for every one held, with split-adjusted
          trading expected to begin on 20 November.
        </li>
        <li>
          <strong>The shares:</strong> down 13.5% the next day, to $1,150.89, still 50.7% below
          the record close of $2,335.00 set in June.
        </li>
      </ul>
      <p>
        All figures are in US dollars.
      </p>

      <h2>The quarter against a year earlier</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="The quarter against a year earlier"
        columns={[
          { key: 'c0', label: 'Measure', width: '40%' },
          { key: 'c1', label: 'Three months to 2 October 2026', numeric: true, width: '20%' },
          { key: 'c2', label: 'A year earlier', numeric: true, width: '20%' },
          { key: 'c3', label: 'Change', numeric: true, width: '20%' },
        ]}
        rows={[
          { cells: { c0: 'Revenue', c1: '$11.0B', c2: '$2.3B', c3: '+378%' } },
          { cells: { c0: 'Gross margin', c1: '85.0%', c2: '29.8%', c3: '+55.2 points' } },
          { cells: { c0: 'Operating income', c1: '$8.8B', c2: '$0.2B', c3: '' } },
          { cells: { c0: 'Net income', c1: '$8.1B', c2: '$0.1B', c3: '' } },
          { cells: { c0: 'Earnings per share, reported', c1: '$52.60', c2: '$0.75', c3: '' } },
          { cells: { c0: 'Earnings per share, non-GAAP', c1: '$49.51', c2: '$1.22', c3: '' } },
        ]}
      />
      <p>
        Sandisk’s finance chief, Luis Visoso, said about 60% of the rise in revenue from the
        quarter before came from selling more and about 40% from higher prices.
      </p>

      <h2>Against Sandisk’s own forecast</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="Against Sandisk’s own forecast"
        columns={[
          { key: 'c0', label: 'Measure', width: '40%' },
          { key: 'c1', label: 'Forecast in August', numeric: true, width: '30%' },
          { key: 'c2', label: 'Actual', numeric: true, width: '30%' },
        ]}
        rows={[
          { cells: { c0: 'Revenue', c1: '$10.3B to $10.8B', c2: '$11.0B' } },
          { cells: { c0: 'Gross margin, non-GAAP', c1: '83% to 85%', c2: '85.1%' } },
          { cells: { c0: 'Earnings per share, non-GAAP', c1: '$44 to $46', c2: '$49.51' } },
        ]}
      />
      <p>
        All three came in above the top of the range Sandisk gave in August.
      </p>

      <h2>Five quarters of the memory shortage</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="Five quarters of the memory shortage"
        columns={[
          { key: 'c0', label: 'Quarter to', width: '40%' },
          { key: 'c1', label: 'Revenue', numeric: true, width: '20%' },
          { key: 'c2', label: 'Gross margin', numeric: true, width: '20%' },
          { key: 'c3', label: 'Data centre', numeric: true, width: '20%' },
        ]}
        rows={[
          { cells: { c0: 'October 2025', c1: '$2.3B', c2: '29.8%', c3: '$0.3B' } },
          { cells: { c0: 'January 2026', c1: '$3.0B', c2: '50.9%', c3: '$0.4B' } },
          { cells: { c0: 'April 2026', c1: '$6.0B', c2: '78.4%', c3: '$1.5B' } },
          { cells: { c0: 'July 2026', c1: '$9.0B', c2: '84.6%', c3: '$3.0B' } },
          { cells: { c0: 'October 2026', c1: '$11.0B', c2: '85.0%', c3: '$4.8B' } },
        ]}
      />
      <p>
        In five quarters, quarterly revenue rose nearly fivefold and data-centre revenue nearly
        eighteenfold. Sandisk’s chief executive, David Goeckeler, said data centres have grown
        from “approximately 20% of industry bits early in the decade to roughly half of the
        industry bits today”, as AI systems store more of what they work on in flash memory.
      </p>

      <h2>Who paid more, and who bought less</h2>
      <p>
        Not every customer grew. Sandisk’s revenue split three ways:
      </p>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="Who paid more, and who bought less"
        columns={[
          { key: 'c0', label: 'Measure', width: '40%' },
          { key: 'c1', label: 'Three months to 2 October 2026', numeric: true, width: '20%' },
          { key: 'c2', label: 'A year earlier', numeric: true, width: '20%' },
          { key: 'c3', label: 'Change', numeric: true, width: '20%' },
        ]}
        rows={[
          { cells: { c0: 'Data centre', c1: '$4.8B', c2: '$0.3B', c3: '' } },
          { cells: { c0: 'Edge (phones, PCs, cars)', c1: '$5.8B', c2: '$1.4B', c3: '+320%' } },
          { cells: { c0: 'Consumer', c1: '$0.4B', c2: '$0.7B', c3: '−39%' } },
        ]}
      />
      <p>
        Consumer sales, its memory cards and drives sold in shops, were $397 million, down 29%
        from the quarter before, “as the market adjusts to higher pricing”, Visoso said. Within
        Edge, he said growth was “partially offset by contraction at the lower end”.
      </p>
      <p>
        The higher memory prices that lifted Sandisk’s revenue are the same ones Intel,
        reporting the same day, blamed for weaker demand for PCs.
      </p>

      <h2>Selling ahead</h2>
      <p>
        Sandisk now sells much of its future output under long-term agreements it calls “new
        business models”. Visoso said about 50% of its bits are under these agreements for 2027
        and about two-thirds for 2028, and: “Our NBM pipeline exceeds our supply throughout the
        end of the decade.”
      </p>
      <p>
        For the coming quarter, Sandisk’s forecast “includes modest like-for-like price
        increases”, and Visoso said he expects “pricing to continue to increase modestly
        throughout the year”.
      </p>

      <h2>Where the money is going</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="Where the money is going"
        columns={[
          { key: 'c0', label: 'Measure', width: '50%' },
          { key: 'c1', label: 'Three months to 2 October 2026', numeric: true, width: '50%' },
        ]}
        rows={[
          { cells: { c0: 'Cash from operations', c1: '$6.4B' } },
          { cells: { c0: 'Adjusted free cash flow (Sandisk’s measure)', c1: '$5.7B' } },
          { cells: { c0: 'Shares bought back', c1: '$5.0B' } },
          { cells: { c0: 'Cash at the end of the quarter', c1: '$5.1B' } },
        ]}
      />
      <p>
        Sandisk spent $5.0 billion buying back about 3.2 million of its own shares in the
        quarter, and says it is returning “100% of excess cash to shareholders”. It has no debt.
        Its spending on equipment is small for a chip company: $378 million in the quarter, 3.4%
        of revenue, which Visoso expects to rise to a mid-single-digit percentage of revenue for
        the year.
      </p>

      <h2>The outlook</h2>
      <DataTable
        minWidth="580px"
        caption="The outlook"
        columns={[
          { key: 'c0', label: 'Measure', width: '38.9%' },
          { key: 'c1', label: 'Second-quarter forecast', numeric: true, width: '40.9%' },
          { key: 'c2', label: 'First quarter', numeric: true, width: '20.2%' },
        ]}
        rows={[
          { cells: { c0: 'Revenue', c1: '$12.2B to $12.6B', c2: '$11.0B' } },
          { cells: { c0: 'Gross margin, non-GAAP', c1: '84.5% to 85.5%', c2: '85.1%' } },
          { cells: { c0: 'Earnings per share, non-GAAP', c1: '$55.00 to $57.00', c2: '$49.51' } },
        ]}
      />
      <p>
        After the 8-for-1 split, the forecast earnings per share would be $6.88 to $7.13.
      </p>

      <h2>How the shares reacted</h2>
      <p>
        Sandisk closed at $1,330.05 on 29 October. It reported after the market closed, and by
        the close on 30 October the shares were at $1,150.89, down 13.5%. Of its six earlier
        results, only one was followed by a bigger move.
      </p>

      <h2>How Sandisk shares usually react to results</h2>
      <p>
        Sandisk has reported six times before this since it became a separate company in
        February 2025. Comparing the close on the day after it reported with the close on the
        day it reported:
      </p>
      <ul>
        <li>
          The middle move, up or down, was <strong>6.8%</strong>.
        </li>
        <li>
          Four of the six moved by 5% or more, and one by 10% or more.
        </li>
        <li>
          The largest fall was <strong>6.8%</strong> in August 2026.
        </li>
        <li>
          The largest rise was <strong>15.3%</strong> in November 2025.
        </li>
        <li>
          The shares rose after four of the six and fell after two.
        </li>
      </ul>

      <h2>How far Sandisk has fallen before</h2>
      <p>
        Sandisk has fallen 20% or more five times since it listed in February 2025, counting the
        current fall. These are measured from a record close to the lowest close before the
        shares got back to it:
      </p>
      <DataTable
        minWidth="488px"
        caption="How far Sandisk has fallen before"
        columns={[
          { key: 'c0', label: 'Record close', width: '27%' },
          { key: 'c1', label: 'Lowest point', width: '26%' },
          { key: 'c2', label: 'Fall', numeric: true, width: '13.4%' },
          { key: 'c3', label: 'Back at the record', width: '33.6%' },
        ]}
        rows={[
          { cells: { c0: 'March 2025', c1: 'April 2025', c2: '−47.5%', c3: 'September 2025' } },
          { cells: { c0: 'November 2025', c1: 'December 2025', c2: '−31.3%', c3: 'January 2026' } },
          { cells: { c0: 'February 2026', c1: 'March 2026', c2: '−24.2%', c3: 'March 2026' } },
          { cells: { c0: 'March 2026', c1: 'March 2026', c2: '−25.9%', c3: 'April 2026' } },
          { cells: { c0: 'June 2026', c1: 'July 2026', c2: '−56.5%', c3: 'Not yet' } },
        ]}
      />
      <p>
        The first four got back to their record, the slowest about four months after its low.
        The current fall began at a record close of $2,335.00 on 25 June 2026; at its lowest, on
        29 July, the shares were 56.5% below it. That is a record of what happened, not a guide
        to what will.
      </p>

      <h2>What comes next</h2>
      <ul>
        <li>
          <strong>Prices.</strong> Whether memory prices keep rising “modestly”, as Sandisk
          expects, or start to fall.
        </li>
        <li>
          <strong>Data centres.</strong> Whether data-centre demand grows about 40% in 2027, as
          Visoso expects, after more than doubling in 2026.
        </li>
        <li>
          <strong>Consumers and PCs.</strong> Whether higher prices keep shrinking the cheaper
          end of the market.
        </li>
        <li>
          <strong>The split.</strong> Split-adjusted trading is expected to begin on 20
          November.
        </li>
      </ul>

      <h2>What this cannot tell you</h2>
      <p>
        These are results for one quarter. Forecasts are Sandisk’s own, not ours. The
        share-price history is a record of what happened before, not a prediction, and Sandisk
        has been a separate company only since February 2025. This article is general
        information and does not take into account your objectives, financial situation or
        needs.
      </p>
    </>
  ),
  'servicenow-q3-2026-results': () => (
    <>

      <h2>The short version</h2>
      <p>
        ServiceNow, which sells software that companies use to run their IT, customer service
        and other workflows, reported results for the three months to 30 September 2026 after
        the US market closed on 28 October. In short:
      </p>
      <ul>
        <li>
          <strong>Revenue:</strong> subscription revenue of $3.99 billion, up 21% from $3.30
          billion a year earlier, and $8 million above the top of the forecast it gave in July.
        </li>
        <li>
          <strong>Profit:</strong> net income of $277 million, down from $502 million a year
          earlier, as the cost of its acquisitions and borrowing came through.
        </li>
        <li>
          <strong>AI:</strong> it raised its year-end target for AI contracts for the second
          time this year, to $1.7 billion.
        </li>
        <li>
          <strong>The forecast:</strong> revenue under contract for the next 12 months to grow
          18.5% in the fourth quarter, the lowest of its last five forecasts.
        </li>
        <li>
          <strong>The shares:</strong> down 26.9% the next day, to $109.67, the worst day since
          ServiceNow listed in 2012.
        </li>
      </ul>
      <p>
        All figures are in US dollars.
      </p>

      <h2>The quarter against a year earlier</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="The quarter against a year earlier"
        columns={[
          { key: 'c0', label: 'Measure', width: '40%' },
          { key: 'c1', label: 'Three months to 30 September 2026', numeric: true, width: '20%' },
          { key: 'c2', label: 'A year earlier', numeric: true, width: '20%' },
          { key: 'c3', label: 'Change', numeric: true, width: '20%' },
        ]}
        rows={[
          { cells: { c0: 'Subscription revenue', c1: '$3.99B', c2: '$3.30B', c3: '+21%' } },
          { cells: { c0: 'Total revenue', c1: '$4.11B', c2: '$3.41B', c3: '+20.5%' } },
          { cells: { c0: 'Operating income', c1: '$385M', c2: '$572M', c3: '−33%' } },
          { cells: { c0: 'Net income', c1: '$277M', c2: '$502M', c3: '−45%' } },
          { cells: { c0: 'Earnings per share, reported', c1: '$0.27', c2: '$0.48', c3: '' } },
          { cells: { c0: 'Earnings per share, non-GAAP', c1: '$1.00', c2: '$0.95', c3: '' } },
          { cells: { c0: 'Free cash flow (ServiceNow’s measure)', c1: '$822M', c2: '$592M', c3: '+39%' } },
        ]}
      />
      <p>
        ServiceNow’s own adjusted measures leave out share-based pay, the amortisation of what
        it bought, deal costs and severance. On those, its operating margin was 32.5%, against
        33.5% a year earlier.
      </p>

      <h2>Against ServiceNow’s own forecast</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="Against ServiceNow’s own forecast"
        columns={[
          { key: 'c0', label: 'Measure', width: '40%' },
          { key: 'c1', label: 'Forecast in July', numeric: true, width: '30%' },
          { key: 'c2', label: 'Actual', numeric: true, width: '30%' },
        ]}
        rows={[
          { cells: { c0: 'Subscription revenue', c1: '$3,975M to $3,980M', c2: '$3,988M' } },
          { cells: { c0: 'Revenue under contract for the next 12 months, growth', c1: '20%', c2: '21%' } },
          { cells: { c0: 'Operating margin, non-GAAP', c1: '31%', c2: '32.5%' } },
        ]}
      />
      <p>
        Growth in revenue under contract, which ServiceNow calls current remaining performance
        obligations, is measured at steady exchange rates. Its finance chief, Gina Mastantuono,
        said “strong early renewals in Q3” contributed “about half of the beat in Q3”, and that
        “we pulled those deals out of Q4 and into Q3”.
      </p>

      <h2>Where the profit went</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="Where the profit went"
        columns={[
          { key: 'c0', label: 'Measure', width: '40%' },
          { key: 'c1', label: 'Three months to 30 September 2026', width: '30%' },
          { key: 'c2', label: 'A year earlier', numeric: true, width: '30%' },
        ]}
        rows={[
          { cells: { c0: 'Amortisation of purchased intangibles', c1: '$198M', c2: '$33M' } },
          { cells: { c0: 'Interest expense', c1: '$81M', c2: '$6M' } },
          { cells: { c0: 'Severance costs', c1: '$87M', c2: '$24M' } },
          { cells: { c0: 'Shares bought back', c1: 'None', c2: '$584M' } },
        ]}
      />
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="Where the profit went"
        columns={[
          { key: 'c0', label: 'Measure', width: '40%' },
          { key: 'c1', label: '30 September 2026', numeric: true, width: '30%' },
          { key: 'c2', label: '31 December 2025', numeric: true, width: '30%' },
        ]}
        rows={[
          { cells: { c0: 'Goodwill', c1: '$10.0B', c2: '$3.6B' } },
          { cells: { c0: 'Debt (principal)', c1: '$7.6B', c2: '$1.5B' } },
        ]}
      />
      <p>
        ServiceNow spent $9.2 billion on acquisitions in the first nine months of 2026. The
        largest was Armis, a security company, bought in April for about $7.6 billion in cash;
        it also bought Veza, an identity security company, for about $1.2 billion. To pay for
        Armis it borrowed $4.0 billion in April, then issued $4.0 billion of bonds in May. Its
        debt is now $5.5 billion of bonds and $2.1 billion of commercial paper.
      </p>
      <p>
        It bought back $2.2 billion of its own shares earlier in the year, but none in the third
        quarter.
      </p>

      <h2>The forecast that moved the shares</h2>
      <DataTable
        minWidth="408px"
        caption="The forecast that moved the shares"
        columns={[
          { key: 'c0', label: 'Quarter to', width: '32.9%' },
          { key: 'c1', label: 'ServiceNow’s forecast', numeric: true, width: '51.8%' },
          { key: 'c2', label: 'Actual', numeric: true, width: '15.3%' },
        ]}
        rows={[
          { cells: { c0: 'December 2025', c1: '19%', c2: '21%' } },
          { cells: { c0: 'March 2026', c1: '20%', c2: '21%' } },
          { cells: { c0: 'June 2026', c1: '19.5%', c2: '21.5%' } },
          { cells: { c0: 'September 2026', c1: '20%', c2: '21%' } },
          { cells: { c0: 'December 2026', c1: '18.5%', c2: '' } },
        ]}
      />
      <p>
        These are its forecasts for growth in revenue under contract for the next 12 months, at
        steady exchange rates. The new one is the lowest of the five. In each of the four
        quarters before it, ServiceNow beat its own forecast by one or two points.
      </p>
      <p>
        Mastantuono gave three reasons for the lower figure: the early renewals, “higher on-prem
        mix in Q4” from strong public-sector demand, and its investment in helping large
        customers deploy AI. She said the on-premises deals “contribute to revenue but not
        cRPO”.
      </p>

      <h2>The question on the call</h2>
      <p>
        Analysts asked when AI would lift growth across the whole business. One asked whether AI
        “is cannibalistic or accretive to software companies”. Chief executive Bill McDermott
        said the “true acceleration” would come in 2027.
      </p>
      <p>
        ServiceNow raised its target for AI annual contract value to $1.7 billion by the end of
        2026, from $1 billion at the start of the year. Mastantuono said its own use of AI had
        crossed “$1 billion in efficiency gains”, and McDermott said “our ultimate headcount has
        actually slightly declined”.
      </p>

      <h2>The outlook</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="The outlook"
        columns={[
          { key: 'c0', label: 'Measure', width: '50%' },
          { key: 'c1', label: 'ServiceNow’s forecast', numeric: true, width: '50%' },
        ]}
        rows={[
          { cells: { c0: 'Subscription revenue, fourth quarter', c1: '$4,245M to $4,255M' } },
          { cells: { c0: 'Subscription revenue, 2026', c1: '$15,780M to $15,790M' } },
          { cells: { c0: 'Operating margin, non-GAAP, 2026', c1: '31.5%' } },
          { cells: { c0: 'Free cash flow margin, 2026', c1: '36%, up from 35%' } },
        ]}
      />

      <h2>How the shares reacted</h2>
      <p>
        ServiceNow closed at $150.13 on 28 October. It reported after the market closed, and by
        the close on 29 October the shares were at $109.67, down 26.9%, the worst day since it
        listed in June 2012. On 30 October they closed at $105.12, 55.1% below their record
        close of $234.08 in January 2025 (adjusted for its five-for-one share split in December
        2025).
      </p>
      <p>
        It was the fourth time in a row the shares fell after results: by 9.9% in January, 17.7%
        in April, 3.7% in July, and now 26.9%.
      </p>

      <h2>How ServiceNow shares usually react to results</h2>
      <p>
        We measured all 43 regular results releases before this one, from January 2016 to July
        2026, comparing the close on the day after ServiceNow reported, after the market closed,
        with the close on the day it reported:
      </p>
      <ul>
        <li>
          The middle move, up or down, was <strong>4.6%</strong>.
        </li>
        <li>
          20 of the 43 moved by 5% or more, and eight by 10% or more.
        </li>
        <li>
          The largest fall was <strong>17.7%</strong> in April 2026.
        </li>
        <li>
          The largest rise was <strong>15.5%</strong> in April 2025.
        </li>
        <li>
          The shares rose after 32 of the 43 and fell after 11.
        </li>
      </ul>

      <h2>How far ServiceNow has fallen before</h2>
      <p>
        ServiceNow has fallen 40% or more three times since it listed in 2012. These are
        measured from a record close to the lowest close before the shares got back to it,
        adjusted for the share split:
      </p>
      <DataTable
        minWidth="487px"
        caption="How far ServiceNow has fallen before"
        columns={[
          { key: 'c0', label: 'Record close', width: '26.9%' },
          { key: 'c1', label: 'Lowest point', width: '25.9%' },
          { key: 'c2', label: 'Fall', numeric: true, width: '13.5%' },
          { key: 'c3', label: 'Back at the record', width: '33.7%' },
        ]}
        rows={[
          { cells: { c0: 'December 2015', c1: 'February 2016', c2: '−47.6%', c3: 'January 2017' } },
          { cells: { c0: 'November 2021', c1: 'October 2022', c2: '−51.3%', c3: 'December 2023' } },
          { cells: { c0: 'January 2025', c1: 'April 2026', c2: '−64.5%', c3: 'Not yet' } },
        ]}
      />
      <p>
        The first two got back to their record, about 12 and 14 months after their lows. The
        current fall is the deepest of the three. That is a record of what happened, not a guide
        to what will.
      </p>

      <h2>What comes next</h2>
      <ul>
        <li>
          <strong>The backlog.</strong> Whether revenue under contract grows by more than the
          18.5% ServiceNow has forecast, as it has in each of the last four quarters.
        </li>
        <li>
          <strong>AI contracts.</strong> Whether they reach the $1.7 billion target by the end
          of the year.
        </li>
        <li>
          <strong>The debt.</strong> How fast the $7.6 billion is paid down, and whether
          buybacks resume.
        </li>
        <li>
          <strong>2027.</strong> Whether the acceleration its chief executive expects shows up
          in the numbers.
        </li>
      </ul>

      <h2>What this cannot tell you</h2>
      <p>
        These are results for one quarter. Forecasts are ServiceNow’s own, not ours. The
        share-price history is a record of what happened before, not a prediction. This article
        is general information and does not take into account your objectives, financial
        situation or needs.
      </p>
    </>
  ),
  'nab-fy26-results': () => (
    <>

      <h2>The short version</h2>
      <p>
        National Australia Bank, one of Australia’s four big banks and the one whose largest
        division serves business customers, reported its results for the year to 30 September
        2026 before the market opened on 5 November. In short:
      </p>
      <ul>
        <li>
          <strong>Profit:</strong> cash earnings, the measure NAB uses for its own performance,
          of $6,141 million, down 13.4% from $7,091 million.
        </li>
        <li>
          <strong>The write-down:</strong> most of that fall is a $1,347 million charge, $949
          million after tax, from changing how it accounts for software. Without it, cash
          earnings were $7,090 million, flat on a year earlier.
        </li>
        <li>
          <strong>Bad debts:</strong> a credit impairment charge of $1,547 million, up from $833
          million.
        </li>
        <li>
          <strong>The dividend:</strong> a final dividend of 85 cents, fully franked, the same
          as a year ago, for 170 cents for the year.
        </li>
        <li>
          <strong>The shares:</strong> down 5.4% on the day, to $38.96, while the S&P/ASX 200
          rose 2.6%.
        </li>
      </ul>
      <p>
        All figures are in Australian dollars.
      </p>

      <h2>The year against a year earlier</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="The year against a year earlier"
        columns={[
          { key: 'c0', label: 'Measure', width: '40%' },
          { key: 'c1', label: 'Year to 30 September 2026', numeric: true, width: '20%' },
          { key: 'c2', label: 'A year earlier', numeric: true, width: '20%' },
          { key: 'c3', label: 'Change', width: '20%' },
        ]}
        rows={[
          { cells: { c0: 'Net interest income', c1: '$18,512M', c2: '$17,398M', c3: '+6.4%' } },
          { cells: { c0: 'Net operating income', c1: '$22,014M', c2: '$20,813M', c3: '+5.8%' } },
          { cells: { c0: 'Operating expenses, without the write-down', c1: '$10,292M', c2: '$9,848M', c3: '+4.5%' } },
          { cells: { c0: 'Credit impairment charge', c1: '$1,547M', c2: '$833M', c3: '+85.7%' } },
          { cells: { c0: 'Cash earnings', c1: '$6,141M', c2: '$7,091M', c3: '−13.4%' } },
          { cells: { c0: 'Cash earnings, without the write-down', c1: '$7,090M', c2: '$7,091M', c3: 'Flat' } },
          { cells: { c0: 'Statutory net profit', c1: '$6,143M', c2: '$6,759M', c3: '−9.1%' } },
          { cells: { c0: 'Dividend per share', c1: '170c', c2: '170c', c3: 'Flat' } },
        ]}
      />
      <p>
        NAB’s net interest margin, what it earns on its loans less what it pays for its funding,
        was 1.80% for the year, up 0.06 of a percentage point. Without the write-down, its
        underlying profit, before bad debts and tax, rose 6.9%.
      </p>

      <h2>The write-down, and why it is not the whole story</h2>
      <p>
        In the first half of the year NAB changed how it accounts for the software it builds. It
        shortened the life it gives that software, and raised the cost at which a project is
        treated as an asset from $5 million to $20 million, which NAB says brings it in line
        with its peers. That produced the $1,347 million charge. NAB says it has no effect on
        its capital ratio, because software is already deducted from its capital.
      </p>
      <p>
        So the 13.4% fall is mostly an accounting change. Without it, profit was flat. The part
        that is not accounting is the next line.
      </p>

      <h2>The bad debts</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="The bad debts"
        columns={[
          { key: 'c0', label: 'Year to September', width: '50%' },
          { key: 'c1', label: 'Credit impairment charge', numeric: true, width: '50%' },
        ]}
        rows={[
          { cells: { c0: '2022', c1: '$125M' } },
          { cells: { c0: '2023', c1: '$802M' } },
          { cells: { c0: '2024', c1: '$728M' } },
          { cells: { c0: '2025', c1: '$833M' } },
          { cells: { c0: '2026', c1: '$1,547M' } },
        ]}
      />
      <p>
        Of this year’s charge, $1,083 million was for individual customers, mainly businesses,
        and $464 million was general provisions, including $403 million set aside because NAB
        expects a harder economy. In the second half, NAB said more business customers were
        “experiencing early signs of stress”, and that falling house prices had hit its
        home-loan book.
      </p>
      <p>
        Before the results, analysts had expected a charge of about $1,327 million and cash
        earnings of about $6,382 million, according to The Bull. NAB reported $1,547 million and
        $6,141 million.
      </p>

      <h2>The second half on its own</h2>
      <p>
        NAB reports twice a year. The second half, April to September, was weaker than the first
        on the measures that leave out the write-down:
      </p>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="The second half on its own"
        columns={[
          { key: 'c0', label: 'Measure', width: '40%' },
          { key: 'c1', label: 'Six months to Sep 2026', numeric: true, width: '20%' },
          { key: 'c2', label: 'Six months to Mar 2026', numeric: true, width: '20%' },
          { key: 'c3', label: 'Change', numeric: true, width: '20%' },
        ]}
        rows={[
          { cells: { c0: 'Cash earnings, without the write-down', c1: '$3,502M', c2: '$3,588M', c3: '−2.4%' } },
          { cells: { c0: 'Credit impairment charge', c1: '$841M', c2: '$706M', c3: '+19.1%' } },
          { cells: { c0: 'Net interest margin', c1: '1.79%', c2: '1.81%', c3: '−0.02 points' } },
        ]}
      />

      <h2>Its business lending</h2>
      <p>
        Business customers are where most of NAB’s growth, and most of its bad debts, came from.
        Its Business and Private Banking division earned $3,685 million, up 10.7%, and NAB’s
        Australian business lending grew 9.8% over the year. Its corporate and institutional
        bank earned $1,740 million, down 6.1%, and its New Zealand bank earned NZ$1,381 million,
        down 7.0% in New Zealand dollars, both mainly on higher bad-debt charges. (These
        divisional figures leave out the software write-down, which NAB books centrally.)
      </p>

      <h2>The job cuts and next year</h2>
      <p>
        On 20 October, two weeks before the results, NAB said it would cut up to 2,500 roles,
        about 6% of its workforce, in the year to September 2027, with the focus on its
        corporate functions, and expects a restructuring charge of about $300 million.
      </p>
      <p>
        For the year ahead, NAB expects its underlying costs to grow by less than 3%, before
        that charge and the software change. Its economists expect Australia’s economy to grow
        1.4% in 2026 and 1.0% in 2027, and the unemployment rate to rise to about 5.5% by early
        2028. Chief executive Andrew Irvine said he did not see a recession as the most likely
        outcome, but that its chance had “probably increased”.
      </p>

      <h2>Its capital</h2>
      <p>
        NAB’s common equity tier 1 ratio, the main measure of a bank’s capital cushion, was
        11.87% at 30 September, against a regulatory minimum of 10.25% and NAB’s own target of
        more than 11.25%. It will issue new shares at a 1.5% discount to shareholders who take
        this dividend in shares, expected to raise about $0.9 billion and lift the ratio to
        about 12.07%.
      </p>

      <h2>How the shares reacted</h2>
      <p>
        NAB closed at $41.17 on 4 November. It released its results before the market opened on
        5 November, and the shares closed that day at $38.96, down 5.4%, having been as low as
        $37.91 during the day. The S&P/ASX 200 rose 2.6% the same day. Of the other big banks,
        Commonwealth Bank closed flat, Westpac fell 1.0% and ANZ fell 0.6%.
      </p>
      <p>
        That leaves NAB 20.7% below its record close of $49.10 on 25 February 2026.
      </p>

      <h2>How NAB shares usually react to results</h2>
      <p>
        We measured all 20 half-year and full-year results NAB released from May 2016 to May
        2026, comparing the close on the day of each release with the close the day before. We
        left out April 2020, when NAB’s shares were in a trading halt all day for a capital
        raising announced with its results.
      </p>
      <ul>
        <li>
          The middle move, up or down, was <strong>1.2%</strong>.
        </li>
        <li>
          Only one of the 20 moved by 5% or more: May 2023.
        </li>
        <li>
          The largest fall was <strong>6.4%</strong> in May 2023.
        </li>
        <li>
          The largest rise was <strong>3.3%</strong> in November 2020.
        </li>
        <li>
          The shares rose on 8 of the 20 days and fell on 12.
        </li>
      </ul>
      <p>
        So this was NAB’s second-largest results-day fall in more than ten years.
      </p>

      <h2>How far NAB has fallen before</h2>
      <p>
        NAB’s shares have fallen 30% or more four times since 1988, the start of our price
        history. These are measured from a record close to the lowest close before the shares
        got back to it, counting dividends:
      </p>
      <DataTable
        minWidth="487px"
        caption="How far NAB has fallen before"
        columns={[
          { key: 'c0', label: 'Record close', width: '26.9%' },
          { key: 'c1', label: 'Lowest point', width: '25.9%' },
          { key: 'c2', label: 'Fall', numeric: true, width: '13.5%' },
          { key: 'c3', label: 'Back at the record', width: '33.7%' },
        ]}
        rows={[
          { cells: { c0: 'April 1999', c1: 'February 2000', c2: '−30.8%', c3: 'November 2000' } },
          { cells: { c0: 'November 2007', c1: 'March 2009', c2: '−60.7%', c3: 'March 2013' } },
          { cells: { c0: 'April 2015', c1: 'February 2016', c2: '−31.6%', c3: 'March 2017' } },
          { cells: { c0: 'September 2019', c1: 'March 2020', c2: '−52.2%', c3: 'August 2021' } },
        ]}
      />
      <p>
        All four got back to their record, the longest four years after its low. Counting
        dividends, the shares are now 18.9% below their February 2026 record. That is a record
        of what happened, not a guide to what will.
      </p>

      <h2>What comes next</h2>
      <ul>
        <li>
          <strong>Bad debts.</strong> Whether the charge keeps rising in the first half of next
          year, especially in business lending.
        </li>
        <li>
          <strong>Costs.</strong> Whether underlying costs grow by less than the 3% NAB expects,
          as it cuts up to 2,500 roles.
        </li>
        <li>
          <strong>The margin.</strong> Whether the second half’s small fall in its net interest
          margin continues.
        </li>
        <li>
          <strong>The dividend.</strong> The final dividend of 85 cents goes ex-dividend on 10
          November and is paid on 15 December 2026.
        </li>
      </ul>

      <h2>What this cannot tell you</h2>
      <p>
        These are results for one year. Forecasts are NAB’s own, or analysts’ as reported, not
        ours. The share-price history is a record of what happened before, not a prediction.
        This article is general information and does not take into account your objectives,
        financial situation or needs.
      </p>
    </>
  ),
  'amd-q3-2026-results': () => (
    <>

      <h2>The short version</h2>
      <p>
        AMD, which designs processors and AI chips for data centres, PCs and games consoles,
        reported results for the three months to 26 September 2026 after the US market closed on
        3 November. In short:
      </p>
      <ul>
        <li>
          <strong>Revenue:</strong> a record $13,377 million, up 45% from $9,246 million a year
          earlier, and above the top of the forecast it gave in August.
        </li>
        <li>
          <strong>Data centre:</strong> a record $8.5 billion, up 97%.
        </li>
        <li>
          <strong>Profit:</strong> net income of $2,428 million, up 95%, after a $1,097 million
          charge for warrants issued under a customer agreement.
        </li>
        <li>
          <strong>The forecast:</strong> revenue of about $17 billion in the fourth quarter, up
          about 66%, and more than 80% growth in 2027.
        </li>
        <li>
          <strong>Cash:</strong> free cash flow of $554 million, down from $1,530 million a year
          earlier, as inventory rose by about $3 billion in the quarter.
        </li>
        <li>
          <strong>The shares:</strong> up 1.0% the next day, to $488.78.
        </li>
      </ul>
      <p>
        All figures are in US dollars.
      </p>

      <h2>The quarter against a year earlier</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="The quarter against a year earlier"
        columns={[
          { key: 'c0', label: 'Measure', width: '40%' },
          { key: 'c1', label: 'Three months to Sep 2026', numeric: true, width: '20%' },
          { key: 'c2', label: 'A year earlier', numeric: true, width: '20%' },
          { key: 'c3', label: 'Change', numeric: true, width: '20%' },
        ]}
        rows={[
          { cells: { c0: 'Revenue', c1: '$13,377M', c2: '$9,246M', c3: '+45%' } },
          { cells: { c0: 'Gross margin', c1: '54%', c2: '52%', c3: '+2 points' } },
          { cells: { c0: 'Operating income', c1: '$2,832M', c2: '$1,270M', c3: '+123%' } },
          { cells: { c0: 'Net income', c1: '$2,428M', c2: '$1,243M', c3: '+95%' } },
          { cells: { c0: 'Earnings per share, reported', c1: '$1.46', c2: '$0.75', c3: '+95%' } },
          { cells: { c0: 'Earnings per share, non-GAAP', c1: '$2.09', c2: '$1.20', c3: '+74%' } },
          { cells: { c0: 'Free cash flow (AMD’s measure)', c1: '$554M', c2: '$1,530M', c3: '−64%' } },
        ]}
      />
      <p>
        AMD’s own non-GAAP measures leave out share-based pay, the amortisation of what it
        bought, and the warrant charge. On those, its gross margin was 56% and its operating
        margin 29%.
      </p>

      <h2>Where the growth came from</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="Where the growth came from"
        columns={[
          { key: 'c0', label: 'Measure', width: '40%' },
          { key: 'c1', label: 'Three months to Sep 2026', numeric: true, width: '30%' },
          { key: 'c2', label: 'Change on a year earlier', numeric: true, width: '30%' },
        ]}
        rows={[
          { cells: { c0: 'Data Center', c1: '$8.5B', c2: '+97%' } },
          { cells: { c0: 'Client (PC processors)', c1: '$2.9B', c2: '+7%' } },
          { cells: { c0: 'Gaming', c1: '$773M', c2: '−40%' } },
          { cells: { c0: 'Embedded', c1: '$1.1B', c2: '+29%' } },
        ]}
      />
      <p>
        AMD said data centre sales came from its EPYC server processors and the launch of its
        Instinct MI450 AI chips. Chief executive Lisa Su said both cloud and enterprise server
        sales more than doubled. Gaming fell on lower sales of the custom chips it makes for
        games consoles, and of graphics cards.
      </p>

      <h2>Against AMD’s own forecast</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="Against AMD’s own forecast"
        columns={[
          { key: 'c0', label: 'Quarter to', width: '40%' },
          { key: 'c1', label: 'AMD’s forecast', numeric: true, width: '30%' },
          { key: 'c2', label: 'Actual', numeric: true, width: '30%' },
        ]}
        rows={[
          { cells: { c0: 'September 2026', c1: '$12.7B to $13.3B', c2: '$13.4B' } },
          { cells: { c0: 'December 2026', c1: '$16.5B to $17.5B', c2: '' } },
        ]}
      />
      <p>
        The new forecast is about 27% more revenue than the quarter just reported. AMD expects
        its data centre sales to grow about 50% on a year earlier in the fourth quarter, and its
        PC and gaming sales to fall by more than 20%. It expects a gross margin of about 55% on
        its own non-GAAP measure, against 56% in the third quarter.
      </p>

      <h2>2027</h2>
      <p>
        On the call, Su said AMD now expects “revenue to grow more than 80% in 2027”, which she
        said was “more than twice the long-term financial model” it set out a year ago. She said
        data centre would be “more than 80% of our total revenue in 2027”, and that server
        revenue would double. She said customers had expanded their plans, and that AMD had
        “secured more supply to support that growth”. AMD also agreed to buy two companies in
        the quarter, World Labs and Taalas, and expects both deals to close by the end of the
        year.
      </p>
      <p>
        She also said “PC sell-through slowed late in the quarter as higher memory and component
        costs weighed on demand”, and that AMD is planning for PC shipments across the market to
        fall by a double-digit percentage in 2027.
      </p>

      <h2>The fine print</h2>
      <p>
        Three numbers in the report move the other way.
      </p>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="The fine print"
        columns={[
          { key: 'c0', label: 'Measure', width: '40%' },
          { key: 'c1', label: '26 September 2026', numeric: true, width: '30%' },
          { key: 'c2', label: '27 June 2026', numeric: true, width: '30%' },
        ]}
        rows={[
          { cells: { c0: 'Inventory', c1: '$11.5B', c2: '$8.5B' } },
          { cells: { c0: 'Total debt', c1: '$7.1B', c2: '$3.2B' } },
          { cells: { c0: 'Free cash flow, three months', c1: '$554M', c2: '$1,558M' } },
        ]}
      />
      <p>
        Finance chief Jean Hu said inventory rose “approximately $3 billion sequentially to
        $11.5 billion to fulfill our strong data center demand”. AMD’s debt includes $4.75
        billion of bonds it sold in August.
      </p>
      <p>
        The warrant charge is an accounting cost: AMD issued warrants, rights to buy its shares,
        under an AI chip agreement with a customer, and records changes in their value as its
        share price moves. Hu said these “quarterly noncash fair value adjustments are expected
        to increase”.
      </p>

      <h2>How the shares reacted</h2>
      <p>
        AMD closed at $483.90 on 3 November. It reported after the market closed, and by the
        close on 4 November the shares were at $488.78, up 1.0%. During the day they had been as
        high as $514.61, up 6.3%.
      </p>
      <p>
        In the three sessions before the results, the shares fell 19.3%, from $578.44 on 28
        October to $466.84 on 2 November, including a 10.9% fall on 30 October, when chip stocks
        fell after Intel’s forecast, as Gotrade reported. On 4 November they were 24.7% below
        their record close of $649.42 on 6 October 2026, and up 128% since the end of 2025.
      </p>

      <h2>How AMD shares usually react to results</h2>
      <p>
        We measured all 43 regular results releases before this one, from January 2016 to August
        2026. For releases after the market closed, we compared the close on the next day with
        the close on the day AMD reported. One, in October 2020, came out before the open,
        alongside AMD’s bid for Xilinx, so we used that day’s close.
      </p>
      <ul>
        <li>
          The middle move, up or down, was <strong>7.0%</strong>.
        </li>
        <li>
          30 of the 43 moved by 5% or more, and 15 by 10% or more.
        </li>
        <li>
          The largest fall was <strong>24.2%</strong> in May 2017.
        </li>
        <li>
          The largest rise was <strong>52.3%</strong> in April 2016.
        </li>
        <li>
          The shares rose after 19 of the 43 and fell after 24.
        </li>
      </ul>
      <p>
        Only two of the 43 moved less than this one.
      </p>

      <h2>How far AMD has fallen before</h2>
      <p>
        AMD has fallen 50% or more six times since 1980, the start of our price history. These
        are measured from a record close to the lowest close before the shares got back to it:
      </p>
      <DataTable
        minWidth="488px"
        caption="How far AMD has fallen before"
        columns={[
          { key: 'c0', label: 'Record close', width: '27%' },
          { key: 'c1', label: 'Lowest point', width: '26%' },
          { key: 'c2', label: 'Fall', numeric: true, width: '13.4%' },
          { key: 'c3', label: 'Back at the record', width: '33.6%' },
        ]}
        rows={[
          { cells: { c0: 'November 1980', c1: 'September 1981', c2: '−66.5%', c3: 'January 1983' } },
          { cells: { c0: 'August 1984', c1: 'October 1990', c2: '−90.9%', c3: 'March 1997' } },
          { cells: { c0: 'March 1997', c1: 'August 1998', c2: '−72.6%', c3: 'March 2000' } },
          { cells: { c0: 'June 2000', c1: 'July 2015', c2: '−96.6%', c3: 'January 2020' } },
          { cells: { c0: 'November 2021', c1: 'October 2022', c2: '−65.4%', c3: 'January 2024' } },
          { cells: { c0: 'March 2024', c1: 'April 2025', c2: '−63.0%', c3: 'October 2025' } },
        ]}
      />
      <p>
        All six got back to their record. The longest took more than 19 years from the record;
        measured from the low, the longest took more than six years. That is a record of what
        happened, not a guide to what will.
      </p>

      <h2>What comes next</h2>
      <ul>
        <li>
          <strong>The forecast.</strong> Whether fourth-quarter revenue reaches about $17
          billion.
        </li>
        <li>
          <strong>2027.</strong> Whether growth of more than 80% shows up, and how much of it
          comes from the MI450.
        </li>
        <li>
          <strong>Cash.</strong> Whether free cash flow recovers as the inventory built up for
          those sales is shipped.
        </li>
        <li>
          <strong>PCs.</strong> How AMD’s PC business holds up if the market falls by double
          digits, as it expects.
        </li>
      </ul>

      <h2>What this cannot tell you</h2>
      <p>
        These are results for one quarter. Forecasts are AMD’s own, not ours. The share-price
        history is a record of what happened before, not a prediction. This article is general
        information and does not take into account your objectives, financial situation or
        needs.
      </p>
    </>
  ),
  'apple-q4-2026-results': () => (
    <>

      <h2>The short version</h2>
      <p>
        Apple, which makes the iPhone, the Mac and the iPad and sells services such as the App
        Store and iCloud, reported results for the three months to 26 September 2026, the last
        quarter of its financial year, after the US market closed on 2 November. In short:
      </p>
      <ul>
        <li>
          <strong>Revenue:</strong> $114,477 million, up 12% from $102,466 million a year
          earlier, a record for a September quarter.
        </li>
        <li>
          <strong>iPhone:</strong> $57.6 billion, up 17%.
        </li>
        <li>
          <strong>Profit:</strong> net income of $30,711 million, up 12%.
        </li>
        <li>
          <strong>Gross margin:</strong> 47.9%, which Apple said included about 1 percentage
          point from tariff refunds, down from 50.1% in the June quarter.
        </li>
        <li>
          <strong>The forecast:</strong> December-quarter revenue up 7% to 10%, with a gross
          margin of 45% to 46%.
        </li>
        <li>
          <strong>The shares:</strong> down 1.9% the next day, to $331.90.
        </li>
      </ul>
      <p>
        All figures are in US dollars.
      </p>

      <h2>The quarter against a year earlier</h2>
      <DataTable
        minWidth="611px"
        caption="The quarter against a year earlier"
        columns={[
          { key: 'c0', label: 'Measure', width: '25.6%' },
          { key: 'c1', label: 'Three months to Sep 2026', numeric: true, width: '37.3%' },
          { key: 'c2', label: 'A year earlier', numeric: true, width: '21.7%' },
          { key: 'c3', label: 'Change', numeric: true, width: '15.4%' },
        ]}
        rows={[
          { cells: { c0: 'Revenue', c1: '$114,477M', c2: '$102,466M', c3: '+12%' } },
          { cells: { c0: 'Products', c1: '$82,904M', c2: '$73,716M', c3: '+12%' } },
          { cells: { c0: 'Services', c1: '$31,573M', c2: '$28,750M', c3: '+10%' } },
          { cells: { c0: 'Gross margin', c1: '47.9%', c2: '47.2%', c3: '+0.7 points' } },
          { cells: { c0: 'Operating expenses', c1: '$19,189M', c2: '$15,914M', c3: '+21%' } },
          { cells: { c0: 'Net income', c1: '$30,711M', c2: '$27,466M', c3: '+12%' } },
          { cells: { c0: 'Earnings per share', c1: '$2.10', c2: '$1.85', c3: '+14%' } },
        ]}
      />
      <p>
        Apple said earnings per share included $0.05 from tariff refunds. Spending on research
        and development rose 32%, to $11,730 million. For the full financial year, revenue was a
        record $478,834 million, up 15%.
      </p>

      <h2>Where the growth came from</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="Where the growth came from"
        columns={[
          { key: 'c0', label: 'Measure', width: '40%' },
          { key: 'c1', label: 'Three months to Sep 2026', numeric: true, width: '30%' },
          { key: 'c2', label: 'Change on a year earlier', numeric: true, width: '30%' },
        ]}
        rows={[
          { cells: { c0: 'iPhone', c1: '$57,583M', c2: '+17%' } },
          { cells: { c0: 'Mac', c1: '$10,792M', c2: '+24%' } },
          { cells: { c0: 'iPad', c1: '$6,229M', c2: '−10%' } },
          { cells: { c0: 'Wearables, Home and Accessories', c1: '$8,300M', c2: '−8%' } },
          { cells: { c0: 'Services', c1: '$31,573M', c2: '+10%' } },
        ]}
      />
      <p>
        Services revenue was an all-time high, and Parekh said Apple’s “installed base of over
        2.5 billion active devices” had reached another record. By region, sales in Greater
        China rose 21%, to $17,539 million. Finance chief Kevan Parekh said the quarter had
        “supply constraints on iPhone, Mac and iPad”, and that iPad also faced “a continued
        difficult compare” with a new model launched a year earlier.
      </p>

      <h2>The margin</h2>
      <p>
        Apple’s gross margin is the share of revenue left after the cost of making what it sold.
        It had risen for three quarters in a row before this one.
      </p>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="The margin"
        columns={[
          { key: 'c0', label: 'Three months to', width: '50%' },
          { key: 'c1', label: 'Gross margin', numeric: true, width: '50%' },
        ]}
        rows={[
          { cells: { c0: 'September 2025', c1: '47.2%' } },
          { cells: { c0: 'December 2025', c1: '48.2%' } },
          { cells: { c0: 'March 2026', c1: '49.3%' } },
          { cells: { c0: 'June 2026', c1: '50.1%' } },
          { cells: { c0: 'September 2026', c1: '47.9%' } },
          { cells: { c0: 'December 2026 (Apple’s forecast)', c1: '45% to 46%' } },
        ]}
      />
      <p>
        Chief executive John Ternus said “memory pricing right now is unprecedented”, and that
        for the December quarter Apple expects “even higher memory costs”. Parekh said the
        margin forecast “includes primarily the impact of higher memory costs as well as some
        costs related to the ramp of Siri AI”. Ternus said Apple had changed the prices of many
        of its products, the Mac and iPad in June and the iPhone in September.
      </p>

      <h2>The forecast</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="The forecast"
        columns={[
          { key: 'c0', label: 'Measure', width: '40%' },
          { key: 'c1', label: 'December 2025 quarter', numeric: true, width: '30%' },
          { key: 'c2', label: 'Apple’s forecast for December 2026', width: '30%' },
        ]}
        rows={[
          { cells: { c0: 'Revenue', c1: '$143,756M', c2: 'Up 7% to 10%' } },
          { cells: { c0: 'Gross margin', c1: '48.2%', c2: '45% to 46%' } },
          { cells: { c0: 'Operating expenses', c1: '$18,379M', c2: '$20.4B to $20.8B' } },
        ]}
      />
      <p>
        Growth of 7% to 10% on the December 2025 quarter would be revenue of about $153.8
        billion to $158.1 billion, more than any quarter Apple has reported. Parekh said the
        forecast “reflects our best view of constrained supply”, and that Apple expects services
        revenue to grow 8% to 9%. He said operating expenses would grow 11% to 13%, “driven by
        increased and continued investment in R&D, in particular, AI”.
      </p>

      <h2>How the shares reacted</h2>
      <p>
        Apple closed at $338.32 on 2 November. It reported after the market closed, and by the
        close on 3 November the shares were at $331.90, down 1.9%. The same day, the S&P 500
        rose 0.4% and the Nasdaq Composite 0.8%.
      </p>
      <p>
        CNBC reported a “disappointing margin forecast” and said iPad sales had missed analysts’
        estimates.
      </p>
      <p>
        The next day, 4 November, big technology shares rallied, and Apple rose 5.3% to $349.51,
        a record close. CNBC and Gotrade linked that rise to the US midterm election results,
        not to Apple’s results. By then the shares were up 29% since the end of 2025.
      </p>

      <h2>How Apple shares usually react to results</h2>
      <p>
        We measured all 43 results releases before this one, from January 2016 to July 2026.
        Apple reports after the market closes, so we compared the close on the next day with the
        close on the day it reported. We left out the letter Apple released in January 2019
        cutting its revenue forecast, because it was not a results release.
      </p>
      <ul>
        <li>
          The middle move, up or down, was <strong>3.5%</strong>.
        </li>
        <li>
          13 of the 43 moved by 5% or more, and 1 by 10% or more.
        </li>
        <li>
          The largest fall was <strong>7.4%</strong> in July 2026, after the last results.
        </li>
        <li>
          The largest rise was <strong>10.5%</strong> in July 2020.
        </li>
        <li>
          The shares rose after 21 of the 43 and fell after 22.
        </li>
      </ul>
      <p>
        31 of the 43 moved more than this one.
      </p>

      <h2>How far Apple has fallen before</h2>
      <p>
        Apple has fallen 40% or more eight times since 1980, the start of our price history.
        These are measured from a record close to the lowest close before the shares got back to
        it, counting dividends:
      </p>
      <DataTable
        minWidth="487px"
        caption="How far Apple has fallen before"
        columns={[
          { key: 'c0', label: 'Record close', width: '26.9%' },
          { key: 'c1', label: 'Lowest point', width: '25.9%' },
          { key: 'c2', label: 'Fall', numeric: true, width: '13.5%' },
          { key: 'c3', label: 'Back at the record', width: '33.7%' },
        ]}
        rows={[
          { cells: { c0: 'December 1980', c1: 'July 1982', c2: '−69.4%', c3: 'January 1983' } },
          { cells: { c0: 'June 1983', c1: 'August 1985', c2: '−76.9%', c3: 'February 1987' } },
          { cells: { c0: 'October 1987', c1: 'October 1990', c2: '−56.5%', c3: 'February 1991' } },
          { cells: { c0: 'April 1991', c1: 'December 1997', c2: '−81.2%', c3: 'September 1999' } },
          { cells: { c0: 'March 2000', c1: 'April 2003', c2: '−81.8%', c3: 'January 2005' } },
          { cells: { c0: 'January 2006', c1: 'July 2006', c2: '−40.8%', c3: 'November 2006' } },
          { cells: { c0: 'December 2007', c1: 'January 2009', c2: '−60.9%', c3: 'October 2009' } },
          { cells: { c0: 'September 2012', c1: 'April 2013', c2: '−43.8%', c3: 'July 2014' } },
        ]}
      />
      <p>
        All eight got back to their record. The longest took more than eight years from the
        record; measured from the low, none took more than two years. That is a record of what
        happened, not a guide to what will.
      </p>

      <h2>What comes next</h2>
      <ul>
        <li>
          <strong>The forecast.</strong> Whether December-quarter revenue grows 7% to 10%, to a
          record.
        </li>
        <li>
          <strong>The margin.</strong> Whether it lands between 45% and 46%, and what Apple says
          about memory costs after that.
        </li>
        <li>
          <strong>Supply.</strong> Whether the constraints on iPhone, Mac and iPad ease.
        </li>
        <li>
          <strong>Spending.</strong> Operating expenses of $20.4 billion to $20.8 billion, as
          Apple spends more on AI.
        </li>
      </ul>

      <h2>What this cannot tell you</h2>
      <p>
        These are results for one quarter. Forecasts are Apple’s own, not ours. The share-price
        history is a record of what happened before, not a prediction. This article is general
        information and does not take into account your objectives, financial situation or
        needs.
      </p>
    </>
  ),
  'westpac-fy26-results': () => (
    <>

      <h2>The short version</h2>
      <p>
        Westpac, one of Australia’s four big banks, reported its results for the year to 30
        September 2026 before the market opened on 2 November. In short:
      </p>
      <ul>
        <li>
          <strong>Profit:</strong> net profit excluding Notable Items, the measure Westpac uses
          for its own performance, of $6,992 million, against $6,972 million a year earlier.
          That is flat.
        </li>
        <li>
          <strong>Statutory profit:</strong> $6,813 million, down 1% from $6,916 million. The
          gap is $179 million after tax of Notable Items, mostly costs from selling its RAMS
          home-loan book.
        </li>
        <li>
          <strong>Bad debts:</strong> an impairment charge of $864 million, up 104% from $424
          million.
        </li>
        <li>
          <strong>The dividend:</strong> a final dividend of 77 cents, fully franked, the same
          as the interim, for 154 cents for the year, up from 153 cents.
        </li>
        <li>
          <strong>The shares:</strong> up 1.0% on the day, to $37.19, while the S&P/ASX 200 fell
          0.6%.
        </li>
      </ul>
      <p>
        All figures are in Australian dollars.
      </p>

      <h2>The year against a year earlier</h2>
      <p>
        These figures leave out Notable Items, as Westpac reports them.
      </p>
      <DataTable
        minWidth="588px"
        caption="The year against a year earlier"
        columns={[
          { key: 'c0', label: 'Measure', width: '40.4%' },
          { key: 'c1', label: 'Year to Sep 2026', numeric: true, width: '25.6%' },
          { key: 'c2', label: 'A year earlier', numeric: true, width: '22.5%' },
          { key: 'c3', label: 'Change', width: '11.5%' },
        ]}
        rows={[
          { cells: { c0: 'Net interest income', c1: '$19,687M', c2: '$19,473M', c3: '+1%' } },
          { cells: { c0: 'Net operating income', c1: '$22,708M', c2: '$22,464M', c3: '+1%' } },
          { cells: { c0: 'Operating expenses', c1: '$11,781M', c2: '$11,916M', c3: '−1%' } },
          { cells: { c0: 'Pre-provision profit', c1: '$10,927M', c2: '$10,548M', c3: '+4%' } },
          { cells: { c0: 'Impairment charges', c1: '$864M', c2: '$424M', c3: '+104%' } },
          { cells: { c0: 'Net profit excluding Notable Items', c1: '$6,992M', c2: '$6,972M', c3: 'Flat' } },
          { cells: { c0: 'Statutory net profit', c1: '$6,813M', c2: '$6,916M', c3: '−1%' } },
          { cells: { c0: 'Dividend per share', c1: '154c', c2: '153c', c3: '+1%' } },
        ]}
      />
      <p>
        Before bad debts and tax, profit rose 4%, because costs fell while income rose. The
        higher charge for bad debts took all of that gain away.
      </p>

      <h2>The bad debts</h2>
      <p>
        The charge was 10 basis points of Westpac’s average gross loans, against 5 a year
        earlier. Westpac put the increase down to a “the revised economic outlook, new portfolio
        overlays and an increase in new IAPs”, its individually assessed provisions against
        particular customers. It also said it had set aside new overlays “for energy-intensive
        sectors and discretionary spending”, given economic and geopolitical uncertainty.
      </p>
      <p>
        The charge was lower in the second half, $421 million, than in the first, $443 million.
        And Westpac said its stressed loans fell, from 1.28% of its exposures to 1.17%.
      </p>

      <h2>What analysts had expected</h2>
      <p>
        Before the results, analysts’ average forecast for profit excluding one-off items was
        $6.96 billion, according to ABC News. Westpac reported $6,992 million, slightly above
        it.
      </p>
      <p>
        Analysts did not all see it that way. JP Morgan’s bank analyst, Andrew Triggs, said the
        result was “softer than expected”, with a “0.7% miss” on profit excluding Notable Items,
        “driven by weakness in core NIM”, its core net interest margin. UBS’s bank analyst, John
        Storey, said “weaker revenue trends” in the second half “were offset by cost discipline
        and lower than expected credit impairment charges”.
      </p>

      <h2>The margin</h2>
      <p>
        Westpac’s net interest margin, what it earns on its loans less what it pays for its
        funding, was 1.87% for the year, down from 1.94%. Analysts had expected 1.89%, according
        to ABC News. The margin was lower in the second half, 1.86%, than in the first, 1.89%.
      </p>

      <h2>Where its profit came from</h2>
      <p>
        Profit before bad debts and tax, by division:
      </p>
      <DataTable
        minWidth="522px"
        caption="Where its profit came from"
        columns={[
          { key: 'c0', label: 'Division', width: '32.8%' },
          { key: 'c1', label: 'Year to Sep 2026', numeric: true, width: '28.8%' },
          { key: 'c2', label: 'A year earlier', numeric: true, width: '25.4%' },
          { key: 'c3', label: 'Change', numeric: true, width: '13%' },
        ]}
        rows={[
          { cells: { c0: 'Consumer', c1: '$3,616M', c2: '$3,437M', c3: '+5%' } },
          { cells: { c0: 'Business & Wealth', c1: '$3,755M', c2: '$3,383M', c3: '+11%' } },
          { cells: { c0: 'Institutional', c1: '$2,342M', c2: '$2,161M', c3: '+8%' } },
          { cells: { c0: 'Westpac New Zealand', c1: '$1,298M', c2: '$1,472M', c3: '−12%' } },
        ]}
      />
      <p>
        (Westpac calls this pre-provision profit. The New Zealand figure is in Australian
        dollars.)
      </p>
      <p>
        Its loans grew 5% over the year, to $901.3 billion, and its deposits 6%, to $766.2
        billion. Business lending grew 12% and institutional lending 18%.
      </p>

      <h2>Next year, in Westpac’s words</h2>
      <p>
        Chief executive Anthony Miller said the economy was “holding up relatively well”, but
        that “inflation remains above the Reserve Bank’s target range and interest rates are
        likely to remain elevated into 2027”.
      </p>
      <p>
        Westpac’s economists expect Australia’s economy to grow 1.5% in 2026 and 1.6% in 2027,
        the unemployment rate to be 4.7% at the end of both years, and the Reserve Bank’s cash
        rate to be 4.85% at the end of 2026.
      </p>

      <h2>Its capital</h2>
      <p>
        Westpac’s common equity tier 1 ratio, the main measure of a bank’s capital cushion, was
        12.46% at 30 September, against its own target of 11.25%. Westpac says that is $2.9
        billion of capital above the target after paying the final dividend.
      </p>

      <h2>How the shares reacted</h2>
      <p>
        Westpac closed at $36.82 on Friday 30 October. It released its results before the market
        opened on Monday 2 November, and the shares closed that day at $37.19, up 1.0%. The
        S&P/ASX 200 fell 0.6% the same day.
      </p>
      <p>
        The other big banks fell. Commonwealth Bank fell 1.0%, ANZ fell 0.6%, and NAB, which
        reported three days later, fell 1.4%.
      </p>
      <p>
        On 5 November, Westpac’s shares went ex-dividend: from then, buyers no longer received
        its 77-cent final dividend. They closed that day at $36.64, which leaves them 14.7%
        below their record close, set on 25 February 2026.
      </p>

      <h2>How Westpac shares usually react to results</h2>
      <p>
        We measured all 21 half-year and full-year results Westpac released from May 2016 to May
        2026, comparing the close on the day of each release with the close the day before.
      </p>
      <ul>
        <li>
          The middle move, up or down, was <strong>2.3%</strong>.
        </li>
        <li>
          Only two of the 21 moved by 5% or more.
        </li>
        <li>
          The largest fall was <strong>7.4%</strong> in November 2021.
        </li>
        <li>
          The largest rise was <strong>5.0%</strong> in May 2021.
        </li>
        <li>
          The shares rose on 12 of the 21 days, fell on 8, and closed unchanged on one, in
          November 2019.
        </li>
      </ul>
      <p>
        So this was a smaller move than usual: 15 of those 21 results moved the shares further.
      </p>

      <h2>How far Westpac has fallen before</h2>
      <p>
        Westpac’s shares have fallen 25% or more five times since 1988, the start of our price
        history. These are measured from a record close to the lowest close before the shares
        got back to it, counting dividends:
      </p>
      <DataTable
        minWidth="491px"
        caption="How far Westpac has fallen before"
        columns={[
          { key: 'c0', label: 'Record close', width: '26.8%' },
          { key: 'c1', label: 'Lowest point', width: '26.5%' },
          { key: 'c2', label: 'Fall', numeric: true, width: '13.3%' },
          { key: 'c3', label: 'Back at the record', width: '33.4%' },
        ]}
        rows={[
          { cells: { c0: 'February 1990', c1: 'October 1992', c2: '−42.8%', c3: 'December 1993' } },
          { cells: { c0: 'November 2007', c1: 'January 2009', c2: '−49.2%', c3: 'March 2010' } },
          { cells: { c0: 'April 2010', c1: 'September 2011', c2: '−27.5%', c3: 'August 2012' } },
          { cells: { c0: 'March 2015', c1: 'September 2015', c2: '−25.0%', c3: 'March 2017' } },
          { cells: { c0: 'May 2017', c1: 'March 2020', c2: '−51.7%', c3: 'February 2024' } },
        ]}
      />
      <p>
        All five got back to their record. The longest took almost seven years from the record,
        and almost four from the low. Counting dividends, the shares are now 11.1% below their
        February 2026 record. That is a record of what happened, not a guide to what will.
      </p>

      <h2>What comes next</h2>
      <ul>
        <li>
          <strong>Bad debts.</strong> Whether the second half’s lower charge continues, as
          Westpac adds provisions for businesses.
        </li>
        <li>
          <strong>The margin.</strong> Whether the fall in its net interest margin, which
          analysts focused on, continues.
        </li>
        <li>
          <strong>Costs.</strong> Whether costs keep falling while Westpac spends more on UNITE,
          its programme to simplify the bank.
        </li>
        <li>
          <strong>The dividend.</strong> The final dividend of 77 cents is paid on 21 December
          2026.
        </li>
      </ul>

      <h2>What this cannot tell you</h2>
      <p>
        These are results for one year. Forecasts are Westpac’s own, or analysts’ as reported,
        not ours. The share-price history is a record of what happened before, not a prediction.
        This article is general information and does not take into account your objectives,
        financial situation or needs.
      </p>
    </>
  ),
  'palantir-q3-2026-results': () => (
    <>

      <h2>The short version</h2>
      <p>
        Palantir, which sells software that organisations use to bring their data together and
        run artificial intelligence on it, reported its results for the three months to 30
        September 2026 after the market closed on 2 November. In short:
      </p>
      <ul>
        <li>
          <strong>Revenue:</strong> $2,313 million, up 96% from $1,181 million a year earlier,
          and its first quarter above $2 billion.
        </li>
        <li>
          <strong>US commercial:</strong> revenue from American companies of $984 million, up
          148%, more than it earned from the American government, $953 million, for the first
          time.
        </li>
        <li>
          <strong>Profit:</strong> net income of $1,128 million, up from $476 million.
        </li>
        <li>
          <strong>New contracts:</strong> total contract value, the lifetime value of the
          contracts it signed in the quarter, of $2,918 million, up 6%.
        </li>
        <li>
          <strong>Palantir’s explanation:</strong> it said several of its largest new deals were
          “shorter in duration than usual”, and that it expects contracts to grow longer and
          larger over time.
        </li>
        <li>
          <strong>The forecast:</strong> revenue for 2026 of $8,530 million to $8,534 million,
          up from the $8,150 million to $8,158 million it forecast in August.
        </li>
        <li>
          <strong>The shares:</strong> down 1.6% on 3 November, to $175.40, while the Nasdaq
          Composite rose 0.8%.
        </li>
      </ul>
      <p>
        All figures are in US dollars.
      </p>

      <h2>The quarter against a year earlier</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="The quarter against a year earlier"
        columns={[
          { key: 'c0', label: 'Measure', width: '40%' },
          { key: 'c1', label: 'Jul–Sep 2026', numeric: true, width: '20%' },
          { key: 'c2', label: 'A year earlier', numeric: true, width: '20%' },
          { key: 'c3', label: 'Change', numeric: true, width: '20%' },
        ]}
        rows={[
          { cells: { c0: 'Revenue', c1: '$2,313M', c2: '$1,181M', c3: '+96%' } },
          { cells: { c0: 'Income from operations', c1: '$1,085M', c2: '$393M', c3: '+176%' } },
          { cells: { c0: 'Net income', c1: '$1,128M', c2: '$476M', c3: '+137%' } },
        ]}
      />
      <p>
        On its own accounting, that is an operating margin of 47% and a net margin of 49%.
        Palantir’s own adjusted measure, which mainly leaves out the cost of the shares it pays
        its staff in, put operating income at $1,427 million, a 62% margin.
      </p>
      <p>
        Net income was $144 million in the same quarter of 2024, so in two years it has grown
        nearly eightfold.
      </p>

      <h2>Where the revenue came from</h2>
      <DataTable
        minWidth="596px"
        caption="Where the revenue came from"
        columns={[
          { key: 'c0', label: 'Measure', width: '20.9%' },
          { key: 'c1', label: 'Jul–Sep 2026', numeric: true, width: '20.1%' },
          { key: 'c2', label: 'On a year earlier', numeric: true, width: '26.8%' },
          { key: 'c3', label: 'On the quarter before', numeric: true, width: '32.2%' },
        ]}
        rows={[
          { cells: { c0: 'US commercial', c1: '$984M', c2: '+148%', c3: '+29%' } },
          { cells: { c0: 'US government', c1: '$953M', c2: '+96%', c3: '+18%' } },
          { cells: { c0: 'All US revenue', c1: '$1,937M', c2: '+119%', c3: '+23%' } },
          { cells: { c0: 'All revenue', c1: '$2,313M', c2: '+96%', c3: '+20%' } },
        ]}
      />
      <p>
        So 84% of Palantir’s revenue came from the United States. Chief executive Alex Karp
        said: “Our U.S. commercial revenue has surpassed our U.S. government revenue for the
        first time in our company’s history.”
      </p>

      <h2>Its customers</h2>
      <p>
        Palantir closed 212 deals worth at least $1 million in the quarter, including 107 worth
        at least $5 million and 64 worth at least $10 million. On the results call, its chief
        financial officer, Dave Glazer, said:
      </p>
      <ul>
        <li>it had 686 US commercial customers, up 29% on a year earlier;</li>
        <li>
          its 20 largest customers each spent an average of $146 million with it over the past
          12 months, up 76%;
        </li>
        <li>
          its net dollar retention, its measure of how much more existing customers spend than a
          year earlier, was 165%, up 8 points on the quarter before.
        </li>
      </ul>
      <p>
        Its chief revenue officer, Ryan Taylor, gave examples of trials turning into much larger
        contracts within months. One industrial materials company “piloted a nearly $3 million
        engagement in Q2 2026 before converting to a $29 million ACV deal last quarter”. ACV,
        annual contract value, is a contract’s value per year.
      </p>

      <h2>Against what analysts expected</h2>
      <p>
        Before the results, analysts’ average forecast was revenue of $2.18 billion and adjusted
        earnings per share of $0.41, according to XTB. Palantir reported $2,313 million and
        $0.44. In August, Palantir itself had forecast third-quarter revenue of $2,160 million
        to $2,164 million.
      </p>
      <p>
        For the fourth quarter, Palantir forecast revenue of $2,649 million to $2,653 million.
        Analysts had expected about $2.46 billion, according to XTB.
      </p>

      <h2>The new contracts</h2>
      <p>
        Revenue is what Palantir earned in the quarter. Its contract figures say what it signed,
        and they slowed sharply:
      </p>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="The new contracts"
        columns={[
          { key: 'c0', label: 'Measure', width: '40%' },
          { key: 'c1', label: 'Jul–Sep 2026', numeric: true, width: '30%' },
          { key: 'c2', label: 'Apr–Jun 2026', numeric: true, width: '30%' },
        ]}
        rows={[
          { cells: { c0: 'Contract value signed', c1: '$2,918M', c2: '$3,373M' } },
          { cells: { c0: 'Change on a year earlier', c1: '+6%', c2: '+49%' } },
          { cells: { c0: 'Signed with US companies', c1: '$1,463M', c2: '$2,132M' } },
          { cells: { c0: 'Change on a year earlier', c1: '+11%', c2: '+153%' } },
        ]}
      />
      <p>
        Its remaining performance obligations, the revenue it is owed under contracts that
        customers cannot cancel, were $4.9 billion at 30 September, the same as at 30 June. A
        year earlier they were $2.6 billion.
      </p>

      <h2>What Palantir said about its contracts</h2>
      <p>
        On the results call, Glazer gave Palantir’s explanation: “We signed multiple 8-figure
        deals in the quarter that were shorter in duration than usual, as customers rapidly
        adopted initial Sovereign AI capabilities in their enterprise.” He added: “over time,
        we expect both the duration and size of these contracts to increase.”
      </p>
      <p>
        Total contract value counts a contract’s whole life, so a one-year contract adds less to
        it than a three-year contract worth the same each year.
      </p>
      <p>Some of Palantir’s other contract figures grew faster:</p>
      <ul>
        <li>
          Over the past 12 months, the contracts it signed with US companies had a total value of
          $6,114 million, up 62% on the 12 months before.
        </li>
        <li>
          Its remaining deal value, the total still to come from all its contracts, was $13.4
          billion, up 55% on a year earlier but only 2% on the quarter before.
        </li>
        <li>
          Its remaining performance obligations were up 88% on a year earlier. Glazer said the
          measure “does not take into account contracts with an initial term of less than 12
          months and contractual obligations that fall beyond termination for convenience
          clauses, both of which are common in most of our government business”.
        </li>
      </ul>

      <h2>Profit, cash and the full-year forecast</h2>
      <p>
        Palantir generated $1,216 million of adjusted free cash flow in the quarter, 53% of its
        revenue, and ended September with $10.4 billion of cash and US Treasury securities. Its
        “Rule of 40” score, which adds its revenue growth to its adjusted operating margin, was
        158%: growth of 96% plus a margin of 62%.
      </p>
      <p>
        It also raised its forecasts for the year: adjusted operating income of $5,245 million
        to $5,249 million, and adjusted free cash flow of $4.8 billion to $5.0 billion.
      </p>

      <h2>What its chief executive said</h2>
      <p>
        In his letter to shareholders, Karp called the quarter’s results “extraordinary”. He
        wrote that demand for its software “has been absolutely ravenous and remains far from
        sated in the United States”, and that sales that once took “months and years” “can now
        take days and weeks”. He repeated Palantir’s aim “to take the entire market, the whole
        thing”. On the results call, he said: “we really cannot satiate demand.”
      </p>
      <p>These are Palantir’s views of its own business, not ours.</p>

      <h2>How the shares reacted</h2>
      <p>
        Palantir closed at $178.34 on 2 November, already down 3.1% that day before the results
        came out. On 3 November it opened at $168.18 and was as low as $165.25, down 7.3%,
        before closing at $175.40, down 1.6%. The Nasdaq Composite rose 0.8% and the S&P 500
        0.4% the same day.
      </p>
      <p>
        Coverage of the fall pointed to the contract figures. Gotrade reported that the Motley
        Fool tied the drop to “slowing contract growth, with total contract value up 6% and
        remaining performance obligations unchanged at $4.9 billion”.
      </p>
      <p>
        On 4 November the shares fell again, to $171.70. That leaves them 17.9% below their
        record close of $209.05, set on 9 October 2026, and down 3.4% this year.
      </p>

      <h2>How Palantir shares usually react to results</h2>
      <p>
        We measured all 24 quarterly results Palantir released from November 2020, after it
        listed in September 2020, to August 2026, comparing the close before each release with
        the close after it.
      </p>
      <ul>
        <li>
          The middle move, up or down, was <strong>12.4%</strong>.
        </li>
        <li>
          Every one of the 24 moved the shares by 5% or more, and 16 by 10% or more.
        </li>
        <li>
          The largest fall was <strong>21.3%</strong> in May 2022.
        </li>
        <li>
          The largest rise was <strong>30.8%</strong> in February 2024.
        </li>
        <li>
          The last results, in August 2026, sent the shares up <strong>29.5%</strong>.
        </li>
        <li>
          The shares rose after 13 of the 24 and fell after 11.
        </li>
      </ul>
      <p>
        So this was the smallest results-day move in Palantir’s history as a listed company.
      </p>

      <h2>How far Palantir has fallen before</h2>
      <p>
        Palantir’s shares have fallen 20% or more five times since they listed. These are
        measured from a record close to the lowest close before the shares got back to it:
      </p>
      <DataTable
        minWidth="490px"
        caption="How far Palantir has fallen before"
        columns={[
          { key: 'c0', label: 'Record close', width: '26.7%' },
          { key: 'c1', label: 'Lowest point', width: '26.4%' },
          { key: 'c2', label: 'Fall', numeric: true, width: '13.4%' },
          { key: 'c3', label: 'Back at the record', width: '33.5%' },
        ]}
        rows={[
          { cells: { c0: 'November 2020', c1: 'December 2020', c2: '−22.5%', c3: 'January 2021' } },
          { cells: { c0: 'January 2021', c1: 'December 2022', c2: '−84.6%', c3: 'October 2024' } },
          { cells: { c0: 'December 2024', c1: 'January 2025', c2: '−21.1%', c3: 'January 2025' } },
          { cells: { c0: 'February 2025', c1: 'April 2025', c2: '−40.6%', c3: 'May 2025' } },
          { cells: { c0: 'November 2025', c1: 'June 2026', c2: '−48.2%', c3: 'October 2026' } },
        ]}
      />
      <p>
        All five got back to their record. The longest took more than three and a half years
        from the record. That is a record of what happened, not a guide to what will.
      </p>

      <h2>Legal matters</h2>
      <p>
        In 2022, shareholders filed a lawsuit alleging that Palantir had made false and misleading
        statements about its business and prospects. A court dismissed it in April 2025, and the
        shareholders appealed; the appeals court heard arguments on 16 March 2026.
      </p>
      <p>
        As of 30 September 2026, Palantir said it was not aware of any pending legal matters
        expected to have a material adverse impact on its accounts.
      </p>

      <h2>What comes next</h2>
      <ul>
        <li>
          <strong>Contracts.</strong> Whether the value of new contracts picks up again after
          this quarter’s 6%, and whether contracts grow longer again, as Palantir says it
          expects.
        </li>
        <li>
          <strong>The forecast.</strong> Whether fourth-quarter revenue lands in the $2,649
          million to $2,653 million Palantir expects.
        </li>
        <li>
          <strong>US commercial.</strong> Palantir expects more than $3,559 million of US
          commercial revenue in 2026, growth of at least 143%.
        </li>
      </ul>

      <h2>What this cannot tell you</h2>
      <p>
        These are results for one quarter. Forecasts are Palantir’s own, or analysts’ as
        reported, not ours. The share-price history is a record of what happened before, not a
        prediction. This article is general information and does not take into account your
        objectives, financial situation or needs.
      </p>
    </>
  ),
  'arm-q2-fy27-results': () => (
    <>

      <h2>The short version</h2>
      <p>
        Arm, the British company that licenses chip designs to the companies that make the
        chips, reported its results for the three months to 30 September 2026, the second
        quarter of its financial year, after the market closed on 4 November. In short:
      </p>
      <ul>
        <li>
          <strong>Revenue:</strong> $1,443 million, up 27% from $1,135 million a year earlier,
          its best second quarter.
        </li>
        <li>
          <strong>Licences:</strong> licence and other revenue of $773 million, up 50%.
        </li>
        <li>
          <strong>Royalties:</strong> royalty revenue of $670 million, up 8%, held back, Arm
          said, by the impact of memory pricing on the smartphone market.
        </li>
        <li>
          <strong>Profit:</strong> net income of $130 million, down from $238 million. On Arm’s
          own adjusted measure, earnings per share rose 33% to $0.52.
        </li>
        <li>
          <strong>The forecast:</strong> revenue of $1.54 billion, give or take $50 million, for
          the three months to December.
        </li>
        <li>
          <strong>The shares:</strong> down 13.1% on 5 November, to $166.72, on a day the Nasdaq
          Composite fell 5.5%.
        </li>
      </ul>
      <p>
        All figures are in US dollars.
      </p>

      <h2>The quarter against a year earlier</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="The quarter against a year earlier"
        columns={[
          { key: 'c0', label: 'Measure', width: '40%' },
          { key: 'c1', label: 'Jul–Sep 2026', numeric: true, width: '20%' },
          { key: 'c2', label: 'A year earlier', numeric: true, width: '20%' },
          { key: 'c3', label: 'Change', numeric: true, width: '20%' },
        ]}
        rows={[
          { cells: { c0: 'Revenue', c1: '$1,443M', c2: '$1,135M', c3: '+27%' } },
          { cells: { c0: 'Licence and other revenue', c1: '$773M', c2: '$515M', c3: '+50%' } },
          { cells: { c0: 'Royalty revenue', c1: '$670M', c2: '$620M', c3: '+8%' } },
          { cells: { c0: 'Operating income', c1: '$201M', c2: '$163M', c3: '+23%' } },
          { cells: { c0: 'Net income', c1: '$130M', c2: '$238M', c3: '−45%' } },
        ]}
      />
      <p>
        Arm’s adjusted measure, which leaves out the cost of the shares it pays its staff in,
        among other items, put operating income at $638 million, a margin of 44.2%, up from
        41.1%.
      </p>
      <p>
        Net income fell for a reason outside the business itself. A year earlier, Arm had $128
        million of other non-operating income; this quarter that line was a $2 million loss. So
        its income before tax was $208 million, against $302 million.
      </p>

      <h2>The royalties</h2>
      <p>
        Arm earns money in two ways. Companies pay a licence fee to use its designs, and then a
        royalty on every chip they ship that uses them. Licences are the leading indicator;
        royalties are the money that follows once those chips are in production.
      </p>
      <p>
        This quarter the two parted company. Licence revenue grew 50%. Royalty revenue grew 8%,
        which Arm said was driven by data centres but “partially offset by the impact of memory
        pricing on the smartphone market”. Its data-centre royalties, it said, doubled, and
        Arm-based chips’ share of the servers at the biggest cloud companies rose from 15% in
        calendar 2024 to more than 50% in calendar 2025.
      </p>
      <p>
        Arm’s explanation is timing. It called strong licensing “an important leading indicator
        of future royalty growth as these new designs enter production where we expect royalty
        revenue to accelerate”. Its annualised contract value, which smooths out the timing of
        licence deals, rose 12% to $1,790 million. And royalties from cars and robots, which Arm
        calls physical AI, grew 50%.
      </p>

      <h2>Its customers</h2>
      <p>
        For the first time, Arm said, its partners shipped more than 10 billion Arm-based chips
        in a quarter, 1.5 billion more than a year earlier.
      </p>
      <ul>
        <li>
          <strong>Data centres.</strong> Arm named Google’s Axion, Amazon’s Graviton and
          Microsoft’s Cobalt chips and NVIDIA’s platforms, and said it expects Arm’s share of
          servers at the biggest cloud companies to pass 60% by the end of 2026. It wrote that
          “Amazon recently reported that Graviton revenue commitments increased more than 20x
          year over year”.
        </li>
        <li>
          <strong>PCs.</strong> Arm-based PCs, it said, are now about 20% of global shipments.
        </li>
        <li>
          <strong>Phones.</strong> It named OPPO and vivo as adopting its latest phone designs,
          and Xiaomi its newest graphics chip.
        </li>
      </ul>

      <h2>Against what analysts expected</h2>
      <p>
        Before the results, analysts had expected revenue of $1.38 billion and adjusted earnings
        of $0.47 a share, according to the Motley Fool. Arm reported $1,443 million and $0.52.
        For the three months to December, Arm’s forecast of $1.54 billion compared with an
        analysts’ consensus of $1.53 billion, according to Proactive.
      </p>
      <p>
        Coverage of the fall focused on the royalties. The Motley Fool wrote: “Chief among the
        red flags behind today’s sizable sell-off is Arm Holdings’ Q2 royalty revenue.”
      </p>

      <h2>Its new chip business</h2>
      <p>
        Arm has started selling a chip of its own, the Arm AGI CPU, rather than only licensing
        designs. It said it had purchase orders from multiple customers extending through
        calendar 2027, with first commercial deliveries on track for the last quarter of its
        financial year, January to March 2027, and that its confidence in “achieving up to $2
        billion in Arm AGI CPU revenue over FY27–28” had increased.
      </p>

      <h2>Profit, cash and the forecast</h2>
      <p>
        Arm keeps almost all of the money it earns after the cost of what it sells: its gross
        margin was 97.1%. It spent $857 million on research and development, up 24%. Cash from
        its operations fell to $207 million, from $567 million a year earlier, and its free cash
        flow over the past 12 months was $1,096 million. At 30 September it held $3,621 million
        in cash and short-term investments.
      </p>
      <p>
        For the three months to December, Arm forecast revenue of $1.54 billion, give or take
        $50 million, and adjusted earnings of $0.56 a share, give or take $0.04.
      </p>

      <h2>What its chief executive said</h2>
      <p>
        In Arm’s letter to shareholders, chief executive Rene Haas said: “Our IP business
        continues to grow, with 50% licensing growth demonstrating the increasing investment in
        the power efficient Arm compute platform which will drive even higher royalty growth in
        the future.”
      </p>
      <p>
        He added: “Arm is becoming the compute platform of choice as AI transforms every
        market.”
      </p>
      <p>
        These are Arm’s views of its own business, not ours.
      </p>

      <h2>How the shares reacted</h2>
      <p>
        Arm closed at $191.80 on 4 November. It released its results after the market closed,
        and on 5 November the shares were as low as $163.13, before closing at $166.72, down
        13.1%.
      </p>
      <p>
        It was a bad day for the whole market. The Nasdaq Composite fell 5.5% and the S&P 500
        4.4%.
      </p>
      <p>
        That leaves Arm 62.1% below its record close of $439.46, set on 18 June 2026, though
        still up 52.5% this year.
      </p>

      <h2>How Arm shares usually react to results</h2>
      <p>
        We measured all 12 quarterly results Arm released from November 2023, soon after it
        listed in September 2023, to July 2026, comparing the close on the day of each release
        with the close the next day.
      </p>
      <ul>
        <li>
          The middle move, up or down, was <strong>5.9%</strong>.
        </li>
        <li>
          Eight of the 12 moved the shares 5% or more, and four 10% or more.
        </li>
        <li>
          The largest fall was <strong>15.7%</strong> in July 2024.
        </li>
        <li>
          The largest rise was <strong>47.9%</strong> in February 2024.
        </li>
        <li>
          The shares rose after 4 of the 12 and fell after 8.
        </li>
      </ul>
      <p>
        So this was Arm’s third-largest fall after results since it listed.
      </p>

      <h2>How far Arm has fallen before</h2>
      <p>
        Arm’s shares have fallen 20% or more five times since they listed, counting this one.
        These are measured from a record close to the lowest close before the shares got back to
        it:
      </p>
      <DataTable
        minWidth="492px"
        caption="How far Arm has fallen before"
        columns={[
          { key: 'c0', label: 'Record close', width: '27.1%' },
          { key: 'c1', label: 'Lowest point', width: '26.2%' },
          { key: 'c2', label: 'Fall', numeric: true, width: '13.3%' },
          { key: 'c3', label: 'Back at the record', width: '33.4%' },
        ]}
        rows={[
          { cells: { c0: 'September 2023', c1: 'October 2023', c2: '−24.7%', c3: 'November 2023' } },
          { cells: { c0: 'February 2024', c1: 'April 2024', c2: '−41.5%', c3: 'June 2024' } },
          { cells: { c0: 'July 2024', c1: 'April 2025', c2: '−54.0%', c3: 'April 2026' } },
          { cells: { c0: 'June 2026', c1: 'June 2026', c2: '−25.4%', c3: 'June 2026' } },
          { cells: { c0: 'June 2026', c1: 'November 2026', c2: '−62.1%', c3: 'Not yet' } },
        ]}
      />
      <p>
        The four earlier falls all got back to their record, the longest after almost two years.
        That is a record of what happened, not a guide to what will.
      </p>

      <h2>Legal matters</h2>
      <p>
        Arm is in two court cases with the chipmaker Qualcomm. In the first, which Arm brought in
        2022, the court ruled in Qualcomm’s favour in September 2025, and Arm has appealed.
      </p>
      <p>
        In the second, brought by Qualcomm in 2024, a jury found in October 2026 for Arm on four
        claims and for Qualcomm on two, awarding Qualcomm nominal damages. The court has yet to
        decide whether Qualcomm can withhold certain royalties from Arm. Arm said it disagrees
        with Qualcomm’s claims and intends “to vigorously defend against them”.
      </p>

      <h2>What comes next</h2>
      <ul>
        <li>
          <strong>Royalties.</strong> Whether smartphone royalties recover as memory prices
          settle.
        </li>
        <li>
          <strong>The forecast.</strong> Whether revenue for the three months to December lands
          near the $1.54 billion Arm expects.
        </li>
        <li>
          <strong>Its own chips.</strong> Whether the first commercial deliveries of the Arm AGI
          CPU arrive on time.
        </li>
      </ul>

      <h2>What this cannot tell you</h2>
      <p>
        These are results for one quarter. Forecasts are Arm’s own, or analysts’ as reported,
        not ours. The share-price history is a record of what happened before, not a prediction.
        This article is general information and does not take into account your objectives,
        financial situation or needs.
      </p>
    </>
  ),
  'astera-labs-q3-2026-results': () => (
    <>

      <h2>The short version</h2>
      <p>
        Astera Labs, which makes the chips that move data between the processors, memory and
        racks inside artificial intelligence data centres, reported its results for the three
        months to 30 September 2026 after the market closed on 3 November. In short:
      </p>
      <ul>
        <li>
          <strong>Revenue:</strong> $584.9 million, a record, up 154% on a year earlier and up
          49% on the quarter before.
        </li>
        <li>
          <strong>Its biggest product:</strong> its Scorpio fabric switches became its largest
          product family.
        </li>
        <li>
          <strong>Profit:</strong> net income of $182.9 million, and earnings per share of
          $0.99. On Astera’s own adjusted measure, earnings per share were $1.32.
        </li>
        <li>
          <strong>The forecast:</strong> revenue of $730 million to $750 million for the three
          months to December.
        </li>
        <li>
          <strong>The shares:</strong> down 4.4% on 4 November, to $223.27, while the Nasdaq
          Composite rose 1.4%. Then down a further 19.6% on 5 November, to $179.47.
        </li>
      </ul>
      <p>
        All figures are in US dollars.
      </p>

      <h2>The quarter</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="The quarter against a year earlier"
        columns={[
          { key: 'c0', label: 'Measure', width: '40%' },
          { key: 'c1', label: 'Jul–Sep 2026', numeric: true, width: '20%' },
          { key: 'c2', label: 'A year earlier', numeric: true, width: '20%' },
          { key: 'c3', label: 'Change', numeric: true, width: '20%' },
        ]}
        rows={[
          { cells: { c0: 'Revenue', c1: '$584.9M', c2: '$230.6M', c3: '+154%' } },
          { cells: { c0: 'Operating income', c1: '$179.1M', c2: '$55.4M', c3: '+223%' } },
          { cells: { c0: 'Net income', c1: '$182.9M', c2: '$91.1M', c3: '+101%' } },
          { cells: { c0: 'Earnings per share', c1: '$0.99', c2: '$0.50', c3: '+98%' } },
        ]}
      />
      <p>
        Against the three months to June, revenue rose 49%, from $392.4 million. Its gross
        margin was 72.3%, against 76.2% a year earlier, and its operating margin 30.6%, against
        24.0%.
      </p>
      <p>
        On Astera’s own adjusted measure, operating income was $261.6 million, a margin of
        44.7%.
      </p>
      <p>
        Its chief executive, Jitendra Mohan, said growth was “led by Scorpio, which ramped to
        high-volume production and became our largest product family by revenue”.
      </p>

      <h2>Its products and customers</h2>
      <p>
        Astera sells several families of chips, and said on its results call that each one
        widened its list of customers:
      </p>
      <ul>
        <li>
          <strong>Scorpio</strong>, its fabric switches, which connect the processors inside an
          AI system. Its chief executive said “Scorpio represented over $1 billion in annualized
          revenues”. The X-Series shipped to two customers in the quarter, and the P-Series to two
          US cloud companies.
        </li>
        <li>
          <strong>Aries</strong>, which keeps signals clean over longer distances, grew on demand
          for the newest PCIe Gen 6 standard.
        </li>
        <li>
          <strong>Taurus</strong>, for faster network cables, is shipping in volume to its lead
          customer and being tested by several more.
        </li>
        <li>
          <strong>Leo</strong>, its memory controllers, has passed testing at several customers,
          including two of the largest cloud companies, with volume shipments expected from
          mid-2027.
        </li>
      </ul>
      <p>
        Its finance chief, Desmond Lynch, said: “Revenue also diversified across a broader base
        of customers and platforms during the quarter.”
      </p>

      <h2>Against what analysts expected</h2>
      <p>
        Before the results, analysts had expected revenue of $550.8 million and adjusted
        earnings of $1.19 a share, according to Investing.com. Astera reported $584.9 million
        and $1.32.
      </p>
      <p>
        For the three months to December, Astera forecast revenue of $730 million to $750
        million. At the midpoint, that would be 27% more than in the third quarter. It expects a
        gross margin of about 72%, and earnings per share of about $1.13 to $1.17.
      </p>

      <h2>Profit, cash and the forecast</h2>
      <p>
        Astera’s adjusted gross margin was 72.4%, above the 72% it had forecast. Its adjusted
        operating costs were $162 million, up 19% on the quarter before, which it said reflected
        more spending on research. It ended September with $1.38 billion in cash and marketable
        securities, up $125.3 million from June, helped by a record $179.2 million of cash from
        its operations.
      </p>
      <p>
        For the three months to December, besides the revenue range above, it expects an
        adjusted operating margin of about 45% and adjusted earnings of $1.62 to $1.66 a share.
      </p>
      <p>
        On the call, Investing.com reported, “Analysts also pressed on whether Scorpio X could
        plateau before newer protocols such as UALink take over.” Executives said it remains on
        track, while Astera expands into new platforms and customers.
      </p>

      <h2>What its chief executive said</h2>
      <p>
        Jitendra Mohan called it “an important milestone in our journey to be a critical
        rack-scale AI infrastructure solutions provider”. He added: “Our design-in activities
        picked up significantly in Q3 at both new and existing customers.”
      </p>
      <p>
        These are Astera’s views of its own business, not ours.
      </p>

      <h2>How the shares reacted</h2>
      <p>
        Astera’s shares had already fallen before the results: from $290.43 on 29 October to
        $233.62 at the close on 3 November, the day it reported.
      </p>
      <p>
        On 4 November the shares were as low as $208.40, before closing at $223.27, down 4.4%.
        The Nasdaq Composite rose 1.4% that day, and the S&P 500 1.6%.
      </p>
      <p>
        On 5 November they fell another 19.6%, to $179.47, on a day the whole market fell: the
        Nasdaq Composite was down 5.5% and the S&P 500 4.4%. Over the two days, the shares fell
        23.2%, almost a quarter of their value.
      </p>
      <p>
        That leaves the shares 62.8% below their record close of $483.02, set on 30 June 2026,
        though still up 7.9% this year.
      </p>

      <h2>How Astera shares usually react to results</h2>
      <p>
        We measured all 10 quarterly results Astera released from May 2024, after it listed in
        March 2024, to August 2026, comparing the close on the day of each release with the
        close the next day.
      </p>
      <ul>
        <li>
          The middle move, up or down, was <strong>11.4%</strong>.
        </li>
        <li>
          Seven of the 10 moved the shares 5% or more, and six 10% or more.
        </li>
        <li>
          The largest fall was <strong>21.4%</strong> in February 2026.
        </li>
        <li>
          The largest rise was <strong>37.7%</strong> in November 2024.
        </li>
        <li>
          The shares rose after 3 of the 10 and fell after 7.
        </li>
      </ul>
      <p>
        So the 4.4% fall after these results was smaller than usual: seven of the 10 earlier
        results moved the shares more.
      </p>

      <h2>How far Astera has fallen before</h2>
      <p>
        Astera’s shares have fallen 20% or more five times since they listed, counting this one.
        These are measured from a record close to the lowest close before the shares got back to
        it:
      </p>
      <DataTable
        minWidth="493px"
        caption="How far Astera has fallen before"
        columns={[
          { key: 'c0', label: 'Record close', width: '27.2%' },
          { key: 'c1', label: 'Lowest point', width: '26.2%' },
          { key: 'c2', label: 'Fall', numeric: true, width: '13.3%' },
          { key: 'c3', label: 'Back at the record', width: '33.3%' },
        ]}
        rows={[
          { cells: { c0: 'March 2024', c1: 'April 2024', c2: '−24.1%', c3: 'April 2024' } },
          { cells: { c0: 'April 2024', c1: 'August 2024', c2: '−57.6%', c3: 'November 2024' } },
          { cells: { c0: 'December 2024', c1: 'April 2025', c2: '−63.7%', c3: 'August 2025' } },
          { cells: { c0: 'September 2025', c1: 'March 2026', c2: '−60.2%', c3: 'May 2026' } },
          { cells: { c0: 'June 2026', c1: 'November 2026', c2: '−62.8%', c3: 'Not yet' } },
        ]}
      />
      <p>
        The four earlier falls all got back to their record, the longest after about eight
        months. That is a record of what happened, not a guide to what will.
      </p>

      <h2>Customers and legal matters</h2>
      <p>
        Astera relies on a small number of customers. One, which it calls Customer A, accounted
        for 53% of its revenue in the quarter, against 23% a year earlier, and its three largest
        together for 77%. Astera said some of these are manufacturing partners that buy its chips
        on behalf of the companies that use them.
      </p>
      <p>
        It said it is not currently a party to any material legal proceedings.
      </p>

      <h2>What comes next</h2>
      <ul>
        <li>
          <strong>The forecast.</strong> Whether revenue for the three months to December lands
          within the $730 million to $750 million Astera expects.
        </li>
        <li>
          <strong>Scorpio.</strong> Whether its largest product family keeps growing.
        </li>
      </ul>

      <h2>What this cannot tell you</h2>
      <p>
        These are results for one quarter. Forecasts are Astera’s own, or analysts’ as reported,
        not ours. The share-price history is a record of what happened before, not a prediction.
        This article is general information and does not take into account your objectives,
        financial situation or needs.
      </p>
    </>
  ),
  'novo-nordisk-q3-2026-results': () => (
    <>

      <h2>The short version</h2>
      <p>
        Novo Nordisk, the Danish company that makes the diabetes and weight-loss medicines
        Ozempic and Wegovy, reported its results for the three months to 30 September 2026 on 4
        November. In short:
      </p>
      <ul>
        <li>
          <strong>Sales:</strong> DKK 79,195 million, up 4% at constant exchange rates, which
          leave out the effect of currency moves, and up 6% in Danish kroner.
        </li>
        <li>
          <strong>The Wegovy pill:</strong> sales of DKK 5,394 million in the quarter.
        </li>
        <li>
          <strong>Profit:</strong> adjusted operating profit of DKK 31,720 million, up 27% at
          constant exchange rates. Reported operating profit fell 9%, after DKK 8.7 billion of
          impairment charges.
        </li>
        <li>
          <strong>The outlook:</strong> sales and adjusted operating profit for 2026 now
          expected to change by between −2% and +2% at constant exchange rates, up from 0% to
          −6% in August.
        </li>
        <li>
          <strong>The shares:</strong> Novo’s US-listed shares rose 5.0% on 4 November, to
          $42.18.
        </li>
      </ul>

      <h2>The quarter</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="The quarter"
        columns={[
          { key: 'c0', label: 'Measure', width: '40%' },
          { key: 'c1', label: 'Jul–Sep 2026, DKK', numeric: true, width: '20%' },
          { key: 'c2', label: 'Growth in DKK', numeric: true, width: '20%' },
          { key: 'c3', label: 'Growth at constant exchange rates', numeric: true, width: '20%' },
        ]}
        rows={[
          { cells: { c0: 'Net sales', c1: '79,195M', c2: '+6%', c3: '+4%' } },
          { cells: { c0: 'Adjusted operating profit', c1: '31,720M', c2: '+34%', c3: '+27%' } },
          { cells: { c0: 'Operating profit', c1: '23,011M', c2: '−3%', c3: '−9%' } },
        ]}
      />
      <p>
        Novo said adjusted operating profit was helped by “a favourable comparison base
        following DKK 9 billion of company-wide transformation costs recognised in Q3 2025”. The
        reported figure fell because of DKK 8.7 billion of non-cash impairment charges: DKK 4.6
        billion for ziltivekimab, a drug in development, and DKK 4.1 billion for “right-sizing
        of manufacturing network”. The ziltivekimab charge followed two late-stage trials, ZEUS
        and HERMES, which Novo said “did not meet the primary endpoint”.
      </p>

      <h2>Its medicines</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="Its medicines"
        columns={[
          { key: 'c0', label: 'Medicine', width: '50%' },
          { key: 'c1', label: 'Jul–Sep 2026, DKK', numeric: true, width: '50%' },
        ]}
        rows={[
          { cells: { c0: 'Ozempic', c1: '29,706M' } },
          { cells: { c0: 'Wegovy, injectable', c1: '20,407M' } },
          { cells: { c0: 'Wegovy pill', c1: '5,394M' } },
          { cells: { c0: 'Ozempic pill and Rybelsus', c1: '4,938M' } },
        ]}
      />
      <p>
        Novo said the Wegovy pill had been launched in eight markets, and that the Wegovy
        franchise had “more than 50% share in the branded obesity market” in the US.
      </p>

      <h2>Where the sales came from</h2>
      <DataTable
        minWidth="577px"
        caption="Where the sales came from"
        columns={[
          { key: 'c0', label: 'Jul–Sep 2026', width: '32.5%' },
          { key: 'c1', label: 'DKK', numeric: true, width: '12.8%' },
          { key: 'c2', label: 'Growth at constant exchange rates', numeric: true, width: '54.7%' },
        ]}
        rows={[
          { cells: { c0: 'US Operations', c1: '41,880M', c2: '+1%' } },
          { cells: { c0: 'International Operations', c1: '37,315M', c2: '+8%' } },
          { cells: { c0: 'Obesity medicines', c1: '26,146M', c2: '+22%' } },
          { cells: { c0: 'Diabetes medicines', c1: '47,545M', c2: '−5%' } },
        ]}
      />
      <p>
        So the growth came from outside the US and from obesity. Novo said sales grew because it
        sold more of its GLP-1 medicines, “partly offset by lower realised prices”, the prices it
        actually receives after discounts.
      </p>
      <p>
        It also said the Ozempic pill, launched in the US in May, was off to an encouraging start:
        weekly new prescriptions were “currently up around 100% compared with pre-launch levels
        under the Rybelsus” brand.
      </p>

      <h2>Against what analysts expected</h2>
      <p>
        Before the results, analysts had expected sales of DKK 73.6 billion and adjusted
        operating profit of DKK 28.6 billion, according to FactSet figures reported by CNBC.
        Novo reported DKK 79,195 million and DKK 31,720 million.
      </p>

      <h2>The outlook</h2>
      <DataTable
        minWidth="487px"
        caption="The outlook"
        columns={[
          { key: 'c0', label: '2026, at constant exchange rates', width: '62.4%' },
          { key: 'c1', label: 'In August', numeric: true, width: '20%' },
          { key: 'c2', label: 'Now', numeric: true, width: '17.6%' },
        ]}
        rows={[
          { cells: { c0: 'Adjusted sales growth', c1: '0% to −6%', c2: '−2% to +2%' } },
          { cells: { c0: 'Adjusted operating profit growth', c1: '0% to −6%', c2: '−2% to +2%' } },
        ]}
      />
      <p>
        Novo said the higher outlook was “driven by increased expectations for GLP-1 product
        sales”, the class of medicines Ozempic and Wegovy belong to.
      </p>
      <p>
        Chief executive Mike Doustdar said: “We delivered a stronger-than-expected third quarter
        and are raising our full-year outlook for adjusted sales and adjusted operating profit.”
        He added: “We are particularly pleased to see both US Operations and International
        Operations deliver sales growth this quarter.”
      </p>

      <h2>Profit and cash</h2>
      <p>
        Novo’s adjusted gross margin was 82.1%. Its net profit fell 16% to DKK 16,740 million,
        after the impairment charges. In the quarter, its free cash flow was DKK 28,483 million,
        down 13%.
      </p>
      <p>
        Over the first nine months of 2026, Novo generated DKK 121.0 billion of cash from its
        operations and returned DKK 61.9 billion to shareholders: DKK 51.9 billion in dividends
        and DKK 10.0 billion in share buybacks.
      </p>
      <p>
        Mike Doustdar also said: “Our focus is on sustaining this progress through disciplined
        execution and broader access to our medicines.”
      </p>
      <p>
        These are Novo’s views of its own business, not ours.
      </p>

      <h2>How the shares reacted</h2>
      <p>
        Novo’s US-listed shares closed at $40.19 on 3 November. On 4 November, the day of the
        results, they closed at $42.18, up 5.0%. The S&P 500 rose 1.6% the same day.
      </p>
      <p>
        On 5 November, when the Nasdaq Composite fell 5.5% and the S&P 500 4.4%, the shares fell
        back to $40.30.
      </p>
      <p>
        Counting dividends, that leaves them 70.3% below their record close in June 2024.
      </p>

      <h2>How Novo shares usually react to results</h2>
      <p>
        We measured all 34 of Novo’s results from May 2018 to August 2026, comparing the
        US-listed shares’ close on the day of each announcement with the close the day before.
      </p>
      <ul>
        <li>
          The middle move, up or down, was <strong>3.6%</strong>.
        </li>
        <li>
          Nine of the 34 moved the shares 5% or more, and two 10% or more.
        </li>
        <li>
          The largest fall was <strong>14.6%</strong> in February 2026.
        </li>
        <li>
          The largest rise was <strong>6.4%</strong> in November 2022.
        </li>
        <li>
          The shares rose on 18 of the 34 days and fell on 16.
        </li>
      </ul>
      <p>
        So this was a bigger move than usual: only nine of the 34 earlier results moved the
        shares more.
      </p>

      <h2>How far Novo has fallen before</h2>
      <p>
        Novo’s US-listed shares have fallen 40% or more six times since 1981, the start of our
        price history, counting this one. These are measured from a record close to the lowest
        close before the shares got back to it, counting dividends:
      </p>
      <DataTable
        minWidth="487px"
        caption="How far Novo has fallen before"
        columns={[
          { key: 'c0', label: 'Record close', width: '26.9%' },
          { key: 'c1', label: 'Lowest point', width: '25.9%' },
          { key: 'c2', label: 'Fall', numeric: true, width: '13.5%' },
          { key: 'c3', label: 'Back at the record', width: '33.7%' },
        ]}
        rows={[
          { cells: { c0: 'September 1983', c1: 'October 1987', c2: '−71.3%', c3: 'February 1991' } },
          { cells: { c0: 'May 1998', c1: 'March 1999', c2: '−42.9%', c3: 'May 2000' } },
          { cells: { c0: 'August 2001', c1: 'August 2002', c2: '−51.3%', c3: 'February 2004' } },
          { cells: { c0: 'April 2008', c1: 'April 2009', c2: '−41.3%', c3: 'February 2010' } },
          { cells: { c0: 'August 2015', c1: 'November 2016', c2: '−46.1%', c3: 'January 2018' } },
          { cells: { c0: 'June 2024', c1: 'March 2026', c2: '−74.7%', c3: 'Not yet' } },
        ]}
      />
      <p>
        The five earlier falls all got back to their record, the longest after more than seven
        years. That is a record of what happened, not a guide to what will.
      </p>

      <h2>Legal matters</h2>
      <p>
        Novo faces several class actions in the US over an IT security incident it disclosed on 11
        June 2026. On 9 September, at the plaintiffs’ request, the court dismissed them without
        prejudice, which means they can be filed again.
      </p>
      <p>
        Separately, on 27 August 2026 a US appeals court upheld the dismissal of a lawsuit that
        compounding businesses brought against the US Food and Drug Administration over its
        decision that a shortage of semaglutide injections, the medicine in Ozempic and Wegovy,
        had ended. Novo had joined the case to oppose them.
      </p>
      <p>
        Novo said it does not expect either matter to have a material impact on its financial
        position, operating profit or cash flow.
      </p>

      <h2>What comes next</h2>
      <ul>
        <li>
          <strong>The outlook.</strong> Whether sales for 2026 land within the −2% to +2% Novo
          now expects.
        </li>
        <li>
          <strong>The Wegovy pill.</strong> Whether its sales keep growing as it launches in
          more markets.
        </li>
        <li>
          <strong>CagriSema.</strong> Novo is preparing for its US launch in early 2027, subject
          to approval. In the REDEFINE 9 trial it gave weight loss of 21% at week 68, Novo said.
          In another trial, REIMAGINE 5, it said CagriSema gave weight loss of 12.4% against 9.1%
          for tirzepatide 5 mg, a rival medicine, in adults with type 2 diabetes and obesity.
        </li>
      </ul>

      <h2>What this cannot tell you</h2>
      <p>
        These are results for one quarter. Forecasts are Novo’s own, or analysts’ as reported,
        not ours. The share-price history is a record of what happened before, not a prediction.
        This article is general information and does not take into account your objectives,
        financial situation or needs.
      </p>
    </>
  ),
  'xero-h1-fy27-results': () => (
    <>

      <h2>The short version</h2>
      <p>
        Xero, the accounting software company with 5.1 million customers, most of them small
        businesses, reported its results for the six months to 30 September 2026 before the
        market opened on 12 November. All of Xero’s figures are in New Zealand dollars. In
        short:
      </p>
      <ul>
        <li>
          <strong>Revenue:</strong> NZ$1,745 million, up 46%. Without the US payments business
          Melio, which Xero did not own a year earlier, the comparable growth was 27%.
        </li>
        <li>
          <strong>Net profit:</strong> NZ$18.5 million, down 86% from NZ$134.8 million.
        </li>
        <li>
          <strong>Customers:</strong> 5,146,000, up 12%, after adding 226,000 in the half.
        </li>
        <li>
          <strong>The outlook:</strong> revenue for the year to March 2027 now expected to be
          NZ$3,770 million to NZ$3,830 million, up from NZ$3,620 million to NZ$3,730 million.
        </li>
        <li>
          <strong>A buy-back:</strong> Xero will buy back up to A$1 billion of its own shares
          over the next 12 months.
        </li>
        <li>
          <strong>Its finance chief is leaving:</strong> Claire Bramley will step down as chief
          financial officer on 31 January 2027.
        </li>
        <li>
          <strong>The shares:</strong> up 6.1% on results day, to A$75.17.
        </li>
      </ul>

      <h2>Revenue up 46%, profit down 86%: why both are true</h2>
      <p>
        The two headline numbers point in opposite directions, and both are right. The gap is
        Melio, a US bill-payments company Xero agreed to buy in June 2025 for an upfront US$2.5
        billion. This was the first half-year with Melio in it for all six months, and Melio is
        still losing money: Xero says it expects Melio to reach break-even, on its adjusted
        EBITDA measure, in the second half of the year to March 2028.
      </p>
      <p>
        Melio adds revenue, which is why revenue jumped. But it also changed the rest of the
        profit and loss statement. Net profit fell by NZ$116.3 million, and Xero’s own figures
        show where it went:
      </p>
      <DataTable
        minWidth="487px"
        caption="Revenue up 46%, profit down 86%: why both are true"
        columns={[
          { key: 'c0', label: 'Six months to 30 September, NZ$', width: '58.3%' },
          { key: 'c1', label: '2025', width: '13.9%' },
          { key: 'c2', label: '2026', width: '13.9%' },
          { key: 'c3', label: 'Change', width: '13.9%' },
        ]}
        rows={[
          { cells: { c0: 'Operating income', c1: '137.1M', c2: '124.5M', c3: '−12.6M' } },
          { cells: { c0: 'Other income and expenses', c1: '+77.6M', c2: '−14.1M', c3: '−91.7M' } },
          { cells: { c0: 'Net finance income or expense', c1: '+17.0M', c2: '−78.0M', c3: '−95.1M' } },
          { cells: { c0: 'Income tax', c1: '−96.4M', c2: '−13.3M', c3: '+83.0M' } },
          { cells: { c0: 'Net profit', c1: '134.8M', c2: '18.5M', c3: '−116.3M' } },
        ]}
      />
      <p>
        *The table leaves out small losses on asset disposals, NZ$0.6 million and NZ$0.5
        million, so its rows add up to within NZ$0.1 million of the change.*
      </p>
      <p>
        Reading it line by line:
      </p>
      <ul>
        <li>
          <strong>Operating income fell 9%.</strong> That is gross profit less operating costs.
          Payments carry a lower gross margin than software subscriptions, so Xero’s gross
          margin fell from 88.5% to 76.0%.
        </li>
        <li>
          <strong>Last year had a one-off gain.</strong> A year earlier, Xero booked NZ$77.6
          million of foreign-exchange gains, which it says were on US dollar funds it was
          holding to buy Melio. This year, the same line was a NZ$14.1 million cost.
        </li>
        <li>
          <strong>Interest went from income to a cost.</strong> A year ago Xero earned interest
          on the cash it had raised for Melio. That cash has now been spent, and Xero pays
          interest on money it borrowed for the deal. Finance income fell from NZ$73.4 million
          to NZ$20.0 million, and finance costs rose from NZ$56.4 million to NZ$98.0 million.
        </li>
        <li>
          <strong>Tax was much lower,</strong> which softened the fall. Xero says that was
          largely because it recognised part of the value of past US tax losses.
        </li>
      </ul>
      <p>
        On Xero’s adjusted measures, which add back one-off and non-cash items, the picture is
        different. Adjusted EBITDA rose 3% to NZ$361.6 million. And on a pro-forma basis, which
        counts Melio in both years so the two halves can be compared, adjusted EBITDA rose 23%
        and free cash flow rose 32% to NZ$238.1 million. On the reported figures, free cash flow
        fell 26%.
      </p>

      <h2>Three ways to measure the growth</h2>
      <p>
        Xero quotes its growth three ways, and they give three different answers for revenue:
      </p>
      <DataTable
        minWidth="508px"
        caption="Three ways to measure the growth"
        columns={[
          { key: 'c0', label: 'Revenue growth, six months to 30 September 2026', width: '85.4%' },
          { key: 'c1', label: 'Measure', numeric: true, width: '14.6%' },
        ]}
        rows={[
          { cells: { c0: 'Reported', c1: '+46%' } },
          { cells: { c0: 'Reported, at constant currency', c1: '+41%' } },
          { cells: { c0: 'Pro-forma (as if Xero had owned Melio a year earlier)', c1: '+27%' } },
        ]}
      />
      <p>
        Constant currency removes the effect of exchange rates, and the New Zealand dollar was
        weaker, which made revenue earned in Australian dollars, pounds and US dollars worth
        more. Pro-forma is the closest to a like-for-like comparison.
      </p>

      <h2>Where the growth came from</h2>
      <DataTable
        minWidth="589px"
        caption="Where the growth came from"
        columns={[
          { key: 'c0', label: 'Six months to 30 September 2026', width: '48.7%' },
          { key: 'c1', label: 'Revenue, NZ$', numeric: true, width: '20.9%' },
          { key: 'c2', label: 'Growth', numeric: true, width: '14.2%' },
          { key: 'c3', label: 'Customers', numeric: true, width: '16.2%' },
        ]}
        rows={[
          { cells: { c0: 'Australia', c1: '670M', c2: '+23%', c3: '2,192,000' } },
          { cells: { c0: 'New Zealand', c1: '125M', c2: '+6%', c3: '656,000' } },
          { cells: { c0: 'United Kingdom', c1: '419M', c2: '+24%', c3: '1,404,000' } },
          { cells: { c0: 'United States (pro-forma)', c1: '365M', c2: '+51%', c3: '455,000' } },
        ]}
      />
      <ul>
        <li>
          <strong>Australia</strong> is still the biggest market: revenue up 23%, or 17% at
          constant currency, and 2,192,000 customers, up 9%. New Zealand, where Xero started,
          added 6,000 customers in the half.
        </li>
        <li>
          <strong>The UK</strong> added 85,000 customers in the half, against 56,000 a year
          earlier. Xero tied that partly to Making Tax Digital, a UK rule that moves more small
          businesses onto digital tax records.
        </li>
        <li>
          <strong>The US</strong> is where Melio sits. On a pro-forma basis, US revenue rose 51%
          and payments revenue 62%.
        </li>
      </ul>
      <p>
        Across the group, average revenue per customer rose 25% to NZ$62.21 a month, helped by
        Melio’s bigger customers, by price rises and by payments. Xero says more price rises
        come through in the second half.
      </p>

      <h2>The A$1 billion buy-back</h2>
      <p>
        Xero will buy back up to A$1 billion of its own shares on the ASX over the next 12
        months, starting on or after 13 November. That is up to 14,320,554 shares, based on the
        average price over the five days to 11 November of A$69.83. At the 12 November close,
        A$1 billion was 7.8% of Xero’s market value of A$12.8 billion.
      </p>
      <p>
        Xero’s board says the program is a good use of capital “as the current share price does
        not reflect Xero’s long-term value and growth potential”. That is Xero’s view of its own
        shares, not ours. Xero says part of the program is meant to offset the new shares it
        expects to issue to staff in the year to March 2028.
      </p>
      <p>
        It is a reversal of direction. In June 2025, to help pay for Melio, Xero sold about 10.5
        million new shares at A$176 each, raising A$1.85 billion. On the day before the buy-back
        was announced, the shares closed at A$70.86.
      </p>

      <h2>The outlook</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="The outlook"
        columns={[
          { key: 'c0', label: 'Year to March 2027, NZ$', width: '40%' },
          { key: 'c1', label: 'Before', numeric: true, width: '30%' },
          { key: 'c2', label: 'Now', numeric: true, width: '30%' },
        ]}
        rows={[
          { cells: { c0: 'Revenue', c1: '3,620M to 3,730M', c2: '3,770M to 3,830M' } },
          { cells: { c0: 'Adjusted EBITDA', c1: '860M to 920M', c2: '880M to 920M' } },
        ]}
      />
      <p>
        Xero says the higher revenue forecast “largely reflects stronger Melio payments
        performance alongside an FX benefit from the weaker NZD”. It now expects revenue of more
        than NZ$4.6 billion in the year to March 2028.
      </p>
      <p>
        Chief executive Sukhinder Singh Cassidy said: “Our H1 FY27 results show we’re continuing
        to do what we said we’d do, delivering strong macro-resilient growth at scale with
        momentum across every region.”
      </p>
      <p>
        On AI, which investors have worried could replace accounting software, she said: “Our
        infrastructure, data, scale and trust advantages position Xero well and help customers
        continue to benefit in the agentic era.”
      </p>
      <p>
        These are Xero’s views of its own business, not ours.
      </p>

      <h2>Its finance chief is leaving</h2>
      <p>
        On the same morning, Xero said chief financial officer Claire Bramley had decided to
        leave to take up a new role with another global organisation. She stays until 31 January
        2027, and Xero will run a global search for her successor.
      </p>

      <h2>How the shares reacted</h2>
      <p>
        Xero’s shares closed at A$70.86 on 11 November. On 12 November, results day, they closed
        at A$75.17, up 6.1%. The ASX 200 fell 0.07% the same day.
      </p>
      <p>
        During the day they were up more than 12%, then gave back about half of that gain by the
        close.
      </p>

      <h2>How Xero shares usually react to results</h2>
      <p>
        We measured all 17 of Xero’s results from May 2018, after its shares moved to trading
        only on the ASX, to May 2026, comparing the close on each results day with the close the
        day before. Xero releases its results before the market opens.
      </p>
      <ul>
        <li>
          The middle move, up or down, was <strong>8.9%</strong>.
        </li>
        <li>
          Twelve of the 17 moved the shares 5% or more, and five 10% or more.
        </li>
        <li>
          The largest fall was <strong>13.0%</strong> in May 2021.
        </li>
        <li>
          The largest rise was <strong>10.8%</strong> in May 2019.
        </li>
        <li>
          The shares rose on 8 of the 17 days and fell on 9. The two results before this one
          both fell by 9.0%.
        </li>
      </ul>
      <p>
        So a 6.1% rise was a smaller move than usual for Xero: 11 of the 17 earlier results
        moved the shares more.
      </p>

      <h2>How far Xero has fallen</h2>
      <p>
        Xero’s record close was A$194.21 on 24 June 2025, the last trading day before it
        announced the Melio deal. From there the shares fell 71.5% to A$55.31 on 1 October 2026,
        their lowest close since.
      </p>
      <p>
        The fall was not steady. Their worst day this year was 4 February, when they fell 15.9%,
        after US software shares had slid on fears that new AI tools, from companies including
        Anthropic, could replace software services. On 14 May, the day of Xero’s full-year
        results, they fell 9.0%.
      </p>
      <p>
        By 12 November they had risen 35.9% from the October low, but they were still 61.3%
        below the record, and down 34.1% since the start of 2026.
      </p>
      <p>
        Xero’s shares have fallen 20% or more seven times in our price history for its ASX
        shares, which starts in November 2012. Xero does not pay a dividend, so these are
        price-only:
      </p>
      <DataTable
        minWidth="491px"
        caption="How far Xero has fallen"
        columns={[
          { key: 'c0', label: 'Record close', width: '26.8%' },
          { key: 'c1', label: 'Lowest point', width: '26.5%' },
          { key: 'c2', label: 'Fall', numeric: true, width: '13.3%' },
          { key: 'c3', label: 'Back at the record', width: '33.4%' },
        ]}
        rows={[
          { cells: { c0: 'March 2014', c1: 'September 2015', c2: '−71.1%', c3: 'June 2018' } },
          { cells: { c0: 'August 2018', c1: 'November 2018', c2: '−29.9%', c3: 'April 2019' } },
          { cells: { c0: 'February 2020', c1: 'March 2020', c2: '−34.0%', c3: 'June 2020' } },
          { cells: { c0: 'December 2020', c1: 'March 2021', c2: '−29.7%', c3: 'October 2021' } },
          { cells: { c0: 'November 2021', c1: 'November 2022', c2: '−58.4%', c3: 'November 2024' } },
          { cells: { c0: 'February 2025', c1: 'April 2025', c2: '−23.7%', c3: 'June 2025' } },
          { cells: { c0: 'June 2025', c1: 'October 2026', c2: '−71.5%', c3: 'Not yet' } },
        ]}
      />
      <p>
        The six earlier falls all got back to their record, the longest after more than four
        years. Until February 2018, Xero’s main listing was in New Zealand, so the first fall is
        measured on its thinner-traded ASX shares. This is a record of what happened, not a
        guide to what will.
      </p>

      <h2>What comes next</h2>
      <ul>
        <li>
          <strong>Melio.</strong> Whether it reaches the break-even Xero expects in the second
          half of the year to March 2028.
        </li>
        <li>
          <strong>The buy-back.</strong> Xero will tell the ASX each day how many shares it
          bought the day before.
        </li>
        <li>
          <strong>The full-year results,</strong> due on 20 May 2027, and whether revenue lands
          within the NZ$3,770 million to NZ$3,830 million Xero now expects.
        </li>
        <li>
          <strong>A new finance chief,</strong> from Xero’s global search.
        </li>
      </ul>

      <h2>What this cannot tell you</h2>
      <p>
        These are results for six months. Forecasts are Xero’s own, not ours, and Xero’s
        adjusted and pro-forma figures are its own measures, which it says have not been
        audited. The share-price history is a record of what happened before, not a prediction.
        This article is general information and does not take into account your objectives,
        financial situation or needs.
      </p>
    </>
  ),
  'life360-q3-2026-results': () => (
    <>

      <h2>The short version</h2>
      <p>
        Life360, the family location-sharing app company, reported its results for the three
        months to 30 September 2026 on 9 November in the US, which was the morning of 10
        November in Sydney, before the ASX opened. All of its figures are in US dollars. In
        short:
      </p>
      <ul>
        <li>
          <strong>Revenue:</strong> US$174.1 million, up 40%, a little faster than the 38% of
          the quarter before.
        </li>
        <li>
          <strong>Monthly active users:</strong> 107.7 million, up 17%, after adding 5.3 million
          in the quarter.
        </li>
        <li>
          <strong>Paying Circles:</strong> 3.4 million, up 26%, after a record 188,000 net
          additions for a third quarter.
        </li>
        <li>
          <strong>Net income:</strong> US$22.5 million, up 130%, including a US$17.5 million
          gain on the value of investments.
        </li>
        <li>
          <strong>The outlook:</strong> revenue for 2026 now expected to be US$665 million to
          US$681 million, from US$650 million to US$685 million; advertising revenue US$98
          million to US$102 million, from US$98 million to US$115 million.
        </li>
        <li>
          <strong>The shares:</strong> down 15.3% on results day on the ASX, to A$18.91, and up
          10.0% the next day.
        </li>
      </ul>

      <h2>What Life360 reported</h2>
      <DataTable
        minWidth="501px"
        caption="What Life360 reported"
        columns={[
          { key: 'c0', label: 'Three months to 30 September, US$', width: '61.1%' },
          { key: 'c1', label: '2025', width: '12.7%' },
          { key: 'c2', label: '2026', width: '12.7%' },
          { key: 'c3', label: 'Change', width: '13.5%' },
        ]}
        rows={[
          { cells: { c0: 'Subscription revenue', c1: '96.3M', c2: '124.2M', c3: '+29%' } },
          { cells: { c0: 'Advertising revenue', c1: '7.3M', c2: '25.4M', c3: '+250%' } },
          { cells: { c0: 'Hardware revenue', c1: '11.3M', c2: '9.0M', c3: '−20%' } },
          { cells: { c0: 'Other revenue', c1: '9.6M', c2: '15.5M', c3: '+61%' } },
          { cells: { c0: 'Total revenue', c1: '124.5M', c2: '174.1M', c3: '+40%' } },
        ]}
      />
      <ul>
        <li>
          <strong>Subscriptions</strong> are still most of the business. A Paying Circle is
          Life360’s name for a group of members with a paid subscription, usually a family.
          Paying Circles grew 26% and the average revenue from each rose 4%, which Life360 puts
          down to more people choosing higher-priced plans and the early effect of price rises
          in the US.
        </li>
        <li>
          <strong>Advertising</strong> more than tripled, mostly because Life360 bought Nativo,
          an advertising technology company, for US$104.0 million in cash and shares. The deal
          was agreed in November 2025 and completed on 2 January 2026, so Nativo was not in last
          year’s figures.
        </li>
        <li>
          <strong>Hardware</strong> fell, mainly because Life360 stopped selling its tracking
          devices through bricks-and-mortar stores.
        </li>
        <li>
          <strong>Users:</strong> Life360 had 55.8 million monthly active users in the US and
          51.9 million outside it, the first time its international users have passed 50
          million.
        </li>
      </ul>

      <h2>Profit and cash</h2>
      <p>
        Net income was US$22.5 million, up from US$9.8 million a year earlier. US$17.5 million
        of it was a net gain on the fair value of investments Life360 holds, which is not cash
        from running the business.
      </p>
      <p>
        On its own adjusted measure, adjusted EBITDA, which leaves out items including
        share-based pay, the investment gain, interest, tax, depreciation and amortisation,
        Life360 earned US$34.6 million, up 41%, a margin of 20%.
      </p>
      <p>
        Cash from operations rose 3% to US$27.2 million, below adjusted EBITDA, which Life360
        says was mainly the timing of receipts and payables. It ended the quarter with US$465.0
        million of cash and short-term investments.
      </p>
      <p>
        Gross margin slipped from 78% to 77%, because advertising earns a thinner margin than
        subscriptions. Operating expenses rose 38%, a little slower than revenue, so they fell
        from 73% of revenue to 72%.
      </p>
      <p>
        Life360 has also been buying back its own shares. Since it announced a US$225 million
        program in May 2026, it has bought back US$44.4 million worth, leaving US$180.6 million.
      </p>

      <h2>Why the shares fell</h2>
      <p>
        Profit beat analysts’ forecasts: adjusted earnings per share of 38 US cents against
        about 24 cents expected, IBTimes reported. But two things in the outlook weighed on the
        shares.
      </p>
      <p>
        <strong>The advertising forecast came down.</strong> Life360 cut the top of its 2026
        advertising forecast:
      </p>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="Why the shares fell"
        columns={[
          { key: 'c0', label: 'Forecast for 2026, US$', width: '40%' },
          { key: 'c1', label: 'Before', numeric: true, width: '30%' },
          { key: 'c2', label: 'Now', numeric: true, width: '30%' },
        ]}
        rows={[
          { cells: { c0: 'Total revenue', c1: '650M to 685M', c2: '665M to 681M' } },
          { cells: { c0: 'Subscription revenue', c1: '475M to 480M', c2: '483M to 488M' } },
          { cells: { c0: 'Advertising revenue', c1: '98M to 115M', c2: '98M to 102M' } },
          { cells: { c0: 'Adjusted EBITDA', c1: '130M to 140M', c2: '132M to 138M' } },
        ]}
      />
      <p>
        Total revenue and subscriptions moved up, and the middle of the adjusted EBITDA range
        stayed at US$135 million. But advertising is the newer business, and the top of its
        range fell from US$115 million to US$102 million. On the results call, as MarketBeat
        reported it, chief executive Lauren Antonoff said Life360 had paused programmatic
        advertising for a period in the quarter while it improved ad quality, and that by the
        time it combined its advertising sales teams it was late to win some advertisers’ 2026
        budgets. She said Life360 expects stronger advertising growth in 2027.
      </p>
      <p>
        <strong>A slower three months to December.</strong> Life360 has raised its prices in the
        US. On the same call, as MarketBeat reported it, finance chief Russell Burke said US
        Paying Circle net additions in the fourth quarter were likely to be about half what they
        otherwise would have been, largely because of a one-time rise in cancellations after the
        price rise, and that Life360 expects growth to return to normal in the first quarter of
        2027. Antonoff also said user growth was heading towards the lower end of Life360’s
        forecast of 17% to 20% for the year.
      </p>
      <p>
        Two brokers turned more cautious: Bank of America and Macquarie each cut their rating on
        the shares to neutral, IBTimes reported. Other analysts said the fall was overdone.
      </p>
      <p>
        These are the company’s and the brokers’ views, not ours.
      </p>

      <h2>How the shares reacted</h2>
      <p>
        Life360’s ASX shares closed at A$22.33 on 9 November. On 10 November, results day, they
        closed at A$18.91, down 15.3%. The ASX 200 rose 1.1% the same day. On 11 November they
        rose 10.0% to A$20.81, and they closed at A$21.26 on 13 November.
      </p>
      <p>
        Life360’s ASX shares are CHESS Depositary Interests, three to each of its Nasdaq-listed
        shares.
      </p>

      <h2>Five results days, five falls</h2>
      <p>
        This was the fifth results day in a row that Life360’s ASX shares fell:
      </p>
      <DataTable
        minWidth="547px"
        caption="Five results days, five falls"
        columns={[
          { key: 'c0', label: 'Results day', width: '27.2%' },
          { key: 'c1', label: 'Close the day before', width: '34.6%' },
          { key: 'c2', label: 'Close on the day', width: '28.6%' },
          { key: 'c3', label: 'Move', numeric: true, width: '9.6%' },
        ]}
        rows={[
          { cells: { c0: '11 November 2025', c1: 'A$48.32', c2: 'A$45.80', c3: '−5.2%' } },
          { cells: { c0: '3 March 2026', c1: 'A$24.72', c2: 'A$20.36', c3: '−17.6%' } },
          { cells: { c0: '12 May 2026', c1: 'A$20.11', c2: 'A$17.92', c3: '−10.9%' } },
          { cells: { c0: '11 August 2026', c1: 'A$29.48', c2: 'A$23.75', c3: '−19.4%' } },
          { cells: { c0: '10 November 2026', c1: 'A$22.33', c2: 'A$18.91', c3: '−15.3%' } },
        ]}
      />
      <p>
        Before that run, the shares had risen on results day 15 times in 19.
      </p>

      <h2>How Life360 shares usually react to results</h2>
      <p>
        We measured all 23 of Life360’s results from August 2019, its first after it listed on
        the ASX in May 2019, to August 2026, comparing the close on each results day with the
        close the day before. Life360 lodges its results with the ASX before the market opens.
        Until February 2022 it reported every six months; since August 2022 it has reported
        every quarter.
      </p>
      <ul>
        <li>
          The middle move, up or down, was <strong>7.8%</strong>.
        </li>
        <li>
          Nineteen of the 23 moved the shares 5% or more, and ten 10% or more.
        </li>
        <li>
          The largest fall was <strong>28.8%</strong> in February 2022.
        </li>
        <li>
          The largest rise was <strong>38.5%</strong> in March 2024.
        </li>
        <li>
          The shares rose on 15 of the 23 days and fell on 8.
        </li>
      </ul>
      <p>
        So a 15.3% fall was a big move even for Life360: six of the 23 earlier results moved the
        shares more. Counting this one, it was its fourth-largest results-day fall.
      </p>

      <h2>How far Life360 has fallen</h2>
      <p>
        Life360’s record close on the ASX was A$55.44 on 3 October 2025. From there the shares
        fell 67.7% to A$17.91 on 13 April 2026, their lowest close since. On 13 November they
        were 18.7% above that low, but still 61.7% below the record, and down 36.6% since the
        start of 2026.
      </p>
      <p>
        Life360’s shares have fallen 15% or more six times since they listed on the ASX in May
        2019. Life360 does not pay a dividend, so these are price-only:
      </p>
      <DataTable
        minWidth="504px"
        caption="How far Life360 has fallen"
        columns={[
          { key: 'c0', label: 'From the close of', width: '34%' },
          { key: 'c1', label: 'Lowest point', width: '25%' },
          { key: 'c2', label: 'Fall', numeric: true, width: '13%' },
          { key: 'c3', label: 'Back at the high', width: '28%' },
        ]}
        rows={[
          { cells: { c0: 'May 2019 (its first day)', c1: 'March 2020', c2: '−69.9%', c3: 'April 2021' } },
          { cells: { c0: 'September 2021', c1: 'October 2021', c2: '−15.4%', c3: 'October 2021' } },
          { cells: { c0: 'November 2021', c1: 'June 2022', c2: '−82.5%', c3: 'April 2024' } },
          { cells: { c0: 'May 2024', c1: 'June 2024', c2: '−17.2%', c3: 'July 2024' } },
          { cells: { c0: 'December 2024', c1: 'April 2025', c2: '−37.0%', c3: 'May 2025' } },
          { cells: { c0: 'October 2025', c1: 'April 2026', c2: '−67.7%', c3: 'Not yet' } },
        ]}
      />
      <p>
        The five earlier falls all got back to where they started, the slowest about 22 months
        after its low. The deepest, 82.5%, took from November 2021 to April 2024 to recover.
        This is a record of what happened, not a guide to what will.
      </p>

      <h2>What comes next</h2>
      <ul>
        <li>
          <strong>US Paying Circles.</strong> Whether net additions return to normal early in
          2027, as Life360 expects.
        </li>
        <li>
          <strong>Advertising.</strong> Whether it lands within the US$98 million to US$102
          million Life360 now expects for 2026, and picks up in 2027.
        </li>
        <li>
          <strong>The full-year results,</strong> Life360’s next, early in 2027.
        </li>
      </ul>

      <h2>What this cannot tell you</h2>
      <p>
        These are results for three months. Forecasts are Life360’s own, not ours, and adjusted
        EBITDA is Life360’s own measure, not an accounting standard. The comments from the
        results call are as MarketBeat reported them. The share-price history is a record of
        what happened before, not a prediction. This article is general information and does not
        take into account your objectives, financial situation or needs.
      </p>
    </>
  ),
  'home-loans-record-fall-bank-shares': () => (
    <>

      <h2>The short version</h2>
      <ul>
        <li>
          <strong>New home loans fell by a record amount.</strong> Australians took out{' '}
          <strong>$81.2 billion</strong> of new home loans in the September quarter,{' '}
          <strong>15.5%</strong> less than in the June quarter. That is the largest quarterly
          fall since the series began in 2002, the ABS says. The previous largest was{' '}
          <strong>13.3%</strong>, in mid-2008.
        </li>
        <li>
          <strong>Investors pulled back the most.</strong> Loans to property investors fell{' '}
          <strong>32.3%</strong> to <strong>$24.7 billion</strong>, almost double the previous
          record fall of <strong>18.4%</strong> (late 2015). Loans to people buying a home to
          live in fell <strong>5.3%</strong>.
        </li>
        <li>
          <strong>Two reasons, in the RBA’s and ABS’s own words.</strong> The RBA has raised its
          cash rate five times this year, from 3.60% to <strong>4.85%</strong>. And the federal
          budget of 12 May limited negative gearing to new homes and changed how capital gains
          are taxed, from 1 July 2027. The RBA says new housing lending “has declined sharply in
          response to tighter monetary policy and recent tax changes”.
        </li>
        <li>
          <strong>House prices are falling, and the banks expect more.</strong> The RBA says
          national prices were <strong>4.7%</strong> below their peak in September, in “one of
          the steepest” downturns of the past 50 years. Three of the big four’s economists now
          expect a total fall of about <strong>11% to 14%</strong> from the peak.
        </li>
        <li>
          <strong>For the banks: fewer new loans and more money set aside.</strong> Home loans
          are more than half of each big bank’s lending in Australia. The banks expect home
          lending to grow more slowly, and all four have increased the money they hold for loans
          that may go bad.
        </li>
        <li>
          <strong>Bank shares have not followed house prices down, at least so far.</strong>{' '}
          Since the house-price peak in March, the big four’s shares are up{' '}
          <strong>4.1%</strong> on average, including dividends. In past housing downturns there
          was no single pattern: what else was happening mattered more.
        </li>
      </ul>

      <h2>Seven terms used in this article</h2>
      <ul>
        <li>
          <strong>New loan commitment:</strong> a home loan a borrower has signed up to in the
          quarter. It counts new borrowing only, not loans people already have, and not
          refinancing an existing loan with another bank.
        </li>
        <li>
          <strong>Owner-occupier:</strong> someone borrowing to buy a home they will live in.
        </li>
        <li>
          <strong>Investor:</strong> someone borrowing to buy a property they will rent out.
        </li>
        <li>
          <strong>First home buyer:</strong> an owner-occupier buying their first home. The ABS
          counts them inside the owner-occupier figures, so the two cannot be added together.
        </li>
        <li>
          <strong>Negative gearing:</strong> when a rental property costs its owner more each
          year (in interest and other costs) than it earns in rent, and the owner deducts that
          loss from their other income, such as wages, to pay less tax.
        </li>
        <li>
          <strong>Capital gains tax (CGT) discount:</strong> until now, an individual who sold
          an investment held for more than a year paid tax on only half of the profit.
        </li>
        <li>
          <strong>Cash rate:</strong> the interest rate the RBA sets. Banks’ home-loan rates
          tend to follow it.
        </li>
      </ul>

      <h2>What the ABS reported on 11 November</h2>
      <p>
        The ABS measures new home loans every quarter. Its figures are seasonally adjusted,
        which removes the normal rise and fall across the year so that one quarter can be
        compared fairly with the one before.
      </p>
      <p>
        <strong>The money lent</strong> in the September quarter:
      </p>
      <DataTable
        minWidth="493px"
        caption="What the ABS reported on 11 November"
        columns={[
          { key: 'c0', label: 'Borrowers', width: '30.4%' },
          { key: 'c1', label: 'Value', numeric: true, width: '13.3%' },
          { key: 'c2', label: 'On June quarter', numeric: true, width: '31.8%' },
          { key: 'c3', label: 'On a year ago', numeric: true, width: '24.5%' },
        ]}
        rows={[
          { cells: { c0: 'All new home loans', c1: '$81.2b', c2: '−15.5%', c3: '−18.1%' } },
          { cells: { c0: 'Owner-occupiers', c1: '$56.5b', c2: '−5.3%', c3: '−4.6%' } },
          { cells: { c0: 'First home buyers', c1: '$16.2b', c2: '−8.0%', c3: '−3.7%' } },
          { cells: { c0: 'Investors', c1: '$24.7b', c2: '−32.3%', c3: '−38.1%' } },
        ]}
      />
      <p>
        <strong>The number of loans</strong> in the same quarter:
      </p>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="What the ABS reported on 11 November"
        columns={[
          { key: 'c0', label: 'Borrowers', width: '40%' },
          { key: 'c1', label: 'New loans', numeric: true, width: '30%' },
          { key: 'c2', label: 'On June quarter', numeric: true, width: '30%' },
        ]}
        rows={[
          { cells: { c0: 'All new home loans', c1: '111,878', c2: '−15.0%' } },
          { cells: { c0: 'Owner-occupiers', c1: '76,578', c2: '−5.3%' } },
          { cells: { c0: 'First home buyers', c1: '26,415', c2: '−8.6%' } },
          { cells: { c0: 'Investors', c1: '35,301', c2: '−30.6%' } },
        ]}
      />
      <p>
        (“$81.2b” means $81.2 billion. First home buyers are counted inside owner-occupiers.)
      </p>
      <p>
        <strong>Reading one row:</strong> in the September quarter, investors took out 35,301
        new home loans worth $24.7 billion. That is 30.6% fewer loans than in the June quarter,
        and 32.3% less money.
      </p>
      <p>
        <strong>What the table shows:</strong>
      </p>
      <ul>
        <li>
          <strong>Almost four-fifths of the fall came from investors.</strong> The value of all
          new home loans fell by <strong>$14.9 billion</strong> in the quarter, and{' '}
          <strong>$11.8 billion</strong> of that was investors. That is <strong>78.9%</strong>{' '}
          of the fall, from a group that took out <strong>38.0%</strong> of the money lent in
          the June quarter.
        </li>
        <li>
          <strong>It is the third quarter in a row of falling investor lending.</strong>{' '}
          Investor lending peaked at <strong>$43.6 billion</strong> in the December quarter of
          2025. It is now <strong>43.3%</strong> below that.
        </li>
        <li>
          <strong>Investors’ share of new lending has shrunk.</strong> In the December quarter
          of 2025 investors took out <strong>40.1%</strong> of the value of new home loans. In
          the September quarter it was <strong>30.4%</strong>.
        </li>
        <li>
          <strong>The investor fall was everywhere.</strong> The ABS says it was “broad-based,
          with strong falls recorded in all states and territories”.
        </li>
      </ul>
      <p>
        In the ABS’s own words: “Our data suggests that investor activity is being influenced by
        factors beyond increasing borrowing costs, including the potential impacts of tax
        changes and expectations of lower house prices.” (Dr Mish Tan, ABS head of finance
        statistics.)
      </p>

      <h2>How big is this, against 24 years of records?</h2>
      <p>
        The ABS’s value series starts in September 2002. Over those 24 years, these are the
        largest quarterly falls:
      </p>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="How big is this, against 24 years of records?"
        columns={[
          { key: 'c0', label: 'Value of new loans', width: '40%' },
          { key: 'c1', label: 'Quarter', width: '30%' },
          { key: 'c2', label: 'Fall', numeric: true, width: '30%' },
        ]}
        rows={[
          { cells: { c0: 'All home loans: largest fall', c1: 'Sep 2026', c2: '−15.5%' } },
          { cells: { c0: 'All home loans: second largest', c1: 'Jun 2008', c2: '−13.3%' } },
          { cells: { c0: 'Investor loans: largest fall', c1: 'Sep 2026', c2: '−32.3%' } },
          { cells: { c0: 'Investor loans: second largest', c1: 'Dec 2015', c2: '−18.4%' } },
        ]}
      />
      <p>
        The second-largest falls each came at a moment of its own. Mid-2008 was the start of the
        global financial crisis. Late 2015 came a year after APRA, the bank regulator, told
        banks in December 2014 that investor lending growing faster than 10% a year would be “an
        important risk indicator” for its supervisors. This quarter’s investor fall is almost
        twice the one in late 2015.
      </p>

      <h2>Why it happened: rates and tax</h2>
      <p>
        <strong>1. Five rate rises this year.</strong> The RBA raised its cash rate on 3
        February, 17 March, 5 May, 29 September and 3 November, from 3.60% to 4.85%, a total of
        1.25 percentage points. Its reason, in its 3 November statement: “Inflation remains
        elevated and recent data indicate that it is broadly based.” Higher rates mean bigger
        repayments, so people can borrow less. CBA’s own results show this: it says borrowing
        capacity was “impacted by higher interest rates and Federal Budget tax reform changes”.
      </p>
      <p>
        <strong>2. The budget’s tax changes.</strong> On 12 May 2026 the government announced
        two changes, which apply from 1 July 2027 (Treasury; the ATO says both are now law):
      </p>
      <ul>
        <li>
          <strong>Negative gearing</strong> on residential property will be limited to new
          builds. Someone who buys an established home to rent out after 7:30pm on 12 May 2026
          can no longer deduct its losses from their wages. Properties already held at that
          moment are exempt.
        </li>
        <li>
          <strong>Capital gains tax:</strong> the 50% discount is replaced with a discount based
          on inflation, and a minimum 30% tax rate on capital gains. It applies only to gains
          made from 1 July 2027.
        </li>
      </ul>
      <p>
        Both changes fall on investors in established homes, and that is where the fall is
        largest. CBA’s economists found that new-build lending held up: it fell{' '}
        <strong>10.4%</strong>, and its share of investor lending rose from{' '}
        <strong>17.3%</strong> in the March quarter to <strong>27.6%</strong> in September.
        CBA’s senior economist Ashwin Clarke called that “consistent with the design of the
        government’s tax policy changes, which favour investors’ purchases of new builds”.
      </p>
      <p>
        <strong>The RBA puts the two together.</strong> Its November Statement on Monetary
        Policy says housing prices “have declined by more than expected and new housing lending
        has declined sharply in response to tighter monetary policy and recent tax changes”.
      </p>

      <h2>House prices: how far they have fallen, and what the banks expect</h2>
      <p>
        <strong>So far.</strong> The RBA says national housing prices were <strong>4.7%</strong>{' '}
        below their recent peak in September, and that the downturn is “one of the steepest over
        the past 50 years”. Its October Financial Stability Review attributes the fall to “the
        somewhat restrictive stance of monetary policy and changes to negative gearing and
        capital gains tax discount policies”. More recent figures from Cotality, a property data
        company, quoted by CommBank’s economists: national values fell another{' '}
        <strong>1.2%</strong> in October, leaving them <strong>6.7%</strong> below their March
        peak.
      </p>
      <p>
        <strong>What the banks’ economists now expect.</strong> Three of the big four publish a
        forecast of the total fall from peak to trough. Here are the latest, from each bank’s
        own website or results:
      </p>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="House prices: how far they have fallen, and what the banks expect"
        columns={[
          { key: 'c0', label: 'Bank', width: '40%' },
          { key: 'c1', label: 'Fall from peak to trough it expects', width: '20%' },
          { key: 'c2', label: 'Published', width: '20%' },
          { key: 'c3', label: 'What it expected before', width: '20%' },
        ]}
        rows={[
          { cells: { c0: 'CBA', c1: 'about 14% (national)', c2: 'November 2026', c3: 'about 9% (September)' } },
          { cells: { c0: 'NAB', c1: 'about 14% (combined capital cities)', c2: 'November 2026', c3: '11%' } },
          { cells: { c0: 'Westpac', c1: '10.9% (March 2026 to 2027)', c2: '2 November 2026 (results)', c3: '7.3% (September)' } },
        ]}
      />
      <p>
        All three now expect a bigger fall than they did two or three months ago. NAB expects “a
        floor in house prices likely in Q2 2027”. CommBank expects prices “to continue falling
        into 2027”. ANZ’s results give a yearly figure instead: in the central case it uses to
        set aside money for bad loans, Australian house prices fall <strong>4.3%</strong> in
        2026 and <strong>3.4%</strong> in 2027.
      </p>
      <p>
        These are forecasts, and forecasts are often wrong. We report them because they are what
        the banks themselves expect, and the banks are the ones holding the loans.
      </p>

      <h2>What it means for the banks</h2>
      <p>
        <strong>First, how much of each bank is home loans.</strong> APRA, the bank regulator,
        publishes every bank’s loans each month. At 30 September 2026:
      </p>
      <DataTable
        minWidth="487px"
        caption="What it means for the banks"
        columns={[
          { key: 'c0', label: 'Bank', width: '18.5%' },
          { key: 'c1', label: 'Home loans', numeric: true, width: '23.7%' },
          { key: 'c2', label: 'Share of its loans', numeric: true, width: '35%' },
          { key: 'c3', label: 'To investors', numeric: true, width: '22.8%' },
        ]}
        rows={[
          { cells: { c0: 'CBA', c1: '$643b', c2: '67.5%', c3: '34.7%' } },
          { cells: { c0: 'Westpac', c1: '$505b', c2: '64.3%', c3: '33.8%' } },
          { cells: { c0: 'ANZ', c1: '$334b', c2: '62.3%', c3: '34.2%' } },
          { cells: { c0: 'NAB', c1: '$351b', c2: '50.6%', c3: '32.8%' } },
          { cells: { c0: 'All lenders', c1: '$2,510b', c2: '60.4%', c3: '32.6%' } },
        ]}
      />
      <p>
        (“All lenders” means every bank, credit union and building society that reports to APRA.
        “Share of its loans” is home loans as a share of all the bank’s loans to Australian
        residents. “To investors” is the share of its home loans that are to investors.)
      </p>
      <p>
        <strong>Reading one row:</strong> CBA has $643 billion of home loans in Australia. That
        is 67.5% of all its Australian loans, and 34.7% of those home loans are to investors.
      </p>
      <p>
        Together the big four hold <strong>73.0%</strong> of all the home loans held by banks,
        credit unions and building societies that report to APRA. NAB is the least reliant on
        home loans of the four, because more of its lending is to businesses.
      </p>
      <p>
        <strong>Second, what the slowdown means for them, in their own words.</strong> A bank’s
        profit depends on how much it lends, the margin it earns on each loan, and how many
        loans go bad. The housing slowdown touches all three.
      </p>
      <ol>
        <li>
          <strong>Fewer new loans.</strong> Three of the four give a figure, and all three
          expect home lending across the banking system to grow more slowly: - NAB expects
          system growth of “~2.6% in FY27”, down from about 7% in FY26. - Westpac’s economists
          expect housing credit growth of 3.8% in FY27, and 3.0% for investors. - CBA’s
          economists expect it to slow to 2.0% by the end of 2027. - CBA said its home loan
          applications in the September quarter “remained lower by 16%” than a year earlier.
        </li>
        <li>
          <strong>More money set aside for loans that may go bad.</strong> Banks hold money
          aside, called provisions, in case some borrowers cannot repay. Each bank added to them
          this year: - Westpac’s impairment charge rose <strong>104%</strong> to <strong>$864
          million</strong> in the year to September. - NAB’s credit impairment charge rose{' '}
          <strong>85.7%</strong> to <strong>$1,547 million</strong>. NAB said it had
          “strengthened provisioning to reflect a more challenging environment of slowing
          growth, declining house prices, higher interest rates and inflationary pressures”. -
          ANZ’s collective provision charge was <strong>$222 million</strong>, $108 million
          higher than last year. - CBA said, in its September-quarter update, that higher
          provisions “primarily” reflected “the impact of lower house prices on the mortgage
          portfolio”. It also said home loan arrears rose 0.07 percentage points in the quarter.
        </li>
        <li>
          <strong>How bad could it get?</strong> Each bank tests itself against a severe
          downturn. ANZ’s downside scenario has Australian house prices falling{' '}
          <strong>27.3%</strong> from peak to trough. NAB’s has them falling{' '}
          <strong>26.6%</strong> in FY27. These are not forecasts: they are the bad cases the
          banks hold provisions against.
        </li>
      </ol>
      <p>
        <strong>Third, what the RBA says about the risk.</strong> In its October Financial
        Stability Review, the RBA said:
      </p>
      <ul>
        <li>
          “Australian banks are well positioned to continue lending, even in a significant
          downturn.”
        </li>
        <li>
          Less than 1% of borrowers owe more than their home is worth. Even if prices fell
          another 20%, “only around 5 per cent of mortgages would fall into negative equity”.
        </li>
        <li>
          Over 90% of home loans already in trouble are “well secured”: selling the home would
          repay the loan in full.
        </li>
        <li>
          Investors “have historically exhibited lower rates of arrears and default than
          owner-occupiers”. But in a falling market they “may be less willing to enter the
          market and more inclined to sell properties to limit losses”, which “can amplify price
          declines”.
        </li>
      </ul>

      <h2>What bank shares did in past housing downturns</h2>
      <p>
        Westpac’s own results pack lists Australia’s three housing downturns since 2008, with
        their dates. We measured each big bank’s share price over the same months, and the ASX
        200 for comparison.
      </p>
      <p>
        The four downturns, with Westpac’s dates: January 2008 to January 2009, July 2017 to May
        2019, January 2022 to January 2023, and March 2026 to now (we measure to the close on 13
        November 2026).
      </p>
      <DataTable
        minWidth="419px"
        caption="What bank shares did in past housing downturns"
        columns={[
          { key: 'c0', label: 'Downturn', width: '25.5%' },
          { key: 'c1', label: 'House prices fell', numeric: true, width: '38.2%' },
          { key: 'c2', label: 'Big four', numeric: true, width: '20.7%' },
          { key: 'c3', label: 'ASX 200', numeric: true, width: '15.6%' },
        ]}
        rows={[
          { cells: { c0: '2008–09', c1: '6.9%', c2: '−40.9%', c3: '−37.3%' } },
          { cells: { c0: '2017–19', c1: '8.6%', c2: '+2.6%', c3: '+11.8%' } },
          { cells: { c0: '2022–23', c1: '7.5%', c2: '+17.3%', c3: '+7.2%' } },
          { cells: { c0: '2026 so far', c1: '10.9%', c2: '+4.1%', c3: '+7.1%' } },
        ]}
      />
      <p>
        (“Big four” is the average of the four banks’ share-price moves. The 2026 house-price
        figure is Westpac’s forecast for the whole downturn.)
      </p>
      <p>
        Each bank on its own:
      </p>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="What bank shares did in past housing downturns"
        columns={[
          { key: 'c0', label: 'Downturn', width: '28%' },
          { key: 'c1', label: 'CBA', numeric: true, width: '18%' },
          { key: 'c2', label: 'Westpac', numeric: true, width: '18%' },
          { key: 'c3', label: 'NAB', numeric: true, width: '18%' },
          { key: 'c4', label: 'ANZ', numeric: true, width: '18%' },
        ]}
        rows={[
          { cells: { c0: '2008–09', c1: '−42.2%', c2: '−35.0%', c3: '−41.1%', c4: '−45.4%' } },
          { cells: { c0: '2017–19', c1: '+5.1%', c2: '−1.8%', c3: '+1.7%', c4: '+5.6%' } },
          { cells: { c0: '2022–23', c1: '+22.0%', c2: '+23.1%', c3: '+23.0%', c4: '+0.9%' } },
          { cells: { c0: '2026 so far', c1: '+3.6%', c2: '−0.2%', c3: '−2.1%', c4: '+15.0%' } },
        ]}
      />
      <p>
        <strong>How to read it:</strong> from the end of January 2008 to the end of January
        2009, house prices fell 6.9% (Westpac’s figure). Over the same months, the big four’s
        shares fell 40.9% on average, and the ASX 200 fell 37.3%.
      </p>
      <p>
        The bank figures include the dividends each bank paid during the downturn. The ASX 200
        figure is the index itself, which does not include dividends. So the comparison flatters
        the banks. Even so, the banks did worse than the index in two of the three past
        downturns.
      </p>
      <p>
        <strong>What the table shows:</strong>
      </p>
      <ul>
        <li>
          <strong>There is no single pattern.</strong> Bank shares fell hard in 2008–09, roughly
          stood still in 2017–19, and rose strongly in 2022–23, through downturns of a similar
          size.
        </li>
        <li>
          <strong>What else was happening mattered more than house prices.</strong> 2008–09 was
          the global financial crisis, when shares everywhere fell. In 2017–19 the banks were
          under the Royal Commission into Misconduct in the Banking, Superannuation and
          Financial Services Industry, whose final report was released on 4 February 2019. In
          2022–23 the RBA was raising rates from near zero, which lifted the banks’ margins:
          CBA’s rose from 1.90% to 2.10% in the six months to December 2022 (see our article on
          the RBA’s rate rises).
        </li>
        <li>
          <strong>In 2026, the banks have neither collapsed nor led the market.</strong> Since
          the March peak in prices, the big four are up 4.1% on average including dividends,
          behind the ASX 200’s 7.1% without them. Over the calendar year to 13 November, they
          are up <strong>5.4%</strong>, against <strong>4.2%</strong> for the index.
        </li>
        <li>
          <strong>The banks have moved far apart.</strong> ANZ is up 15.0% since March and NAB
          is down 2.1%. All four lend to the same housing market; what differed was each bank’s
          own news, such as its results and its cost-cutting.
        </li>
      </ul>
      <p>
        On the day the ABS figures came out, 11 November, AAP reported that “the big four banks
        retreated” while the ASX 200 rose 0.27%. CBA released its own quarterly update the same
        day, so its move that day reflects more than the lending figures.
      </p>

      <h2>What to watch next</h2>
      <ul>
        <li>
          <strong>The RBA’s next decision: Tuesday 8 December, 2:30pm.</strong> It said on 3
          November that it “will be attentive to the data”.
        </li>
        <li>
          <strong>House prices for November:</strong> Cotality publishes national figures at the
          start of each month.
        </li>
        <li>
          <strong>Investor lending, month by month:</strong> APRA publishes each bank’s loans
          monthly. Its next release covers October.
        </li>
        <li>
          <strong>The next ABS lending release: 10 February 2027,</strong> for the December
          quarter.
        </li>
        <li>
          <strong>The tax changes start on 1 July 2027.</strong> The ATO says investors who
          bought established homes after 12 May 2026 will not be able to deduct their losses
          from wages from then on.
        </li>
      </ul>

      <h2>What this does not tell you</h2>
      <ul>
        <li>
          <strong>Three past downturns is a small sample,</strong> and each had a different
          cause. They tell us bank shares do not move in step with house prices. They cannot
          tell us what happens this time.
        </li>
        <li>
          <strong>A share price moves for many reasons at once.</strong> We do not claim the
          housing market caused any particular move.
        </li>
        <li>
          <strong>Forecasts are forecasts.</strong> The banks’ expected falls changed within two
          months. They may change again.
        </li>
        <li>
          <strong>The ABS counts new loans, not existing ones.</strong> Fewer new loans does not
          mean people are failing to repay the ones they have.
        </li>
      </ul>
      <p>
        This article is general information only, not financial advice. It does not take into
        account your objectives, financial situation or needs.
      </p>
    </>
  ),
  'coca-cola-q3-2026-results': () => (
    <>

      <h2>The short version</h2>
      <p>
        Coca-Cola, which sells the concentrate for its drinks to bottlers around the world and
        owns some bottlers itself, reported its results for the three months to 2 October 2026
        before the market opened on 27 October. In short:
      </p>
      <ul>
        <li>
          <strong>Revenue:</strong> $13,380 million, up 7% from $12,455 million a year earlier.
        </li>
        <li>
          <strong>Volume:</strong> the number of drinks it sold, measured in unit cases, up 5%,
          the same as the quarter before.
        </li>
        <li>
          <strong>Profit:</strong> earnings per share of $0.93, up 8%. On Coca-Cola’s own
          adjusted measure, which it calls comparable earnings per share, $0.91, up 11%.
        </li>
        <li>
          <strong>North America:</strong> volume flat, which finance chief John Murphy put down
          to the timing of the Fourth of July and a shortage of Topo Chico, the sparkling water
          Coca-Cola owns, CNBC reported.
        </li>
        <li>
          <strong>The forecast:</strong> comparable earnings per share now expected to grow at
          least 11% in 2026, up from 9% to 10%. It started the year at 7% to 8%.
        </li>
        <li>
          <strong>The shares:</strong> down 1.6% on 27 October, to $91.18, while the S&P 500
          rose 0.6%.
        </li>
      </ul>
      <p>
        All figures are in US dollars.
      </p>

      <h2>The quarter against a year earlier</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="The quarter against a year earlier"
        columns={[
          { key: 'c0', label: 'Measure', width: '40%' },
          { key: 'c1', label: 'Jul–Sep 2026', numeric: true, width: '20%' },
          { key: 'c2', label: 'A year earlier', numeric: true, width: '20%' },
          { key: 'c3', label: 'Change', numeric: true, width: '20%' },
        ]}
        rows={[
          { cells: { c0: 'Revenue', c1: '$13,380M', c2: '$12,455M', c3: '+7%' } },
          { cells: { c0: 'Operating income', c1: '$4,465M', c2: '$3,982M', c3: '+12%' } },
          { cells: { c0: 'Net income', c1: '$4,009M', c2: '$3,696M', c3: '+8%' } },
          { cells: { c0: 'Earnings per share', c1: '$0.93', c2: '$0.86', c3: '+8%' } },
          { cells: { c0: 'Comparable earnings per share', c1: '$0.91', c2: '$0.82', c3: '+11%' } },
        ]}
      />
      <p>
        Its operating margin, operating income as a share of revenue, rose from 32.0% to 33.4%.
        Coca-Cola said currency movements added 2 points to the growth in earnings per share.
      </p>
      <p>
        Comparable earnings per share leave out items Coca-Cola treats as one-offs. This
        quarter’s reported figure included a tax benefit worth $0.04 a share and other costs
        worth $0.02, so the comparable figure is the lower one.
      </p>

      <h2>Where the growth came from</h2>
      <p>
        Coca-Cola reports by region. Organic revenue leaves out currency movements and
        businesses bought or sold, so it shows the growth of the business it already had.
      </p>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="Where the growth came from"
        columns={[
          { key: 'c0', label: 'Measure', width: '28%' },
          { key: 'c1', label: 'Revenue', numeric: true, width: '18%' },
          { key: 'c2', label: 'Reported change', numeric: true, width: '18%' },
          { key: 'c3', label: 'Organic change', numeric: true, width: '18%' },
          { key: 'c4', label: 'Volume change', numeric: true, width: '18%' },
        ]}
        rows={[
          { cells: { c0: 'North America', c1: '$5,386M', c2: '+3%', c3: '+3%', c4: '0%' } },
          { cells: { c0: 'Europe, Middle East & Africa', c1: '$3,104M', c2: '+4%', c3: '+7%', c4: '+5%' } },
          { cells: { c0: 'Latin America', c1: '$1,958M', c2: '+25%', c3: '+16%', c4: '+6%' } },
          { cells: { c0: 'Asia Pacific', c1: '$1,563M', c2: '+4%', c3: '+6%', c4: '+6%' } },
          { cells: { c0: 'Bottling investments', c1: '$1,523M', c2: '+13%', c3: '+12%', c4: '+8%' } },
        ]}
      />
      <p>
        Volume growth was led by India, China, Mexico and Brazil, Coca-Cola said. Coca-Cola Zero
        Sugar grew 16% and Diet Coke 6%. Its sports drinks fell 3%.
      </p>
      <p>
        Higher prices added 4 points to revenue, Murphy said on the results call, but a less
        favourable mix, mainly of countries, the timing of investments and the kinds of drinks
        sold, took 3 points off. So price and mix together added just 1%.
      </p>

      <h2>What concentrate sales are, and why they matter</h2>
      <p>
        Coca-Cola sells concentrate to bottlers, which turn it into the drinks people buy. Its
        concentrate sales grew 7%, 2 points faster than the volume of drinks sold, because of
        “the timing of concentrate shipments”, it said. In other words, it shipped more
        concentrate than the drinks sold in the quarter used.
      </p>
      <p>
        That is expected to reverse. Murphy said Coca-Cola now expects “slight destocking” in
        the fourth quarter, when bottlers use up that stock, and the quarter also has six fewer
        days than a year earlier. So it expects concentrate shipments to grow a little more
        slowly than volume over the whole year.
      </p>

      <h2>Against what analysts expected</h2>
      <p>
        Analysts surveyed by LSEG had expected comparable earnings per share of 88 cents and
        revenue of $12.92 billion, CNBC reported. Coca-Cola reported 91 cents and $13.4 billion.
      </p>

      <h2>The forecast, raised for the third time</h2>
      <p>
        Coca-Cola gives its forecast as growth on $3.00, its comparable earnings per share for
        2025. It has raised it with every set of results this year:
      </p>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="The forecast, raised for the third time"
        columns={[
          { key: 'c0', label: 'Forecast given in', width: '40%' },
          { key: 'c1', label: 'Comparable earnings per share growth', width: '30%' },
          { key: 'c2', label: 'Organic revenue growth', width: '30%' },
        ]}
        rows={[
          { cells: { c0: 'February', c1: '7% to 8%', c2: '4% to 5%' } },
          { cells: { c0: 'April', c1: '8% to 9%', c2: '4% to 5%' } },
          { cells: { c0: 'July', c1: '9% to 10%', c2: 'About 5%' } },
          { cells: { c0: 'October', c1: 'At least 11%', c2: 'At least 5%' } },
        ]}
      />
      <p>
        Growth of at least 11% on $3.00 would be comparable earnings per share of at least $3.33
        for 2026. Coca-Cola also raised its free cash flow forecast for the year, the cash it
        generates after spending on equipment, to at least $13.0 billion, from about $12.4
        billion.
      </p>
      <p>
        About 3 points of that 11% is expected to come from currency movements, Coca-Cola said.
        Leaving out currency and the businesses it has bought and sold, it expects growth of at
        least 9%, up from 7% to 8%.
      </p>

      <h2>Next year: selling the African bottler</h2>
      <p>
        Coca-Cola is selling its bottling business in Africa, which it expects to complete in
        the fourth quarter, subject to regulatory approval. Because a bottler’s revenue is large
        compared with its profit, the sale will shrink Coca-Cola’s revenue far more than its
        earnings. For 2027, it expects the sale to take about 8 points off its comparable
        revenue growth and about 2 points off comparable earnings per share.
      </p>
      <p>
        Murphy said Coca-Cola is also “exploring a potential IPO of our bottling operations in
        India”. It will give its forecast for 2027 when it reports fourth-quarter results.
      </p>

      <h2>The tax case worth $6 billion</h2>
      <p>
        Coca-Cola has been fighting the US Internal Revenue Service in court since 2015 over how
        much of the income of its foreign licensees should be taxed in the US. The US Tax Court
        sided mainly with the IRS, and in September 2024 Coca-Cola paid $6.0 billion of tax and
        interest for 2007 to 2009 while it appeals. It would get some or all of that back, with
        interest, if it wins.
      </p>
      <p>
        The appeals court heard the case on 25 June 2026. Coca-Cola says it is “more likely than
        not” to win. If it lost, it would not get the $6.0 billion back, and it estimates the
        further tax and interest for 2010 to 2025 at about $14 billion as of the end of 2025. It
        also estimates that losing would raise its tax rate each year by about 3.8%.
      </p>
      <p>
        On the results call, Murphy said Coca-Cola was “continuing to judiciously manage our
        balance sheet” while it waited for the decision.
      </p>

      <h2>Cash and the dividend</h2>
      <p>
        Coca-Cola generated $11.4 billion of free cash flow in the first nine months of 2026.
        Its net debt was 1.3 times its earnings before interest, tax, depreciation and
        amortisation, Murphy said, below its target of 2 to 2.5 times.
      </p>
      <p>
        It has paid a dividend of $0.53 a share each quarter this year. Its board declared the
        same again in October, payable on 15 December, a rate of $2.12 a year, 2.3% of the share
        price on 28 October.
      </p>

      <h2>How the shares reacted</h2>
      <p>
        Coca-Cola shares set a record close of $95.34 on 22 October, five days before the
        results. They closed at $92.70 on 26 October, and on results day, 27 October, they fell
        1.6% to $91.18. The S&P 500 rose 0.6% the same day.
      </p>
      <p>
        CNBC reported that the shares fell “on its gloomy forecast for the consumer
        environment”. Murphy said Coca-Cola expected consumer behaviour in 2027 “to remain
        largely unchanged, with value being a very important consideration across all markets
        and income groups”, and that the restaurant industry was “under pressure”.
      </p>
      <p>
        On 28 October the shares closed at $91.73, 3.8% below their record and up 31.2% since
        the end of 2025. Counting dividends, they were up 33.8%. If 2026 ended there, it would
        be Coca-Cola’s best year since 1996.
      </p>

      <h2>How Coca-Cola shares usually react to results</h2>
      <p>
        We measured all 43 of Coca-Cola’s results releases before this one, from February 2016
        to July 2026. Coca-Cola reports before the market opens, so we compared the close on the
        day it reported with the close the day before.
      </p>
      <ul>
        <li>
          The middle move, up or down, was <strong>1.7%</strong>.
        </li>
        <li>
          Only 2 of the 43 moved the shares by 5% or more, and none by 10%.
        </li>
        <li>
          The largest fall was <strong>8.4%</strong> in February 2019.
        </li>
        <li>
          The largest rise was <strong>6.1%</strong> in July 2019.
        </li>
        <li>
          The shares rose after 26 of the 43 and fell after 17.
        </li>
        <li>
          The two results before this one sent the shares up <strong>3.9%</strong> in April and{' '}
          <strong>5.0%</strong> in July 2026.
        </li>
      </ul>
      <p>
        So a 1.6% fall is an ordinary move for Coca-Cola: 23 of the 43 earlier results moved the
        shares more.
      </p>

      <h2>How far Coca-Cola has fallen before</h2>
      <p>
        Counting dividends, Coca-Cola has fallen 30% or more four times since 1962, the start of
        our price history. These are measured from a record close to the lowest close before the
        shares got back to it:
      </p>
      <DataTable
        minWidth="487px"
        caption="How far Coca-Cola has fallen before"
        columns={[
          { key: 'c0', label: 'Record close', width: '26.9%' },
          { key: 'c1', label: 'Lowest point', width: '25.9%' },
          { key: 'c2', label: 'Fall', numeric: true, width: '13.5%' },
          { key: 'c3', label: 'Back at the record', width: '33.7%' },
        ]}
        rows={[
          { cells: { c0: 'March 1973', c1: 'October 1974', c2: '−68.2%', c3: 'November 1982' } },
          { cells: { c0: 'August 1987', c1: 'October 1987', c2: '−41.2%', c3: 'March 1989' } },
          { cells: { c0: 'July 1998', c1: 'March 2003', c2: '−55.0%', c3: 'March 2011' } },
          { cells: { c0: 'February 2020', c1: 'March 2020', c2: '−37.0%', c3: 'July 2021' } },
        ]}
      />
      <p>
        All four got back to their record. The longest took more than 12 years from the record,
        and about eight years from the low. That is a record of what happened, not a guide to
        what will.
      </p>

      <h2>What comes next</h2>
      <ul>
        <li>
          <strong>The forecast.</strong> Whether comparable earnings per share grow at least 11%
          in 2026, with six fewer days and some destocking in the fourth quarter.
        </li>
        <li>
          <strong>Africa.</strong> Whether the sale of the African bottler closes in the fourth
          quarter, as Coca-Cola assumes.
        </li>
        <li>
          <strong>The tax case.</strong> The appeals court’s decision, which Coca-Cola is still
          waiting for.
        </li>
        <li>
          <strong>2027.</strong> Coca-Cola’s first forecast for next year, with its
          fourth-quarter results.
        </li>
      </ul>

      <h2>What this cannot tell you</h2>
      <p>
        These are results for one quarter. Forecasts are Coca-Cola’s own, or analysts’ as
        reported, not ours. The share-price history is a record of what happened before, not a
        prediction. This article is general information and does not take into account your
        objectives, financial situation or needs.
      </p>
    </>
  ),
  'mcdonalds-q3-2026-results': () => (
    <>

      <h2>The short version</h2>
      <p>
        McDonald’s, which owns or franchises more than 45,000 restaurants in more than 100
        countries, reported its results for the three months to 30 September 2026 before the
        market opened on 4 November. In short:
      </p>
      <ul>
        <li>
          <strong>Sales at its restaurants:</strong> systemwide sales, at every McDonald’s
          whether it owns it or a franchisee does, of more than $38 billion, up 4%.
        </li>
        <li>
          <strong>Comparable sales:</strong> sales at restaurants open at least 13 months, up
          1.5% worldwide but down 0.2% in the US, where fewer customers came in.
        </li>
        <li>
          <strong>Revenue:</strong> $7,157 million, up just 1%, because McDonald’s is selling
          restaurants to franchisees.
        </li>
        <li>
          <strong>Profit:</strong> earnings per share of $3.51, up 10%, or $3.57 leaving out
          restructuring charges.
        </li>
        <li>
          <strong>The plan:</strong> a test of new low-priced meal bundles in about 1,900 US
          restaurants, with a national launch planned for early 2027.
        </li>
        <li>
          <strong>The dividend:</strong> raised 4% to $1.93 a share each quarter.
        </li>
        <li>
          <strong>The shares:</strong> up 6.5% on 4 November, to $280.22, while the S&P 500 rose
          1.6%.
        </li>
      </ul>
      <p>
        All figures are in US dollars.
      </p>

      <h2>The quarter against a year earlier</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="The quarter against a year earlier"
        columns={[
          { key: 'c0', label: 'Measure', width: '40%' },
          { key: 'c1', label: 'Jul–Sep 2026', numeric: true, width: '20%' },
          { key: 'c2', label: 'A year earlier', numeric: true, width: '20%' },
          { key: 'c3', label: 'Change', numeric: true, width: '20%' },
        ]}
        rows={[
          { cells: { c0: 'Revenue', c1: '$7,157M', c2: '$7,078M', c3: '+1%' } },
          { cells: { c0: 'Operating income', c1: '$3,595M', c2: '$3,357M', c3: '+7%' } },
          { cells: { c0: 'Net income', c1: '$2,486M', c2: '$2,278M', c3: '+9%' } },
          { cells: { c0: 'Earnings per share', c1: '$3.51', c2: '$3.18', c3: '+10%' } },
          { cells: { c0: 'Leaving out charges', c1: '$3.57', c2: '$3.22', c3: '+11%' } },
        ]}
      />
      <p>
        The charges were mainly restructuring costs from an internal reorganisation McDonald’s
        calls Accelerating the Organization: $56 million before tax this quarter, or $0.06 a
        share, against $39 million a year earlier.
      </p>

      <h2>Why revenue grew 1% when sales grew 4%</h2>
      <p>
        About 95% of McDonald’s restaurants are run by franchisees, who pay it rent and
        royalties. When McDonald’s runs a restaurant itself, it counts everything the restaurant
        sells as revenue. When it sells that restaurant to a franchisee, it counts only the rent
        and royalties. So selling restaurants shrinks revenue even when the restaurants sell
        more.
      </p>
      <p>
        That is what happened this quarter:
      </p>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="Why revenue grew 1% when sales grew 4%"
        columns={[
          { key: 'c0', label: 'Measure', width: '40%' },
          { key: 'c1', label: 'Jul–Sep 2026', numeric: true, width: '20%' },
          { key: 'c2', label: 'A year earlier', numeric: true, width: '20%' },
          { key: 'c3', label: 'Change', numeric: true, width: '20%' },
        ]}
        rows={[
          { cells: { c0: 'From franchised restaurants', c1: '$4,487M', c2: '$4,363M', c3: '+3%' } },
          { cells: { c0: 'Sales at its own restaurants', c1: '$2,480M', c2: '$2,563M', c3: '−3%' } },
          { cells: { c0: 'Other revenue', c1: '$189M', c2: '$151M', c3: '+26%' } },
        ]}
      />
      <p>
        Chief financial officer Ian Borden said McDonald’s had sold about 175 restaurants to
        franchisees in the US and its larger international markets so far this year, and that it
        aims to have 98% of its restaurants franchised by the end of 2028.
      </p>
      <p>
        Selling restaurants also brings in gains, which McDonald’s counts in operating income.
        Its gains on selling restaurants rose from $35 million to $97 million, so $62 million of
        the $239 million rise in operating income came from them.
      </p>

      <h2>The US: fewer customers</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="The US: fewer customers"
        columns={[
          { key: 'c0', label: 'Comparable sales', width: '40%' },
          { key: 'c1', label: 'Jul–Sep 2026', numeric: true, width: '20%' },
          { key: 'c2', label: 'Apr–Jun 2026', numeric: true, width: '20%' },
          { key: 'c3', label: 'Jul–Sep 2025', numeric: true, width: '20%' },
        ]}
        rows={[
          { cells: { c0: 'United States', c1: '−0.2%', c2: '+0.8%', c3: '+2.4%' } },
          { cells: { c0: 'Large international markets', c1: '+1.4%', c2: '+1.5%', c3: '+4.3%' } },
          { cells: { c0: 'Other international markets', c1: '+4.2%', c2: '+1.9%', c3: '+4.7%' } },
          { cells: { c0: 'All restaurants', c1: '+1.5%', c2: '+1.3%', c3: '+3.6%' } },
        ]}
      />
      <p>
        In the US, McDonald’s said, fewer customers were largely offset by each spending more.
        It was the first fall in US comparable sales since early 2025, Restaurant Business
        reported. It was also not a surprise: at its Investor Day in September, Borden had said
        he expected the US to be “slightly negative” for the quarter after a slower start,
        Restaurant Business reported.
      </p>
      <p>
        Chairman and chief executive Chris Kempczinski said US sales fell slightly in July and
        August and turned positive in September, after McDonald’s brought back some offers in
        its app and moved its advertising towards its value meals. Borden gave examples of the
        app offers: a $2 breakfast sandwich, and free fries with a $1 purchase. Kempczinski said
        he was encouraged by “our baseline traffic trends in September and October”.
      </p>
      <p>
        The large international markets, led by Australia and Germany, grew 1.4%, held back by
        France. Japan led the other international markets, and China was weaker.
      </p>

      <h2>The value plan</h2>
      <p>
        Kempczinski said low entry prices were “the last piece of the value equation for us that
        we need to figure out”. Late in October McDonald’s began an eight-week test of two kinds
        of bundle, one where customers mix and match and one with a set combination, in about
        1,900 US restaurants. Franchisees running about 4,000 more have started similar bundles
        without waiting for the result, so together more than 40% of US restaurants are offering
        one.
      </p>
      <p>
        McDonald’s will choose between them on what customers prefer, what works in the kitchen
        and what makes money for franchisees, and aims to launch one nationally in early 2027.
      </p>

      <h2>Against what analysts expected</h2>
      <p>
        Analysts surveyed by LSEG had expected earnings per share of $3.38, leaving out charges,
        and revenue of $7.29 billion, CNBC reported. McDonald’s reported $3.57 and $7,157
        million: more profit, less revenue.
      </p>
      <p>
        On sales, analysts surveyed by StreetAccount had expected US comparable sales to fall
        0.5%, CNBC reported, and worldwide comparable sales to rise 1.3%. Both came in better.
      </p>

      <h2>The plan McDonald’s set out in September</h2>
      <p>
        At its Investor Day on 23 September, McDonald’s set out a strategy it calls NEXT,
        including remodelled restaurants, new drinks and chicken, and new targets for 2030. To
        help franchisees pay for the changes, it said it would provide about $8.5 billion of
        support through 2036, about $5 billion of it by 2030, as rent relief and capital.
      </p>
      <p>
        Its main 2030 targets:
      </p>
      <ul>
        <li>
          an operating margin in the “low-to-mid 50% range”, against 47.6% so far in 2026;
        </li>
        <li>
          1.5 percentage points more of the chicken and drinks markets;
        </li>
        <li>
          about 250 basis points of gains in the efficiency of its restaurants, which it says is
          about $100,000 of cash a year for the average US restaurant.
        </li>
      </ul>
      <p>
        The shares fell 4.8% that day.
      </p>

      <h2>The forecast for 2026</h2>
      <p>
        McDonald’s does not give a forecast for its earnings per share. For 2026 it expects:
      </p>
      <ul>
        <li>
          new restaurants to add about 2.5% to systemwide sales growth, leaving out currency
          movements;
        </li>
        <li>
          an operating margin in the “mid-to-high 40% range”;
        </li>
        <li>
          capital spending of about $3.7 billion;
        </li>
        <li>
          about 2,500 new restaurants worldwide, Borden said, a little below its target of
          2,600, and about 2,100 more restaurants in total once closures are counted.
        </li>
      </ul>

      <h2>The dividend</h2>
      <p>
        McDonald’s raised its quarterly dividend 4% to $1.93 a share. That is $7.72 a year, 2.8%
        of the share price on 5 November. It also spent $1,770 million buying back its own
        shares in the first nine months of 2026.
      </p>

      <h2>How the shares reacted</h2>
      <p>
        McDonald’s closed at $263.04 on 3 November. On 4 November it was as low as $267.80 and
        as high as $281.14, and closed at $280.22, up 6.5%. The S&P 500 rose 1.6% the same day.
      </p>
      <p>
        CNBC reported the shares rose “as earnings beat” and US restaurants showed improvement.
        It also reported that when an analyst asked, Borden “clarified that he did not say that
        U.S. same-store sales would be better in the fourth quarter”.
      </p>
      <p>
        On 5 November the S&P 500 fell 4.4% and McDonald’s only 0.8%, to $278.04. That leaves
        the shares 18.5% below their record close of $341.06, set on 27 February 2026, and down
        9.0% this year. From the record to their lowest close since, $230.88 on 7 October, they
        fell 32.3%; they have since risen 20.4% from that low.
      </p>

      <h2>How McDonald’s shares usually react to results</h2>
      <p>
        We measured all 43 of McDonald’s quarterly results before this one, from January 2016 to
        August 2026, leaving out two 2020 sales updates that were not full results. McDonald’s
        usually reports before the market opens, so we compared the close on the day it reported
        with the close the day before. It reported after the close once, in February 2026, and
        for that one we used the next day.
      </p>
      <ul>
        <li>
          The middle move, up or down, was <strong>1.9%</strong>.
        </li>
        <li>
          4 of the 43 moved the shares by 5% or more, and none by 10%.
        </li>
        <li>
          The largest fall was <strong>5.0%</strong> in October 2019.
        </li>
        <li>
          The largest rise was <strong>6.3%</strong> in October 2018.
        </li>
        <li>
          The shares rose after 23 of the 43 and fell after 20.
        </li>
      </ul>
      <p>
        So this 6.5% rise was McDonald’s largest results-day move since at least 2016.
      </p>

      <h2>How far McDonald’s has fallen before</h2>
      <p>
        Counting dividends, McDonald’s has fallen 30% or more eight times since 1966, the start
        of our price history, including this year. These are measured from a record close to the
        lowest close before the shares got back to it:
      </p>
      <DataTable
        minWidth="487px"
        caption="How far McDonald’s has fallen before"
        columns={[
          { key: 'c0', label: 'Record close', width: '26.9%' },
          { key: 'c1', label: 'Lowest point', width: '25.9%' },
          { key: 'c2', label: 'Fall', numeric: true, width: '13.5%' },
          { key: 'c3', label: 'Back at the record', width: '33.7%' },
        ]}
        rows={[
          { cells: { c0: 'July 1966', c1: 'October 1966', c2: '−45.7%', c3: 'January 1967' } },
          { cells: { c0: 'May 1968', c1: 'July 1969', c2: '−77.4%', c3: 'January 1972' } },
          { cells: { c0: 'December 1972', c1: 'October 1974', c2: '−72.3%', c3: 'November 1981' } },
          { cells: { c0: 'August 1987', c1: 'October 1987', c2: '−40.2%', c3: 'May 1989' } },
          { cells: { c0: 'July 1990', c1: 'October 1990', c2: '−33.6%', c3: 'December 1991' } },
          { cells: { c0: 'November 1999', c1: 'March 2003', c2: '−73.6%', c3: 'December 2006' } },
          { cells: { c0: 'September 2019', c1: 'March 2020', c2: '−36.9%', c3: 'September 2020' } },
          { cells: { c0: 'February 2026', c1: 'October 2026', c2: '−31.0%', c3: 'Not yet' } },
        ]}
      />
      <p>
        Counting dividends, this year’s fall is 31.0%, smaller than the 32.3% in the share price
        alone. The seven earlier falls all got back to their record; the longest took more than
        eight years. That is a record of what happened, not a guide to what will.
      </p>

      <h2>What comes next</h2>
      <ul>
        <li>
          <strong>The US.</strong> Whether US comparable sales stay positive after September,
          which McDonald’s has not promised.
        </li>
        <li>
          <strong>Value.</strong> Which bundle wins the test, and how it does when it launches
          nationally in early 2027.
        </li>
        <li>
          <strong>NEXT.</strong> How many franchisees take up the remodels, and what they cost.
        </li>
        <li>
          <strong>Selling restaurants.</strong> More gains and lower revenue as McDonald’s moves
          towards 98% franchised.
        </li>
      </ul>

      <h2>What this cannot tell you</h2>
      <p>
        These are results for one quarter. Targets and expectations are McDonald’s own, or
        analysts’ as reported, not ours. The share-price history is a record of what happened
        before, not a prediction. This article is general information and does not take into
        account your objectives, financial situation or needs.
      </p>
    </>
  ),
  'applied-materials-q4-fy26-results': () => (
    <>

      <h2>The short version</h2>
      <p>
        Applied Materials, which makes the machines used to make computer chips, reported its
        results for the three months to 25 October 2026, the last quarter of its financial year,
        after the market closed on 12 November. In short:
      </p>
      <ul>
        <li>
          <strong>Revenue:</strong> $10,409 million, a record, up 53% from $6,800 million a year
          earlier.
        </li>
        <li>
          <strong>Chip-making machines:</strong> revenue of $7,996 million, up 64%, driven by
          demand for chips for artificial intelligence.
        </li>
        <li>
          <strong>Profit:</strong> earnings per share of $3.40, up 43%. On Applied’s own
          adjusted measure, $4.16, up 92%.
        </li>
        <li>
          <strong>The forecast:</strong> revenue of $10.6 billion to $11.6 billion in the next
          quarter, up 58% at the middle.
        </li>
        <li>
          <strong>Next year:</strong> Applied expects spending on chip-making equipment across
          the industry to rise more than 30% in 2027.
        </li>
        <li>
          <strong>The shares:</strong> down 2.7% on 13 November, to $370.50, after falling 3.6%
          on 12 November before the results.
        </li>
      </ul>
      <p>
        All figures are in US dollars.
      </p>

      <h2>The quarter against a year earlier</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="The quarter against a year earlier"
        columns={[
          { key: 'c0', label: 'Measure', width: '40%' },
          { key: 'c1', label: 'Aug–Oct 2026', numeric: true, width: '20%' },
          { key: 'c2', label: 'A year earlier', numeric: true, width: '20%' },
          { key: 'c3', label: 'Change', numeric: true, width: '20%' },
        ]}
        rows={[
          { cells: { c0: 'Revenue', c1: '$10,409M', c2: '$6,800M', c3: '+53%' } },
          { cells: { c0: 'Gross margin', c1: '50.4%', c2: '48.0%', c3: '+2.4 points' } },
          { cells: { c0: 'Operating margin', c1: '35.1%', c2: '25.2%', c3: '+9.9 points' } },
          { cells: { c0: 'Net income', c1: '$2,718M', c2: '$1,897M', c3: '+43%' } },
          { cells: { c0: 'Earnings per share', c1: '$3.40', c2: '$2.38', c3: '+43%' } },
          { cells: { c0: 'Adjusted earnings per share', c1: '$4.16', c2: '$2.17', c3: '+92%' } },
        ]}
      />
      <p>
        For the full financial year, revenue rose 21% to a record $34,446 million, and earnings
        per share rose 46% to $12.62. Chief executive Gary Dickerson called it Applied’s
        “seventh consecutive year of growth”.
      </p>

      <h2>Why profit rose 43% on one measure and 92% on the other</h2>
      <p>
        The gap is mostly Applied’s investments in other companies, which it values at their
        share prices. This quarter it recorded an unrealised loss of $653 million on them, which
        counts against reported profit. A year earlier it had recorded a gain of $467 million,
        which helped reported profit.
      </p>
      <p>
        Applied’s adjusted measure leaves those out. So reported earnings per share grew from a
        base flattered by a gain, to a figure held down by a loss, while the adjusted figure,
        which leaves out both, rose 92%. Its investments include BE Semiconductor Industries, or
        Besi, a maker of chip-assembly machines listed in Amsterdam. On 26 October Applied
        agreed to raise its stake to about 20%.
      </p>

      <h2>Where the revenue came from</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="Where the revenue came from"
        columns={[
          { key: 'c0', label: 'Measure', width: '40%' },
          { key: 'c1', label: 'Aug–Oct 2026', numeric: true, width: '20%' },
          { key: 'c2', label: 'A year earlier', numeric: true, width: '20%' },
          { key: 'c3', label: 'Change', numeric: true, width: '20%' },
        ]}
        rows={[
          { cells: { c0: 'Chip-making machines', c1: '$7,996M', c2: '$4,879M', c3: '+64%' } },
          { cells: { c0: 'Services and parts', c1: '$1,896M', c2: '$1,506M', c3: '+26%' } },
          { cells: { c0: 'Other, mainly display', c1: '$517M', c2: '$415M', c3: '+25%' } },
        ]}
      />
      <p>
        Of the chip-making machines, 58% went to makers of logic chips, 33% to makers of DRAM
        memory and 9% to makers of flash memory. A year earlier the DRAM share was 28%. Finance
        chief Brice Hill said Applied had record revenue in DRAM and in advanced packaging, the
        technology that joins chips together.
      </p>
      <p>
        By country, Taiwan was the largest customer at 28% of revenue, then China at 25%, down
        from 29% a year earlier, then Korea at 17%. Hill said China would probably be “less than
        25% of the business” in 2027.
      </p>

      <h2>Against what analysts expected</h2>
      <p>
        Analysts had expected adjusted earnings per share of $4.06 and revenue of $10.3 billion,
        Trefis reported. Applied reported $4.16 and $10,409 million. Its own forecast in August
        had been revenue of $9.75 billion to $10.75 billion and adjusted earnings per share of
        $3.82 to $4.22.
      </p>

      <h2>The forecast</h2>
      <p>
        For the quarter to January 2027, Applied expects:
      </p>
      <ul>
        <li>
          revenue of $11.1 billion, give or take $500 million, which Hill said is up 58% at the
          middle;
        </li>
        <li>
          adjusted earnings per share of $4.35, give or take $0.20, which he said is up 83%;
        </li>
        <li>
          revenue from chip-making machines of about $8.7 billion, up 69%, Hill said.
        </li>
      </ul>
      <p>
        Hill described it as a 14-week quarter, a week longer than usual.
      </p>
      <p>
        Dickerson said Applied expects 2027 “to be another record year for the market and for
        Applied”, with spending on chip-making equipment “up more than 30% year-over-year”. He
        said the pace would depend on how quickly the industry can scale “all the way from clean
        room construction to equipment components and raw material supply”.
      </p>

      <h2>Making more machines</h2>
      <p>
        Hill said Applied was “investing to be able to double our systems output from Q4 ’26
        levels by 2028”. He said more than 10 new chip-factory projects had been added to
        Applied’s tracker for the third quarter running, and that Applied was tracking “more
        than 20 fab ramps and line expansions in 2027 alone”. Applied’s largest customers,
        Dickerson said, now give it rolling forecasts eight quarters ahead.
      </p>

      <h2>Cash and buy-backs</h2>
      <p>
        Applied generated a record $3,300 million of cash from operations in the quarter. It
        spent $2,000 million buying back its own shares, which Hill called “the largest
        quarterly share buyback in over 8 years”, and $421 million on dividends.
      </p>

      <h2>How the shares reacted</h2>
      <p>
        Applied closed at $395.08 on 11 November. On 12 November, before the results came out,
        it fell 3.6% to $380.95. On 13 November it opened at $376.01, fell as low as $352.23,
        and closed at $370.50, down 2.7%. The S&P 500 fell 0.4% and the Nasdaq Composite 0.9%
        the same day.
      </p>
      <p>
        GuruFocus, writing on TradingView, said the reaction looked “tied to the wider chip
        selloff” rather than to Applied’s numbers.
      </p>
      <p>
        That leaves the shares 48.8% below their record close of $723.00 on 30 June 2026, though
        still up 44.2% since the end of 2025. On 5 November they closed at $319.25, 55.8% below
        the record.
      </p>

      <h2>How Applied shares usually react to results</h2>
      <p>
        We measured all 43 of Applied’s results releases before this one, from February 2016 to
        August 2026. Applied reports after the market closes, so we compared the close on the
        next day with the close on the day it reported.
      </p>
      <ul>
        <li>
          The middle move, up or down, was <strong>3.9%</strong>.
        </li>
        <li>
          15 of the 43 moved the shares by 5% or more, and 2 by 10% or more.
        </li>
        <li>
          The largest fall was <strong>14.1%</strong> in August 2025.
        </li>
        <li>
          The largest rise was <strong>13.8%</strong> in May 2016.
        </li>
        <li>
          The shares rose after 20 of the 43 and fell after 23.
        </li>
        <li>
          The last results, in August 2026, sent the shares down <strong>5.1%</strong>.
        </li>
      </ul>
      <p>
        So a 2.7% fall is a small move for Applied: 26 of the 43 earlier results moved the
        shares more.
      </p>

      <h2>How far Applied has fallen before</h2>
      <p>
        Counting dividends, Applied’s shares have fallen 55% or more nine times since 1980, the
        start of our price history, including this year. These are measured from a record close
        to the lowest close before the shares got back to it:
      </p>
      <DataTable
        minWidth="491px"
        caption="How far Applied has fallen before"
        columns={[
          { key: 'c0', label: 'Record close', width: '26.8%' },
          { key: 'c1', label: 'Lowest point', width: '26.5%' },
          { key: 'c2', label: 'Fall', numeric: true, width: '13.3%' },
          { key: 'c3', label: 'Back at the record', width: '33.4%' },
        ]}
        rows={[
          { cells: { c0: 'May 1981', c1: 'March 1982', c2: '−64.6%', c3: 'February 1983' } },
          { cells: { c0: 'June 1983', c1: 'October 1986', c2: '−67.0%', c3: 'May 1987' } },
          { cells: { c0: 'October 1987', c1: 'October 1987', c2: '−65.4%', c3: 'June 1988' } },
          { cells: { c0: 'July 1990', c1: 'November 1990', c2: '−58.8%', c3: 'February 1992' } },
          { cells: { c0: 'August 1995', c1: 'July 1996', c2: '−61.9%', c3: 'May 1997' } },
          { cells: { c0: 'August 1997', c1: 'October 1998', c2: '−58.6%', c3: 'January 1999' } },
          { cells: { c0: 'April 2000', c1: 'November 2008', c2: '−85.2%', c3: 'May 2017' } },
          { cells: { c0: 'January 2022', c1: 'October 2022', c2: '−55.1%', c3: 'December 2023' } },
          { cells: { c0: 'June 2026', c1: 'November 2026', c2: '−55.8%', c3: 'Not yet' } },
        ]}
      />
      <p>
        The eight earlier falls all got back to their record. Six of them took less than two
        years from the record; the one that began in 2000 took 17 years. That is a record of
        what happened, not a guide to what will.
      </p>

      <h2>What comes next</h2>
      <ul>
        <li>
          <strong>The forecast.</strong> Whether revenue for the quarter to January lands within
          $10.6 billion to $11.6 billion.
        </li>
        <li>
          <strong>2027.</strong> Whether industry spending on chip-making equipment rises more
          than 30%, as Applied expects.
        </li>
        <li>
          <strong>Supply.</strong> Whether Applied and its suppliers can make machines fast
          enough, and how quickly new chip factories are built.
        </li>
        <li>
          <strong>China.</strong> Whether its share of revenue falls below 25% next year, as
          Hill expects.
        </li>
      </ul>

      <h2>What this cannot tell you</h2>
      <p>
        These are results for one quarter. Forecasts are Applied’s own, or analysts’ as
        reported, not ours. The share-price history is a record of what happened before, not a
        prediction. This article is general information and does not take into account your
        objectives, financial situation or needs.
      </p>
    </>
  ),
  'cisco-q1-fy27-results': () => (
    <>

      <h2>The short version</h2>
      <p>
        Cisco, which makes the networking equipment that connects computers, offices and data
        centres, reported its results for the three months to 24 October 2026, the first quarter
        of its financial year, after the market closed on 12 November. In short:
      </p>
      <ul>
        <li>
          <strong>Revenue:</strong> $18,517 million, a record, up 24% from $14,883 million a
          year earlier.
        </li>
        <li>
          <strong>Networking:</strong> product revenue of $11,132 million, up 43%.
        </li>
        <li>
          <strong>Profit:</strong> earnings per share of $1.14, up 58%. On Cisco’s own adjusted
          measure, $1.40, up 40%.
        </li>
        <li>
          <strong>Orders:</strong> product orders up 21%, slower than the 35% of the quarter
          before.
        </li>
        <li>
          <strong>Margin:</strong> gross margin down from 65.5% to 63.7%, which Cisco put down
          to selling more hardware and higher memory costs.
        </li>
        <li>
          <strong>The forecast:</strong> revenue for the year to July 2027 of $74.8 billion to
          $75.8 billion, up from $72.2 billion to $73.4 billion.
        </li>
        <li>
          <strong>The shares:</strong> down 6.2% on 13 November, to $95.64, while the S&P 500
          fell 0.4%.
        </li>
      </ul>
      <p>
        All figures are in US dollars.
      </p>

      <h2>The quarter against a year earlier</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="The quarter against a year earlier"
        columns={[
          { key: 'c0', label: 'Measure', width: '40%' },
          { key: 'c1', label: 'Aug–Oct 2026', numeric: true, width: '20%' },
          { key: 'c2', label: 'A year earlier', numeric: true, width: '20%' },
          { key: 'c3', label: 'Change', numeric: true, width: '20%' },
        ]}
        rows={[
          { cells: { c0: 'Revenue', c1: '$18,517M', c2: '$14,883M', c3: '+24%' } },
          { cells: { c0: 'Gross margin', c1: '63.7%', c2: '65.5%', c3: '−1.8 points' } },
          { cells: { c0: 'Operating income', c1: '$5,598M', c2: '$3,363M', c3: '+66%' } },
          { cells: { c0: 'Net income', c1: '$4,552M', c2: '$2,860M', c3: '+59%' } },
          { cells: { c0: 'Earnings per share', c1: '$1.14', c2: '$0.72', c3: '+58%' } },
          { cells: { c0: 'Adjusted earnings per share', c1: '$1.40', c2: '$1.00', c3: '+40%' } },
        ]}
      />
      <p>
        Chief executive Chuck Robbins said it was Cisco’s “strongest revenue and non-GAAP
        earnings per share growth rates for Cisco in over 15 years”. Non-GAAP is Cisco’s
        adjusted measure. It mainly leaves out the cost of the shares it pays its staff in,
        $0.23 a share this quarter, and an accounting charge for the companies it has bought,
        $0.10.
      </p>

      <h2>Where the revenue came from</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="Where the revenue came from"
        columns={[
          { key: 'c0', label: 'Measure', width: '40%' },
          { key: 'c1', label: 'Aug–Oct 2026', numeric: true, width: '30%' },
          { key: 'c2', label: 'Change', numeric: true, width: '30%' },
        ]}
        rows={[
          { cells: { c0: 'Networking', c1: '$11,132M', c2: '+43%' } },
          { cells: { c0: 'Security', c1: '$2,120M', c2: '+7%' } },
          { cells: { c0: 'Collaboration', c1: '$1,136M', c2: '+8%' } },
          { cells: { c0: 'Observability', c1: '$279M', c2: '+2%' } },
          { cells: { c0: 'All products', c1: '$14,667M', c2: '+32%' } },
          { cells: { c0: 'Services', c1: '$3,850M', c2: '+1%' } },
        ]}
      />
      <p>
        Almost all the growth came from networking. Revenue from the Americas rose 28%, from
        Europe, the Middle East and Africa 18%, and from Asia Pacific, Japan and China 21%.
      </p>

      <h2>The orders</h2>
      <p>
        Revenue is what Cisco delivered in the quarter. Orders are what customers asked for, so
        they say more about what is coming. Product orders rose 21%, against 35% in the quarter
        to July:
      </p>
      <DataTable
        minWidth="539px"
        caption="The orders"
        columns={[
          { key: 'c0', label: 'Orders, change on a year earlier', width: '55.2%' },
          { key: 'c1', label: 'Aug–Oct 2026', numeric: true, width: '24%' },
          { key: 'c2', label: 'May–Jul 2026', numeric: true, width: '20.8%' },
        ]}
        rows={[
          { cells: { c0: 'All product orders', c1: '+21%', c2: '+35%' } },
          { cells: { c0: 'Leaving out the largest cloud companies', c1: '+14%', c2: '+25%' } },
          { cells: { c0: 'Networking', c1: '+28%', c2: '+40%' } },
        ]}
      />
      <p>
        Asked about a fall in orders for artificial intelligence equipment from the largest
        cloud companies, which Cisco calls hyperscalers, compared with the quarter before,
        Robbins said: “it’s going to be lumpy, and there’s going to be some quarters that are
        going to be big, others that are going to be smaller.”
      </p>

      <h2>Why the margin fell</h2>
      <p>
        Cisco’s gross margin, the share of revenue left after the cost of making what it sells,
        fell from 65.5% to 63.7%. In its quarterly report, Cisco said product gross margin fell
        “primarily driven by a product mix shift toward hardware and higher memory costs”.
        Hardware earns Cisco less per dollar of revenue than software and services, and the
        price of the memory chips that go into its equipment has risen.
      </p>
      <p>
        Cisco expects the mix to keep moving that way. Finance chief Mark Patterson said AI
        equipment for the hyperscalers would be 12% of Cisco’s revenue in the year to July 2027,
        up from 6%. He said he was comfortable with analysts’ expectations of a full-year
        adjusted gross margin “just shy of the 65%”.
      </p>

      <h2>AI equipment for the cloud companies</h2>
      <p>
        In August, Cisco said it had delivered about $4 billion of AI equipment to the
        hyperscalers in the year to July 2026 and expected $7.5 billion in the year to July
        2027. It now expects $9 billion, more than double the year before.
      </p>

      <h2>Against what analysts expected</h2>
      <p>
        Analysts had expected adjusted earnings per share of $1.33 and revenue of $18.12
        billion, Trefis reported. Cisco reported $1.40 and $18,517 million. Its own forecast in
        August had been revenue of $18.0 billion to $18.2 billion and adjusted earnings per
        share of $1.32 to $1.34.
      </p>

      <h2>The forecast</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="The forecast"
        columns={[
          { key: 'c0', label: 'Measure', width: '40%' },
          { key: 'c1', label: 'Forecast in August', numeric: true, width: '30%' },
          { key: 'c2', label: 'Forecast now', numeric: true, width: '30%' },
        ]}
        rows={[
          { cells: { c0: 'Revenue, year to July 2027', c1: '$72.2B to $73.4B', c2: '$74.8B to $75.8B' } },
          { cells: { c0: 'Adjusted earnings per share', c1: '$5.05 to $5.11', c2: '$5.47 to $5.53' } },
        ]}
      />
      <p>
        For the quarter to January 2027, Cisco expects revenue of $18.0 billion to $18.2
        billion, slightly less than the quarter just reported, and adjusted earnings per share
        of $1.34 to $1.36.
      </p>

      <h2>Cash and returns</h2>
      <p>
        Cisco generated $4.4 billion of cash from operations in the quarter, up 36%. It returned
        $3.7 billion to shareholders: $1.7 billion in dividends and $2.0 billion buying back
        about 18 million of its own shares, at an average of $112.38. It declared a quarterly
        dividend of $0.42 a share, a rate of $1.68 a year, 1.8% of the share price on 16
        November.
      </p>

      <h2>How the shares reacted</h2>
      <p>
        Cisco closed at $102.01 on 12 November. On 13 November it opened at $100.47, fell as low
        as $95.26, and closed at $95.64, down 6.2%. The S&P 500 fell 0.4% and the Nasdaq
        Composite 0.9% the same day. Of the 15 other large companies that make communications
        equipment, 14 fell too, Trefis reported, with a median fall of 4.5%.
      </p>
      <p>
        A week before, on 5 November, the shares had fallen 7.6%, the day Morgan Stanley lowered
        its rating on Cisco, 24/7 Wall St. reported, and a day the S&P 500 fell 4.4%. On 16
        November they closed at $94.52.
      </p>
      <p>
        That leaves them 27.3% below their record close of $130.00 on 4 June 2026, though still
        up 22.7% since the end of 2025.
      </p>

      <h2>How Cisco shares usually react to results</h2>
      <p>
        We measured all 43 of Cisco’s results releases before this one, from February 2016 to
        August 2026. Cisco reports after the market closes, so we compared the close on the next
        day with the close on the day it reported.
      </p>
      <ul>
        <li>
          The middle move, up or down, was <strong>4.8%</strong>.
        </li>
        <li>
          19 of the 43 moved the shares by 5% or more, and 4 by 10% or more.
        </li>
        <li>
          The largest fall was <strong>13.7%</strong> in May 2022.
        </li>
        <li>
          The largest rise was <strong>13.4%</strong> in May 2026.
        </li>
        <li>
          The shares rose after 24 of the 43 and fell after 19.
        </li>
        <li>
          The three results before this one moved the shares down <strong>12.3%</strong> in
          February, up <strong>13.4%</strong> in May and down <strong>8.4%</strong> in August
          2026.
        </li>
      </ul>
      <p>
        So a 6.2% fall is bigger than Cisco’s usual move, though 13 of the 43 earlier results
        moved the shares more.
      </p>

      <h2>How far Cisco has fallen before</h2>
      <p>
        Counting dividends, Cisco’s shares have fallen 25% or more ten times since 1990, the
        start of our price history, including this year. These are measured from a record close
        to the lowest close before the shares got back to it:
      </p>
      <DataTable
        minWidth="490px"
        caption="How far Cisco has fallen before"
        columns={[
          { key: 'c0', label: 'Record close', width: '26.7%' },
          { key: 'c1', label: 'Lowest point', width: '26.4%' },
          { key: 'c2', label: 'Fall', numeric: true, width: '13.4%' },
          { key: 'c3', label: 'Back at the record', width: '33.5%' },
        ]}
        rows={[
          { cells: { c0: 'July 1990', c1: 'October 1990', c2: '−32.2%', c3: 'October 1990' } },
          { cells: { c0: 'February 1991', c1: 'April 1991', c2: '−26.1%', c3: 'April 1991' } },
          { cells: { c0: 'August 1993', c1: 'September 1993', c2: '−28.9%', c3: 'December 1993' } },
          { cells: { c0: 'March 1994', c1: 'July 1994', c2: '−51.4%', c3: 'April 1995' } },
          { cells: { c0: 'November 1995', c1: 'January 1996', c2: '−25.6%', c3: 'February 1996' } },
          { cells: { c0: 'January 1997', c1: 'April 1997', c2: '−38.1%', c3: 'July 1997' } },
          { cells: { c0: 'August 1998', c1: 'October 1998', c2: '−36.7%', c3: 'November 1998' } },
          { cells: { c0: 'March 2000', c1: 'October 2002', c2: '−89.3%', c3: 'August 2021' } },
          { cells: { c0: 'December 2021', c1: 'October 2022', c2: '−36.7%', c3: 'November 2024' } },
          { cells: { c0: 'June 2026', c1: 'November 2026', c2: '−27.3%', c3: 'Not yet' } },
        ]}
      />
      <p>
        This year’s fall, to $93.85 on 6 November, is 27.8% in the share price alone and 27.3%
        counting dividends. The nine earlier falls all got back to their record. The fall that
        began in March 2000 took more than 21 years, even counting dividends. That is a record
        of what happened, not a guide to what will.
      </p>

      <h2>What comes next</h2>
      <ul>
        <li>
          <strong>Orders.</strong> Whether orders pick up again, and how the lumpy AI orders
          from the hyperscalers move.
        </li>
        <li>
          <strong>The margin.</strong> Whether the full-year adjusted gross margin lands near
          65%, as Patterson expects, with memory costs high.
        </li>
        <li>
          <strong>The forecast.</strong> Whether revenue for the year lands between $74.8
          billion and $75.8 billion.
        </li>
        <li>
          <strong>AI.</strong> Whether AI revenue from the hyperscalers reaches $9 billion this
          financial year.
        </li>
      </ul>

      <h2>What this cannot tell you</h2>
      <p>
        These are results for one quarter. Forecasts are Cisco’s own, or analysts’ as reported,
        not ours. The share-price history is a record of what happened before, not a prediction.
        This article is general information and does not take into account your objectives,
        financial situation or needs.
      </p>
    </>
  ),
  'nebius-q3-2026-results': () => (
    <>

      <h2>The short version</h2>
      <p>
        Nebius, which rents out computing power for artificial intelligence from its own data
        centres and those of partners, reported its results for the three months to 30 September
        2026 before the market opened on 12 November. In short:
      </p>
      <ul>
        <li>
          <strong>Revenue:</strong> $980.8 million, up 571% from $146.1 million a year earlier,
          and up 68% on the quarter before.
        </li>
        <li>
          <strong>One-off revenue:</strong> about $325 million of it came from a partnership
          that Nebius says will not recur.
        </li>
        <li>
          <strong>Profit:</strong> a net loss of $37.5 million, smaller than the $119.6 million
          lost a year earlier.
        </li>
        <li>
          <strong>The forecast:</strong> revenue for 2026 at the low end of its $3.0 billion to
          $3.4 billion range, because some capacity run by other companies is late.
        </li>
        <li>
          <strong>Spending:</strong> about $27 billion this year, more than the $20 billion to
          $25 billion it had planned, and $40 billion to $45 billion in 2027.
        </li>
        <li>
          <strong>The shares:</strong> down 16.8% on 12 November, to $128.64, and down another
          9.9% the next day.
        </li>
      </ul>
      <p>
        All figures are in US dollars.
      </p>

      <h2>The quarter against a year earlier</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="The quarter against a year earlier"
        columns={[
          { key: 'c0', label: 'Measure', width: '40%' },
          { key: 'c1', label: 'Jul–Sep 2026', numeric: true, width: '20%' },
          { key: 'c2', label: 'A year earlier', numeric: true, width: '20%' },
          { key: 'c3', label: 'Change', numeric: true, width: '20%' },
        ]}
        rows={[
          { cells: { c0: 'Revenue', c1: '$980.8M', c2: '$146.1M', c3: '+571%' } },
          { cells: { c0: 'Adjusted EBITDA', c1: '$465.8M', c2: '−$5.2M', c3: '' } },
          { cells: { c0: 'Income from operations', c1: '$50.4M', c2: '−$130.2M', c3: '' } },
          { cells: { c0: 'Net loss', c1: '−$37.5M', c2: '−$119.6M', c3: '' } },
          { cells: { c0: 'Loss per share', c1: '−$0.13', c2: '−$0.50', c3: '' } },
        ]}
      />
      <p>
        Adjusted EBITDA is Nebius’s own measure of earnings before interest, tax, depreciation
        and amortisation, which also leaves out the cost of the shares it pays its staff in.
        Depreciation, the cost of its equipment spread over its life, was $354.7 million, 36% of
        revenue against 68% a year earlier. Part of that fall is an accounting change: Nebius
        now spreads the cost of its servers and network equipment over five years rather than
        four.
      </p>

      <h2>A third of the revenue will not repeat</h2>
      <p>
        Nebius said it recognised “approximately $325 million of non-recurring revenue as part
        of our asset-light model”, in which partners pay for data centres that run Nebius’s
        technology. Its quarterly review gives the exact figure, $325.1 million, and says such
        revenues “are by their nature non-recurring and the timing and amounts of such revenues
        are hard to predict.”
      </p>
      <p>
        Leaving that out, revenue was about $655.7 million, against $582.3 million in the
        quarter to June.
      </p>

      <h2>What Nebius said about the rest of 2026</h2>
      <p>
        Nebius kept its revenue range of $3.0 billion to $3.4 billion but now expects the low
        end. It said “some third-party capacity we expected to come online this year is now
        scheduled for the first half of 2027”, and that the contracts behind it remain in place.
        One delay is in New Jersey, where it is changing the power supply to fuel cells from
        Bloom Energy.
      </p>
      <p>
        It also moved back its target for annualised run-rate revenue, its revenue in one month
        multiplied by 12. It had aimed for $7 billion to $9 billion by December; it now expects
        more than $7 billion in February. At the end of September the figure was $6.4 billion,
        up from $3.0 billion at the end of June. Nebius said it no longer sees it as “the right
        measure of our business”, and from 2027 it will guide on revenue and pre-tax earnings
        instead.
      </p>
      <p>
        It now expects to spend about $27 billion in 2026, above its range of $20 billion to $25
        billion, as it builds capacity for 2027.
      </p>

      <h2>The first forecast for 2027</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="The first forecast for 2027"
        columns={[
          { key: 'c0', label: 'Measure', width: '50%' },
          { key: 'c1', label: '2027', width: '50%' },
        ]}
        rows={[
          { cells: { c0: 'Revenue', c1: '$12 billion to $13 billion' } },
          { cells: { c0: 'Capital spending', c1: '$40 billion to $45 billion' } },
          { cells: { c0: 'Customer prepayments', c1: '$17 billion to $20 billion' } },
          { cells: { c0: 'Pre-tax profit', c1: 'Breakeven in the fourth quarter' } },
        ]}
      />
      <p>
        Nebius said the revenue range was “approximately four times our 2026 revenue”. It
        expects prepayments and financing backed by contracts with investment-grade customers to
        cover 75% to 85% of its 2027 spending.
      </p>

      <h2>Prepayments and contracts</h2>
      <p>
        Nebius said customers had committed more than $12 billion in contract value since the
        start of the third quarter. Prepayments on deals signed in the quarter covered more than
        100% of the spending on the capacity behind them, up from 50% to 60% on deals signed in
        the quarter before.
      </p>
      <p>
        Its remaining performance obligations, the revenue it is owed under signed contracts,
        were $38.7 billion at the end of September, up 3% from $37.5 billion at the end of June.
      </p>

      <h2>Against what analysts expected</h2>
      <p>
        Analysts had expected a loss of $0.63 a share and revenue of $907.2 million,
        Investing.com reported. Nebius reported a loss of $0.13 and revenue of $980.8 million.
        For 2027 analysts had expected revenue of $11.98 billion, below the middle of Nebius’s
        range.
      </p>

      <h2>Cash</h2>
      <p>
        Nebius spent $7,300.4 million on equipment and other assets in the quarter. It ended
        September with $7,425.6 million of cash, against $3,678.1 million at the end of 2025. In
        October it agreed a $3.5 billion financing facility with Citi.
      </p>

      <h2>How the shares reacted</h2>
      <p>
        Nebius closed at $154.69 on 11 November, up 15.4% that day. On 12 November it opened at
        $119.94, fell as low as $118.81, and closed at $128.64, down 16.8%. The Nasdaq Composite
        fell 0.4% the same day. On 13 November it fell another 9.9%, to $115.88, and on 16
        November it closed at $107.13.
      </p>
      <p>
        InvestorsHub reported that the new guidance “prompted analysts to reduce their share
        price targets”, while uncertainty about AI infrastructure companies added to the
        pressure.
      </p>
      <p>
        That leaves the shares 62.6% below their record close of $286.69, set on 18 June 2026,
        though still up 28.0% since the end of 2025.
      </p>

      <h2>How Nebius shares usually react to results</h2>
      <p>
        Nebius, formerly Yandex N.V., saw its shares resume trading on Nasdaq on 21 October
        2024. We measured all eight of its results releases since then, from October 2024 to
        August 2026. Nebius reports before the market opens, so we compared the close on the day
        it reported with the close the day before.
      </p>
      <ul>
        <li>
          The middle move, up or down, was <strong>5.6%</strong>.
        </li>
        <li>
          The shares rose after 6 of the 8 and fell after 2.
        </li>
        <li>
          The largest fall was <strong>7.0%</strong> in November 2025.
        </li>
        <li>
          The largest rise was <strong>34.1%</strong> in August 2026, after the last results.
        </li>
      </ul>
      <p>
        So this 16.8% fall was more than twice the size of any earlier results-day fall.
      </p>

      <h2>How far Nebius has fallen before</h2>
      <p>
        Nebius’s shares have fallen 30% or more four times since trading resumed. These are
        measured from a record close to the lowest close before the shares got back to it:
      </p>
      <DataTable
        minWidth="490px"
        caption="How far Nebius has fallen before"
        columns={[
          { key: 'c0', label: 'Record close', width: '26.7%' },
          { key: 'c1', label: 'Lowest point', width: '26.4%' },
          { key: 'c2', label: 'Fall', numeric: true, width: '13.4%' },
          { key: 'c3', label: 'Back at the record', width: '33.5%' },
        ]}
        rows={[
          { cells: { c0: 'January 2025', c1: 'January 2025', c2: '−37.4%', c3: 'February 2025' } },
          { cells: { c0: 'February 2025', c1: 'April 2025', c2: '−58.3%', c3: 'June 2025' } },
          { cells: { c0: 'October 2025', c1: 'February 2026', c2: '−45.5%', c3: 'April 2026' } },
          { cells: { c0: 'June 2026', c1: 'November 2026', c2: '−62.6%', c3: 'Not yet' } },
        ]}
      />
      <p>
        The three earlier falls all got back to their record, the slowest about six months after
        it was set. That is a record of a short history, not a guide to what will happen.
      </p>

      <h2>What comes next</h2>
      <ul>
        <li>
          <strong>Capacity.</strong> Whether the delayed capacity, including New Jersey, comes
          online in the first half of 2027.
        </li>
        <li>
          <strong>2026.</strong> Whether revenue lands at the low end of $3.0 billion to $3.4
          billion, as Nebius now expects.
        </li>
        <li>
          <strong>Spending.</strong> How Nebius funds $40 billion to $45 billion of spending in
          2027, and how much prepayments cover.
        </li>
        <li>
          <strong>Profit.</strong> Whether it reaches pre-tax breakeven in the fourth quarter of
          2027.
        </li>
      </ul>

      <h2>What this cannot tell you</h2>
      <p>
        These are results for one quarter. Forecasts are Nebius’s own, or analysts’ as reported,
        not ours. The share-price history is a record of what happened before, not a prediction.
        This article is general information and does not take into account your objectives,
        financial situation or needs.
      </p>
    </>
  ),
  'nvidia-q3-fy27-results': () => (
    <>

      <h2>The short version</h2>
      <p>
        Nvidia, which designs the chips and computer systems that most artificial intelligence
        runs on, reported its results for the three months to 25 October 2026, the third quarter
        of its financial year, after the market closed on 17 November. In short:
      </p>
      <ul>
        <li>
          <strong>Revenue:</strong> $115.8 billion, up 103% from $57.0 billion a year earlier,
          and $7.8 billion above the middle of Nvidia’s own forecast.
        </li>
        <li>
          <strong>Data centres:</strong> $107.6 billion of it, up 110%.
        </li>
        <li>
          <strong>The forecast:</strong> about $130 billion for the quarter to January. That
          quarter has an extra week, and per week the rise is smaller than it looks.
        </li>
        <li>
          <strong>The new boss:</strong> the results were Nvidia’s first since Jensen Huang, who
          co-founded it, resigned as chief executive on 12 November. Its finance chief, Colette
          Kress, is running it until a successor is found.
        </li>
        <li>
          <strong>The shares:</strong> down 2.9% on 18 November, to $150.96, after opening
          higher.
        </li>
        <li>
          <strong>Since then:</strong> down 14.0% on 20 November, the day Reuters reported that
          the US markets regulator is examining Nvidia’s accounting. That left the shares 47.5% below
          their October record.
        </li>
      </ul>
      <p>
        All figures are in US dollars.
      </p>

      <h2>The quarter against a year earlier</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="The quarter against a year earlier"
        columns={[
          { key: 'c0', label: 'Measure', width: '40%' },
          { key: 'c1', label: 'Aug–Oct 2026', numeric: true, width: '20%' },
          { key: 'c2', label: 'A year earlier', numeric: true, width: '20%' },
          { key: 'c3', label: 'Change', numeric: true, width: '20%' },
        ]}
        rows={[
          { cells: { c0: 'Revenue', c1: '$115.8B', c2: '$57.0B', c3: '+103%' } },
          { cells: { c0: 'Gross margin', c1: '74.8%', c2: '73.4%', c3: '+1.4 points' } },
          { cells: { c0: 'Operating income', c1: '$77.5B', c2: '$36.0B', c3: '+115%' } },
          { cells: { c0: 'Net income', c1: '$65.3B', c2: '$31.9B', c3: '+105%' } },
          { cells: { c0: 'Earnings per share', c1: '$2.70', c2: '$1.30', c3: '+108%' } },
          { cells: { c0: 'Adjusted earnings per share', c1: '$2.68', c2: '$1.27', c3: '+111%' } },
        ]}
      />
      <p>
        Adjusted earnings per share is Nvidia’s own measure. Since the start of this financial
        year it no longer leaves out the cost of the shares it pays its staff in, so it sits
        close to the reported figure. This quarter it was slightly lower, because it leaves out
        a $1.8 billion net gain on the companies Nvidia has invested in.
      </p>

      <h2>Where the revenue came from</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="Where the revenue came from"
        columns={[
          { key: 'c0', label: 'Measure', width: '40%' },
          { key: 'c1', label: 'Aug–Oct 2026', numeric: true, width: '20%' },
          { key: 'c2', label: 'A year earlier', numeric: true, width: '20%' },
          { key: 'c3', label: 'Change', numeric: true, width: '20%' },
        ]}
        rows={[
          { cells: { c0: 'Data centres', c1: '$107.6B', c2: '$51.2B', c3: '+110%' } },
          { cells: { c0: 'of which the largest cloud companies', c1: '$60.1B', c2: '$35.1B', c3: '+71%' } },
          { cells: { c0: 'of which other AI clouds, industry and business', c1: '$47.5B', c2: '$16.1B', c3: '+195%' } },
          { cells: { c0: 'Edge computing (PCs, robots, cars)', c1: '$8.2B', c2: '$5.8B', c3: '+42%' } },
        ]}
      />
      <p>
        Nvidia said the growth came from its new Rubin chips, “our fastest architecture ramp
        ever”, its Vera processors, and Blackwell Ultra. It shipped $2.4 billion of its Hopper
        data-centre chips to China in the quarter.
      </p>

      <h2>How far it beat its own forecast</h2>
      <p>
        In August Nvidia forecast revenue of $108.0 billion, plus or minus 2%, for this quarter.
        It reported $115.8 billion, $7.8 billion or 7.3% above the middle, and $5.7 billion
        above the top of the range.
      </p>
      <p>
        Analysts had expected adjusted earnings per share of $2.48 and revenue of $109.10
        billion, according to LSEG data reported by CNBC.
      </p>

      <h2>The forecast, and the extra week</h2>
      <p>
        Nvidia expects revenue of $130.0 billion, plus or minus 3%, for the quarter to January,
        against $125.1 billion that analysts had expected, CNBC reported. That is 12.2% more
        than this quarter.
      </p>
      <p>
        But Nvidia says the quarter “includes an additional week”: 14 weeks, against 13 in the
        quarter just reported. Per week, $130.0 billion is about $9.29 billion, against about
        $8.91 billion this quarter, a rise of 4.2%.
      </p>
      <p>
        The forecast assumes no data-centre chip revenue from China. Nvidia expects its gross
        margin, the share of revenue left after the direct cost of what it sells, to fall to
        between 71.0% and 72.0%, from 74.8%.
      </p>
      <p>
        Looking further ahead, Kress said on the call that Nvidia expects revenue to grow 75% in
        the year to January 2028, up from the 70% it had forecast before, CNBC reported.
      </p>

      <h2>A new chief executive, and an investigation</h2>
      <p>
        On 8 November Nvidia’s board said it was “initiating an independent investigation in
        light of recent reporting that founder and CEO Jensen Huang has been the target of a
        foreign intelligence effort”. It added that it had “no reason to believe that either
        national security or NVIDIA secrets were compromised”. A committee of independent
        directors is overseeing it, with outside lawyers.
      </p>
      <p>
        Nvidia’s filing says the board accepted Huang’s resignation as president, chief
        executive and director on 11 November, effective immediately, and announced it the next
        day. The board named Kress interim chief executive, alongside her role as finance chief,
        which she has held since 2013, and appointed Harvey C. Jones, a director since 1993, as
        its first chair. Nvidia’s results release says the investigation is still going on.
      </p>
      <p>
        In a statement reported by CNBC on 17 November, Huang said: “I have made serious
        mistakes in my personal life.” He said he would be “honored” to return if the board
        decided that was in the company’s interest. On the results call, Jones said the board
        did not intend to reinstate him, CNBC and NBC News reported.
      </p>

      <h2>Cash, stock and commitments</h2>
      <p>
        Nvidia generated $48.3 billion of cash from operations in the quarter, less than its
        $65.3 billion of net income. The biggest part of the gap is money it is still owed: what
        customers owe it rose $18.1 billion in the quarter, to $81.0 billion. Nvidia said this
        reflected the timing of Rubin shipments and “extended payment terms on large,
        multi-quarter agreements with certain investment-grade customers”. Its stock of unsold
        chips and parts rose to $39.7 billion, from $31.6 billion three months earlier, for the
        Rubin ramp.
      </p>
      <p>
        It has also promised a great deal ahead:
      </p>
      <ul>
        <li>
          <strong>Supplies:</strong> $390 billion of commitments to buy parts and capacity, up
          from $279 billion three months earlier, mainly memory for several years ahead.
        </li>
        <li>
          <strong>Guarantees:</strong> up to $118.0 billion that Nvidia may have to pay if
          certain partners fail to meet their own obligations. Most of it, up to $105.0 billion,
          backs the building of data centres in Ohio that will be leased to OpenAI. Nvidia says
          it has made no payments under its guarantees so far.
        </li>
      </ul>
      <p>
        It returned $28.1 billion to shareholders in the quarter: $22.1 billion buying back its
        own shares and $6.0 billion in dividends, against $243 million in dividends a year
        earlier. It pays $0.25 a share each quarter.
      </p>

      <h2>How the shares reacted</h2>
      <p>
        Nvidia closed at $155.46 on 17 November. On 18 November it opened at $159.19, up 2.4%,
        then fell as low as $150.40 and closed at $150.96, down 2.9%. The S&P 500 fell 0.2% and
        the Nasdaq Composite rose 0.4% the same day.
      </p>
      <p>
        The Motley Fool reported that investors “are now watching succession uncertainty and
        China-related regulatory scrutiny”.
      </p>
      <p>
        The fall started before the results. Nvidia closed at $186.64 on 6 November, the last
        trading day before the board’s statement. By the close on 18 November it had fallen 19.1%
        since then, was 36.9% below its record close of $239.24, set on 6 October 2026, and was
        down 19.1% since the end of 2025.
      </p>

      <h2>Since the results: the SEC</h2>
      <p>
        On 17 November, the day of the results, The Wall Street Journal reported that the US
        Securities and Exchange Commission, the country’s markets regulator, was investigating
        Nvidia, Reuters reported. On 20 November Reuters reported, citing two people briefed on
        the matter, that “SEC enforcement staff are scrutinizing potential accounting issues at
        the company”. It said the SEC declined to comment and Nvidia did not immediately
        respond, and that it could not determine which accounting issues are being examined.
        Reuters added that investigations “are not evidence of wrongdoing”.
      </p>
      <p>
        Nvidia closed at $145.98 on 19 November, down 3.3%, and at $125.53 on 20 November, down
        14.0%. Over the week it fell 22.9%, from $162.85 on 13 November: its worst week since
        October 2008 in our price history. It is now 47.5% below its October record, and down 32.7% since the end of
        2025.
      </p>

      <h2>How Nvidia shares usually react to results</h2>
      <p>
        We measured all 43 of Nvidia’s results releases before this one, from February 2016 to
        August 2026. Nvidia reports after the market closes, so we compared the next day’s close
        with the close on the day it reported.
      </p>
      <ul>
        <li>
          The middle move, up or down, was <strong>5.3%</strong>.
        </li>
        <li>
          23 of the 43 moved the shares by 5% or more, and 7 by 10% or more.
        </li>
        <li>
          The shares rose after 25 and fell after 18.
        </li>
        <li>
          The largest fall was <strong>18.8%</strong> in November 2018.
        </li>
        <li>
          The largest rise was <strong>29.8%</strong> in November 2016.
        </li>
      </ul>
      <p>
        So a 2.9% fall is a small move for Nvidia on a results day.
      </p>

      <h2>How far Nvidia has fallen before</h2>
      <p>
        Counting dividends and allowing for share splits, Nvidia’s shares have fallen 50% or
        more seven times since 1999, the start of our price history. These are measured from a
        record close to the lowest close before the shares got back to it:
      </p>
      <DataTable
        minWidth="492px"
        caption="How far Nvidia has fallen before"
        columns={[
          { key: 'c0', label: 'Record close', width: '26.6%' },
          { key: 'c1', label: 'Lowest point', width: '26.7%' },
          { key: 'c2', label: 'Fall', numeric: true, width: '13.3%' },
          { key: 'c3', label: 'Back at the record', width: '33.4%' },
        ]}
        rows={[
          { cells: { c0: 'March 2000', c1: 'April 2000', c2: '−53.9%', c3: 'June 2000' } },
          { cells: { c0: 'June 2000', c1: 'December 2000', c2: '−67.8%', c3: 'April 2001' } },
          { cells: { c0: 'June 2001', c1: 'October 2001', c2: '−51.9%', c3: 'November 2001' } },
          { cells: { c0: 'January 2002', c1: 'October 2002', c2: '−89.7%', c3: 'November 2006' } },
          { cells: { c0: 'October 2007', c1: 'November 2008', c2: '−85.1%', c3: 'April 2016' } },
          { cells: { c0: 'October 2018', c1: 'December 2018', c2: '−56.0%', c3: 'February 2020' } },
          { cells: { c0: 'November 2021', c1: 'October 2022', c2: '−66.3%', c3: 'May 2023' } },
        ]}
      />
      <p>
        All seven got back to their record. The slowest, the fall that began in 2007, took eight
        and a half years. The current fall, 47.5% from the October record at the close on 20
        November, is still smaller than any of them, but only just: the smallest of the seven was
        51.9%. That is a record of what happened, not a guide to what will happen.
      </p>

      <h2>What comes next</h2>
      <ul>
        <li>
          <strong>The forecast.</strong> Whether revenue for the quarter to January lands
          between $126.1 billion and $133.9 billion.
        </li>
        <li>
          <strong>The margin.</strong> Whether the gross margin lands between 71.0% and 72.0%,
          as Nvidia expects.
        </li>
        <li>
          <strong>The chief executive.</strong> Who the board names, and when.
        </li>
        <li>
          <strong>The investigation.</strong> What the independent committee finds.
        </li>
        <li>
          <strong>The SEC.</strong> What, if anything, the regulator’s investigation finds.
        </li>
        <li>
          <strong>Cash.</strong> Whether what customers owe Nvidia keeps growing faster than its
          revenue.
        </li>
      </ul>

      <h2>What this cannot tell you</h2>
      <p>
        These are results for one quarter. Forecasts are Nvidia’s own, or analysts’ as reported,
        not ours. The share-price history is a record of what happened before, not a prediction.
        This article is general information and does not take into account your objectives,
        financial situation or needs.
      </p>
    </>
  ),
  'palo-alto-networks-q1-fy27-results': () => (
    <>

      <h2>The short version</h2>
      <p>
        Palo Alto Networks, which sells cybersecurity software and firewalls to companies and
        governments, reported its results for the three months to 31 October 2026, the first
        quarter of its financial year, after the market closed on 18 November. In short:
      </p>
      <ul>
        <li>
          <strong>Revenue:</strong> $3,445 million, up 39% from $2,474 million a year earlier,
          and above analysts’ forecasts.
        </li>
        <li>
          <strong>What it bought:</strong> a year earlier Palo Alto did not yet own CyberArk or
          Chronosphere, two companies it bought in early 2026 for $24.1 billion between them.
          Much of the growth comes from them.
        </li>
        <li>
          <strong>Profit:</strong> operating income fell to $96 million from $309 million, as
          costs from those deals rose. Net income rose to $482 million, helped by a $457 million
          tax benefit.
        </li>
        <li>
          <strong>The forecast:</strong> revenue for the year to July 2027 of $14.52 billion to
          $14.57 billion, up from $14.10 billion to $14.20 billion. The increase is bigger than
          the amount by which this quarter beat Palo Alto’s own forecast.
        </li>
        <li>
          <strong>A new deal:</strong> Palo Alto agreed to buy Applied Compute, an AI start-up,
          for $4.5 billion in shares.
        </li>
        <li>
          <strong>The shares:</strong> up 6.4% on 19 November, to $361.73, while the S&P 500
          fell 2.0%.
        </li>
      </ul>
      <p>
        All figures are in US dollars.
      </p>

      <h2>The quarter against a year earlier</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="The quarter against a year earlier"
        columns={[
          { key: 'c0', label: 'Measure', width: '40%' },
          { key: 'c1', label: 'Aug–Oct 2026', numeric: true, width: '20%' },
          { key: 'c2', label: 'A year earlier', numeric: true, width: '20%' },
          { key: 'c3', label: 'Change', numeric: true, width: '20%' },
        ]}
        rows={[
          { cells: { c0: 'Revenue', c1: '$3,445M', c2: '$2,474M', c3: '+39%' } },
          { cells: { c0: 'Gross margin', c1: '68.0%', c2: '74.2%', c3: '−6.2 points' } },
          { cells: { c0: 'Operating income', c1: '$96M', c2: '$309M', c3: '−69%' } },
          { cells: { c0: 'Net income', c1: '$482M', c2: '$334M', c3: '+44%' } },
          { cells: { c0: 'Earnings per share', c1: '$0.57', c2: '$0.47', c3: '+21%' } },
          { cells: { c0: 'Adjusted earnings per share', c1: '$1.05', c2: '$0.93', c3: '+13%' } },
        ]}
      />
      <p>
        Adjusted earnings per share is Palo Alto’s own measure. It leaves out the cost of the
        shares it pays its staff in, $0.74 a share this quarter, and an accounting charge for
        the companies it has bought, $0.34 a share, among other items. It also replaces the
        actual tax charge with a long-term rate, which this quarter took out $0.84 a share.
      </p>

      <h2>How much of the growth was bought</h2>
      <p>
        Palo Alto completed two large purchases early in 2026. It bought Chronosphere, which
        helps companies monitor their software and cloud systems, on 29 January for $3.0
        billion. It bought CyberArk, which secures the identities people and software use to log
        in, on 11 February for $21.1 billion, paying CyberArk’s shareholders $45.00 in cash and
        2.2005 Palo Alto shares for each of theirs. Neither was part of Palo Alto a year
        earlier, so the 39% compares a larger company with a smaller one.
      </p>
      <p>
        Palo Alto does not publish a combined figure for the quarter, but its annual report does
        for the year to July 2026. Counting the two companies as if Palo Alto had always owned
        them, revenue rose 17% that year, against 25% as reported.
      </p>
      <p>
        The results call gave the same split by business:
      </p>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="How much of the growth was bought"
        columns={[
          { key: 'c0', label: 'Business', width: '40%' },
          { key: 'c1', label: 'Growth as reported', width: '30%' },
          { key: 'c2', label: 'As if the deals had always been in place', width: '30%' },
        ]}
        rows={[
          { cells: { c0: 'Network and AI security', c1: '+20%', c2: 'No separate figure given' } },
          { cells: { c0: 'Cortex (security operations, now including Chronosphere)', c1: '+53%', c2: '+40%' } },
          { cells: { c0: 'Identity security (CyberArk)', c1: 'Not given', c2: '+23%' } },
        ]}
      />
      <p>
        The deal also enlarged the share count. Palo Alto’s diluted shares rose to 838 million
        from 709 million, up 18%, so each share has a smaller slice of the profit. That is one
        reason adjusted earnings per share rose 13% while revenue rose 39%.
      </p>

      <h2>Why profit fell while revenue rose</h2>
      <p>
        The cost of the deals shows up in the accounts. The charge for the value of what it
        bought, spread over time, rose to $282 million from $39 million. The cost of the shares
        it pays its staff in rose to $622 million from $387 million. Operating income fell 69%.
      </p>
      <p>
        Net income still rose 44%, because Palo Alto recorded a tax benefit of $457 million
        against a $78 million tax charge a year earlier. Its release says the quarter included
        “a one-time tax adjustment relating to a change in our tax position on a historical
        transaction”. Before tax, it made $25 million, against $412 million a year earlier.
      </p>
      <p>
        The gross margin, the share of revenue left after the direct cost of what it sells, fell
        from 74.2% to 68.0%. On Palo Alto’s adjusted measure it was 75.2%, down 1.7 points. Its
        finance chief, Dipak Golechha, said on the call that component costs for its hardware
        were elevated across the industry and would weigh on the margin all year, and that newer
        software services, earlier in their life, cost more to run. Hardware is about 10% of
        Palo Alto’s revenue, he said.
      </p>

      <h2>Recurring revenue and contracts</h2>
      <p>
        Palo Alto’s next-generation security annual recurring revenue, the yearly value of its
        contracts for its newer products and subscriptions, rose 66% to $9.73 billion. Because
        it counts every such contract, it also includes CyberArk and Chronosphere, which a year
        earlier it did not.
      </p>
      <p>
        Its remaining performance obligations, the revenue it is owed under signed contracts,
        rose 35% to $21.0 billion.
      </p>

      <h2>Against what analysts expected</h2>
      <p>
        Analysts had expected adjusted earnings per share of $0.97 and revenue of $3.31 billion,
        according to LSEG data reported by CNBC. Palo Alto reported $1.05 and $3,445 million.
        For the full year, analysts had expected revenue of $14.16 billion and adjusted earnings
        per share of $4.18, below Palo Alto’s new ranges.
      </p>

      <h2>What Palo Alto now expects</h2>
      <p>
        In September Palo Alto forecast revenue of $3.300 billion to $3.310 billion for this
        quarter. It reported $3,445 million, about $140 million above the middle of that range.
        It then raised its forecast for the year by about $395 million at the middle:
      </p>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="What Palo Alto now expects"
        columns={[
          { key: 'c0', label: 'Year to July 2027', width: '40%' },
          { key: 'c1', label: 'September forecast', numeric: true, width: '30%' },
          { key: 'c2', label: 'November forecast', numeric: true, width: '30%' },
        ]}
        rows={[
          { cells: { c0: 'Revenue', c1: '$14.10B to $14.20B', c2: '$14.52B to $14.57B' } },
          { cells: { c0: 'Adjusted earnings per share', c1: '$4.16 to $4.19', c2: '$4.26 to $4.30' } },
        ]}
      />
      <p>
        So Palo Alto now expects about $11.1 billion of revenue from the three quarters still to
        come, up from about $10.8 billion. For the quarter to January it expects revenue of
        $3.530 billion to $3.550 billion and adjusted earnings per share of $1.01 to $1.03. It
        also raised its forecast for next-generation security recurring revenue, to $11.475
        billion to $11.525 billion from $11.075 billion to $11.175 billion.
      </p>
      <p>
        “Given the current threat environment and demand we see ahead of us, we are materially
        raising our full year guidance,” Golechha said in the release. None of these forecasts
        include Applied Compute.
      </p>

      <h2>The Applied Compute deal</h2>
      <p>
        Applied Compute helps companies train and run open-weight AI models, ones whose trained
        settings are publicly released, on their own data. Palo Alto is paying $4.5 billion in
        its own shares and expects the deal to close in the quarter to April 2027, subject to
        regulatory clearance. Applied Compute’s chief executive, Yash Patil, will become Palo
        Alto’s co-chief AI officer.
      </p>
      <p>
        On the call, Palo Alto said Applied Compute had passed $100 million of annualised
        revenue within 18 months of being founded, and that it aimed for the business to add $1
        billion of recurring revenue by its 2029 financial year. It also said:
      </p>
      <ul>
        <li>
          the deal would lower its operating margin by up to 1 percentage point in the year to
          July 2027 and up to 2 points the year after, before returning to the current 29% to
          30%;
        </li>
        <li>
          its capital spending for the business would total less than $3 billion through its
          2030 financial year;
        </li>
        <li>
          the price includes about $500 million of cash and prepaid computing that Applied
          Compute holds.
        </li>
      </ul>

      <h2>Cash</h2>
      <p>
        Palo Alto generated $1,929 million of cash from operations in the quarter, up from
        $1,771 million. Its adjusted free cash flow, which takes out spending on equipment and
        adds back payments linked to its acquisitions, was $1,937 million, 56.2% of revenue
        against 69.2% a year earlier. It bought back no shares in the quarter.
      </p>

      <h2>How the shares reacted</h2>
      <p>
        Palo Alto closed at $339.92 on 18 November, before its results. On 19 November it opened
        at $355.81, rose as high as $370.00, and closed at $361.73, up 6.4%. The S&P 500 fell
        2.0% and the Nasdaq Composite 2.3% the same day. In after-hours trading on 18 November
        the shares had been up about 9%, at $368.70, and rival cybersecurity companies rose with
        them, CrowdStrike by 5%, Zscaler by 3% and Fortinet by 2%, Reuters reported.
      </p>
      <p>
        The shares had already risen 9.9% on 18 November, before the results, a day the Nasdaq
        Composite rose 0.4%. Over the two days they rose 17.0%, from $309.29 to $361.73.
      </p>
      <p>
        That leaves them 13.9% below their record close of $419.91 on 6 October 2026, and up
        96.4% since the end of 2025.
      </p>

      <h2>How Palo Alto shares usually react to results</h2>
      <p>
        We measured all 43 of Palo Alto’s results releases before this one, from February 2016
        to September 2026. Palo Alto usually reports after the market closes, so we compared the
        close on the next day with the close on the day it reported. Two were released before
        the market opened, in June 2018 and November 2020; for those we compared that day’s
        close with the day before.
      </p>
      <ul>
        <li>
          The middle move, up or down, was <strong>6.8%</strong>.
        </li>
        <li>
          29 of the 43 moved the shares by 5% or more, and 12 by 10% or more.
        </li>
        <li>
          The largest fall was <strong>28.4%</strong> in February 2024.
        </li>
        <li>
          The largest rise was <strong>18.6%</strong> in August 2021.
        </li>
        <li>
          The shares rose after 23 of the 43 and fell after 20.
        </li>
        <li>
          The four results before this one all moved the shares down, most recently by{' '}
          <strong>6.8%</strong> in February, <strong>5.6%</strong> in June and{' '}
          <strong>9.3%</strong> in September 2026. The last rise was <strong>3.1%</strong> in
          August 2025.
        </li>
      </ul>
      <p>
        So a 6.4% rise is close to Palo Alto’s usual move, a little below the middle one: 23 of
        the 43 earlier results moved the shares more.
      </p>

      <h2>How far Palo Alto has fallen before</h2>
      <p>
        Palo Alto’s shares have fallen 30% or more seven times since July 2012, when they began
        trading and our price history starts. These are measured from a record close to the
        lowest close before the shares got back to it:
      </p>
      <DataTable
        minWidth="487px"
        caption="How far Palo Alto has fallen before"
        columns={[
          { key: 'c0', label: 'Record close', width: '26.9%' },
          { key: 'c1', label: 'Lowest point', width: '25.9%' },
          { key: 'c2', label: 'Fall', numeric: true, width: '13.5%' },
          { key: 'c3', label: 'Back at the record', width: '33.7%' },
        ]}
        rows={[
          { cells: { c0: 'September 2012', c1: 'June 2013', c2: '−44.9%', c3: 'February 2014' } },
          { cells: { c0: 'July 2015', c1: 'April 2017', c2: '−45.2%', c3: 'May 2018' } },
          { cells: { c0: 'September 2018', c1: 'November 2018', c2: '−30.8%', c3: 'February 2019' } },
          { cells: { c0: 'February 2019', c1: 'March 2020', c2: '−48.0%', c3: 'July 2020' } },
          { cells: { c0: 'April 2022', c1: 'January 2023', c2: '−36.0%', c3: 'May 2023' } },
          { cells: { c0: 'February 2024', c1: 'February 2024', c2: '−30.5%', c3: 'October 2024' } },
          { cells: { c0: 'October 2025', c1: 'February 2026', c2: '−36.0%', c3: 'May 2026' } },
        ]}
      />
      <p>
        All seven got back to their record. The longest took almost three years, from July 2015
        to May 2018. The fall that began in February 2024 came mostly from one day: the 28.4%
        drop after its results that month.
      </p>
      <p>
        Since the record close on 6 October 2026 the shares have fallen as low as $309.29, on 17
        November, 26.3% below it, not far enough to count as one of these falls. That is a
        record of what happened, not a guide to what will.
      </p>

      <h2>What comes next</h2>
      <ul>
        <li>
          <strong>The deals.</strong> Whether CyberArk and Chronosphere keep growing once the
          year-earlier figures include them, from February 2027.
        </li>
        <li>
          <strong>The forecast.</strong> Whether revenue for the year lands between $14.52
          billion and $14.57 billion.
        </li>
        <li>
          <strong>The margin.</strong> How far component costs weigh on the gross margin, as
          Palo Alto expects all year.
        </li>
        <li>
          <strong>Applied Compute.</strong> Whether the deal closes in the quarter to April
          2027, and how much it adds and costs.
        </li>
      </ul>

      <h2>What this cannot tell you</h2>
      <p>
        These are results for one quarter. Forecasts are Palo Alto’s own, or analysts’ as
        reported, not ours. The share-price history is a record of what happened before, not a
        prediction. This article is general information and does not take into account your
        objectives, financial situation or needs.
      </p>
    </>
  ),
  'anthropic-lock-up-dates': () => (
    <>

      <h2>The short version</h2>
      <p>
        Anthropic, the company behind the Claude AI models, sold shares to the public for the
        first time on 18 November 2026 and began trading on the Nasdaq as ANT the next day. In
        short:
      </p>
      <ul>
        <li>
          <strong>The offering:</strong> 980 million shares at $83.00, raising $81.3 billion,
          the largest initial public offering on record. It had planned to sell 825 million
          shares at $70 to $78.
        </li>
        <li>
          <strong>The first two days:</strong> the shares opened at $111.50 and closed the first
          day at $97.17. On the second day they fell as low as $83.05, five cents above the
          offer price, and closed at $88.91.
        </li>
        <li>
          <strong>How many shares exist:</strong> 13,219,642,276 after the offering. The 980
          million sold are about 7.4% of them.
        </li>
        <li>
          <strong>The lock-up:</strong> most of the rest cannot be sold yet. Anthropic’s
          prospectus lists 23 dates on which more becomes free to sell, starting on the first
          day of trading.
        </li>
        <li>
          <strong>The next date:</strong> 15 December 2026, when up to 303 million more shares
          can be sold.
        </li>
      </ul>
      <p>
        All figures are in US dollars.
      </p>

      <h2>How the first two days went</h2>
      <DataTable
        wrapHeaders
        minWidth="560px"
        caption="ANT’s first two days of trading, from Nasdaq’s price history"
        columns={[
          { key: 'c0', label: 'When', width: '40%' },
          { key: 'c1', label: 'Price', numeric: true, width: '14%' },
          { key: 'c2', label: 'Against the $83.00 offer price', numeric: true, width: '46%' },
        ]}
        rows={[
          { cells: { c0: 'Opening trade, 19 November', c1: '$111.50', c2: '+34.3%' } },
          { cells: { c0: 'High, 19 November', c1: '$115.10', c2: '+38.7%' } },
          { cells: { c0: 'Close, 19 November', c1: '$97.17', c2: '+17.1%' } },
          { cells: { c0: 'Low, 20 November', c1: '$83.05', c2: '+0.1%' } },
          { cells: { c0: 'Close, 20 November', c1: '$88.91', c2: '+7.1%' } },
        ]}
      />
      <p>
        The first trade came just before noon in New York. More than 846 million shares changed
        hands on the first day, CNBC reported, against 522 million on SpaceX’s first day in
        June. The broader market fell on both days.
      </p>

      <h2>What a lock-up is</h2>
      <p>
        Before a company lists, its staff, founders and investors already own most of its
        shares. A lock-up is an agreement with the banks running the offering not to sell those
        shares for a set period, so that they do not all reach the market at once. The US
        Securities and Exchange Commission’s guide for investors says most lock-ups prevent
        insiders from selling “for 180 days”, and that “a company’s stock price may drop in
        anticipation that locked up shares will be sold into the market when the lockup ends”.
        Anthropic’s ends in stages, and the last of them runs to day 365.
      </p>
      <p>
        The prospectus says about 15.5 billion shares are covered by lock-up agreements with the
        banks or by similar agreements with Anthropic. That count includes shares still to be
        issued from staff options and share awards and from convertible notes, which is why it
        is larger than the 13.2 billion shares that exist today.
      </p>

      <h2>The 23 dates</h2>
      <p>
        This is the table in the prospectus, in the section “Shares Eligible for Future Sale”.
        Each figure is the most that can be sold from that date, not a forecast of what will be
        sold. The value uses the close of $88.91 on 20 November, so it moves with the price.
      </p>
      <DataTable
        wrapHeaders
        minWidth="555px"
        caption="Every release date in Anthropic’s prospectus"
        columns={[
          { key: 'c0', label: '#', width: '6.3%' },
          { key: 'c1', label: 'Earliest date the shares can be sold', width: '58.1%' },
          { key: 'c2', label: 'Up to', numeric: true, width: '10.9%' },
          { key: 'c3', label: 'Worth at $88.91', numeric: true, width: '24.7%' },
        ]}
        rows={[
          { cells: { c0: '1', c1: 'First trading day, 19 November 2026', c2: '315M', c3: '$28.0B' } },
          { cells: { c0: '2', c1: '15 December 2026 (day 27)', c2: '303M', c3: '$26.9B' } },
          { cells: { c0: '3', c1: '5 January 2027 (day 48)', c2: '303M', c3: '$26.9B' } },
          { cells: { c0: '4', c1: '19 January 2027 (day 62)', c2: '353M', c3: '$31.4B' } },
          { cells: { c0: '5', c1: '2 February 2027 (day 76)', c2: '353M', c3: '$31.4B' } },
          { cells: { c0: '6', c1: 'Second trading day after the results for 2026', c2: '1.7B', c3: '$151.1B' } },
          { cells: { c0: '7', c1: '13 days after those results', c2: '480M', c3: '$42.7B' } },
          { cells: { c0: '8', c1: '27 days after', c2: '480M', c3: '$42.7B' } },
          { cells: { c0: '9', c1: '41 days after', c2: '480M', c3: '$42.7B' } },
          { cells: { c0: '10', c1: '55 days after', c2: '480M', c3: '$42.7B' } },
          { cells: { c0: '11', c1: '69 days after', c2: '480M', c3: '$42.7B' } },
          { cells: { c0: '12', c1: 'Second trading day after the results for March 2027, or 17 May 2027 (day 180) if earlier', c2: '3.0B', c3: '$266.7B' } },
          { cells: { c0: '13', c1: '34 days after the March 2027 results', c2: '447M', c3: '$39.7B' } },
          { cells: { c0: '14', c1: '48 days after', c2: '447M', c3: '$39.7B' } },
          { cells: { c0: '15', c1: '62 days after', c2: '447M', c3: '$39.7B' } },
          { cells: { c0: '16', c1: '76 days after', c2: '447M', c3: '$39.7B' } },
          { cells: { c0: '17', c1: 'Second trading day after the results for June 2027', c2: '558M', c3: '$49.6B' } },
          { cells: { c0: '18', c1: '27 days after those results', c2: '502M', c3: '$44.6B' } },
          { cells: { c0: '19', c1: '41 days after', c2: '502M', c3: '$44.6B' } },
          { cells: { c0: '20', c1: '55 days after', c2: '502M', c3: '$44.6B' } },
          { cells: { c0: '21', c1: '69 days after', c2: '502M', c3: '$44.6B' } },
          { cells: { c0: '22', c1: '83 days after', c2: '502M', c3: '$44.6B' } },
          { cells: { c0: '23', c1: 'Second trading day after the results for September 2027, or 18 November 2027 (day 365) if earlier', c2: '1.9B', c3: '$168.9B' } },
        ]}
      />
      <p>
        The share counts include Class N shares, which carry no votes and become ordinary Class
        A shares when they are sold on the market. Only the first five dates are fixed. The
        other 18 depend on when Anthropic publishes its results, which it has not yet announced;
        day 180 and day 365 are the latest the two largest can come.
      </p>
      <p>
        The releases start at 6:00am New York time, 10pm the same day in Sydney through the
        Australian summer.
      </p>

      <h2>How that compares with what was sold</h2>
      <ul>
        <li>
          <strong>By 2 February 2027,</strong> the five fixed dates add up to as many as 1,627
          million shares, about 1.7 times the 980 million sold in the offering.
        </li>
        <li>
          <strong>Counting the 980 million already sold,</strong> at most about 2.6 billion
          shares, about 20% of the 13.2 billion, could be traded by 2 February. That leaves out
          the banks’ option to buy 147 million more and the 313 million private-placement shares
          described below, which have their own limits.
        </li>
        <li>
          <strong>Before day 180,</strong> about 3.7 billion shares covered by the 180-day
          agreements may become eligible for sale, the prospectus says.
        </li>
      </ul>

      <h2>Who can sell, and how much</h2>
      <p>
        The prospectus sets a different timetable for each group of holders. The percentages are
        shares of what each holder had locked up:
      </p>
      <ul>
        <li>
          <strong>Non-founder directors, officers, staff and consultants.</strong> Up to 10%
          from the first trading day, including the finance chief and chief accounting officer;
          up to a further 35% two trading days after the results for 2026; the rest at the March
          2027 results or day 180.
        </li>
        <li>
          <strong>Holders of about 2.7 billion shares.</strong> Up to 6.0% on 15 December and
          again on 5 January; 7.0% on 19 January and again on 2 February; 12.5% after the
          results for 2026; 9.5% at each of the five steps after them; the rest at the March
          2027 results or day 180.
        </li>
        <li>
          <strong>Holders of more than 0.5% of the shares, about 8.0 billion in all.</strong>{' '}
          Smaller steps over a year: 1.8% on 15 December and 5 January, 2.1% on 19 January and 2
          February, 3.75% after the results for 2026, 2.85% at each of the five steps after
          them, 4.2% at the March 2027 results or day 180, then 5.6%, 7.0% and 6.3% in steps
          after later results. The rest at the September 2027 results or day 365.
        </li>
        <li>
          <strong>The seven co-founders.</strong> Each sold 3,378,378 shares in the offering
          itself, worth about $280 million each at the offer price. Of the rest, up to 29% from
          the March 2027 results or day 180, and the remainder at the September 2027 results or
          day 365. Through a company they own together, they hold 50.1% of the votes.
        </li>
      </ul>
      <p>
        The prospectus also says the agreements carry “a number of exceptions”, that Goldman
        Sachs and Morgan Stanley, on behalf of the banks running the offering, may release
        locked-up shares “in whole or in part at any time”, and that from day 195 (1 June 2027)
        some holders may hedge up to 20% of their remaining locked-up shares, about 719 million
        shares in all.
      </p>

      <h2>The shares outside the table</h2>
      <p>
        Alongside the offering, seven technology companies agreed to buy 313,253,007 Class N
        shares at the offer price, $26.0 billion in all:
      </p>
      <DataTable
        wrapHeaders
        minWidth="280px"
        caption="The concurrent private placement, by buyer"
        columns={[
          { key: 'c0', label: 'Buyer', width: '32.6%' },
          { key: 'c1', label: 'Shares', numeric: true, width: '39.1%' },
          { key: 'c2', label: 'At $83.00', numeric: true, width: '28.3%' },
        ]}
        rows={[
          { cells: { c0: 'Google', c1: '120,481,927', c2: '$10.0B' } },
          { cells: { c0: 'Nvidia', c1: '120,481,927', c2: '$10.0B' } },
          { cells: { c0: 'AMD', c1: '30,120,481', c2: '$2.5B' } },
          { cells: { c0: 'Broadcom', c1: '12,048,192', c2: '$1.0B' } },
          { cells: { c0: 'Micron', c1: '12,048,192', c2: '$1.0B' } },
          { cells: { c0: 'Microsoft', c1: '12,048,192', c2: '$1.0B' } },
          { cells: { c0: 'TSMC', c1: '6,024,096', c2: '$500M' } },
        ]}
      />
      <p>
        The prospectus says these shares are not covered by the lock-up agreements with the
        banks. They are “restricted securities”, which cannot be sold on the market until they
        are registered or qualify for an exemption.
      </p>
      <p>
        Amazon and Google will each hold more than 5% of Anthropic’s shares, the prospectus
        says: 1,936,452,353 and 1,774,959,745 Class N shares after the offering.
      </p>

      <h2>What has happened when lock-ups end</h2>
      <p>
        The best-known study, by Laura Field and Gordon Hanka in the Journal of Finance in 2001,
        looked at 1,948 lock-ups. It found “little selling by insiders” while they were in
        force. When they ended, trading volume rose by 40% for good and the shares fell 1.5% on
        average over the three days around the expiry, more where the company was backed by
        venture capital. That is an average across many companies, not a forecast for Anthropic.
      </p>

      <h2>The other side of the counter</h2>
      <p>
        Retail investors received about 15% of the shares, CNBC reported, citing people familiar
        with the offering, below the roughly 20% Anthropic had expected. Several of the brokers
        that offered them treat a quick sale as “flipping”: at Robinhood, selling within 30 days
        can bar a customer from new offerings for 60 days, CNBC reported. Those rules are the
        brokers’ own, not Anthropic’s.
      </p>

      <h2>What comes next</h2>
      <ul>
        <li>
          <strong>15 December 2026.</strong> The second release: up to 303 million shares.
        </li>
        <li>
          <strong>The results for 2026.</strong> Anthropic has not given a date. Two trading
          days after them, up to 1.7 billion shares become free to sell, the largest single
          release before the March 2027 results.
        </li>
        <li>
          <strong>17 May 2027 and 18 November 2027.</strong> Day 180 and day 365: the latest the
          two largest releases can come if results are later.
        </li>
      </ul>

      <h2>What this cannot tell you</h2>
      <p>
        These are the most shares that can be sold on each date, taken from the prospectus. How
        many holders will sell, and what that does to the price, cannot be known in advance.
        Directors, officers and large shareholders are also limited by securities rules and the
        company’s insider-trading policy. This article is general information and does not take
        into account your objectives, financial situation or needs.
      </p>
    </>
  ),
  'biggest-ipos-before-anthropic': () => (
    <>

      <h2>The short version</h2>
      <p>
        Anthropic began trading on the Nasdaq on 19 November 2026, after the largest initial
        public offering on record. Its shares were sold at $83.00, opened at $111.50, closed the
        first day at $97.17 and the second at $88.91.
      </p>
      <p>
        We looked at what happened to every US IPO since 2008 that ranks among the 25 largest
        ever, using Renaissance Capital’s table. There are 13 before Anthropic. In short:
      </p>
      <ul>
        <li>
          <strong>All 13 later closed below their first-day close.</strong> Eight of them did it
          the very next trading day. Anthropic, the fourteenth, did it on its second day too.
        </li>
        <li>
          <strong>12 of the 13 closed below the price the banks sold them at</strong>, all
          within a year of listing. Medline is the only one that has not.
        </li>
        <li>
          <strong>Day one did not decide the ending.</strong> Five are above their first-day
          close today, Visa by 2,745% and Facebook by 1,367%. Eight are below it, Rivian by
          89.7%.
        </li>
      </ul>
      <p>
        These are 13 companies, each listed in its own market. The pattern is a record of what
        happened, not a forecast for Anthropic.
      </p>

      <h2>How we chose the 13</h2>
      <p>
        The list is every US IPO priced from 2008 onwards in Renaissance Capital’s table of the
        25 largest US IPOs, by the amount raised. We did not add or drop any. Anthropic tops the
        table at $81.3 billion, ahead of SpaceX’s $75.0 billion in June.
      </p>
      <p>
        Three prices matter on the first day:
      </p>
      <ul>
        <li>
          <strong>The IPO price</strong> is what the company and its banks charged the investors
          they allocated shares to, the night before trading began.
        </li>
        <li>
          <strong>The first trade</strong> is the opening price on the first day, set by
          everyone else.
        </li>
        <li>
          <strong>The first-day close</strong> is the last price that day. Every comparison
          below starts from it.
        </li>
      </ul>
      <p>
        Alibaba, Arm and SK hynix sold American depositary shares, so their prices are per
        depositary share. Visa’s are shown as they were in 2008, before its four-for-one share
        split in 2015.
      </p>

      <h2>The first day</h2>
      <DataTable
        minWidth="504px"
        caption="Every US IPO since 2008 in Renaissance Capital’s 25 largest, and Anthropic"
        columns={[
          { key: 'c0', label: 'Company (year)', width: '34.1%' },
          { key: 'c1', label: 'IPO price', numeric: true, width: '17.9%' },
          { key: 'c2', label: 'First trade', numeric: true, width: '21.7%' },
          { key: 'c3', label: 'First-day close', numeric: true, width: '26.3%' },
        ]}
        rows={[
          { cells: { c0: 'Visa (2008)', c1: '$44.00', c2: '$59.50', c3: '$56.50' } },
          { cells: { c0: 'General Motors (2010)', c1: '$33.00', c2: '$35.00', c3: '$34.19' } },
          { cells: { c0: 'Facebook (2012)', c1: '$38.00', c2: '$42.05', c3: '$38.23' } },
          { cells: { c0: 'Alibaba (2014)', c1: '$68.00', c2: '$92.70', c3: '$93.89' } },
          { cells: { c0: 'Uber (2019)', c1: '$45.00', c2: '$42.00', c3: '$41.57' } },
          { cells: { c0: 'Coupang (2021)', c1: '$35.00', c2: '$63.50', c3: '$49.25' } },
          { cells: { c0: 'Rivian (2021)', c1: '$78.00', c2: '$106.75', c3: '$100.73' } },
          { cells: { c0: 'Arm (2023)', c1: '$51.00', c2: '$56.10', c3: '$63.59' } },
          { cells: { c0: 'Lineage (2024)', c1: '$78.00', c2: '$82.00', c3: '$80.78' } },
          { cells: { c0: 'Medline (2025)', c1: '$29.00', c2: '$35.00', c3: '$41.00' } },
          { cells: { c0: 'Cerebras (2026)', c1: '$185.00', c2: '$350.00', c3: '$311.07' } },
          { cells: { c0: 'SpaceX (2026)', c1: '$135.00', c2: '$150.00', c3: '$160.95' } },
          { cells: { c0: 'SK hynix (2026)', c1: '$149.00', c2: '$170.00', c3: '$168.01' } },
          { cells: { c0: 'Anthropic (2026)', c1: '$83.00', c2: '$111.50', c3: '$97.17' }, emphasis: true },
        ]}
      />
      <p>
        The gap between the IPO price and the first trade goes to whoever was allocated shares
        at the IPO price. Six first trades were more than 30% above it: Cerebras by 89.2%,
        Coupang by 81.4%, Rivian by 36.9%, Alibaba by 36.3%, Visa by 35.2% and Anthropic by
        34.3%. Uber was the only one whose first trade was below its IPO price.
      </p>

      <h2>The day the first-day close gave way</h2>
      <DataTable
        minWidth="541px"
        caption="The date each one first closed below its first-day close"
        columns={[
          { key: 'c0', label: 'Company', width: '22.8%' },
          { key: 'c1', label: 'First close below its first-day close', alignRight: true, width: '59.8%' },
          { key: 'c2', label: 'That close', numeric: true, width: '17.4%' },
        ]}
        rows={[
          { cells: { c0: 'Visa', c1: '6 Oct 2008', c2: '$55.38' } },
          { cells: { c0: 'General Motors', c1: '22 Nov 2010', c2: '$34.08' } },
          { cells: { c0: 'Facebook', c1: '21 May 2012', c2: '$34.03' } },
          { cells: { c0: 'Alibaba', c1: '22 Sep 2014', c2: '$89.89' } },
          { cells: { c0: 'Uber', c1: '13 May 2019', c2: '$37.10' } },
          { cells: { c0: 'Coupang', c1: '12 Mar 2021', c2: '$48.47' } },
          { cells: { c0: 'Rivian', c1: '17 Dec 2021', c2: '$97.70' } },
          { cells: { c0: 'Arm', c1: '15 Sep 2023', c2: '$60.75' } },
          { cells: { c0: 'Lineage', c1: '23 Sep 2024', c2: '$80.65' } },
          { cells: { c0: 'Medline', c1: '18 Dec 2025', c2: '$39.50' } },
          { cells: { c0: 'Cerebras', c1: '15 May 2026', c2: '$279.72' } },
          { cells: { c0: 'SpaceX', c1: '22 Jun 2026', c2: '$154.60' } },
          { cells: { c0: 'SK hynix', c1: '13 Jul 2026', c2: '$152.35' } },
          { cells: { c0: 'Anthropic', c1: '20 Nov 2026', c2: '$88.91' }, emphasis: true },
        ]}
      />
      <p>
        Eight of the 13 did it the very next trading day, and so did Anthropic. Only three took
        more than a week: Rivian, on its 26th trading day after the first, Lineage on its 41st
        and Visa on its 139th.
      </p>

      <h2>What happened next</h2>
      <DataTable
        minWidth="564px"
        caption="Both measured from the first-day close"
        columns={[
          { key: 'c0', label: 'Company', width: '21.9%' },
          { key: 'c1', label: 'Lowest close in its first year', numeric: true, width: '46.2%' },
          { key: 'c2', label: 'Close on 20 Nov 2026', numeric: true, width: '31.9%' },
        ]}
        rows={[
          { cells: { c0: 'Visa', c1: '−24.9%', c2: '+2,745%' } },
          { cells: { c0: 'General Motors', c1: '−42.3%', c2: '+130.2%' } },
          { cells: { c0: 'Facebook', c1: '−53.6%', c2: '+1,367%' } },
          { cells: { c0: 'Alibaba', c1: '−35.1%', c2: '−13.6%' } },
          { cells: { c0: 'Uber', c1: '−64.3%', c2: '+52.7%' } },
          { cells: { c0: 'Coupang', c1: '−64.6%', c2: '−71.0%' } },
          { cells: { c0: 'Rivian', c1: '−79.5%', c2: '−89.7%' } },
          { cells: { c0: 'Arm', c1: '−24.7%', c2: '+139.3%' } },
          { cells: { c0: 'Lineage', c1: '−49.4%', c2: '−61.4%' } },
          { cells: { c0: 'Medline', c1: '−22.8%', c2: '−9.7%' } },
          { cells: { c0: 'Cerebras', c1: '−73.7%', c2: '−73.4%' } },
          { cells: { c0: 'SpaceX', c1: '−32.7%', c2: '−20.6%' } },
          { cells: { c0: 'SK hynix', c1: '−38.4%', c2: '−38.4%' } },
        ]}
      />
      <p>
        Both columns are measured from the first-day close. Medline, Cerebras, SpaceX and SK
        hynix have traded for less than a year, so their figure is the lowest close so far.
      </p>

      <h2>Visa: listed into a crisis</h2>
      <p>
        Visa priced its IPO at $44 on 18 March 2008, two days after JPMorgan Chase announced it
        would buy Bear Stearns, with the Federal Reserve agreeing to fund up to $30 billion of
        Bear Stearns’ less liquid assets. The first day closed at $56.50. The shares first
        closed below that on 6 October 2008, at $55.38, and closed at $42.42 on 20 January 2009,
        their lowest close ever and 24.9% below the first-day close. Today they are 2,745% above
        it.
      </p>

      <h2>Facebook: the debut that broke</h2>
      <p>
        Facebook’s first day went wrong at the opening. The SEC later found that “a design
        limitation in NASDAQ’s system to match IPO buy and sell orders caused disruptions to the
        Facebook IPO”, and Nasdaq paid a $10 million penalty, “the largest ever against an
        exchange”. It had also set aside up to $62 million to compensate trading firms for the
        failures, under a plan the SEC approved.
      </p>
      <p>
        The shares opened at $42.05, closed the first day at $38.23 and the second at $34.03,
        below the $38 IPO price. On 16 August 2012, the 91st day, 271,123,815 shares held by
        early investors became free to sell under Facebook’s prospectus; that day the shares
        closed at $19.87. On 4 September they closed at $17.73, their lowest, 53.6% below the
        first-day close. The first close back above $38 came on 2 August 2013, at $38.05, more
        than 14 months after the listing. Today the shares are 1,367% above their first-day
        close.
      </p>

      <h2>Rivian: up 70.8% in four trading days, then down 89.7%</h2>
      <p>
        Rivian’s first trade was $106.75, 36.9% above its $78 IPO price, and it closed its first
        day at $100.73. Four trading days later it closed at $172.01, 70.8% above that. It first
        closed below its first-day close on 17 December 2021, at $97.70, and below its IPO price
        on 18 January 2022. Its lowest close in the first year was $20.60, 79.5% below the
        first-day close, and on 20 November 2026 it closed at $10.33, 89.7% below it.
      </p>

      <h2>SpaceX: the one still running</h2>
      <p>
        SpaceX’s first trade was $150.00, against an IPO price of $135, and it closed its first
        day at $160.95. Two trading days later it closed at $201.80, its highest close. From
        there:
      </p>
      <ul>
        <li>
          <strong>22 June:</strong> first close below its first-day close, at $154.60.
        </li>
        <li>
          <strong>16 July:</strong> first close below its IPO price, at $131.11.
        </li>
        <li>
          <strong>5 August:</strong> its lowest close, $108.27, 32.7% below its first-day close.
        </li>
        <li>
          <strong>5 October:</strong> back above its first-day close, at $171.09.
        </li>
        <li>
          <strong>20 November:</strong> $127.79, 20.6% below its first-day close.
        </li>
      </ul>
      <p>
        Its prospectus releases the shares under its 180-day lock-up in stages, the last of them
        on 8 December 2026. Its founder’s shares are locked for 366 days.
      </p>

      <h2>What came after: regulators and courts</h2>
      <p>
        Several of the 13 have a second story behind the share price, involving regulators,
        courts or a government. These are the outcomes on the record:
      </p>
      <ul>
        <li>
          <strong>Facebook:</strong> beyond Nasdaq’s penalty, the shareholders’ lawsuit over the
          IPO was settled for $35 million in cash.
        </li>
        <li>
          <strong>Alibaba:</strong> in January 2015 a paper posted on the website of China’s
          State Administration for Industry and Commerce referred to a meeting between Alibaba
          and regulators in July 2014, two months before its listing. Shareholders sued. In
          April 2019 Alibaba agreed to pay $250 million to settle; the settlement “does not
          constitute an admission or finding that the claims asserted had any merit”.
        </li>
        <li>
          <strong>Uber:</strong> in 2024 a shareholders’ lawsuit over the IPO documents was
          settled for $200 million.
        </li>
        <li>
          <strong>Rivian:</strong> in October 2025 Rivian agreed to pay $250 million to settle a
          lawsuit brought for buyers of its shares between 10 November 2021 and 10 March 2022.
          It “denies the allegations in the suit”.
        </li>
        <li>
          <strong>Coupang:</strong> a lawsuit over its IPO was dismissed in September 2025.
        </li>
        <li>
          <strong>Lineage:</strong> a lawsuit over its IPO documents was pending in federal
          court in Michigan at the plaintiffs’ lawyers’ last update, in February 2026.
        </li>
        <li>
          <strong>General Motors:</strong> the US Treasury agreed to sell 358,546,795 of its own
          GM shares in the IPO, at $33. When it sold its last shares, on 9 December 2013, it
          said it had recouped $39 billion from its original investment in GM.
        </li>
        <li>
          <strong>Cerebras:</strong> it first filed to list in September 2024, while a US
          national security committee, CFIUS, was reviewing an investment by G42, a partner
          headquartered in the United Arab Emirates. In March 2025, after G42’s role was cut
          back, CFIUS let Cerebras withdraw the notice. Cerebras withdrew its filing in October
          2025 and listed in May 2026.
        </li>
      </ul>

      <h2>Where Anthropic is</h2>
      <p>
        Anthropic closed at $88.91 on 20 November, 8.5% below its first-day close and 7.1% above
        its $83.00 IPO price. The first of its 23 lock-up release dates is 15 December 2026, a
        week after SpaceX’s last. Every date is listed in <Link href="/articles/anthropic-lock-up-dates">Anthropic’s lock-up: the 23 dates its shareholders can start selling</Link>.
      </p>

      <h2>What this cannot tell you</h2>
      <p>
        Thirteen companies are a small group, and each listed in a different market, from Visa
        in a financial crisis in 2008 to SK hynix in 2026. Size is the only thing they share.
        The tables record what happened to each of them; they say nothing about what Anthropic’s
        shares will do.
      </p>
      <p>
        Information only. This is general information, not financial advice, and does not take
        into account your objectives, financial situation or needs.
      </p>
    </>
  ),
  'salesforce-q3-fy27-results': () => (
    <>

      <h2>The short version</h2>
      <p>
        Salesforce, which sells software that companies use to manage their sales, customer
        service and marketing, reported its results for the three months to 31 October 2026, the
        third quarter of its financial year, after the market closed on 2 December. In short:
      </p>
      <ul>
        <li>
          <strong>Revenue:</strong> $11,630 million, up 13% from $10,259 million a year earlier,
          and above analysts’ forecasts.
        </li>
        <li>
          <strong>Without Informatica:</strong> a year earlier Salesforce did not yet own
          Informatica, a data company it bought in November 2025, which added $470 million.
          Leaving that out, revenue rose 8.8%, faster than the 6.4% of the quarter before.
        </li>
        <li>
          <strong>Profit:</strong> net income fell 2%, to $2,034 million, while earnings per
          share rose 13%, because Salesforce has 14% fewer shares after a $25 billion buyback
          paid for with borrowed money.
        </li>
        <li>
          <strong>The forecast:</strong> revenue of $12.14 billion to $12.29 billion for the
          quarter to January, up 8% to 10%, below what analysts expected. It also expects its
          signed contracts for the next 12 months to grow about 9%, down from 14%.
        </li>
        <li>
          <strong>The shares:</strong> down 4.9% on 3 December, to $182.88, while the S&P 500
          rose 0.1%.
        </li>
      </ul>
      <p>
        All figures are in US dollars.
      </p>

      <h2>The quarter against a year earlier</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="The quarter against a year earlier"
        columns={[
          { key: 'c0', label: 'Measure', width: '40%' },
          { key: 'c1', label: 'Aug–Oct 2026', numeric: true, width: '20%' },
          { key: 'c2', label: 'A year earlier', numeric: true, width: '20%' },
          { key: 'c3', label: 'Change', numeric: true, width: '20%' },
        ]}
        rows={[
          { cells: { c0: 'Revenue', c1: '$11,630M', c2: '$10,259M', c3: '+13%' } },
          { cells: { c0: 'Operating income', c1: '$2,657M', c2: '$2,188M', c3: '+21%' } },
          { cells: { c0: 'Operating margin', c1: '22.8%', c2: '21.3%', c3: '+1.5 points' } },
          { cells: { c0: 'Net income', c1: '$2,034M', c2: '$2,086M', c3: '−2%' } },
          { cells: { c0: 'Earnings per share', c1: '$2.47', c2: '$2.19', c3: '+13%' } },
          { cells: { c0: 'Adjusted earnings per share', c1: '$4.14', c2: '$3.25', c3: '+27%' } },
        ]}
      />
      <p>
        Adjusted earnings per share is Salesforce’s own measure. It leaves out the cost of the
        shares it pays its staff in, $1.21 a share this quarter, and an accounting charge for
        the companies it has bought, $0.56 a share, among other items.
      </p>
      <p>
        Subscription and support revenue, the fees customers pay for its software, rose 14% to
        $11,100 million and was 95% of the total.
      </p>

      <h2>How much of the growth was bought</h2>
      <p>
        Salesforce bought Informatica, which helps companies organise and move their data, in
        November 2025. It was not part of Salesforce a year earlier, so this quarter’s 13%
        compares a larger company with a smaller one. Salesforce says Informatica added $470
        million of revenue in the quarter.
      </p>
      <p>
        Leaving that out, revenue rose 8.8%. Done the same way, the quarter before grew 6.4%:
        $11,345 million less Informatica’s $456 million, against $10,236 million. That is the
        speed-up Salesforce had promised. “The reacceleration in organic growth that we have
        committed to is here,” its finance chief, Robin Washington, said on the call. The 8.8%
        still includes two smaller companies Salesforce bought in September 2026: Fin, a maker
        of AI agents for customer service, for $3.4 billion, and Contentful, which helps
        companies manage the content on their websites and apps, for $1.5 billion. Salesforce
        does not give their revenue separately, and its quarterly report calls Fin’s results
        “not material”.
      </p>
      <p>
        By business, the larger part, its applications such as its sales and service software,
        grew 9% at constant exchange rates. The rest, its data, platform and other services,
        which now includes Informatica, grew 26%.
      </p>

      <h2>Why earnings per share rose while profit fell</h2>
      <p>
        In March 2026 Salesforce borrowed $25.0 billion by selling bonds and used the money to
        buy back its own shares. It bought about 133 million shares at an average of $187.91
        each, and the purchase was completed in October. On average it had 823 million shares in
        the quarter, against 952 million a year earlier, 14% fewer.
      </p>
      <p>
        That has two effects. The borrowing raised Salesforce’s interest bill to $467 million in
        the quarter from $67 million, so a 21% rise in operating income became an 8% rise in
        profit before tax, to $2,717 million. The tax charge then rose to $683 million from $426
        million, and net income fell 2%. But the profit is now divided among fewer shares, so
        earnings per share rose 13%, and adjusted earnings per share 27%.
      </p>
      <p>
        Profit also included $482 million of gains on Salesforce’s investments in other
        companies, up from $263 million. Those gains come and go with the value of the companies
        it has invested in; Salesforce’s own forecasts assume none.
      </p>
      <p>
        Salesforce’s borrowing stood at $39.3 billion at the end of October, against $14.4
        billion at the end of January.
      </p>

      <h2>Why the shares fell</h2>
      <p>
        The quarter beat Salesforce’s own forecast. The next one is the problem. Salesforce
        expects revenue of $12.14 billion to $12.29 billion for the three months to January
        2027, up 8% to 10%. A year earlier that quarter already included $399 million from
        Informatica, so its boost to growth largely drops out from here.
      </p>
      <p>
        It also expects its current remaining performance obligation, the revenue it is owed
        under signed contracts over the next 12 months, to grow about 9%, or about 10% at
        constant exchange rates. This quarter it grew 14% to $33.6 billion, or 15% at constant
        exchange rates. Investors watch this figure because it shows what is already signed for
        the year ahead.
      </p>
      <p>
        Washington gave three reasons on the call for the slowdown. Informatica takes about 4
        points off the growth rate, as it is now in the year-earlier figure. The timing of early
        renewals is hard to predict. And more of Salesforce’s newer products, such as Fin, are
        paid for as customers use them, which does not show up in this measure. Its president
        and chief operating officer, Miguel Milano, said about $2 billion of contracts come up
        for renewal in February, and that “some customers may want to do it, some customers may
        want to wait until the renewal date.”
      </p>

      <h2>Against what analysts expected</h2>
      <p>
        Analysts had expected adjusted earnings per share of $3.44 and revenue of $11.47
        billion, according to LSEG data reported by CNBC. Salesforce reported $4.14 and $11,630
        million.
      </p>
      <p>
        For the quarter to January, analysts had expected adjusted earnings per share of $3.55
        and revenue of $12.34 billion. Salesforce forecast $3.39 to $3.41 and $12.14 billion to
        $12.29 billion, both below. Analysts polled by StreetAccount had expected the growth in
        signed contracts to be about 11%, against Salesforce’s 9%.
      </p>

      <h2>What Salesforce now expects</h2>
      <p>
        In August Salesforce forecast revenue of $11.42 billion to $11.50 billion for this
        quarter. It reported $11,630 million, about $170 million above the middle of that range.
        For the full year it raised the middle of its revenue forecast by $75 million:
      </p>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="What Salesforce now expects"
        columns={[
          { key: 'c0', label: 'Year to January 2027', width: '40%' },
          { key: 'c1', label: 'August forecast', numeric: true, width: '30%' },
          { key: 'c2', label: 'December forecast', numeric: true, width: '30%' },
        ]}
        rows={[
          { cells: { c0: 'Revenue', c1: '$46.1B to $46.4B', c2: '$46.25B to $46.40B' } },
          { cells: { c0: 'Operating margin (adjusted)', c1: '34.3%', c2: '34.3%' } },
        ]}
      />
      <p>
        The raise is smaller than the amount by which this quarter beat Salesforce’s forecast.
        Salesforce said a stronger US dollar would reduce the boost it gets from converting
        foreign sales into dollars; measured at constant exchange rates, it raised the middle of
        its forecast by $175 million.
      </p>

      <h2>Cash and what it is buying</h2>
      <p>
        Salesforce’s free cash flow, the cash from its operations less what it spends on
        equipment, was $1,466 million in the quarter, down 33% from $2,177 million. Salesforce
        bills most customers once a year, mostly in its fourth quarter, and collects most of the
        cash in its first, so its second or third quarter is usually its smallest for cash. Its
        quarterly report adds that interest on the money it borrows can also weigh on cash from
        operations. Over the nine months to October free cash flow was $9,120 million, against
        $9,079 million a year earlier, and Salesforce kept its forecast of about 4% to 5% growth
        for the year. It paid $366 million in dividends in the quarter.
      </p>
      <p>
        In October Salesforce also agreed to buy Braze, which helps companies send messages to
        their customers, for $47.50 a share in cash, about $6.0 billion in all. It expects the
        deal to close in its next financial year, which starts in February 2027, and to pay for
        it with cash it already has.
      </p>

      <h2>How the shares reacted</h2>
      <p>
        Salesforce closed at $192.37 on 2 December, before its results. Its shares were down
        more than 10% before the market opened on 3 December, CNBC reported. They opened at
        $172.44, fell as low as $167.88, 12.7% below the previous close, and then recovered to
        close at $182.88, down 4.9%. The S&P 500 rose 0.1% and the Nasdaq Composite 0.3% the
        same day.
      </p>
      <p>
        The next day, 4 December, the shares fell another 1.4%, to $180.23, on a day the S&P 500
        fell 1.5% and the Nasdaq Composite 2.4%. That leaves them 32.0% lower since the end of
        2025 and 51.0% below their record close of $367.87 on 4 December 2024. They are 20.1%
        above their lowest close this year, $150.12 on 22 June 2026.
      </p>

      <h2>How Salesforce shares usually react to results</h2>
      <p>
        We measured all 43 of Salesforce’s results releases before this one, from February 2016
        to August 2026. Salesforce reports after the market closes, so we compared the close on
        the next day with the close on the day it reported.
      </p>
      <ul>
        <li>
          The middle move, up or down, was <strong>3.7%</strong>.
        </li>
        <li>
          15 of the 43 moved the shares by 5% or more, and 8 by 10% or more.
        </li>
        <li>
          The largest fall was <strong>19.7%</strong> in May 2024.
        </li>
        <li>
          The largest rise was <strong>26.0%</strong> in August 2020.
        </li>
        <li>
          The shares rose after 23 of the 43 and fell after 20.
        </li>
        <li>
          The results before this one, in August 2026, sent the shares up{' '}
          <strong>22.6%</strong>, their second-largest rise on results in that time.
        </li>
      </ul>
      <p>
        So a 4.9% fall is larger than Salesforce’s usual move: 15 of the 43 earlier results
        moved the shares more.
      </p>

      <h2>How far Salesforce has fallen before</h2>
      <p>
        Counting dividends, Salesforce’s shares have fallen 35% or more eight times since June
        2004, when they began trading and our price history starts. These are measured from a
        record close to the lowest close before the shares got back to it:
      </p>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="How far Salesforce has fallen before"
        columns={[
          { key: 'c0', label: 'Record close', width: '40%' },
          { key: 'c1', label: 'Lowest point', width: '20%' },
          { key: 'c2', label: 'Fall', numeric: true, width: '20%' },
          { key: 'c3', label: 'Back at the record', width: '20%' },
        ]}
        rows={[
          { cells: { c0: 'June 2004', c1: 'August 2004', c2: '−44.2%', c3: 'October 2004' } },
          { cells: { c0: 'November 2004', c1: 'February 2005', c2: '−40.5%', c3: 'July 2005' } },
          { cells: { c0: 'January 2006', c1: 'July 2006', c2: '−48.8%', c3: 'November 2006' } },
          { cells: { c0: 'June 2008', c1: 'November 2008', c2: '−70.5%', c3: 'December 2009' } },
          { cells: { c0: 'July 2011', c1: 'January 2012', c2: '−38.8%', c3: 'April 2012' } },
          { cells: { c0: 'February 2020', c1: 'March 2020', c2: '−35.7%', c3: 'July 2020' } },
          { cells: { c0: 'November 2021', c1: 'December 2022', c2: '−58.6%', c3: 'March 2024' } },
          { cells: { c0: 'December 2024', c1: 'June 2026', c2: '−58.7%', c3: 'Not yet' } },
        ]}
      />
      <p>
        The first seven all got back to their record. The longest took about two and a half
        years, from November 2021 to March 2024. The latest fall, from December 2024 to June
        2026, is the deepest since 2008, and the shares have not yet got back. That is a record
        of what happened, not a guide to what will.
      </p>

      <h2>What comes next</h2>
      <ul>
        <li>
          <strong>Signed contracts.</strong> Whether the growth in contracts for the next 12
          months comes in around 9%, as Salesforce expects, and how many of February’s renewals
          are signed early.
        </li>
        <li>
          <strong>Growth without Informatica.</strong> Whether revenue keeps growing faster once
          Informatica is in the year-earlier figures, from February 2027.
        </li>
        <li>
          <strong>The debt.</strong> How the larger interest bill from the buyback weighs on
          profit.
        </li>
        <li>
          <strong>Braze.</strong> Whether the deal closes in Salesforce’s next financial year,
          as it expects.
        </li>
      </ul>

      <h2>What this cannot tell you</h2>
      <p>
        These are results for one quarter. Forecasts are Salesforce’s own, or analysts’ as
        reported, not ours. The share-price history is a record of what happened before, not a
        prediction. This article is general information and does not take into account your
        objectives, financial situation or needs.
      </p>
    </>
  ),
  'snowflake-q3-fy27-results': () => (
    <>

      <h2>The short version</h2>
      <p>
        Snowflake, which sells a cloud service that companies use to store and analyse their
        data, reported its results for the three months to 31 October 2026, the third quarter of
        its financial year, after the market closed on 2 December. In short:
      </p>
      <ul>
        <li>
          <strong>Revenue:</strong> $1,735 million, up 43% from $1,213 million a year earlier.
          Product revenue, the part customers pay for using the service, rose 45% to $1,682
          million, after 37% in the quarter before.
        </li>
        <li>
          <strong>Almost all of it grown, not bought:</strong> Observe, a company Snowflake
          bought in February 2026, was too small to move the figure. Counting it in the
          year-earlier quarter too, revenue still rose 42.4%.
        </li>
        <li>
          <strong>Profit:</strong> Snowflake still made a loss, of $229 million, smaller than
          the $294 million a year earlier. On its adjusted measure, which leaves out the cost of
          paying staff in shares, it made $0.57 a share, below the $0.60 analysts expected.
        </li>
        <li>
          <strong>The forecast:</strong> Snowflake raised its forecast for the year again, but
          the one for the next quarter implies much slower growth from this quarter’s level than
          a year ago.
        </li>
        <li>
          <strong>The shares:</strong> up about 10% after hours, then 5.1% lower at the close on
          3 December, at $283.61.
        </li>
      </ul>

      <h2>The quarter against a year earlier</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="The quarter against a year earlier"
        columns={[
          { key: 'c0', label: 'Measure', width: '40%' },
          { key: 'c1', label: 'Aug–Oct 2026', numeric: true, width: '20%' },
          { key: 'c2', label: 'A year earlier', numeric: true, width: '20%' },
          { key: 'c3', label: 'Change', width: '20%' },
        ]}
        rows={[
          { cells: { c0: 'Revenue', c1: '$1,735M', c2: '$1,213M', c3: '+43%' } },
          { cells: { c0: 'Product revenue', c1: '$1,682M', c2: '$1,158M', c3: '+45%' } },
          { cells: { c0: 'Operating loss', c1: '−$225M', c2: '−$329M', c3: 'Smaller loss' } },
          { cells: { c0: 'Operating income (adjusted)', c1: '$288M', c2: '$131M', c3: '+119%' } },
          { cells: { c0: 'Net loss', c1: '−$229M', c2: '−$294M', c3: 'Smaller loss' } },
          { cells: { c0: 'Loss per share', c1: '−$0.65', c2: '−$0.87', c3: 'Smaller loss' } },
          { cells: { c0: 'Adjusted earnings per share', c1: '$0.57', c2: '$0.35', c3: '+63%' } },
          { cells: { c0: 'Free cash flow', c1: '$166M', c2: '$114M', c3: '+46%' } },
        ]}
      />
      <p>
        Most of the gap between the loss and the adjusted profit is one cost: Snowflake pays a
        large part of its staff in shares, and it charged <strong>$471 million</strong> for that
        in the quarter, 27% of revenue. The adjusted figures leave it out.
      </p>

      <h2>Growth that kept speeding up</h2>
      <p>
        Snowflake’s product revenue has grown faster from one quarter to the next for a year:
      </p>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="Growth that kept speeding up"
        columns={[
          { key: 'c0', label: 'Quarter to', width: '40%' },
          { key: 'c1', label: 'Product revenue', numeric: true, width: '30%' },
          { key: 'c2', label: 'Growth on a year earlier', numeric: true, width: '30%' },
        ]}
        rows={[
          { cells: { c0: 'October 2025', c1: '$1,158M', c2: '29%' } },
          { cells: { c0: 'July 2026', c1: '$1,492M', c2: '37%' } },
          { cells: { c0: 'October 2026', c1: '$1,682M', c2: '45%' } },
        ]}
      />
      <p>
        Snowflake said the growth came mainly from existing customers using the service more.
        The share of revenue kept from customers it has had for at least two years, counting
        what they added, rose to <strong>129%</strong>, from 125% a year earlier.{' '}
        <strong>906</strong> customers paid it more than $1 million over the past year, up 32%,
        and 78 crossed that mark in the quarter alone.
      </p>
      <p>
        Snowflake charges for use, not for a licence, so a customer who runs more work pays more
        without signing anything new. That is why its revenue can grow faster than its
        contracts, and this quarter it did.
      </p>

      <h2>The contracts did not keep pace</h2>
      <p>
        Snowflake’s signed but not yet earned revenue, which it calls remaining performance
        obligations, was <strong>$9.57 billion</strong>, up 21% on a year earlier. That is less
        than half the speed of product revenue, below the $10.19 billion analysts expected
        (StreetAccount), and lower than the <strong>$9.77 billion</strong> it stood at in
        January.
      </p>
      <p>
        Snowflake’s new finance chief, Brad Floering, said customers decide how much to sign for
        by looking at how much they used in the past year, so contracts follow use rather than
        lead it, and that the quarter’s signings were in line with what Snowflake expected.
        Snowflake expects about 55% of the $9.57 billion to become revenue within 12 months.
      </p>

      <h2>Why the margins got thinner</h2>
      <p>
        Snowflake runs on other companies’ cloud computers, and most of what it costs to serve
        customers is the bill for them. That bill, including the chips used for AI, was{' '}
        <strong>78%</strong> of the cost of product revenue in the quarter, up from 72% a year
        earlier.
      </p>
      <p>
        So on each dollar of product revenue Snowflake kept less: its product gross margin fell
        to <strong>69.2%</strong> from 72.3%, and on its adjusted measure to{' '}
        <strong>72.6%</strong> from 75.9%. It now expects an adjusted product gross margin of
        73.5% for the year, down from 74.0% in September.
      </p>
      <p>
        Floering was direct about the cause: “Much of the strength is attributable to
        outperformance in our AI workload, which carries a lower contribution margin.” In other
        words, the fastest-growing part of the business is the less profitable part, for now.
        Floering pointed out that Snowflake’s product gross margin was 58% in its financial year
        2019 and 75% by 2023, and its chief executive, Sridhar Ramaswamy, listed ways to improve
        it, from better deals with its suppliers to running open-source AI models itself.
      </p>
      <p>
        The rest of the business got leaner. Snowflake added 19 staff in the quarter and 353 so
        far this financial year, against about 1,200 in the same months a year earlier, and its
        adjusted operating margin rose to <strong>16.6%</strong> from 10.8%.
      </p>

      <h2>Why profit per share missed</h2>
      <p>
        Analysts expected adjusted earnings of $0.60 a share (LSEG), and Snowflake made{' '}
        <strong>$0.57</strong>. Its Form 10-Q shows one item the adjusted figure does not
        remove: Snowflake wrote down the value of its stakes in other, private companies by{' '}
        <strong>$48.7 million</strong> in the quarter, against $0.5 million a year earlier.
      </p>
      <p>
        Before tax, that write-down is about 13 cents for each share in the adjusted figure,
        more than the three-cent miss.
      </p>

      <h2>Against what analysts expected</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="Against what analysts expected"
        columns={[
          { key: 'c0', label: 'Measure', width: '40%' },
          { key: 'c1', label: 'Expected', numeric: true, width: '30%' },
          { key: 'c2', label: 'Reported', numeric: true, width: '30%' },
        ]}
        rows={[
          { cells: { c0: 'Revenue', c1: '$1.65B', c2: '$1.74B' } },
          { cells: { c0: 'Product revenue', c1: '$1.59B', c2: '$1.68B' } },
          { cells: { c0: 'Adjusted earnings per share', c1: '$0.60', c2: '$0.57' } },
          { cells: { c0: 'Remaining performance obligations', c1: '$10.19B', c2: '$9.57B' } },
          { cells: { c0: 'Product revenue, next quarter (forecast)', c1: '$1.652B', c2: '$1.719B to $1.724B' } },
        ]}
      />
      <p>
        Revenue and earnings per share are LSEG’s forecasts, reported by CNBC; the contracts
        figure is StreetAccount’s; the two product revenue figures are the forecasts
        SiliconANGLE reported.
      </p>

      <h2>What Snowflake now expects</h2>
      <p>
        For the quarter to January 2027, Snowflake expects product revenue of <strong>$1,719
        million to $1,724 million</strong>, 40% to 41% more than a year earlier. For the whole
        financial year it now expects <strong>$6,232 million</strong>, up from $6,070 million in
        September. Snowflake said Observe adds about one percentage point of the year’s growth.
      </p>
      <p>
        The next-quarter forecast is above analysts’ $1.652 billion. Measured against this
        quarter instead of a year earlier, though, it is growth of only <strong>2.2% to
        2.5%</strong>. A year ago the same quarter grew <strong>5.9%</strong> on the one before.
      </p>
      <p>
        Snowflake has set cautious forecasts before. In September it forecast $1,588 million to
        $1,593 million for this quarter, growth of 6.4% to 6.8% on the quarter before; it
        delivered 12.7%, about $91 million above the middle of its range. Whether the next
        forecast is as cautious is the open question.
      </p>

      <h2>Debt, cash and the new finance chief</h2>
      <p>
        In October Snowflake borrowed <strong>$4.3 billion</strong> by selling bonds that pay no
        interest and can turn into shares, due in 2029 and 2031. It used part of the money to
        buy back some of its older bonds, due in 2027: it paid $548 million for $262 million of
        them, more than twice their face value. Its cash and investments rose to <strong>$7.56
        billion</strong>, from $4.78 billion in January.
      </p>
      <p>
        The same day as its results, Snowflake said its finance chief, Brian Robins, was
        stepping down for personal reasons, after about 15 months in the job. Brad Floering, at
        Snowflake since 2017, took over on 1 December.
      </p>
      <p>
        Snowflake also announced a larger agreement with Microsoft: Snowflake committed to spend
        several billion dollars on Microsoft’s Azure cloud over about five years. That is money
        Snowflake will pay, not revenue it will receive, in return for capacity and Microsoft’s
        help selling.
      </p>

      <h2>How the shares reacted</h2>
      <p>
        Snowflake’s shares closed at <strong>$298.75</strong> on 2 December. After the results
        they rose about 10% in late trading. On 3 December they opened at{' '}
        <strong>$306.61</strong>, 2.6% higher, then turned: they fell as low as $280.55, 6.1%
        down, and closed at <strong>$283.61</strong>, down <strong>5.1%</strong>. The S&P 500
        rose 0.1% that day and the Nasdaq Composite 0.3%.
      </p>
      <p>
        On 4 December the shares rose 3.4% to <strong>$293.19</strong>, while the S&P 500 fell
        1.5% and the Nasdaq 2.4%.
      </p>
      <p>
        This year has swung widely. The shares fell <strong>44.8%</strong> from the end of 2025
        to $121.11 on 10 April, while the S&P 500 was almost flat, then more than tripled, up{' '}
        <strong>204.6%</strong>, to $368.89 on 9 October. They have since fallen 20.5% from
        there, and are up <strong>33.7%</strong> on the year. They remain <strong>27.0%</strong>{' '}
        below their record close of $401.89, on 16 November 2021.
      </p>

      <h2>How Snowflake shares usually react to results</h2>
      <p>
        We measured all 24 of Snowflake’s results releases before this one, from December 2020
        to September 2026. Snowflake reports after the market closes, so we compared the close
        on the next day with the close on the day it reported.
      </p>
      <ul>
        <li>
          The middle move, up or down, was <strong>12.9%</strong>.
        </li>
        <li>
          19 of the 24 moved the shares by 5% or more, and 14 by 10% or more.
        </li>
        <li>
          The largest fall was <strong>18.1%</strong> in February 2024.
        </li>
        <li>
          The largest rise was <strong>36.5%</strong> in May 2026.
        </li>
        <li>
          The shares rose after 15 of the 24 and fell after 9.
        </li>
        <li>
          The results before this one, in September 2026, sent the shares up{' '}
          <strong>16.6%</strong>.
        </li>
      </ul>
      <p>
        So a 5.1% fall is a small move for Snowflake: 19 of the 24 earlier results moved the
        shares more.
      </p>

      <h2>How far Snowflake has fallen before</h2>
      <p>
        Snowflake’s shares have fallen 20% or more three times since they began trading in
        September 2020. These are measured from a record close to the lowest close before the
        shares got back to it:
      </p>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="How far Snowflake has fallen before"
        columns={[
          { key: 'c0', label: 'Record close', width: '40%' },
          { key: 'c1', label: 'Lowest point', width: '20%' },
          { key: 'c2', label: 'Fall', numeric: true, width: '20%' },
          { key: 'c3', label: 'Back at the record', width: '20%' },
        ]}
        rows={[
          { cells: { c0: 'October 2020', c1: 'November 2020', c2: '−21.0%', c3: 'November 2020' } },
          { cells: { c0: 'December 2020', c1: 'May 2021', c2: '−51.7%', c3: 'November 2021' } },
          { cells: { c0: 'November 2021', c1: 'September 2024', c2: '−73.0%', c3: 'Not yet' } },
        ]}
      />
      <p>
        Snowflake has a short history, so there are only three. The third is still running: the
        shares have not been back to their November 2021 record in more than five years, even
        after tripling this year. That is a record of what happened, not a guide to what will.
      </p>

      <h2>What comes next</h2>
      <ul>
        <li>
          <strong>The forecast.</strong> Whether product revenue in the quarter to January again
          comes in well above Snowflake’s own range, as it has this year.
        </li>
        <li>
          <strong>Margins on AI.</strong> Whether the product gross margin stops falling as AI
          work grows, as Snowflake expects.
        </li>
        <li>
          <strong>Contracts.</strong> Whether remaining performance obligations start to grow
          faster again.
        </li>
        <li>
          <strong>The new finance chief.</strong> Floering’s first forecast for a full year
          comes with the next results.
        </li>
      </ul>

      <h2>What this cannot tell you</h2>
      <p>
        These are results for one quarter. Forecasts are Snowflake’s own, or analysts’ as
        reported, not ours. The share-price history is a record of what happened before, not a
        prediction. This article is general information and does not take into account your
        objectives, financial situation or needs.
      </p>
    </>
  ),
  'marvell-q3-fy27-results': () => (
    <>

      <h2>The short version</h2>
      <p>
        Marvell, which designs chips that move data inside and between data centres, reported
        its results for the three months to 31 October 2026, the third quarter of its financial
        year, after the market closed on 1 December. In short:
      </p>
      <ul>
        <li>
          <strong>Revenue:</strong> a record $3,155 million, up 52% from $2,075 million a year
          earlier. Marvell had already given this figure on 2 November, when it announced its
          deal to buy Lumentum.
        </li>
        <li>
          <strong>Data centres:</strong> revenue from data centres rose 75% to $2,650 million,
          84% of the total.
        </li>
        <li>
          <strong>The forecast:</strong> $3.9 billion for the quarter to January, give or take
          5%, against the $3.75 billion analysts expected (LSEG). For its next financial year
          Marvell now expects more than $22 billion.
        </li>
        <li>
          <strong>One customer:</strong> a single customer bought 22% of everything Marvell sold
          in the quarter, twice its share a year earlier, and Marvell gave a customer the right
          to buy up to 59 million of its shares.
        </li>
        <li>
          <strong>The shares:</strong> up 0.2% on 2 December, after opening 5.8% lower. They are
          52.0% below their June record.
        </li>
      </ul>

      <h2>The quarter against a year earlier</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="The quarter against a year earlier"
        columns={[
          { key: 'c0', label: 'Measure', width: '40%' },
          { key: 'c1', label: 'Aug–Oct 2026', numeric: true, width: '20%' },
          { key: 'c2', label: 'A year earlier', numeric: true, width: '20%' },
          { key: 'c3', label: 'Change', numeric: true, width: '20%' },
        ]}
        rows={[
          { cells: { c0: 'Revenue', c1: '$3,155M', c2: '$2,075M', c3: '+52%' } },
          { cells: { c0: 'Data centre revenue', c1: '$2,650M', c2: '$1,518M', c3: '+75%' } },
          { cells: { c0: 'Other revenue', c1: '$505M', c2: '$557M', c3: '−9%' } },
          { cells: { c0: 'Operating income', c1: '$644M', c2: '$358M', c3: '+80%' } },
          { cells: { c0: 'Net income', c1: '$693M', c2: '$1,901M', c3: '−64%' } },
          { cells: { c0: 'Earnings per share', c1: '$0.75', c2: '$2.20', c3: '−66%' } },
          { cells: { c0: 'Adjusted earnings per share', c1: '$1.11', c2: '$0.76', c3: '+46%' } },
        ]}
      />
      <p>
        Net income fell only because a year earlier Marvell sold its automotive ethernet
        business, and that sale added a <strong>$1,830 million</strong> gain to profit in that
        quarter. Adjusted earnings per share, which leaves out such gains and the cost of paying
        staff in shares, rose 46%.
      </p>
      <p>
        The rest of Marvell is shrinking as a share of the whole. Its other markets, which
        include networking for offices, telecoms equipment and consumer devices, brought in 9%
        less than a year earlier, and data centres went from 73% of revenue to 84%.
      </p>

      <h2>What Marvell now expects</h2>
      <p>
        Marvell’s forecast for the quarter to January is <strong>$3.9 billion</strong>, give or
        take 5%. That would be nearly 24% more than this quarter and more than 75% more than a
        year earlier, Marvell said, and it is above the $3.75 billion analysts expected,
        according to LSEG data reported by Reuters.
      </p>
      <p>
        Its chief executive, Matt Murphy, said Marvell expects revenue of more than <strong>$22
        billion</strong> in its next financial year, to January 2028, more than 80% above this
        one. That target was $18 billion at its August results and $20 billion at its investor
        day on 6 October.
      </p>
      <p>
        Marvell gave $3,150 million, give or take 5%, as its forecast for this quarter in
        August, and reported $3,155 million. Its adjusted gross margin was{' '}
        <strong>58.4%</strong>, above the middle of its 57.5% to 58.5% range, though below the
        59.7% of a year earlier. It expects 59.0% to 60.0% next quarter.
      </p>

      <h2>Where Marvell says the growth will come from</h2>
      <p>
        Murphy said: “Against the backdrop of increasing investor concerns regarding the
        sustainability of AI demand, we are seeing the opposite.” For its next financial year,
        to January 2028, he gave these expectations:
      </p>
      <ul>
        <li>
          <strong>Data centres:</strong> revenue up 100%, above the growth of more than 80%
          implied by its investor day outlook in October.
        </li>
        <li>
          <strong>Custom chips:</strong> revenue from chips Marvell designs to a customer’s own
          specification to “more than double,” and then to “more than triple and exceed $12
          billion” the year after.
        </li>
        <li>
          <strong>A new customer:</strong> revenue starting next year from a new custom AI chip,
          which Marvell calls an XPU, for one of the largest buyers, which it calls Tier 1
          customers.
        </li>
        <li>
          <strong>Switching:</strong> its scale-out switching business, chips that connect large
          numbers of servers, to more than double this year and again next year.
        </li>
      </ul>
      <p>
        He also said data centres are starting to use light rather than copper wires to link
        chips within a system: “The transition from copper to optics in scale-up networks is
        happening now.” That is the business Lumentum is in.
      </p>

      <h2>One customer, and a warrant worth $8.1 billion</h2>
      <p>
        Marvell’s Form 10-Q shows how much of the growth comes from a few buyers. One customer,
        which Marvell calls Customer A, bought <strong>22%</strong> of its revenue in the
        quarter, up from 11% a year earlier. A single distributor, which sells Marvell’s chips
        on to others, accounted for <strong>46%</strong>, up from 38%.
      </p>
      <p>
        In the quarter Marvell also gave a customer a warrant: the right to buy up to{' '}
        <strong>59.0 million</strong> Marvell shares at <strong>$206.58</strong> each, over
        seven years. The shares vest mainly as the customer reaches targets for buying
        qualifying products. Marvell valued the warrant at <strong>$8.1 billion</strong>, and it
        will count that value as a reduction in its revenue, little by little, as those products
        are sold. Marvell does not name the customer.
      </p>
      <p>
        That is on top of <strong>$2.0 billion</strong> that NVIDIA paid in March for preferred
        shares in Marvell, which can turn into about 21.8 million ordinary shares at about
        $91.84 each.
      </p>

      <h2>The Lumentum deal, and what it is worth now</h2>
      <p>
        On 2 November Marvell agreed to buy Lumentum, which makes lasers and other parts for
        optical networks, paying entirely in its own shares: <strong>4.5 Marvell shares</strong>{' '}
        for each Lumentum share. At the prices on 28 October, the last trading day before talk
        of a deal began, that valued Lumentum at about <strong>$1,132 a share</strong> and the
        whole business at $115 billion, including its debt. Marvell’s current shareholders would
        own about 67% of the combined company.
      </p>
      <p>
        Because the price is fixed in shares, not dollars, the deal is worth less when Marvell’s
        shares fall. At Marvell’s close on 4 December, 4.5 shares were worth{' '}
        <strong>$683.60</strong>, about 40% less than at the start.
      </p>
      <p>
        With its results, Marvell said it now aims to complete the deal by the end of 2027,
        earlier than the first half of 2028 it gave on 2 November. It expects more than $1
        billion a year of cost savings within a year of completing it, and is aiming for
        adjusted earnings of more than $35 a share in its financial year 2031, against more than
        $30 without Lumentum.
      </p>

      <h2>Cash and returns</h2>
      <p>
        Marvell’s operations brought in a record $775.5 million of cash in the quarter. It spent
        $200 million buying back its own shares, against $1,300 million a year earlier, and paid
        $53.9 million in dividends. It ended October with $3,922 million of cash, against $2,639
        million at the start of its financial year.
      </p>

      <h2>How the shares reacted</h2>
      <p>
        Marvell’s shares rose 6.0% on 1 December, before its results, to{' '}
        <strong>$153.67</strong>. They fell 1.5% in late trading after the results, Reuters
        reported. On 2 December they opened at <strong>$144.70</strong>, 5.8% lower, fell as low
        as $144.00, and then recovered to close at <strong>$153.92</strong>, up{' '}
        <strong>0.2%</strong>. The S&P 500 was flat and the Nasdaq Composite fell 0.4% the same
        day.
      </p>
      <p>
        On 3 December the shares rose 4.9%, and on 4 December they fell 5.9% to{' '}
        <strong>$151.91</strong>.
      </p>
      <p>
        The bigger story is the year. Marvell’s shares more than quadrupled from their low of
        $73.73 on 4 February to a record close of <strong>$316.43</strong> on 4 June. They were
        still at $251.65 on 28 October. By the day the Lumentum deal was announced, 2 November,
        they had fallen <strong>31.9%</strong>, to $171.41, while the Nasdaq Composite fell
        5.2%, and they kept falling to <strong>$122.28</strong> on 20 November, 61.4% below the
        record.
      </p>
      <p>
        They are up <strong>78.8%</strong> on the year, but <strong>52.0%</strong> below that
        record.
      </p>

      <h2>How Marvell shares usually react to results</h2>
      <p>
        We measured all 43 of Marvell’s results releases before this one, from July 2016 to
        August 2026. Marvell reports after the market closes, except once in September 2016,
        when it reported before the open. We compared the close on the next trading day with the
        close before the release.
      </p>
      <ul>
        <li>
          The middle move, up or down, was <strong>5.6%</strong>.
        </li>
        <li>
          24 of the 43 moved the shares by 5% or more, and 13 by 10% or more.
        </li>
        <li>
          The largest fall was <strong>19.8%</strong> in March 2025.
        </li>
        <li>
          The largest rise was <strong>32.4%</strong> in May 2023.
        </li>
        <li>
          The shares rose after 22 of the 43 and fell after 21.
        </li>
      </ul>
      <p>
        So a 0.2% rise is one of Marvell’s smallest moves on results: only 2 of the 43 moved
        less.
      </p>

      <h2>How far Marvell has fallen before</h2>
      <p>
        Counting dividends, Marvell’s shares have fallen 40% or more five times since June 2000,
        when they began trading. These are measured from a record close to the lowest close
        before the shares got back to it:
      </p>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="How far Marvell has fallen before"
        columns={[
          { key: 'c0', label: 'Record close', width: '40%' },
          { key: 'c1', label: 'Lowest point', width: '20%' },
          { key: 'c2', label: 'Fall', numeric: true, width: '20%' },
          { key: 'c3', label: 'Back at the record', width: '20%' },
        ]}
        rows={[
          { cells: { c0: 'September 2000', c1: 'April 2001', c2: '−91.6%', c3: 'November 2005' } },
          { cells: { c0: 'January 2006', c1: 'November 2008', c2: '−86.5%', c3: 'May 2020' } },
          { cells: { c0: 'December 2021', c1: 'January 2023', c2: '−61.9%', c3: 'November 2024' } },
          { cells: { c0: 'January 2025', c1: 'April 2025', c2: '−60.8%', c3: 'April 2026' } },
          { cells: { c0: 'June 2026', c1: 'November 2026', c2: '−61.3%', c3: 'Not yet' } },
        ]}
      />
      <p>
        The first four all got back to their record, but one took more than 14 years, from
        January 2006 to May 2020. The latest fall is as deep as the two before it, and it
        happened in under six months. That is a record of what happened, not a guide to what
        will.
      </p>

      <h2>What comes next</h2>
      <ul>
        <li>
          <strong>The forecast.</strong> Whether revenue in the quarter to January reaches about
          $3.9 billion, and whether the next financial year’s target of more than $22 billion
          holds.
        </li>
        <li>
          <strong>Customer A.</strong> How much of Marvell’s revenue keeps coming from one
          customer, and how the $8.1 billion warrant shows up as lower revenue.
        </li>
        <li>
          <strong>Lumentum.</strong> The shareholder votes and regulators’ approvals, and what
          the deal is worth as Marvell’s shares move.
        </li>
      </ul>

      <h2>What this cannot tell you</h2>
      <p>
        These are results for one quarter. Forecasts are Marvell’s own, or analysts’ as
        reported, not ours. The share-price history is a record of what happened before, not a
        prediction. This article is general information and does not take into account your
        objectives, financial situation or needs.
      </p>
    </>
  ),
  'crowdstrike-q3-fy27-results': () => (
    <>

      <h2>The short version</h2>
      <p>
        CrowdStrike, which sells cybersecurity software that protects computers, cloud systems
        and logins, reported its results for the three months to 31 October 2026, the third
        quarter of its financial year, before the market opened on 23 November. On the same
        morning it agreed to buy Zscaler, which secures network connections. In short:
      </p>
      <ul>
        <li>
          <strong>Revenue:</strong> $1,583 million, up 28% from $1,234 million a year earlier,
          above the $1,523 million to $1,529 million CrowdStrike had forecast in August.
        </li>
        <li>
          <strong>Recurring revenue:</strong> annual recurring revenue (ARR), the yearly value
          of its subscriptions, reached $6.26 billion, up 27%. The quarter added a record{' '}
          <strong>$419.2 million</strong> of it, 58% more than a year earlier.
        </li>
        <li>
          <strong>The forecast:</strong> CrowdStrike now expects to add about $1.46 billion of
          ARR this year, 45% more than last year, against the 34% growth it forecast in August.
        </li>
        <li>
          <strong>Zscaler:</strong> an all-stock deal worth about <strong>$43.9
          billion</strong>, CrowdStrike’s largest.
        </li>
        <li>
          <strong>The shares:</strong> down <strong>8.9%</strong> on 23 November, on a day the
          S&P 500 rose 4.7% and the Nasdaq Composite 6.5%. They have since risen above where
          they were before the results.
        </li>
      </ul>

      <h2>The quarter against a year earlier</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="The quarter against a year earlier"
        columns={[
          { key: 'c0', label: 'Measure', width: '40%' },
          { key: 'c1', label: 'Aug–Oct 2026', numeric: true, width: '20%' },
          { key: 'c2', label: 'A year earlier', numeric: true, width: '20%' },
          { key: 'c3', label: 'Change', width: '20%' },
        ]}
        rows={[
          { cells: { c0: 'Revenue', c1: '$1,583M', c2: '$1,234M', c3: '+28%' } },
          { cells: { c0: 'Subscription revenue', c1: '$1,503M', c2: '$1,169M', c3: '+29%' } },
          { cells: { c0: 'Operating profit (loss)', c1: '−$0.8M', c2: '−$62.2M', c3: 'Smaller loss' } },
          { cells: { c0: 'Adjusted operating income', c1: '$405M', c2: '$265M', c3: '+53%' } },
          { cells: { c0: 'Net income (loss)', c1: '$24.9M', c2: '−$26.8M', c3: 'Turned to a profit' } },
          { cells: { c0: 'Adjusted earnings per share', c1: '$0.34', c2: '$0.24', c3: '+41%' } },
          { cells: { c0: 'Free cash flow', c1: '$474M', c2: '$296M', c3: '+60%' } },
        ]}
      />
      <p>
        CrowdStrike split each share into four in July 2026, and its per-share figures for a
        year earlier are restated on that basis; CrowdStrike puts the rise in adjusted earnings
        per share at 41%, from unrounded figures. Adjusted figures leave out, among other
        things, the cost of paying staff in shares, which is why CrowdStrike shows an adjusted
        operating income of $405 million and an operating loss of $0.8 million for the same
        quarter.
      </p>
      <p>
        Its subscriptions are becoming slightly more profitable: 79% of subscription revenue was
        left after the cost of providing them, against 78% a year earlier, or 82% against 81% on
        CrowdStrike’s adjusted measure.
      </p>
      <p>
        It is still paying for its outage of 19 July 2024, when a faulty update to its software
        crashed Windows computers: costs linked to it were <strong>$11.3 million</strong> this
        quarter, against $26.2 million a year earlier.
      </p>

      <h2>Against what analysts expected</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="Against what analysts expected"
        columns={[
          { key: 'c0', label: 'Measure', width: '40%' },
          { key: 'c1', label: 'Expected', numeric: true, width: '30%' },
          { key: 'c2', label: 'Reported', numeric: true, width: '30%' },
        ]}
        rows={[
          { cells: { c0: 'Revenue', c1: '$1.53B', c2: '$1.58B' } },
          { cells: { c0: 'Adjusted earnings per share', c1: '$0.31', c2: '$0.34' } },
        ]}
      />
      <p>
        Expectations are LSEG’s, as reported by CNBC.
      </p>

      <h2>Recurring revenue, the figure CrowdStrike leads with</h2>
      <p>
        CrowdStrike puts the ARR it adds each quarter, which it calls net new ARR, at the top of
        its results. This quarter’s <strong>$419.2 million</strong> compares with $332.8 million
        in the quarter to July and $265.3 million a year earlier. Its total ARR of $6.26 billion
        was above the $6.19 billion it had forecast for the end of the quarter in August.
      </p>
      <p>
        Much of that comes from Falcon Flex, which lets a customer commit a sum up front and
        spread it across CrowdStrike’s products. ARR from customers on Flex reached{' '}
        <strong>$2.79 billion</strong>, double a year earlier, the company said on the call.
      </p>
      <p>
        The finance chief, Burt Podbere, said CrowdStrike still expects net new ARR to grow at
        least 20% in its next financial year, to January 2028, from this year’s higher level,
        without counting Zscaler.
      </p>

      <h2>Cash</h2>
      <p>
        Cash from CrowdStrike’s operations reached a record $665 million in the quarter, and
        free cash flow, what is left after spending on equipment and similar investment, a
        record $474 million. It ended October with $5.53 billion of cash, cash equivalents and
        restricted cash. In the nine months to October it spent $175.6 million buying back its
        own shares, after none a year earlier.
      </p>

      <h2>What CrowdStrike now expects</h2>
      <p>
        For the quarter to January 2027, CrowdStrike forecasts:
      </p>
      <ul>
        <li>
          revenue of $1,638 million to $1,644 million;
        </li>
        <li>
          adjusted earnings of 36 cents a share;
        </li>
        <li>
          ARR of $6,712 million to $6,716 million at the end of the year, up from the $6,603
          million to $6,612 million it forecast in August.
        </li>
      </ul>
      <p>
        For the whole year it now expects revenue of $6,078 million to $6,084 million, against
        $5,991 million to $6,011 million in August.
      </p>

      <h2>The Zscaler deal</h2>
      <p>
        Zscaler’s shareholders will receive <strong>1.135 CrowdStrike shares</strong> for each
        of theirs. At CrowdStrike’s close on 20 November, that was worth about{' '}
        <strong>$260.41</strong> a Zscaler share, 34% more than Zscaler’s own close that day,
        and about $43.9 billion in all. CrowdStrike’s shareholders would own about 84.1% of the
        combined company.
      </p>
      <p>
        What CrowdStrike says it gets:
      </p>
      <ul>
        <li>
          <strong>Size.</strong> Zscaler had $3.9 billion of ARR at the end of its latest
          quarter, so the combined company would start with more than $10 billion.
        </li>
        <li>
          <strong>Sales.</strong> About $1 billion a year of extra revenue within 30 months of
          completing the deal, from selling each company’s products to the other’s customers.
        </li>
        <li>
          <strong>Costs.</strong> About $500 million a year of savings within 18 to 24 months,
          mainly from data centres and suppliers.
        </li>
      </ul>
      <p>
        Zscaler is growing more slowly. On the same call its chief executive, Jay Chaudhry, said
        its revenue grew 20% in its latest quarter, against CrowdStrike’s 28%. He and his
        affiliates, who hold about 34% of Zscaler, have agreed to vote for the deal. If
        Zscaler’s board backs a rival offer instead, Zscaler would pay CrowdStrike $1.4 billion.
      </p>
      <p>
        CrowdStrike expects to complete the deal in the second half of its next financial year,
        which ends in January 2028.
      </p>
      <p>
        Because the price is fixed in shares, not dollars, it moves with CrowdStrike’s shares.
        At CrowdStrike’s close on 4 December, 1.135 shares were worth <strong>$303.40</strong>,
        about 17% more than when the deal was announced.
      </p>

      <h2>Where the deal would leave CrowdStrike</h2>
      <p>
        Together, CrowdStrike and Zscaler were worth more than $265 billion on the stock market
        at the close on 20 November, CNBC reported, behind Palo Alto Networks at $282 billion.
        Palo Alto has made its own large purchases, including CyberArk for $25 billion. Google
        announced plans to buy Wiz for $32 billion, and Cisco paid about $28 billion for Splunk.
      </p>
      <p>
        Analysts at JPMorgan wrote that Zscaler “could bring more breadth in an era of vendor
        consolidation,” meaning companies buying more of their security from fewer suppliers.
      </p>

      <h2>How the shares reacted</h2>
      <p>
        On 23 November CrowdStrike’s shares opened at <strong>$217.63</strong>, 5.1% below
        Friday’s close of $229.44, fell as low as $200.53, and closed at{' '}
        <strong>$208.97</strong>, down <strong>8.9%</strong>. Zscaler’s shares rose nearly 18%,
        CNBC reported.
      </p>
      <p>
        The wider market went the other way. The S&P 500 rose <strong>4.7%</strong> that day and
        the Nasdaq Composite <strong>6.5%</strong>, after falling 3.7% and 5.3% on 20 November.
      </p>
      <p>
        The fall did not last. The shares closed at $235.24 on 30 November, above where they
        were before the results, rose 13.5% on 3 December, and closed at{' '}
        <strong>$267.31</strong> on 4 December. That is 4.1% below their record close of $278.86
        on 6 October.
      </p>
      <p>
        They are up <strong>128.1%</strong> on the year, and have more than tripled from their
        low of $87.56 on 24 February.
      </p>

      <h2>How CrowdStrike shares usually react to results</h2>
      <p>
        We measured all 30 of CrowdStrike’s results releases before this one, from July 2019 to
        August 2026. Every one came after the market closed; this was the first released before
        the open. We compared the close on the next trading day with the close before the
        release.
      </p>
      <ul>
        <li>
          The middle move, up or down, was <strong>6.2%</strong>.
        </li>
        <li>
          18 of the 30 moved the shares by 5% or more, and 10 by 10% or more.
        </li>
        <li>
          The largest fall was <strong>14.7%</strong> in November 2022.
        </li>
        <li>
          The largest rise was <strong>20.5%</strong> in August 2026, after the last results.
        </li>
        <li>
          The shares rose after 17 of the 30 and fell after 13.
        </li>
      </ul>
      <p>
        So an 8.9% fall is a large move for CrowdStrike, but not an unusual one: 3 of the 30
        earlier releases were followed by bigger falls.
      </p>

      <h2>How far CrowdStrike has fallen before</h2>
      <p>
        CrowdStrike’s shares have fallen 30% or more five times since June 2019, when they began
        trading. These are measured from a record close to the lowest close before the shares
        got back to it:
      </p>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="How far CrowdStrike has fallen before"
        columns={[
          { key: 'c0', label: 'Record close', width: '40%' },
          { key: 'c1', label: 'Lowest point', width: '20%' },
          { key: 'c2', label: 'Fall', numeric: true, width: '20%' },
          { key: 'c3', label: 'Back at the record', width: '20%' },
        ]}
        rows={[
          { cells: { c0: 'August 2019', c1: 'March 2020', c2: '−66.9%', c3: 'June 2020' } },
          { cells: { c0: 'November 2021', c1: 'January 2023', c2: '−67.7%', c3: 'January 2024' } },
          { cells: { c0: 'July 2024', c1: 'August 2024', c2: '−44.4%', c3: 'January 2025' } },
          { cells: { c0: 'February 2025', c1: 'March 2025', c2: '−32.2%', c3: 'May 2025' } },
          { cells: { c0: 'November 2025', c1: 'February 2026', c2: '−37.2%', c3: 'May 2026' } },
        ]}
      />
      <p>
        All five got back to their record, the longest taking just over two years, from November
        2021 to January 2024. The 2024 fall includes the outage of 19 July 2024. That is a
        record of what happened, not a guide to what will.
      </p>

      <h2>What comes next</h2>
      <ul>
        <li>
          <strong>Net new ARR.</strong> Whether the quarter to January brings the year’s net new
          ARR growth to about 45%, as forecast.
        </li>
        <li>
          <strong>Zscaler.</strong> The vote of Zscaler’s shareholders, the regulators’
          approvals, and what the deal is worth as CrowdStrike’s shares move.
        </li>
        <li>
          <strong>Next year.</strong> Whether net new ARR grows at least 20% in the year to
          January 2028, as CrowdStrike expects.
        </li>
      </ul>

      <h2>What this cannot tell you</h2>
      <p>
        These are results for one quarter. Forecasts are CrowdStrike’s own, or analysts’ as
        reported, not ours. The share-price history is a record of what happened before, not a
        prediction. This article is general information and does not take into account your
        objectives, financial situation or needs.
      </p>
    </>
  ),
  'dell-q3-fy27-results': () => (
    <>

      <h2>The short version</h2>
      <p>
        Dell, which makes servers, storage and personal computers, reported its results for the
        three months to 30 October 2026, the third quarter of its financial year, after the
        market closed on 24 November. In short:
      </p>
      <ul>
        <li>
          <strong>Revenue:</strong> a record $54.9 billion, up 103% from $27.0 billion a year
          earlier, and well above the $49.0 billion Dell had forecast in August.
        </li>
        <li>
          <strong>AI servers:</strong> revenue from servers built for artificial intelligence
          (AI) nearly quadrupled, up 291% to $22.0 billion, and Dell ended the quarter with{' '}
          <strong>$132.3 billion</strong> of AI server orders still to deliver.
        </li>
        <li>
          <strong>Personal computers:</strong> revenue rose 3%, and sales to consumers fell 15%.
        </li>
        <li>
          <strong>The forecast:</strong> revenue of $202 billion for the year, up from $192
          billion in August.
        </li>
        <li>
          <strong>The shares:</strong> they opened <strong>9.4%</strong> lower on 25 November
          and closed up <strong>0.6%</strong>. At $355.17 on 4 December they were 39.6% below
          their record close of $588.40 on 17 September.
        </li>
      </ul>

      <h2>The quarter against a year earlier</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="The quarter against a year earlier"
        columns={[
          { key: 'c0', label: 'Measure', width: '40%' },
          { key: 'c1', label: 'Aug–Oct 2026', numeric: true, width: '20%' },
          { key: 'c2', label: 'A year earlier', numeric: true, width: '20%' },
          { key: 'c3', label: 'Change', numeric: true, width: '20%' },
        ]}
        rows={[
          { cells: { c0: 'Revenue', c1: '$54,937M', c2: '$27,005M', c3: '+103%' } },
          { cells: { c0: 'Operating income', c1: '$7,442M', c2: '$2,119M', c3: '+251%' } },
          { cells: { c0: 'Net income', c1: '$5,673M', c2: '$1,548M', c3: '+266%' } },
          { cells: { c0: 'Earnings per share', c1: '$8.82', c2: '$2.28', c3: '+287%' } },
          { cells: { c0: 'Adjusted earnings per share', c1: '$9.45', c2: '$2.59', c3: '+265%' } },
        ]}
      />

      <h2>Against what analysts expected</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="Against what analysts expected"
        columns={[
          { key: 'c0', label: 'Measure', width: '40%' },
          { key: 'c1', label: 'Expected', numeric: true, width: '30%' },
          { key: 'c2', label: 'Reported or forecast', numeric: true, width: '30%' },
        ]}
        rows={[
          { cells: { c0: 'Revenue', c1: '$49.32B', c2: '$54.94B' } },
          { cells: { c0: 'Adjusted earnings per share', c1: '$6.59', c2: '$9.45' } },
          { cells: { c0: 'Personal computer revenue', c1: '$14.33B', c2: '$12.9B' } },
          { cells: { c0: 'Revenue, quarter to January', c1: '$53.61B', c2: '$56.3B' } },
          { cells: { c0: 'Adjusted earnings per share, quarter to January', c1: '$7.50', c2: '$8.40' } },
        ]}
      />
      <p>
        Expectations are LSEG’s, as reported by CNBC. Dell beat on everything except personal
        computers.
      </p>

      <h2>Why Dell’s margin rose</h2>
      <p>
        Dell made more of each dollar of sales, not less, even as lower-margin AI servers grew.
        Its adjusted operating income, which leaves out items such as the cost of paying staff
        in shares, was <strong>14.2%</strong> of revenue, against 9.3% a year earlier. Its
        adjusted operating costs fell to 7% of revenue, the lowest in its 42-year history, the
        finance chief, David Kennedy, said.
      </p>
      <p>
        Kennedy put the rise down mainly to “scale and pricing discipline.” He said most of the
        gains would last, but that margins in the infrastructure business would ease from here,
        as “the benefit from a stronger North America sales mix normalizes.”
      </p>

      <h2>Where the money came from</h2>
      <p>
        Dell has two businesses. The Infrastructure Solutions Group sells servers, networking
        and storage to companies; the Client Solutions Group sells personal computers.
      </p>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="Where the money came from"
        columns={[
          { key: 'c0', label: 'Revenue', width: '40%' },
          { key: 'c1', label: 'Aug–Oct 2026', numeric: true, width: '20%' },
          { key: 'c2', label: 'A year earlier', numeric: true, width: '20%' },
          { key: 'c3', label: 'Change', numeric: true, width: '20%' },
        ]}
        rows={[
          { cells: { c0: 'AI servers', c1: '$22,031M', c2: '$5,641M', c3: '+291%' } },
          { cells: { c0: 'Other servers and networking', c1: '$15,013M', c2: '$4,484M', c3: '+235%' } },
          { cells: { c0: 'Storage', c1: '$4,930M', c2: '$3,982M', c3: '+24%' } },
          { cells: { c0: 'Personal computers for businesses', c1: '$11,300M', c2: '$10,621M', c3: '+6%' } },
          { cells: { c0: 'Personal computers for consumers', c1: '$1,586M', c2: '$1,857M', c3: '−15%' } },
        ]}
      />
      <p>
        The infrastructure business now brings in 76% of Dell’s revenue, and it earned{' '}
        <strong>91%</strong> of the operating income of the two businesses, up from 70% a year
        earlier. Its operating income was 17.0% of its revenue, against 12.4%.
      </p>
      <p>
        Ordinary servers, not just AI ones, more than tripled. Dell said customers are buying
        more servers built around standard processors to run AI work.
      </p>
      <p>
        The personal computer business is the weak part. Its revenue rose 3% to $12.9 billion,
        below the $14.33 billion analysts expected (LSEG), and its operating income fell 6%.
        Customers are putting servers and storage first and delaying some computer upgrades, the
        chief operating officer, Jeff Clarke, said.
      </p>

      <h2>The AI backlog</h2>
      <p>
        Dell took <strong>$60.2 billion</strong> of AI server orders in the quarter, after $60.9
        billion in the quarter to July, and ended with a record <strong>$132.3 billion</strong>{' '}
        still to deliver, up from $95 billion at the end of July. That is six times what it
        delivered this quarter.
      </p>
      <p>
        Clarke said each order is checked for the customer’s access to money, land and power,
        and that no customer had asked to delay an order. Kennedy said Dell lends to some
        customers, only for short periods, and that the money owed to it on such loans rose by
        about $500 million in a quarter when it shipped $22 billion of AI servers.
      </p>

      <h2>Memory prices</h2>
      <p>
        The memory chips in servers, known as DRAM and NAND, have risen sharply in price over
        the past year. Clarke said that is because more of the world’s capacity to make memory
        is going into the memory built into AI chips. Asked whether prices would ease, he said
        “there’s nothing that suggests that we’re going to see price declines in enterprise NAND
        and DRAM for servers.” He added: “We think that crunch continues clearly into ’27.”
      </p>
      <p>
        Higher prices have not stopped customers buying, he said: “I don’t know of a customer
        that’s on the sideline.” Dell says each new server does the work of many old ones, and
        in the quarter it shipped more memory and more storage in each server than a year
        earlier.
      </p>

      <h2>What Dell now expects</h2>
      <p>
        For the quarter to January 2027, Dell forecasts revenue of <strong>$56.3
        billion</strong>, up 69%, and adjusted earnings of $8.40 a share. Analysts expected
        $53.61 billion and $7.50, according to LSEG.
      </p>
      <p>
        For its whole financial year, to January 2027, Dell has raised its forecasts twice in a
        row:
      </p>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="What Dell now expects"
        columns={[
          { key: 'c0', label: 'Forecast for the year', width: '40%' },
          { key: 'c1', label: 'In May', numeric: true, width: '20%' },
          { key: 'c2', label: 'In August', numeric: true, width: '20%' },
          { key: 'c3', label: 'Now', numeric: true, width: '20%' },
        ]}
        rows={[
          { cells: { c0: 'Revenue', c1: '$167.0B', c2: '$192.0B', c3: '$202.0B' } },
          { cells: { c0: 'AI server revenue', c1: '$60.0B', c2: '$74.0B', c3: '$78.0B' } },
          { cells: { c0: 'Adjusted earnings per share', c1: '$17.90', c2: '$25.50', c3: '$29.68' } },
        ]}
      />
      <p>
        Revenue of $202 billion would be 78% more than last year. Dell has not given a forecast
        for its next financial year.
      </p>

      <h2>Cash and returns</h2>
      <p>
        Dell’s operations brought in $4.5 billion of cash in the quarter, and it ended it with
        $16.3 billion in cash and investments, $2 billion more than three months earlier. It
        returned a record <strong>$4.9 billion</strong> to shareholders through buybacks and
        dividends, and its board approved another <strong>$25 billion</strong> of buybacks. In
        the first nine months of its year, cash from operations was $10.8 billion and Dell
        returned $11.2 billion.
      </p>

      <h2>How the shares reacted</h2>
      <p>
        The shares swung sharply in the days around the results:
      </p>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="How the shares reacted"
        columns={[
          { key: 'c0', label: 'Day', width: '40%' },
          { key: 'c1', label: 'Close', numeric: true, width: '30%' },
          { key: 'c2', label: 'Change', numeric: true, width: '30%' },
        ]}
        rows={[
          { cells: { c0: '20 November', c1: '$278.02', c2: '−11.0%' } },
          { cells: { c0: '23 November', c1: '$334.91', c2: '+20.5%' } },
          { cells: { c0: '24 November, before the results', c1: '$295.28', c2: '−11.8%' } },
          { cells: { c0: '25 November, after the results', c1: '$297.06', c2: '+0.6%' } },
        ]}
      />
      <p>
        Dell’s shares rose in late trading after the results, CNBC reported. On 25 November they
        opened at <strong>$267.57</strong>, 9.4% lower, fell as low as $265.00, and then
        recovered to close up <strong>0.6%</strong>. The S&P 500 fell 0.3% and the Nasdaq
        Composite 0.6% that day.
      </p>
      <p>
        By 4 December they had risen to <strong>$355.17</strong>. They are up{' '}
        <strong>182.1%</strong> on the year, from $125.88, but <strong>39.6%</strong> below
        their record close of <strong>$588.40</strong> on 17 September. Between that record and
        20 November they fell by more than half.
      </p>

      <h2>How Dell shares usually react to results</h2>
      <p>
        Dell’s current shares began trading on 28 December 2018. We measured all 31 of its
        results releases since then, before this one, from February 2019 to September 2026. Dell
        reports after the market closes, and we compared the close on the next trading day with
        the close on the day of the release.
      </p>
      <ul>
        <li>
          The middle move, up or down, was <strong>6.8%</strong>.
        </li>
        <li>
          20 of the 31 moved the shares by 5% or more, and 11 by 10% or more.
        </li>
        <li>
          The largest fall was <strong>17.9%</strong> in May 2024.
        </li>
        <li>
          The largest rise was <strong>32.8%</strong> in May 2026.
        </li>
        <li>
          The shares rose after 16 of the 31 and fell after 15.
        </li>
      </ul>
      <p>
        So a 0.6% rise is the smallest move on results since Dell’s shares began trading: none
        of the 31 earlier releases moved them less. The last three, in February, May and
        September 2026, were rises of 21.9%, 32.8% and 15.8%.
      </p>

      <h2>How far Dell has fallen before</h2>
      <p>
        Counting dividends, Dell’s shares have fallen 40% or more four times since December
        2018. These are measured from a record close to the lowest close before the shares got
        back to it:
      </p>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="How far Dell has fallen before"
        columns={[
          { key: 'c0', label: 'Record close', width: '40%' },
          { key: 'c1', label: 'Lowest point', width: '20%' },
          { key: 'c2', label: 'Fall', numeric: true, width: '20%' },
          { key: 'c3', label: 'Back at the record', width: '20%' },
        ]}
        rows={[
          { cells: { c0: 'May 2019', c1: 'March 2020', c2: '−58.6%', c3: 'October 2020' } },
          { cells: { c0: 'February 2022', c1: 'October 2022', c2: '−43.6%', c3: 'September 2023' } },
          { cells: { c0: 'May 2024', c1: 'April 2025', c2: '−59.6%', c3: 'March 2026' } },
          { cells: { c0: 'September 2026', c1: 'November 2026', c2: '−52.7%', c3: 'Not yet' } },
        ]}
      />
      <p>
        The first three all got back to their record, the longest taking almost two years, from
        May 2024 to March 2026. The latest fall happened in about two months. That is a record
        of what happened, not a guide to what will.
      </p>

      <h2>What comes next</h2>
      <ul>
        <li>
          <strong>The backlog.</strong> Whether the $132.3 billion of AI orders turns into
          revenue, and whether new orders keep coming at about $60 billion a quarter.
        </li>
        <li>
          <strong>Margins.</strong> Whether Dell keeps making 14% or more of revenue as
          operating income while AI servers grow.
        </li>
        <li>
          <strong>Personal computers.</strong> Whether customers return to upgrading their
          computers.
        </li>
      </ul>

      <h2>What this cannot tell you</h2>
      <p>
        These are results for one quarter. Forecasts are Dell’s own, or analysts’ as reported,
        not ours. The share-price history is a record of what happened before, not a prediction.
        This article is general information and does not take into account your objectives,
        financial situation or needs.
      </p>
    </>
  ),
  'walmart-q3-fy27-results': () => (
    <>

      <h2>The short version</h2>
      <p>
        Walmart, which runs supermarkets, discount stores and Sam’s Club warehouse clubs,
        reported its results for the three months to 31 October 2026, the third quarter of its
        financial year, before the market opened on 19 November. In short:
      </p>
      <ul>
        <li>
          <strong>Revenue:</strong> $188.8 billion, up 5.2%. Adjusted earnings were 65 cents a
          share, against 64 cents expected (LSEG).
        </li>
        <li>
          <strong>Online:</strong> online sales grew 17% around the world and 23% in Walmart’s
          US stores business.
        </li>
        <li>
          <strong>Advertising:</strong> Walmart’s advertising business grew 25%, and 37% in the
          US.
        </li>
        <li>
          <strong>The forecast:</strong> Walmart raised its forecasts for the year for the
          second quarter in a row.
        </li>
        <li>
          <strong>The shares:</strong> down <strong>1.0%</strong> on 19 November, on a day the
          S&P 500 fell 2.0% and the Nasdaq Composite 2.3%.
        </li>
      </ul>

      <h2>The quarter against a year earlier</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="The quarter against a year earlier"
        columns={[
          { key: 'c0', label: 'Measure', width: '40%' },
          { key: 'c1', label: 'Aug–Oct 2026', numeric: true, width: '20%' },
          { key: 'c2', label: 'A year earlier', numeric: true, width: '20%' },
          { key: 'c3', label: 'Change', numeric: true, width: '20%' },
        ]}
        rows={[
          { cells: { c0: 'Revenue', c1: '$188,835M', c2: '$179,496M', c3: '+5.2%' } },
          { cells: { c0: 'Operating income', c1: '$7,770M', c2: '$6,696M', c3: '+16.0%' } },
          { cells: { c0: 'Net income', c1: '$4,945M', c2: '$6,143M', c3: '−19.5%' } },
          { cells: { c0: 'Earnings per share', c1: '$0.62', c2: '$0.77', c3: '−19.5%' } },
          { cells: { c0: 'Adjusted earnings per share', c1: '$0.65', c2: '$0.62', c3: '+4.8%' } },
        ]}
      />
      <p>
        Net income fell even though operating income rose, because of Walmart’s investments in
        other companies. A year earlier their value rose and added <strong>$2,081
        million</strong> to profit; this quarter they lost $341 million. Adjusted earnings leave
        such gains and losses out, and rose 4.8%.
      </p>
      <p>
        Operating income rose 16.0% partly because a year earlier Walmart took a $0.7 billion
        charge at PhonePe, its Indian payments business. Leaving out that charge and other
        items, and at constant exchange rates, operating income rose 5.5%.
      </p>

      <h2>Against what analysts expected</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="Against what analysts expected"
        columns={[
          { key: 'c0', label: 'Measure', width: '40%' },
          { key: 'c1', label: 'Expected', numeric: true, width: '30%' },
          { key: 'c2', label: 'Reported', numeric: true, width: '30%' },
        ]}
        rows={[
          { cells: { c0: 'Revenue', c1: '$187.27B', c2: '$188.84B' } },
          { cells: { c0: 'Adjusted earnings per share', c1: '$0.64', c2: '$0.65' } },
        ]}
      />
      <p>
        Expectations are LSEG’s, as reported by CNBC.
      </p>

      <h2>Walmart beat its own forecast for the quarter</h2>
      <p>
        In August Walmart said that, at constant exchange rates, sales would grow 3.0% to 3.75%
        this quarter, operating income 2.0% to 4.0%, and adjusted earnings would be 62 to 64
        cents a share. It reported:
      </p>
      <ul>
        <li>
          sales up <strong>4.4%</strong> at constant exchange rates;
        </li>
        <li>
          adjusted operating income up <strong>5.5%</strong> at constant exchange rates;
        </li>
        <li>
          adjusted earnings of <strong>65 cents</strong>.
        </li>
      </ul>

      <h2>The US stores: online sales carried the growth</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="The US stores: online sales carried the growth"
        columns={[
          { key: 'c0', label: 'Walmart’s US stores', width: '40%' },
          { key: 'c1', label: 'Aug–Oct 2026', width: '30%' },
          { key: 'c2', label: 'A year earlier', width: '30%' },
        ]}
        rows={[
          { cells: { c0: 'Sales', c1: '$125.0B', c2: '$120.7B' } },
          { cells: { c0: 'Comparable sales growth, without fuel', c1: '2.9%', c2: '4.5%' } },
          { cells: { c0: 'Of which, from online sales', c1: 'about 5.3 points', c2: 'about 4.4 points' } },
        ]}
      />
      <p>
        Comparable sales, at stores and websites open for a year or more, grew 2.9%. Walmart
        says online sales, including orders picked from its stores for collection or delivery,
        added about 5.3 percentage points of that. So the rest of its comparable sales were
        lower than a year earlier.
      </p>
      <p>
        Part of that is medicines. US rules capping the price of some branded drugs took about
        125 basis points (1.25 percentage points) off the comparison, partly offset by higher
        sales of GLP-1 weight-loss and diabetes drugs. Leaving out health and wellness,
        comparable sales grew 3.6%, the finance chief, John David Rainey, said.
      </p>
      <p>
        The finance chief said the market share Walmart gained in food was “some of the largest
        that we have seen in three years.”
      </p>
      <p>
        Online sales are also making more money. Leaving out advertising, Walmart’s US online
        business is now “pretty close to break-even,” Rainey said.
      </p>

      <h2>The other businesses</h2>
      <ul>
        <li>
          <strong>Memberships:</strong> fees from memberships rose 17% around the world. In the
          quarter Walmart launched a $120-a-year bundle in the US that combines Walmart+ with
          Sam’s Club Plus membership.
        </li>
        <li>
          <strong>Sam’s Club</strong>, Walmart’s US warehouse clubs, sold 10.0% more, but its
          operating income fell 15.8%, partly because of how fees from a new joint membership
          with Walmart+ are split between the two.
        </li>
        <li>
          <strong>International</strong> sales rose 7.0%, or 3.3% at constant exchange rates.
          Flipkart’s Big Billion Days sale in India fell in the next quarter this year, which
          took about 5 percentage points off International’s growth.
        </li>
      </ul>

      <h2>What Walmart now expects</h2>
      <p>
        Walmart raised its forecasts for the year to January 2027 for the second quarter in a
        row. At constant exchange rates:
      </p>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="What Walmart now expects"
        columns={[
          { key: 'c0', label: 'Forecast for the year', width: '40%' },
          { key: 'c1', label: 'February', numeric: true, width: '20%' },
          { key: 'c2', label: 'August', numeric: true, width: '20%' },
          { key: 'c3', label: 'Now', numeric: true, width: '20%' },
        ]}
        rows={[
          { cells: { c0: 'Sales growth', c1: '3.5–4.5%', c2: '4.0–5.0%', c3: '4.9–5.2%' } },
          { cells: { c0: 'Adjusted operating income growth', c1: '6.0–8.0%', c2: '7.0–8.5%', c3: '8.0–8.6%' } },
          { cells: { c0: 'Adjusted earnings per share', c1: '$2.75–2.85', c2: '$2.80–2.87', c3: '$2.84–2.89' } },
        ]}
      />
      <p>
        Costs are a pressure. Rainey said diesel and transport would add more than $2 billion of
        costs this year. Walmart used refunds of tariffs it had paid to cut prices, and now has
        about 7,700 price cuts in its US stores.
      </p>
      <p>
        Walmart is also spending more. Its capital spending so far this year was $22.6 billion,
        against $18.6 billion a year earlier, so its free cash flow fell to $6.8 billion from
        $8.8 billion.
      </p>

      <h2>Buy-backs, dividends and stock</h2>
      <p>
        So far this year Walmart has bought back 67.0 million of its own shares for $7.8
        billion, and has $22.4 billion left of the $30 billion its board approved in February.
        It has paid $5.9 billion in dividends, against $5.6 billion a year earlier. In the
        quarter it borrowed about $6.5 billion by issuing long-term debt.
      </p>
      <p>
        It held $70.6 billion of inventory, $5.3 billion or 8.1% more than a year earlier. In
        the US stores business it rose 5.2%, which Walmart put down to its own plans and to
        higher costs. Its return on investment, a measure of profit against the money put into
        the business, was 15.4%.
      </p>

      <h2>How the shares reacted</h2>
      <p>
        On 19 November Walmart’s shares opened at <strong>$123.64</strong>, 2.9% below the
        previous close of $127.36, and closed at <strong>$126.04</strong>, down{' '}
        <strong>1.0%</strong>. It was a weak day for the market: the S&P 500 fell{' '}
        <strong>2.0%</strong> and the Nasdaq Composite <strong>2.3%</strong>.
      </p>
      <p>
        The two results before this one went worse for the shares: they fell 7.3% in May and
        9.2% in August. After August they fell to <strong>$102.63</strong> on 27 August, their
        lowest close this year.
      </p>
      <p>
        At <strong>$126.76</strong> on 4 December they are up <strong>13.8%</strong> on the year
        and 23.5% above that low, and 5.5% below their record close of <strong>$134.20</strong>{' '}
        on 19 May.
      </p>

      <h2>How Walmart shares usually react to results</h2>
      <p>
        We measured all 43 of Walmart’s results releases before this one, from February 2016 to
        August 2026. Walmart reports before the market opens, so we compared the close on the
        day of the release with the close the day before.
      </p>
      <ul>
        <li>
          The middle move, up or down, was <strong>3.0%</strong>.
        </li>
        <li>
          16 of the 43 moved the shares by 5% or more, and 3 by 10% or more.
        </li>
        <li>
          The largest fall was <strong>11.4%</strong> in May 2022.
        </li>
        <li>
          The largest rise was <strong>10.9%</strong> in November 2017.
        </li>
        <li>
          The shares rose after 21 of the 43 and fell after 22.
        </li>
      </ul>
      <p>
        So a 1.0% fall is a small move for Walmart: 5 of the 43 earlier releases moved the
        shares less.
      </p>

      <h2>How far Walmart has fallen before</h2>
      <p>
        Counting dividends, Walmart’s shares have fallen 30% or more seven times since August
        1972, as far back as our price history goes. These are measured from a record close to
        the lowest close before the shares got back to it:
      </p>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="How far Walmart has fallen before"
        columns={[
          { key: 'c0', label: 'Record close', width: '40%' },
          { key: 'c1', label: 'Lowest point', width: '20%' },
          { key: 'c2', label: 'Fall', numeric: true, width: '20%' },
          { key: 'c3', label: 'Back at the record', width: '20%' },
        ]}
        rows={[
          { cells: { c0: 'November 1972', c1: 'December 1974', c2: '−77.0%', c3: 'October 1977' } },
          { cells: { c0: 'July 1983', c1: 'February 1984', c2: '−31.7%', c3: 'August 1984' } },
          { cells: { c0: 'August 1987', c1: 'December 1987', c2: '−50.6%', c3: 'July 1989' } },
          { cells: { c0: 'July 1990', c1: 'October 1990', c2: '−30.9%', c3: 'February 1991' } },
          { cells: { c0: 'March 1993', c1: 'January 1996', c2: '−42.3%', c3: 'June 1997' } },
          { cells: { c0: 'December 1999', c1: 'October 2000', c2: '−37.5%', c3: 'November 2011' } },
          { cells: { c0: 'January 2015', c1: 'November 2015', c2: '−36.4%', c3: 'October 2017' } },
        ]}
      />
      <p>
        All seven got back to their record, but one took almost 12 years, from December 1999 to
        November 2011. Since the 2015 fall, the deepest has been 25.7%, in 2022. That is a
        record of what happened, not a guide to what will.
      </p>

      <h2>What comes next</h2>
      <ul>
        <li>
          <strong>The holiday quarter.</strong> Whether Flipkart’s Big Billion Days sale, which
          moved into the quarter to January, lifts International’s growth as Walmart expects.
        </li>
        <li>
          <strong>Costs.</strong> Whether diesel and transport costs ease, and how long Walmart
          keeps its price cuts.
        </li>
        <li>
          <strong>Online.</strong> Whether online sales keep growing faster than the rest of
          comparable sales, and become profitable.
        </li>
      </ul>

      <h2>What this cannot tell you</h2>
      <p>
        These are results for one quarter. Forecasts are Walmart’s own, or analysts’ as
        reported, not ours. The share-price history is a record of what happened before, not a
        prediction. This article is general information and does not take into account your
        objectives, financial situation or needs.
      </p>
    </>
  ),
  'home-depot-q3-2026-results': () => (
    <>

      <h2>The short version</h2>
      <p>
        Home Depot, the world’s largest home improvement retailer, reported its results for the
        three months to 1 November 2026, the third quarter of its financial year, before the
        market opened on 17 November. In short:
      </p>
      <ul>
        <li>
          <strong>Sales:</strong> $43.4 billion, up 4.9%. Comparable sales, at stores and
          websites open for a year or more, rose 2.2%.
        </li>
        <li>
          <strong>Profit:</strong> adjusted earnings rose to $3.86 a share from $3.74, against
          $3.84 expected (LSEG).
        </li>
        <li>
          <strong>Margins:</strong> a smaller share of each sale was left as gross profit, 32.8%
          against 33.4%, because of fuel and other costs and the inclusion of GMS, a business it
          bought.
        </li>
        <li>
          <strong>A new chief executive:</strong> Richard McPhail replaced Ted Decker on 23
          November. Decker, back from medical leave, stays as chair.
        </li>
        <li>
          <strong>The forecast:</strong> sales growth for the year raised to the top of its
          range; profit growth set below the middle.
        </li>
        <li>
          <strong>The shares:</strong> down <strong>2.4%</strong> on 17 November, while the S&P
          500 fell 1.0%.
        </li>
      </ul>

      <h2>The quarter against a year earlier</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="The quarter against a year earlier"
        columns={[
          { key: 'c0', label: 'Measure', width: '40%' },
          { key: 'c1', label: 'Aug–Oct 2026', numeric: true, width: '20%' },
          { key: 'c2', label: 'A year earlier', numeric: true, width: '20%' },
          { key: 'c3', label: 'Change', numeric: true, width: '20%' },
        ]}
        rows={[
          { cells: { c0: 'Sales', c1: '$43,398M', c2: '$41,352M', c3: '+4.9%' } },
          { cells: { c0: 'Operating income', c1: '$5,479M', c2: '$5,353M', c3: '+2.4%' } },
          { cells: { c0: 'Net earnings', c1: '$3,713M', c2: '$3,601M', c3: '+3.1%' } },
          { cells: { c0: 'Earnings per share', c1: '$3.72', c2: '$3.62', c3: '+2.8%' } },
          { cells: { c0: 'Adjusted earnings per share', c1: '$3.86', c2: '$3.74', c3: '+3.2%' } },
        ]}
      />
      <p>
        Adjusted earnings leave out the amortisation of intangible assets, such as customer
        relationships, that came with businesses Home Depot has bought.
      </p>
      <p>
        Sales grew faster than comparable sales because of two companies Home Depot bought: GMS,
        a building-materials distributor bought in September 2025, and Mingledorff’s, an
        air-conditioning and heating distributor bought in May 2026.
      </p>
      <p>
        Profit grew more slowly than sales. Operating income was 12.6% of sales, against 12.9% a
        year earlier. Home Depot’s quarterly report puts the lower gross margin down to fuel,
        energy and other costs, and to including GMS for the whole quarter.
      </p>

      <h2>Against what analysts expected</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="Against what analysts expected"
        columns={[
          { key: 'c0', label: 'Measure', width: '40%' },
          { key: 'c1', label: 'Expected', numeric: true, width: '30%' },
          { key: 'c2', label: 'Reported', numeric: true, width: '30%' },
        ]}
        rows={[
          { cells: { c0: 'Revenue', c1: '$42.80B', c2: '$43.40B' } },
          { cells: { c0: 'Adjusted earnings per share', c1: '$3.84', c2: '$3.86' } },
          { cells: { c0: 'Comparable sales growth', c1: '1.8%', c2: '2.2%' } },
        ]}
      />
      <p>
        Expectations for revenue and earnings are LSEG’s, and for comparable sales
        StreetAccount’s, as reported by CNBC.
      </p>

      <h2>More spent per visit, slightly fewer visits</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="More spent per visit, slightly fewer visits"
        columns={[
          { key: 'c0', label: 'Measure', width: '40%' },
          { key: 'c1', label: 'Aug–Oct 2026', numeric: true, width: '30%' },
          { key: 'c2', label: 'A year earlier', numeric: true, width: '30%' },
        ]}
        rows={[
          { cells: { c0: 'Comparable sales growth', c1: '2.2%', c2: '0.2%' } },
          { cells: { c0: 'Comparable customer transactions', c1: '−0.5%', c2: '−1.6%' } },
          { cells: { c0: 'Comparable average ticket', c1: '+3.0%', c2: '+1.8%' } },
          { cells: { c0: 'Average ticket', c1: '$93.09', c2: '$90.39' } },
        ]}
      />
      <p>
        The growth came from each purchase being larger, not from more of them. Customers
        “continue to engage in smaller repair and maintenance projects,” said Billy Bastek, who
        runs merchandising, though purchases over $1,000 rose 4.5% in number, led by power tools
        and appliances.
      </p>
      <p>
        McPhail called it the highest comparable sales growth in four years. Online sales rose
        12.8% and made up 16.5% of sales, and McPhail said online comparable sales grew the most
        in five years.
      </p>
      <p>
        The growth was broad. Of Home Depot’s 16 merchandising departments, 13 grew comparable
        sales. In the US, its Northern and Western divisions grew and its Southern division was
        “essentially flat,” McPhail said, and Mexico, Canada and SRS all grew. Sales to
        professional customers, such as builders and tradespeople, grew in every group of them
        it tracks, Home Depot said.
      </p>
      <p>
        The quarter was uneven. Comparable sales rose 1.1% in August, 3.8% in September and 1.8%
        in October. An analyst on the call asked whether October’s slowdown was linked to the
        rise in mortgage rates during the quarter. McPhail said a rising interest rate
        environment “puts pressure on our customer and our business,” and that the first few
        weeks of November were in line with the forecast.
      </p>

      <h2>What Home Depot now expects</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="What Home Depot now expects"
        columns={[
          { key: 'c0', label: 'Forecast for the year to January 2027', width: '40%' },
          { key: 'c1', label: 'In August', width: '30%' },
          { key: 'c2', label: 'Now', width: '30%' },
        ]}
        rows={[
          { cells: { c0: 'Sales growth', c1: '2.5% to 4.5%', c2: 'about 4.5%' } },
          { cells: { c0: 'Comparable sales growth', c1: 'flat to 2.0%', c2: 'about 1.4%' } },
          { cells: { c0: 'Operating margin', c1: '12.4% to 12.6%', c2: 'about 12.4%' } },
          { cells: { c0: 'Adjusted earnings per share growth', c1: 'flat to 4.0%', c2: 'about 2.0%' } },
        ]}
      />
      <p>
        So Home Depot expects sales at the top of its range but its operating margin at the
        bottom, and adjusted earnings in the middle. McPhail put the margin down to mix: strong
        sales in lower-margin categories, and the air-conditioning businesses it has bought.
      </p>
      <p>
        Adjusted earnings of 2.0% more than last year’s $14.69 would be about $14.98 a share.
        Home Depot has earned $12.22 so far, which leaves about <strong>$2.76</strong> for the
        quarter to January, against $2.70 a year earlier.
      </p>
      <p>
        It also cut its forecast for SRS, its roofing and building-materials distributor, to low
        single-digit growth in sales from businesses it already owned. McPhail said there had
        been two years “with really very little storm seasons,” and the pressure in roofing was
        “almost unprecedented.”
      </p>

      <h2>Why margins need 3% growth</h2>
      <p>
        Home Depot’s costs rise every year with wages and prices, so its sales have to grow by a
        certain amount before costs start to take a smaller share of them. McPhail said it was
        still right “to think of 3% comp as that fulcrum point on operating expense leverage.”
        In other words, at comparable sales growth below about 3%, as this year’s 1.4%, costs
        tend to grow faster than sales.
      </p>
      <p>
        He said Home Depot was choosing to reinvest the savings it makes, because “our
        investments are working.”
      </p>

      <h2>Cash, dividends and debt</h2>
      <p>
        In the quarter Home Depot paid about $2.3 billion in dividends and spent about $955
        million on its stores and other investment. It paused buying back its own shares in
        March 2024 and has not started again; $11.7 billion of the $15.0 billion its board
        approved is unused. In the nine months to November it repaid $4.9 billion of long-term
        debt.
      </p>
      <p>
        It ended the quarter with $27.6 billion of inventory, about $1.4 billion more than a
        year earlier. Its return on invested capital over the past 12 months was 24.5%, against
        26.3% a year earlier, mainly, it said, because pausing buy-backs has left it with more
        equity.
      </p>
      <p>
        It opened a net 8 stores in the quarter, for 2,372 in all. Selling each business’s
        products to the other’s customers, which Home Depot calls cross-selling, is on track to
        reach the $400 million it targeted with SRS for 2026, it said, and it expects to double
        that in 2027.
      </p>

      <h2>The new chief executive</h2>
      <p>
        Ted Decker, chief executive since 2022, had been on medical leave since August, while an
        interim “Office of the CEO” ran the company. On 17 November Home Depot said Decker had
        returned and would step down as chief executive but remain chair of the board. From 23
        November:
      </p>
      <ul>
        <li>
          <strong>Richard McPhail</strong>, the finance chief, became chief executive. He joined
          Home Depot in 2005.
        </li>
        <li>
          <strong>Ann-Marie Campbell</strong> became president and chief operating officer.
        </li>
        <li>
          <strong>Jordan Broggi</strong> became finance chief.
        </li>
      </ul>
      <p>
        “We’re not going to change course,” McPhail told CNBC.
      </p>

      <h2>How the shares reacted</h2>
      <p>
        On 17 November Home Depot’s shares opened at <strong>$335.07</strong>, 3.6% below the
        previous close of $347.51, and closed at <strong>$339.01</strong>, down{' '}
        <strong>2.4%</strong>. The S&P 500 fell 1.0% and the Nasdaq Composite 0.7% that day.
      </p>
      <p>
        By 4 December they had risen to <strong>$356.79</strong>. They are up{' '}
        <strong>3.7%</strong> on the year and 26.9% above their lowest close this year, $281.15
        on 5 October, but still <strong>17.3%</strong> below their record close of{' '}
        <strong>$431.37</strong> on 6 December 2024.
      </p>

      <h2>How Home Depot shares usually react to results</h2>
      <p>
        We measured all 43 of Home Depot’s results releases before this one, from February 2016
        to August 2026. Home Depot reports before the market opens, so we compared the close on
        the day of the release with the close the day before.
      </p>
      <ul>
        <li>
          The middle move, up or down, was <strong>1.6%</strong>.
        </li>
        <li>
          6 of the 43 moved the shares by 5% or more, and none by 10% or more.
        </li>
        <li>
          The largest fall was <strong>8.9%</strong> in February 2022.
        </li>
        <li>
          The largest rise was <strong>5.7%</strong> in November 2021.
        </li>
        <li>
          The shares rose after 18 of the 43 and fell after 25.
        </li>
      </ul>
      <p>
        So a 2.4% fall is a little larger than usual for Home Depot: 17 of the 43 earlier
        releases moved the shares more.
      </p>

      <h2>How far Home Depot has fallen before</h2>
      <p>
        Counting dividends, Home Depot’s shares have fallen 30% or more eight times since
        September 1981, as far back as our price history goes. These are measured from a record
        close to the lowest close before the shares got back to it:
      </p>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="How far Home Depot has fallen before"
        columns={[
          { key: 'c0', label: 'Record close', width: '40%' },
          { key: 'c1', label: 'Lowest point', width: '20%' },
          { key: 'c2', label: 'Fall', numeric: true, width: '20%' },
          { key: 'c3', label: 'Back at the record', width: '20%' },
        ]}
        rows={[
          { cells: { c0: 'September 1983', c1: 'November 1985', c2: '−66.3%', c3: 'May 1987' } },
          { cells: { c0: 'August 1987', c1: 'October 1987', c2: '−53.5%', c3: 'June 1988' } },
          { cells: { c0: 'July 1990', c1: 'October 1990', c2: '−37.5%', c3: 'January 1991' } },
          { cells: { c0: 'December 1992', c1: 'September 1993', c2: '−30.4%', c3: 'May 1996' } },
          { cells: { c0: 'December 1999', c1: 'March 2009', c2: '−70.4%', c3: 'August 2012' } },
          { cells: { c0: 'February 2020', c1: 'March 2020', c2: '−38.0%', c3: 'May 2020' } },
          { cells: { c0: 'December 2021', c1: 'September 2022', c2: '−34.7%', c3: 'March 2024' } },
          { cells: { c0: 'December 2024', c1: 'October 2026', c2: '−31.7%', c3: 'Not yet' } },
        ]}
      />
      <p>
        The latest is still under way: the shares have not been back at their December 2024
        record for almost two years. The seven before it all got back, but one took more than 12
        years, from December 1999 to August 2012. That is a record of what happened, not a guide
        to what will.
      </p>

      <h2>What comes next</h2>
      <ul>
        <li>
          <strong>The new team.</strong> Whether McPhail, Campbell and Broggi keep to the plan,
          as McPhail said they would.
        </li>
        <li>
          <strong>Housing.</strong> Whether higher mortgage rates keep weighing on demand, after
          growth slowed in October.
        </li>
        <li>
          <strong>Margins.</strong> Whether the lower-margin businesses Home Depot has bought
          keep pulling its margins down.
        </li>
      </ul>

      <h2>What this cannot tell you</h2>
      <p>
        These are results for one quarter. Forecasts are Home Depot’s own, or analysts’ as
        reported, not ours. The share-price history is a record of what happened before, not a
        prediction. This article is general information and does not take into account your
        objectives, financial situation or needs.
      </p>
    </>
  ),
  'target-q3-2026-results': () => (
    <>

      <h2>The short version</h2>
      <p>
        Target, which runs more than 2,000 stores across the US, reported its results for the
        three months to 31 October 2026, the third quarter of its financial year, before the
        market opened on 18 November. In short:
      </p>
      <ul>
        <li>
          <strong>Sales:</strong> $27.1 billion, up 7.1%. Comparable sales, at stores and
          websites open for more than a year, rose 5.6%, against 3.8% expected (StreetAccount).
        </li>
        <li>
          <strong>Shoppers:</strong> the number of transactions rose 5.0%. The amount spent on
          each rose 0.6%.
        </li>
        <li>
          <strong>Profit:</strong> earnings of $2.65 a share, against $1.51 a year earlier and
          $2.07 expected (LSEG). Refunds of US tariffs added $0.50 of that.
        </li>
        <li>
          <strong>The forecast:</strong> raised for the second quarter in a row, to sales growth
          of around 6% for the year.
        </li>
        <li>
          <strong>The shares:</strong> up <strong>4.0%</strong> on 18 November, while the S&P
          500 fell 0.2%.
        </li>
      </ul>

      <h2>The quarter against a year earlier</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="The quarter against a year earlier"
        columns={[
          { key: 'c0', label: 'Measure', width: '40%' },
          { key: 'c1', label: 'Aug–Oct 2026', numeric: true, width: '20%' },
          { key: 'c2', label: 'A year earlier', numeric: true, width: '20%' },
          { key: 'c3', label: 'Change', numeric: true, width: '20%' },
        ]}
        rows={[
          { cells: { c0: 'Sales', c1: '$27,067M', c2: '$25,270M', c3: '+7.1%' } },
          { cells: { c0: 'Operating income', c1: '$1,672M', c2: '$948M', c3: '+76.4%' } },
          { cells: { c0: 'Net earnings', c1: '$1,211M', c2: '$689M', c3: '+75.8%' } },
          { cells: { c0: 'Earnings per share', c1: '$2.65', c2: '$1.51', c3: '+74.8%' } },
          { cells: { c0: 'Adjusted earnings per share', c1: '$2.65', c2: '$1.78', c3: '+48.8%' } },
        ]}
      />
      <p>
        A year earlier Target’s adjusted earnings left out costs of a business overhaul; this
        quarter there was nothing to leave out, so the two measures are the same.
      </p>

      <h2>Take out the tariff refunds</h2>
      <p>
        In 2026 Target has been repaid tariffs it paid on imports under the International
        Emergency Economic Powers Act. It counts the refunds as lower costs, so they go straight
        into profit:
      </p>
      <ul>
        <li>
          <strong>This quarter:</strong> $301 million before tax, or $0.50 a share.
        </li>
        <li>
          <strong>This year so far:</strong> about $2.14 a share.
        </li>
      </ul>
      <p>
        Without the refunds, earnings would have been $2.15 a share. That is 21% more than last
        year’s adjusted $1.78.
      </p>

      <h2>Margins, with and without the refunds</h2>
      <p>
        The refunds added 1.1 percentage points to the gross margin, the share of each sale left
        after the cost of the goods. Without them it would have been about 29.4%, against 28.2%
        a year earlier. Target says it was helped by fewer markdowns and lower tariff rates than
        a year earlier, and held back by freight and fuel costs and price cuts.
      </p>
      <p>
        Running costs took a slightly bigger share of sales. Selling, general and administrative
        expenses were 21.9% of sales, against an adjusted 21.3% a year earlier, because of
        higher incentive pay, more hours worked in stores and spending on new and existing
        stores. Even so, the operating margin, the share of sales left as operating profit, rose
        to 6.2% from an adjusted 4.4%. Without the refunds it would have been about 5.1%.
      </p>

      <h2>Against what analysts expected</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="Against what analysts expected"
        columns={[
          { key: 'c0', label: 'Measure', width: '40%' },
          { key: 'c1', label: 'Expected', numeric: true, width: '30%' },
          { key: 'c2', label: 'Reported', numeric: true, width: '30%' },
        ]}
        rows={[
          { cells: { c0: 'Revenue', c1: '$26.56B', c2: '$27.07B' } },
          { cells: { c0: 'Earnings per share', c1: '$2.07', c2: '$2.65' } },
          { cells: { c0: 'Earnings per share without tariff refunds', c1: '', c2: '$2.15' } },
          { cells: { c0: 'Comparable sales growth', c1: '3.8%', c2: '5.6%' } },
        ]}
      />
      <p>
        Expectations for revenue and earnings are LSEG’s, and for comparable sales
        StreetAccount’s, as reported by CNBC. Even without the tariff refunds, earnings were
        above what analysts expected.
      </p>

      <h2>Where the growth came from</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="Where the growth came from"
        columns={[
          { key: 'c0', label: 'Comparable sales', width: '40%' },
          { key: 'c1', label: 'Aug–Oct 2026', numeric: true, width: '30%' },
          { key: 'c2', label: 'A year earlier', numeric: true, width: '30%' },
        ]}
        rows={[
          { cells: { c0: 'All', c1: '+5.6%', c2: '−2.7%' } },
          { cells: { c0: 'Number of transactions', c1: '+5.0%', c2: '−2.2%' } },
          { cells: { c0: 'Amount per transaction', c1: '+0.6%', c2: '−0.5%' } },
          { cells: { c0: 'In stores', c1: '+4.6%', c2: '−3.8%' } },
          { cells: { c0: 'Online', c1: '+9.8%', c2: '+2.4%' } },
        ]}
      />
      <p>
        A year earlier Target’s comparable sales were falling. Now they are growing, mostly
        because more people are shopping there, not because each is spending much more.
      </p>
      <p>
        By category, sales of hardlines, which Target calls Fun 101, rose{' '}
        <strong>26.8%</strong>. Beauty rose 9.1% and food and drink 6.6%. Clothing and
        accessories fell 3.8%. Target said on the call that trading cards made up about 40% of
        Fun 101’s growth so far this year, and that without them it was still “delivering
        double-digit growth.”
      </p>
      <p>
        The chief executive, Michael Fiddelke, said sales slowed “a bit” in October and picked
        up again in November. The merchandising chief, Cara Sylvester, named women’s fashion and
        shoes as the two areas that have lagged, and said Target is cutting the number of styles
        it sells “by approximately 20%.”
      </p>
      <p>
        Sales other than goods, such as advertising and credit card profit-sharing, rose 19.3%.
        Advertising revenue, mostly from Target’s Roundel business, was $296 million, against
        $241 million.
      </p>

      <h2>What Target now expects</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="What Target now expects"
        columns={[
          { key: 'c0', label: 'Forecast for the year to January 2027', width: '40%' },
          { key: 'c1', label: 'In August', width: '30%' },
          { key: 'c2', label: 'Now', width: '30%' },
        ]}
        rows={[
          { cells: { c0: 'Sales growth', c1: 'around 5%', c2: 'around 6%' } },
          { cells: { c0: 'Operating margin', c1: 'around 6%', c2: 'around 6.2%' } },
          { cells: { c0: 'Earnings per share', c1: '$9.90 to $10.90', c2: '$10.65 to $11.40' } },
          { cells: { c0: 'Of which, tariff refunds', c1: 'about $1.65', c2: 'about $2.14' } },
        ]}
      />
      <p>
        The forecasts include only refunds already received, not any future ones.
      </p>
      <p>
        Taking the refunds out, the forecast for earnings is <strong>$8.51 to $9.26</strong> a
        share, against $8.25 to $9.25 in August. So the bottom of the range rose and the top
        barely moved.
      </p>
      <p>
        Target has earned $8.47 a share so far this year, which leaves <strong>$2.18 to
        $2.93</strong> for the quarter to January.
      </p>

      <h2>Stores and shelves</h2>
      <p>
        Target has been spending to make sure what shoppers want is on the shelf. The chief
        operating officer, Lisa Roath, said on-shelf availability “improved by more than a full
        percentage point” from a year earlier. Its automated, “science-led” buying and
        restocking now covers “more than 90%” of what it sells, up from about 40% a year
        earlier.
      </p>
      <p>
        Target spent $1.4 billion on stores and other investment in the quarter, $0.4 billion
        more than a year earlier. This year it has opened stores in 11 new markets.
      </p>
      <p>
        It also plans to spend <strong>$5 billion to $6 billion</strong> on new and remodelled
        stores and other investment in 2027. It has opened 32 new stores this year, its most
        since 2009, the chief operating officer, Lisa Roath, said.
      </p>

      <h2>Cash, dividends and buy-backs</h2>
      <p>
        In the quarter Target paid $527 million in dividends, against $518 million a year
        earlier, after raising its dividend per share by 1.8%. It bought back $251 million of
        its own shares, 1.6 million at an average of $155.49, and has about $8.0 billion left
        under its buy-back programme. The finance chief, Jim Lee, said it expects to buy back a
        similar amount in the quarter to January, in line with keeping its “middle A credit
        ratings.”
      </p>
      <p>
        It held $16.1 billion of inventory, about 8% more than a year earlier, to meet the sales
        it expects over the holidays and to keep its fastest-selling goods on the shelves. Its
        return on invested capital over the past 12 months, after tax, was 16.5%, against 13.4%
        a year earlier.
      </p>

      <h2>How the shares reacted</h2>
      <p>
        On 18 November Target’s shares opened at <strong>$160.99</strong>, 0.9% above the
        previous close of $159.53, rose as high as $171.91, and closed at{' '}
        <strong>$165.93</strong>, up <strong>4.0%</strong>. The S&P 500 fell 0.2% and the Nasdaq
        Composite rose 0.4% that day.
      </p>
      <p>
        By 4 December they had risen to <strong>$176.84</strong>, their highest close this year.
        They are up <strong>80.9%</strong> on the year, but still <strong>33.6%</strong> below
        their record close of <strong>$266.39</strong> on 16 November 2021.
      </p>

      <h2>How Target shares usually react to results</h2>
      <p>
        We measured all 43 of Target’s results releases before this one, from February 2016 to
        August 2026. Target reports before the market opens, so we compared the close on the day
        of the release with the close the day before.
      </p>
      <ul>
        <li>
          The middle move, up or down, was <strong>6.1%</strong>.
        </li>
        <li>
          24 of the 43 moved the shares by 5% or more, and 11 by 10% or more.
        </li>
        <li>
          The largest fall was <strong>24.9%</strong> in May 2022.
        </li>
        <li>
          The largest rise was <strong>20.4%</strong> in August 2019.
        </li>
        <li>
          The shares rose after 21 of the 43 and fell after 22.
        </li>
      </ul>
      <p>
        So a 4.0% rise is a smaller move than usual for Target: 28 of the 43 earlier releases
        moved the shares more.
      </p>

      <h2>How far Target has fallen before</h2>
      <p>
        Counting dividends, Target’s shares have fallen 40% or more six times since February
        1973, as far back as our price history goes. These are measured from a record close to
        the lowest close before the shares got back to it:
      </p>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="How far Target has fallen before"
        columns={[
          { key: 'c0', label: 'Record close', width: '40%' },
          { key: 'c1', label: 'Lowest point', width: '20%' },
          { key: 'c2', label: 'Fall', numeric: true, width: '20%' },
          { key: 'c3', label: 'Back at the record', width: '20%' },
        ]}
        rows={[
          { cells: { c0: 'February 1973', c1: 'December 1974', c2: '−67.7%', c3: 'August 1975' } },
          { cells: { c0: 'September 1987', c1: 'December 1987', c2: '−57.2%', c3: 'July 1989' } },
          { cells: { c0: 'March 2000', c1: 'October 2000', c2: '−40.8%', c3: 'February 2001' } },
          { cells: { c0: 'February 2002', c1: 'October 2002', c2: '−42.6%', c3: 'March 2004' } },
          { cells: { c0: 'July 2007', c1: 'March 2009', c2: '−63.0%', c3: 'August 2012' } },
          { cells: { c0: 'November 2021', c1: 'November 2025', c2: '−64.4%', c3: 'Not yet' } },
        ]}
      />
      <p>
        The latest is still under way: the shares reached their lowest point on 20 November
        2025, at $83.68, and have more than doubled since, but are not back at their 2021
        record. The five before it all got back, the longest taking five years, from July 2007
        to August 2012. That is a record of what happened, not a guide to what will.
      </p>

      <h2>What comes next</h2>
      <ul>
        <li>
          <strong>The holiday quarter.</strong> Whether November’s pick-up lasts through
          Christmas, the quarter that matters most to Target.
        </li>
        <li>
          <strong>Without the refunds.</strong> Whether earnings keep growing once tariff
          refunds stop arriving.
        </li>
        <li>
          <strong>Clothing.</strong> Whether cutting styles in women’s fashion and shoes turns
          those categories around.
        </li>
      </ul>

      <h2>What this cannot tell you</h2>
      <p>
        These are results for one quarter. Forecasts are Target’s own, or analysts’ as reported,
        not ours. The share-price history is a record of what happened before, not a prediction.
        This article is general information and does not take into account your objectives,
        financial situation or needs.
      </p>
    </>
  ),
  'anz-fy26-results': () => (
    <>

      <h2>The short version</h2>
      <p>
        ANZ, one of Australia’s four big banks, reported its results for the year to 30
        September 2026 before the market opened on 9 November. In short:
      </p>
      <ul>
        <li>
          <strong>Profit:</strong> cash profit, the measure ANZ prefers, was <strong>$7,591
          million</strong>, up 31%. Statutory profit was $7,270 million, up 23%.
        </li>
        <li>
          <strong>Why so much:</strong> a year earlier ANZ booked $1,109 million of one-off
          charges, for job cuts, a penalty and write-downs. Without them, cash profit rose{' '}
          <strong>10%</strong>.
        </li>
        <li>
          <strong>Costs:</strong> operating expenses fell 14%. ANZ said it saved $902 million,
          after cutting about 3,500 roles.
        </li>
        <li>
          <strong>Against expectations:</strong> cash profit beat what analysts expected, Citi
          said, as lower costs more than made up for income a little below forecast.
        </li>
        <li>
          <strong>The dividend:</strong> 166 cents for the year, the same as a year earlier,
          with more of it franked.
        </li>
        <li>
          <strong>The shares:</strong> down <strong>3.2%</strong> on 9 November, while the
          S&P/ASX 200 rose 0.1%.
        </li>
      </ul>

      <h2>The year against a year earlier</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="The year against a year earlier"
        columns={[
          { key: 'c0', label: 'Cash profit basis', width: '40%' },
          { key: 'c1', label: 'Year to Sep 2026', numeric: true, width: '20%' },
          { key: 'c2', label: 'Year to Sep 2025', numeric: true, width: '20%' },
          { key: 'c3', label: 'Change', numeric: true, width: '20%' },
        ]}
        rows={[
          { cells: { c0: 'Operating income', c1: '$22,479M', c2: '$21,899M', c3: '+3%' } },
          { cells: { c0: 'Operating expenses', c1: '$11,074M', c2: '$12,880M', c3: '−14%' } },
          { cells: { c0: 'Credit impairment charge', c1: '$582M', c2: '$441M', c3: '+32%' } },
          { cells: { c0: 'Cash profit', c1: '$7,591M', c2: '$5,787M', c3: '+31%' } },
          { cells: { c0: 'Cash earnings per share', c1: '252.6c', c2: '194.7c', c3: '+30%' } },
          { cells: { c0: 'Dividend per share', c1: '166c', c2: '166c', c3: '0%' } },
        ]}
      />
      <p>
        The one-off charges in the year to September 2025 included <strong>$585 million</strong>{' '}
        for staff redundancies, <strong>$271 million</strong> to settle five matters with ASIC,
        the corporate regulator, and <strong>$285 million</strong> to write down ANZ’s stake in
        an Indonesian bank, PT Panin. Together they took $1,109 million off that year’s cash
        profit, leaving it at $5,787 million instead of $6,896 million. Against $6,896 million,
        this year’s $7,591 million is a rise of 10%.
      </p>
      <p>
        Income grew slowly. Net interest income, from lending and deposits, was $17,894 million,
        against $17,961 million, and the net interest margin, what ANZ earns on its lending
        after paying for deposits and other funding, slipped to 1.53% from 1.55%.
      </p>

      <h2>Against what analysts expected</h2>
      <p>
        ANZ’s cash profit beat analysts’ expectations, Citi’s analysts said, with “better cost
        controls more than offsetting slightly below-forecast revenue,” as reported by AAP. It
        was ANZ’s highest cash profit in three years.
      </p>

      <h2>Where the profit came from: lower costs</h2>
      <p>
        Leaving out the one-off charges and changes in exchange rates, ANZ’s expenses fell 7%,
        the finance chief, Farhan Faruqui, said, against the 3% it had first told investors to
        expect.
      </p>
      <p>
        Faruqui said the program “to reduce approximately 3,500 roles and a further 1,000
        managed service contractors,” announced in September 2025, is now complete. The
        cost-to-income ratio, the share of income spent on running the bank, improved by 4.16
        percentage points to 49.26%, he said.
      </p>
      <p>
        In Australian retail banking, revenue rose 5% while costs fell 16%, the chief executive,
        Nuno Matos, said.
      </p>

      <h2>The divisions</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="The divisions"
        columns={[
          { key: 'c0', label: 'Cash profit', width: '40%' },
          { key: 'c1', label: 'Year to Sep 2026', numeric: true, width: '20%' },
          { key: 'c2', label: 'Year to Sep 2025', numeric: true, width: '20%' },
          { key: 'c3', label: 'Change', numeric: true, width: '20%' },
        ]}
        rows={[
          { cells: { c0: 'Australia Retail', c1: '$1,708M', c2: '$771M', c3: '+122%' } },
          { cells: { c0: 'Business & Private Bank', c1: '$1,655M', c2: '$1,456M', c3: '+14%' } },
          { cells: { c0: 'Institutional', c1: '$2,427M', c2: '$2,447M', c3: '−1%' } },
          { cells: { c0: 'New Zealand', c1: '$1,429M', c2: '$1,622M', c3: '−12%' } },
          { cells: { c0: 'Suncorp Bank', c1: '$546M', c2: '$418M', c3: '+31%' } },
          { cells: { c0: 'Pacific', c1: '$48M', c2: '$43M', c3: '+12%' } },
          { cells: { c0: 'Group Centre', c1: '−$222M', c2: '−$970M', c3: '' } },
          { cells: { c0: 'Total', c1: '$7,591M', c2: '$5,787M', c3: '+31%' } },
        ]}
      />
      <p>
        When ANZ set out its plan for 2030 a year ago, Matos said, it had “two divisions which
        performed consistently well, institutional and New Zealand, while Australia retail and
        business and private bank had underperformed.” This year the two that had lagged did the
        growing.
      </p>
      <p>
        Australia Retail more than doubled, partly because a year earlier it carried some of the
        one-off charges, including part of the ASIC settlement. New Zealand fell 12%. Its costs
        included a $105 million provision for a class action that ANZ calls the New Zealand loan
        information litigation.
      </p>

      <h2>More borrowers falling behind</h2>
      <p>
        The credit impairment charge, money set aside for loans that may not be repaid, rose to
        $582 million from $441 million. ANZ said financial pressure “did become more evident in
        the second half” for some customers.
      </p>
      <p>
        Among Australian home-loan customers, the share of balances more than 90 days behind
        rose to 0.95% from 0.83% six months earlier, Faruqui said, its highest level in five
        years, according to AAP. Losses stayed small, $8 million in the half. Faruqui said 87%
        of those customers were ahead on their repayments and 75% had savings to cover at least
        three months.
      </p>
      <p>
        Among business customers, AAP reported, those in agriculture, transport and logistics
        showed signs of stress.
      </p>

      <h2>What ANZ expects</h2>
      <ul>
        <li>
          <strong>Costs:</strong> total expenses in the year to September 2027 flat on $11.26
          billion, this year’s costs plus a full year of ANZ Worldline, a payment-acceptance
          business it took full control of on 31 July 2026.
        </li>
        <li>
          <strong>Margin:</strong> its net interest margin, leaving out its markets business,
          “broadly stable” in the six months to March 2027.
        </li>
      </ul>

      <h2>Suncorp Bank and a single front-end</h2>
      <p>
        ANZ is moving the customers of Suncorp Bank, which it now owns, onto ANZ’s own systems.
        By September it had finished 60% of that work; it aims for 85% by March 2027 and for
        every customer to be moved by June 2027. Ahead of the move, Suncorp Bank has stopped
        taking new loan applications, and ANZ is sending those customers to ANZ instead.
      </p>
      <p>
        It is also building a single front-end, the apps and systems customers use, for 7.7
        million retail customers and more than 600,000 small business customers by September
        2027. That was 45% done in September 2026, with 80% planned by March 2027.
      </p>
      <p>
        ANZ expects to keep spending about $1.5 billion a year on investment. Once Suncorp Bank
        is moved, Matos said, that spending “will be then redirected into growth.”
      </p>

      <h2>Capital and the dividend</h2>
      <p>
        ANZ’s capital ratio, a measure of how much loss it can absorb, was 11.99% in September,
        against 12.03% a year earlier. In October 2025 ANZ stopped its share buy-back with $826
        million still to go.
      </p>
      <p>
        The final dividend of 83 cents is 80% franked, against 75% for the interim dividend and
        70% a year earlier. It is paid on 18 December. For shareholders who reinvest their
        dividend in shares, ANZ plans to buy the shares on the market rather than issue new
        ones.
      </p>

      <h2>The targets</h2>
      <p>
        An analyst on the call noted the targets ANZ set a year ago: a return on tangible
        equity, its profit as a share of shareholders’ money excluding goodwill, of 12% by 2028
        and 13% by 2030. It was 11.56% this year. Matos said “we’re not changing in any way or
        form our guidance,” but added: “If the revenue is not there, we will not spend.”
      </p>

      <h2>How the shares reacted</h2>
      <p>
        On 9 November ANZ’s shares closed at <strong>$39.05</strong>, down{' '}
        <strong>3.2%</strong>, AAP reported, while the S&P/ASX 200 rose <strong>0.1%</strong>.
      </p>
      <p>
        Since then they have recovered. They closed at <strong>$41.09</strong> on 4 December,
        which, counting dividends, is their highest close on record. Counting dividends they are
        up <strong>18.1%</strong> this year.
      </p>

      <h2>How ANZ shares usually react to results</h2>
      <p>
        We measured all 21 of ANZ’s results releases before this one, half-year and full-year,
        from May 2016 to May 2026. ANZ releases its results before the market opens, so we
        compared the close on the day with the close the day before.
      </p>
      <ul>
        <li>
          The middle move, up or down, was <strong>2.1%</strong>.
        </li>
        <li>
          Only 1 of the 21 moved the shares by 5% or more.
        </li>
        <li>
          The largest fall was <strong>3.3%</strong> in October 2022.
        </li>
        <li>
          The largest rise was <strong>5.6%</strong> in May 2016.
        </li>
        <li>
          The shares rose after 12 of the 21 and fell after 9.
        </li>
      </ul>
      <p>
        So a 3.2% fall is a large move for ANZ: only 3 of the 21 earlier releases were followed
        by a bigger fall, and none by much. ANZ’s shares rarely move far on results day.
      </p>

      <h2>How far ANZ has fallen before</h2>
      <p>
        Counting dividends, ANZ’s shares have fallen 40% or more three times since January 1988,
        as far back as our price history goes. These are measured from a record close to the
        lowest close before the shares got back to it:
      </p>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="How far ANZ has fallen before"
        columns={[
          { key: 'c0', label: 'Record close', width: '40%' },
          { key: 'c1', label: 'Lowest point', width: '20%' },
          { key: 'c2', label: 'Fall', numeric: true, width: '20%' },
          { key: 'c3', label: 'Back at the record', width: '20%' },
        ]}
        rows={[
          { cells: { c0: 'February 1990', c1: 'October 1992', c2: '−46.5%', c3: 'December 1993' } },
          { cells: { c0: 'October 2007', c1: 'February 2009', c2: '−58.6%', c3: 'August 2012' } },
          { cells: { c0: 'June 2019', c1: 'March 2020', c2: '−49.6%', c3: 'March 2021' } },
        ]}
      />
      <p>
        All three got back to their record, the longest taking almost five years, from October
        2007 to August 2012. That is a record of what happened, not a guide to what will.
      </p>

      <h2>What comes next</h2>
      <ul>
        <li>
          <strong>Two big projects.</strong> Integrating Suncorp Bank by June 2027, and a single
          customer front-end for its retail and small business customers by September 2027.
        </li>
        <li>
          <strong>Borrowers.</strong> Whether more home-loan customers fall behind as interest
          rates stay high.
        </li>
        <li>
          <strong>Costs.</strong> Whether ANZ holds costs flat while spending on both projects.
        </li>
      </ul>

      <h2>What this cannot tell you</h2>
      <p>
        These are results for one year. Forecasts and targets are ANZ’s own, not ours. The
        share-price history is a record of what happened before, not a prediction. This article
        is general information and does not take into account your objectives, financial
        situation or needs.
      </p>
    </>
  ),
  'macquarie-1h27-results': () => (
    <>

      <h2>The short version</h2>
      <p>
        Macquarie Group, a global financial group founded in Australia, reported its results for
        the six months to 30 September 2026, the first half of its financial year, before the
        market opened on 6 November. In short:
      </p>
      <ul>
        <li>
          <strong>Profit:</strong> $2,478 million, up 50% on the same half a year earlier, and
          down 22% on the six months to March 2026.
        </li>
        <li>
          <strong>Why so high:</strong> a gain on selling Macquarie AirFinance, its aircraft
          leasing business, and a strong half for its commodities and trading business, whose
          contribution rose 83%.
        </li>
        <li>
          <strong>Against expectations:</strong> above the $2.32 billion analysts expected,
          according to Visible Alpha.
        </li>
        <li>
          <strong>The dividend:</strong> $3.25 a share, up from $2.80 a year earlier and down
          from $4.20 in May.
        </li>
        <li>
          <strong>A new chief executive:</strong> it was Shemara Wikramanayake’s last result
          before retiring. Greg Ward, the chief executive designate, succeeds her.
        </li>
        <li>
          <strong>The shares:</strong> down <strong>3.7%</strong> on 6 November, while the
          S&P/ASX 200 fell 0.5%.
        </li>
      </ul>

      <h2>Three halves side by side</h2>
      <p>
        Macquarie reports every six months, so the fairest comparison is with both the same half
        a year earlier and the half just before:
      </p>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="Three halves side by side"
        columns={[
          { key: 'c0', label: 'Measure', width: '40%' },
          { key: 'c1', label: 'Apr–Sep 2026', numeric: true, width: '20%' },
          { key: 'c2', label: 'Oct 2025–Mar 2026', numeric: true, width: '20%' },
          { key: 'c3', label: 'Apr–Sep 2025', numeric: true, width: '20%' },
        ]}
        rows={[
          { cells: { c0: 'Net operating income', c1: '$9,568M', c2: '$10,786M', c3: '$8,691M' } },
          { cells: { c0: 'Operating expenses', c1: '$6,317M', c2: '$6,509M', c3: '$6,239M' } },
          { cells: { c0: 'Profit', c1: '$2,478M', c2: '$3,192M', c3: '$1,655M' } },
          { cells: { c0: 'Earnings per share', c1: '$6.52', c2: '$8.41', c3: '$4.37' } },
          { cells: { c0: 'Return on equity', c1: '13.8%', c2: '18.3%', c3: '9.6%' } },
          { cells: { c0: 'Dividend per share', c1: '$3.25', c2: '$4.20', c3: '$2.80' } },
        ]}
      />
      <p>
        So the six months to September 2025 were weak, and the six months to March 2026 were
        strong. This half sits between them.
      </p>
      <p>
        Wikramanayake said the 50% rise was “because of some one-offs that happened in this half
        plus things in the previous half.” Tax also helped: Macquarie paid 22.5% of its profit
        in tax, against 31.4% a year earlier, which she put down to “the composition and the
        nature of income with some realisations,” meaning asset sales.
      </p>

      <h2>Against what analysts expected</h2>
      <p>
        Analysts had expected profit of $2.32 billion, net operating income of $9.34 billion and
        a dividend of $3.30 a share, according to Visible Alpha’s consensus, reported by Capital
        Brief. Macquarie reported $2,478 million and $9,568 million, both above, and a dividend
        of $3.25, a little below.
      </p>

      <h2>Where the profit came from</h2>
      <p>
        Macquarie has four businesses. Their contributions, before central costs and tax:
      </p>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="Where the profit came from"
        columns={[
          { key: 'c0', label: 'Business', width: '40%' },
          { key: 'c1', label: 'Apr–Sep 2026', numeric: true, width: '20%' },
          { key: 'c2', label: 'Apr–Sep 2025', numeric: true, width: '20%' },
          { key: 'c3', label: 'Change', numeric: true, width: '20%' },
        ]}
        rows={[
          { cells: { c0: 'Commodities and Global Markets', c1: '$2,034M', c2: '$1,113M', c3: '+83%' } },
          { cells: { c0: 'Macquarie Asset Management', c1: '$1,509M', c2: '$1,175M', c3: '+28%' } },
          { cells: { c0: 'Banking and Financial Services', c1: '$841M', c2: '$793M', c3: '+6%' } },
          { cells: { c0: 'Macquarie Capital', c1: '$278M', c2: '$711M', c3: '−61%' } },
        ]}
      />
      <ul>
        <li>
          <strong>Commodities and Global Markets</strong>, which serves clients across
          commodities, financial markets and asset finance, earned more in every major business
          line, from busier clients, trading opportunities and sales of assets.
        </li>
        <li>
          <strong>Macquarie Asset Management</strong> rose because of the gain on selling
          Macquarie AirFinance. Its performance fees fell, because of the timing of asset sales
          in its funds.
        </li>
        <li>
          <strong>Banking and Financial Services</strong>, its Australian home-loan and deposit
          business, grew steadily, though its margins narrowed.
        </li>
        <li>
          <strong>Macquarie Capital</strong>, its advisory and investing arm, fell 61%, with
          fewer assets sold and lower fees from mergers and acquisitions.
        </li>
      </ul>
      <p>
        Wikramanayake said Macquarie had told investors this would be “a year of second half
        realisations,” meaning most of its asset sales would come after September.
      </p>

      <h2>Where Macquarie earns its money</h2>
      <p>
        Most of Macquarie’s income comes from outside Australia. In the half, Australia provided
        39% of the income its businesses earned, Europe, the Middle East and Africa 30%, the
        Americas 21% and Asia 10%. Half of its 19,361 staff work outside Australia.
      </p>

      <h2>The bank: more home loans, more set aside</h2>
      <p>
        Banking and Financial Services is the part most Australians deal with. Its home loans
        grew 9% in six months to $198.2 billion, about 7.6% of the Australian market, and its
        deposits 10% to $236.2 billion.
      </p>
      <p>
        Its credit impairment charge, money set aside for loans that may not be repaid, rose to
        $77 million from $24 million a year earlier. The finance chief, Frank Kwok, said that
        reflected Macquarie’s “view of the Australian macroeconomic environment and potential
        impact on house prices,” and that the quality of the loans “remains very strong.”
      </p>

      <h2>A second half that has to deliver</h2>
      <p>
        Macquarie does not give a profit forecast. Instead it says how it expects each business
        to do in the year to March 2027, against the year before:
      </p>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="A second half that has to deliver"
        columns={[
          { key: 'c0', label: 'Business', width: '50%' },
          { key: 'c1', label: 'What Macquarie expects for the year', width: '50%' },
        ]}
        rows={[
          { cells: { c0: 'Macquarie Asset Management', c1: 'Base fees broadly in line, leaving out a business it sold; other income up, depending on when assets are sold' } },
          { cells: { c0: 'Banking and Financial Services', c1: 'Loans and deposits growing; margins lower' } },
          { cells: { c0: 'Commodities and Global Markets', c1: 'Income slightly up, leaving out a business it sold' } },
          { cells: { c0: 'Macquarie Capital', c1: 'Deals and investment income down' } },
        ]}
      />
      <p>
        An analyst from JP Morgan noted that this needs “a reasonable amount of step-up” in
        performance fees and asset sales at Macquarie Capital in the second half. Greg Ward said
        there had been “no significant realisations” in the first half because of timing, not
        failed deals, and that Macquarie felt “a reasonable degree of confidence about material
        gains.” He added that “transaction timing is hard to forecast.” Wikramanayake said that
        if markets were not right, Macquarie could hold on, because “it’s not make or break.”
      </p>
      <p>
        Ward said Macquarie continues to “maintain a cautious stance and a conservative approach
        to capital, funding, and liquidity,” and that he would say more at a briefing in
        February.
      </p>

      <h2>Capital and the dividend</h2>
      <p>
        The $3.25 dividend is 35% franked and pays out 50% of the half’s profit. Macquarie’s
        policy is to pay out 50% to 70% of each year’s profit. It is paid on 17 December, and
        shareholders in Australia and New Zealand can take new shares instead, at a 1.5%
        discount.
      </p>
      <p>
        Its capital ratio, a measure of how much loss it can absorb, rose to 12.9% from 12.8% in
        March. Macquarie’s total deposits rose 10% in six months to $244.2 billion, and it
        raised $16.3 billion of new term funding.
      </p>
      <p>
        In August Macquarie reported a breach of its prudential obligations, in how it had
        calculated the capital held against a programme that hedges interest rates. It has
        corrected the calculation and added a $100 million overlay to its capital.
      </p>

      <h2>The handover</h2>
      <p>
        Wikramanayake, chief executive for eight years and at Macquarie for 39, retired on
        results day; Macquarie announced it in July. Greg Ward, its chief executive designate,
        was confirmed in the role on 9 November. Wikramanayake, who said she had “never sold a
        share,” described him as having “been CFO for a long time.”
      </p>

      <h2>How the shares reacted</h2>
      <p>
        On 6 November Macquarie’s shares fell <strong>3.7%</strong>, while the S&P/ASX 200 fell{' '}
        <strong>0.5%</strong>.
      </p>
      <p>
        They closed at <strong>$244.13</strong> on 4 December. Counting dividends, that is up{' '}
        <strong>23.9%</strong> this year, and <strong>7.5%</strong> below their record close on
        6 August 2026.
      </p>

      <h2>How Macquarie shares usually react to results</h2>
      <p>
        We measured all 21 of Macquarie’s results releases before this one, half-year and
        full-year, from May 2016 to May 2026. Macquarie releases its results before the market
        opens, so we compared the close on the day with the close the day before.
      </p>
      <ul>
        <li>
          The middle move, up or down, was <strong>2.2%</strong>.
        </li>
        <li>
          4 of the 21 moved the shares by 5% or more, and none by 10% or more.
        </li>
        <li>
          The largest fall was <strong>7.8%</strong> in May 2022.
        </li>
        <li>
          The largest rise was <strong>5.7%</strong> in May 2020.
        </li>
        <li>
          The shares rose after 10 of the 21 and fell after 10.
        </li>
      </ul>
      <p>
        So a 3.7% fall is a large move for Macquarie: only 3 of the 21 earlier releases were
        followed by a bigger fall. It also fell on its last half-year results, by 5.7% in
        November 2025.
      </p>

      <h2>How far Macquarie has fallen before</h2>
      <p>
        Counting dividends, Macquarie’s shares have fallen 40% or more three times since July
        1996, as far back as our price history goes. These are measured from a record close to
        the lowest close before the shares got back to it:
      </p>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="How far Macquarie has fallen before"
        columns={[
          { key: 'c0', label: 'Record close', width: '40%' },
          { key: 'c1', label: 'Lowest point', width: '20%' },
          { key: 'c2', label: 'Fall', numeric: true, width: '20%' },
          { key: 'c3', label: 'Back at the record', width: '20%' },
        ]}
        rows={[
          { cells: { c0: 'September 2001', c1: 'October 2002', c2: '−52.7%', c3: 'October 2004' } },
          { cells: { c0: 'May 2007', c1: 'March 2009', c2: '−81.7%', c3: 'February 2015' } },
          { cells: { c0: 'February 2020', c1: 'March 2020', c2: '−52.5%', c3: 'February 2021' } },
        ]}
      />
      <p>
        All three got back to their record, but one took almost eight years, from May 2007 to
        February 2015. That is a record of what happened, not a guide to what will.
      </p>

      <h2>What comes next</h2>
      <ul>
        <li>
          <strong>The new chief executive.</strong> What Greg Ward says at his first briefing
          for investors, in February.
        </li>
        <li>
          <strong>Home loans.</strong> Whether the extra money set aside for Australian home
          loans turns into losses.
        </li>
        <li>
          <strong>Asset sales.</strong> Whether the sales Macquarie expects in the second half
          arrive, as they drive Macquarie Capital and asset management profits.
        </li>
        <li>
          <strong>Trading.</strong> Whether its commodities and trading business keeps up a half
          as strong as this one.
        </li>
      </ul>

      <h2>What this cannot tell you</h2>
      <p>
        These are results for one half year. Outlooks are Macquarie’s own, not ours. The
        share-price history is a record of what happened before, not a prediction. This article
        is general information and does not take into account your objectives, financial
        situation or needs.
      </p>
    </>
  ),
  'broadcom-q4-fy26-results': () => (
    <>

      <h2>The short version</h2>
      <p>
        Broadcom, which designs chips for data centres and sells software to large companies,
        reported its results for the three months to 1 November 2026, the last quarter of its
        financial year, after the market closed on 9 December. In short:
      </p>
      <ul>
        <li>
          <strong>Revenue:</strong> a record $35,442 million, up 97% from $18,015 million a year
          earlier, against the $34.88 billion analysts expected (LSEG).
        </li>
        <li>
          <strong>AI chips:</strong> $22.3 billion, up 245%, against the $21.3 billion analysts
          expected (StreetAccount). That is 63% of everything Broadcom sold.
        </li>
        <li>
          <strong>The forecast:</strong> about $38.7 billion for the quarter to January, double
          a year earlier, against the $37.2 billion analysts expected (LSEG). It includes $26
          billion of AI chips.
        </li>
        <li>
          <strong>The guarantees:</strong> Broadcom has promised to cover part of what is owed
          on AI equipment leased to two customers. It expects its exposure to grow from $1.5
          billion to about $50 billion within a year.
        </li>
        <li>
          <strong>The shares:</strong> up 2.0% on 10 December, on a day the S&P 500 fell 2.9%.
          They are 17.0% below their June record.
        </li>
      </ul>

      <h2>The quarter against a year earlier</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="The quarter against a year earlier"
        columns={[
          { key: 'c0', label: 'Measure', width: '40%' },
          { key: 'c1', label: 'Aug–Oct 2026', numeric: true, width: '20%' },
          { key: 'c2', label: 'A year earlier', numeric: true, width: '20%' },
          { key: 'c3', label: 'Change', numeric: true, width: '20%' },
        ]}
        rows={[
          { cells: { c0: 'Revenue', c1: '$35,442M', c2: '$18,015M', c3: '+97%' } },
          { cells: { c0: 'Chips', c1: '$26,534M', c2: '$11,072M', c3: '+140%' } },
          { cells: { c0: 'Software', c1: '$8,908M', c2: '$6,943M', c3: '+28%' } },
          { cells: { c0: 'Operating income', c1: '$19,436M', c2: '$7,508M', c3: '+159%' } },
          { cells: { c0: 'Net income', c1: '$15,719M', c2: '$8,518M', c3: '+85%' } },
          { cells: { c0: 'Earnings per share', c1: '$3.22', c2: '$1.74', c3: '+85%' } },
          { cells: { c0: 'Adjusted earnings per share', c1: '$3.91', c2: '$1.95', c3: '+101%' } },
        ]}
      />
      <p>
        Net income grew more slowly than operating income because of tax. A year earlier
        Broadcom had a tax <strong>benefit</strong> of $1,649 million; this time it had a tax
        charge of $2,936 million. Adjusted earnings per share, which leaves out the cost of
        paying staff in shares and of writing down past acquisitions, doubled, and came in above
        the $3.81 analysts expected.
      </p>
      <p>
        For the whole financial year, revenue rose 67% to $106,531 million and net income rose
        97% to $45,466 million.
      </p>

      <h2>Where the growth came from</h2>
      <p>
        Almost all of it came from chips for artificial intelligence. Broadcom designs custom AI
        chips, which it calls XPUs, to a customer’s own specification, and it makes the
        networking chips that connect thousands of them together.
      </p>
      <ul>
        <li>
          <strong>Custom AI chips:</strong> revenue grew 270% and made up about 75% of its AI
          revenue.
        </li>
        <li>
          <strong>Other chips:</strong> $4.3 billion, up 3% on the quarter before. Broadcom said
          sales for servers, storage and office networks grew on the year, while sales for
          phones and broadband fell.
        </li>
        <li>
          <strong>Software:</strong> $8.9 billion, up 28%, above the $8.7 billion it had
          forecast.
        </li>
      </ul>
      <p>
        Its chief executive, Hock Tan, said there are “just 5 frontier model builders”, meaning
        companies building the most advanced AI models, and that Broadcom is working with all
        five. It shipped custom chips in large volumes to three of them this year and expects to
        ship to four next year.
      </p>

      <h2>What Broadcom now expects</h2>
      <p>
        For the quarter to January, Broadcom forecasts revenue of about <strong>$38.7
        billion</strong>, up 100% on a year earlier, made up of $30.1 billion from chips and
        $8.6 billion from software.
      </p>
      <p>
        For the full financial year, to October 2027, Tan raised the forecast for AI chip
        revenue to <strong>$125 billion</strong>, from $115 billion. It was $58 billion in the
        year just finished, so that would be more than double.
      </p>
      <p>
        Broadcom beat its own forecasts for this quarter too. In September it had forecast
        revenue of $34.8 billion and AI chip revenue of $21.7 billion.
      </p>
      <p>
        One number is going the other way. Broadcom expects its adjusted gross margin, the share
        of revenue left after the cost of making its products, to be about <strong>71%</strong>{' '}
        next quarter, down from 73%. It says its AI chips carry more and more memory, which
        costs more. It still expects an adjusted operating margin of 66%, about the same as this
        quarter.
      </p>

      <h2>The $50 billion guarantee</h2>
      <p>
        Some of Broadcom’s customers lease the equipment built around its chips rather than
        buying it. To help that happen, Broadcom has signed two guarantees, in June and October.
        If a customer stops paying and the equipment is worth less than what is still owed,
        Broadcom covers part of the gap.
      </p>
      <ul>
        <li>
          <strong>Now:</strong> Broadcom’s exposure was <strong>$1.5 billion</strong> on 1
          November.
        </li>
        <li>
          <strong>In a year:</strong> it expects about <strong>$50 billion</strong> by the end
          of its 2027 financial year, as the equipment is installed.
        </li>
        <li>
          <strong>At most:</strong> its annual report caps the two guarantees at <strong>$29
          billion</strong> and <strong>$43 billion</strong>.
        </li>
      </ul>
      <p>
        Its finance chief, Amie Thuener, said the exposure is “purely contingent”, meaning
        Broadcom pays only if things go wrong, and that this would happen “only in unlikely
        circumstances”. The exposure shrinks as customers make their lease payments over five
        years.
      </p>
      <p>
        To put it in scale, Broadcom’s free cash flow, the cash left after running the business
        and paying for equipment, was $45.3 billion for the whole year.
      </p>

      <h2>A handful of customers</h2>
      <p>
        Broadcom’s annual report says its five largest end customers brought in about{' '}
        <strong>50%</strong> of its revenue in the year, up from about 40% the year before.
        Sales to a single distributor, which passes Broadcom’s chips on to others, were{' '}
        <strong>49%</strong> of revenue, up from 32%.
      </p>
      <p>
        It has also promised to buy a great deal. Its purchase commitments, mainly for the parts
        and materials it needs, come to <strong>$130.5 billion</strong>, of which $96.5 billion
        falls in its 2028 financial year.
      </p>

      <h2>Cash and returns</h2>
      <p>
        Broadcom’s free cash flow was <strong>$13,344 million</strong> in the quarter, up 79%.
        It paid $3.1 billion in dividends, spent $1.8 billion buying back its own shares and
        repaid $2.3 billion of debt. It ended the quarter with $28.6 billion of cash.
      </p>
      <p>
        It raised its quarterly dividend by 11%, to <strong>$0.72</strong> a share, and its
        board approved up to <strong>$20 billion</strong> of share buybacks to the end of
        December 2027.
      </p>

      <h2>How the shares reacted</h2>
      <p>
        Broadcom’s shares closed at <strong>$316.37</strong> on 9 December, before the results.
        On 10 December they opened 2.4% higher, rose as high as $345.70, up 9.3%, and gave most
        of that back to close at <strong>$322.66</strong>, up <strong>2.0%</strong>. It was a
        bad day for the market: the S&P 500 fell 2.9% and the Nasdaq Composite fell 3.0%.
      </p>
      <p>
        The bigger rises came afterwards. The shares rose 8.7% on 11 December and 7.9% on 17
        December, and closed at <strong>$399.79</strong> on 21 December, <strong>26.4%</strong>{' '}
        higher than before the results.
      </p>
      <p>
        That follows a steep fall. Broadcom’s shares closed at a record <strong>$481.57</strong>{' '}
        on 2 June. It reported results after the close on 3 June, and the next day they fell
        12.6%. By 5 November they were at <strong>$291.53</strong>, 39.5% below the record.
      </p>
      <p>
        They are now up <strong>15.5%</strong> on the year and <strong>17.0%</strong> below that
        record.
      </p>

      <h2>How Broadcom shares usually react to results</h2>
      <p>
        We measured all 43 of Broadcom’s results releases before this one, from March 2016 to
        September 2026. Broadcom reports after the market closes, except once in May 2022, when
        it reported before the open. We compared the close on the next trading day with the
        close before the release.
      </p>
      <ul>
        <li>
          The middle move, up or down, was <strong>4.8%</strong>.
        </li>
        <li>
          18 of the 43 moved the shares by 5% or more, and 5 by 10% or more.
        </li>
        <li>
          The largest fall was <strong>12.6%</strong> in June 2026.
        </li>
        <li>
          The largest rise was <strong>24.4%</strong> in December 2024.
        </li>
        <li>
          The shares rose after 27 of the 43, fell after 15 and were unchanged after one.
        </li>
      </ul>
      <p>
        So a 2.0% rise is a small move for Broadcom on results: only 7 of the 43 moved less.
      </p>

      <h2>How far Broadcom has fallen before</h2>
      <p>
        Counting dividends, Broadcom’s shares have fallen 30% or more five times since August
        2009, when they began trading. These are measured from a record close to the lowest
        close before the shares got back to it:
      </p>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="How far Broadcom has fallen before"
        columns={[
          { key: 'c0', label: 'Record close', width: '40%' },
          { key: 'c1', label: 'Lowest point', width: '20%' },
          { key: 'c2', label: 'Fall', numeric: true, width: '20%' },
          { key: 'c3', label: 'Back at the record', width: '20%' },
        ]}
        rows={[
          { cells: { c0: 'July 2011', c1: 'August 2011', c2: '−30.4%', c3: 'March 2012' } },
          { cells: { c0: 'February 2020', c1: 'March 2020', c2: '−48.3%', c3: 'July 2020' } },
          { cells: { c0: 'December 2021', c1: 'October 2022', c2: '−35.2%', c3: 'May 2023' } },
          { cells: { c0: 'December 2024', c1: 'April 2025', c2: '−41.1%', c3: 'June 2025' } },
          { cells: { c0: 'June 2026', c1: 'November 2026', c2: '−39.3%', c3: 'Not yet' } },
        ]}
      />
      <p>
        The first four all got back to their record, taking between five months and about a year
        and a half in all. The latest fall is the third deepest of the five. Its lowest point so
        far was in November. That is a record of what happened, not a guide to what will.
      </p>

      <h2>What comes next</h2>
      <ul>
        <li>
          <strong>The forecast.</strong> Whether revenue in the quarter to January reaches about
          $38.7 billion, and whether AI chip revenue is on course for $125 billion for the year.
        </li>
        <li>
          <strong>The guarantees.</strong> How quickly the exposure grows towards $50 billion,
          and whether more customers ask for the same help.
        </li>
        <li>
          <strong>The margin.</strong> How far the gross margin falls as AI chips make up more
          of what Broadcom sells.
        </li>
      </ul>

      <h2>What this cannot tell you</h2>
      <p>
        These are results for one quarter. Forecasts are Broadcom’s own, or analysts’ as
        reported, not ours. The share-price history is a record of what happened before, not a
        prediction. This article is general information and does not take into account your
        objectives, financial situation or needs.
      </p>
    </>
  ),
  'oracle-q2-fy27-results': () => (
    <>

      <h2>The short version</h2>
      <p>
        Oracle, which sells database software and rents out computing power from its data
        centres, reported its results for the three months to 30 November 2026, the second
        quarter of its financial year, after the market closed on 14 December. In short:
      </p>
      <ul>
        <li>
          <strong>Revenue:</strong> $22,089 million, up 38% from $16,058 million a year earlier,
          against the $21.32 billion analysts expected (LSEG).
        </li>
        <li>
          <strong>Cloud:</strong> $14,328 million, up 80%. Renting out computing power, much of
          it for artificial intelligence (AI), brought in $10.0 billion of that, up 146%.
        </li>
        <li>
          <strong>Cash:</strong> Oracle spent $30.8 billion on data centres and equipment in the
          quarter, almost five times the $6.4 billion of cash its business brought in.
        </li>
        <li>
          <strong>The order book:</strong> signed contracts not yet delivered fell to $638
          billion, from $664 billion three months earlier, partly because of a new US government
          rule.
        </li>
        <li>
          <strong>The shares:</strong> up 9.9% on 15 December. They are 63.2% below their record
          of September 2025.
        </li>
      </ul>

      <h2>The quarter against a year earlier</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="The quarter against a year earlier"
        columns={[
          { key: 'c0', label: 'Measure', width: '40%' },
          { key: 'c1', label: 'Sep–Nov 2026', numeric: true, width: '20%' },
          { key: 'c2', label: 'A year earlier', numeric: true, width: '20%' },
          { key: 'c3', label: 'Change', numeric: true, width: '20%' },
        ]}
        rows={[
          { cells: { c0: 'Revenue', c1: '$22,089M', c2: '$16,058M', c3: '+38%' } },
          { cells: { c0: 'Cloud', c1: '$14,328M', c2: '$7,977M', c3: '+80%' } },
          { cells: { c0: 'Software', c1: '$5,637M', c2: '$5,877M', c3: '−4%' } },
          { cells: { c0: 'Operating income', c1: '$7,430M', c2: '$4,731M', c3: '+57%' } },
          { cells: { c0: 'Net income', c1: '$4,958M', c2: '$6,135M', c3: '−19%' } },
          { cells: { c0: 'Earnings per share', c1: '$1.58', c2: '$2.10', c3: '−25%' } },
          { cells: { c0: 'Adjusted earnings per share', c1: '$2.04', c2: '$2.26', c3: '−10%' } },
        ]}
      />
      <p>
        Net income fell because of something that happened a year earlier: Oracle sold its stake
        in a chip company, Ampere, and that added a <strong>$2.7 billion</strong> gain to profit
        before tax. Without that gain, Oracle says its adjusted earnings per share rose{' '}
        <strong>33%</strong>. Analysts expected $1.89, and it reported $2.04.
      </p>
      <p>
        Borrowing also costs more. Oracle’s interest cost was $1,531 million, up 45%, and it had
        about 6% more shares than a year earlier to spread its profit across.
      </p>

      <h2>What Oracle now expects</h2>
      <p>
        For the quarter to February, Oracle forecasts:
      </p>
      <ul>
        <li>
          <strong>Revenue:</strong> up 36% to 40% in US dollars. The middle of that range is
          about $23.72 billion, against the $23.35 billion analysts expected, according to LSEG
          data reported by CNBC.
        </li>
        <li>
          <strong>Cloud revenue:</strong> up 75% to 81%.
        </li>
        <li>
          <strong>Adjusted earnings per share:</strong> $2.03 to $2.11, against the $2.03
          analysts expected.
        </li>
      </ul>
      <p>
        For the full financial year, to May 2027, it still expects revenue of more than{' '}
        <strong>$90 billion</strong>, and now expects adjusted earnings of more than{' '}
        <strong>$8.10</strong> a share. It repeated its longer target of $225 billion or more of
        revenue in its 2030 financial year.
      </p>
      <p>
        Oracle beat its own forecast for this quarter. In September it had said revenue would
        grow 30% to 34%, and it grew 38%. Oracle said it handed computing power to customers
        earlier than planned.
      </p>

      <h2>Where the cash is going</h2>
      <p>
        Building data centres costs far more than Oracle earns today. In the quarter its
        business brought in <strong>$6.4 billion</strong> of cash and it spent <strong>$30.8
        billion</strong> on data centres and equipment. The gap, called negative free cash flow,
        was <strong>$24.4 billion</strong>.
      </p>
      <p>
        Oracle says it finished building sooner than planned, which brought spending forward. It
        still expects to spend $90 to $95 billion this financial year, about $70 billion of it
        out of its own pocket. It expects the gap to shrink to about $5 billion over the six
        months to May, and to turn positive in the second half of its 2028 financial year.
      </p>
      <p>
        It has paid for this in three ways:
      </p>
      <ul>
        <li>
          <strong>New shares and debt:</strong> in the quarter it raised <strong>$20
          billion</strong>. Half came from selling 86.2 million new shares at{' '}
          <strong>$116.00</strong> each, and half from borrowing.
        </li>
        <li>
          <strong>Its customers:</strong> some pay in advance and some bring their own chips.
          Oracle expects this and credit from suppliers to put off about $110 billion of
          spending up front.
        </li>
        <li>
          <strong>Rent:</strong> its Form 10-Q lists <strong>$263 billion</strong> of leases,
          almost all for data centres, that have been signed but have not started, most of them
          for 15 to 19 years.
        </li>
      </ul>
      <p>
        Oracle’s borrowings were <strong>$134.9 billion</strong> at the end of November. Its
        finance chief, Hilary Maxson, said it is “now fully funded” for its building plans to
        2030, apart from replacing old debt as it falls due.
      </p>

      <h2>Why the order book shrank</h2>
      <p>
        The number many people watch at Oracle is its remaining performance obligations: work
        customers have signed up for but Oracle has not yet delivered. It ended the quarter at{' '}
        <strong>$638 billion</strong>, up $115 billion on a year earlier but down from{' '}
        <strong>$664 billion</strong> in August. Analysts expected $691.83 billion, according to
        StreetAccount data reported by CNBC.
      </p>
      <p>
        Two things pulled it down. Oracle delivered some of the work. And in November the US
        government issued a rule limiting who can be sold advanced computing power, based on
        where a customer has its headquarters. Oracle removed contracts it has cancelled or no
        longer expects to fulfil. Its filing does not put a figure on them.
      </p>
      <p>
        Against that, it signed <strong>$42 billion</strong> of new cloud contracts in the
        quarter, with Google, Meta and others. Maxson said Oracle replaced most of the value it
        removed within the quarter, and the rest in the first weeks of December.
      </p>
      <p>
        Most of the order book is years away. Oracle expects about <strong>15%</strong> of it to
        become revenue in the next 12 months and another 39% in the two years after that.
      </p>

      <h2>Inside the data centres</h2>
      <p>
        Clay Magouyrk, one of Oracle’s two chief executives, said it has finished its campus in
        Abilene, Texas, with 455,000 of Nvidia’s GB200 chips and 832 megawatts of computing
        power. A second Texas site, Shackelford, starts delivering in January.
      </p>
      <p>
        He also gave an example of how strong demand is for older chips. Microsoft chose not to
        renew a cluster of chips it began renting three years ago. Oracle said it rented the
        same machines to another customer at a price <strong>12% higher</strong>, before they
        had even been handed back.
      </p>
      <p>
        Not everything is growing. Software, the business Oracle was built on, brought in 4%
        less, and hardware 7% less, as customers move to the cloud.
      </p>

      <h2>How the shares reacted</h2>
      <p>
        Oracle’s shares closed at <strong>$98.60</strong> on 14 December, before the results. On
        15 December they opened 4.5% higher and closed at <strong>$108.32</strong>, up{' '}
        <strong>9.9%</strong>, on a day the S&P 500 fell 1.3%. They rose another 3.8% on 16
        December and 6.8% on 17 December, and closed at <strong>$120.98</strong> on 21 December.
      </p>
      <p>
        That is a small part of what they had lost. On 10 September 2025, the day after an
        earlier set of results, Oracle’s shares rose 36% to a record close of{' '}
        <strong>$328.33</strong>. By 7 December 2026 they were at <strong>$94.80</strong>, down{' '}
        <strong>71.1%</strong>. The shares it sold to investors at $116.00 during the quarter
        were worth 18.3% less by then.
      </p>
      <p>
        They are down <strong>37.9%</strong> this year and are <strong>63.2%</strong> below that
        record.
      </p>

      <h2>How Oracle shares usually react to results</h2>
      <p>
        We measured all 43 of Oracle’s results releases before this one, from March 2016 to
        September 2026. Oracle reports after the market closes, so we compared the close on the
        next trading day with the close before the release.
      </p>
      <ul>
        <li>
          The middle move, up or down, was <strong>5.6%</strong>.
        </li>
        <li>
          23 of the 43 moved the shares by 5% or more, and 11 by 10% or more.
        </li>
        <li>
          The largest fall was <strong>13.5%</strong> in September 2023.
        </li>
        <li>
          The largest rise was <strong>35.9%</strong> in September 2025.
        </li>
        <li>
          The shares rose after 18 of the 43 and fell after 25.
        </li>
      </ul>
      <p>
        So a 9.9% move is a large one, even for Oracle: 32 of the 43 were smaller.
      </p>

      <h2>How far Oracle has fallen before</h2>
      <p>
        Counting dividends, Oracle’s shares have fallen 35% or more nine times since March 1986,
        when they began trading. These are measured from a record close to the lowest close
        before the shares got back to it:
      </p>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="How far Oracle has fallen before"
        columns={[
          { key: 'c0', label: 'Record close', width: '40%' },
          { key: 'c1', label: 'Lowest point', width: '20%' },
          { key: 'c2', label: 'Fall', numeric: true, width: '20%' },
          { key: 'c3', label: 'Back at the record', width: '20%' },
        ]}
        rows={[
          { cells: { c0: 'April 1986', c1: 'September 1986', c2: '−52.6%', c3: 'January 1987' } },
          { cells: { c0: 'October 1987', c1: 'October 1987', c2: '−55.0%', c3: 'June 1988' } },
          { cells: { c0: 'March 1990', c1: 'October 1990', c2: '−80.9%', c3: 'December 1992' } },
          { cells: { c0: 'August 1997', c1: 'January 1998', c2: '−56.1%', c3: 'December 1998' } },
          { cells: { c0: 'February 1999', c1: 'April 1999', c2: '−47.1%', c3: 'September 1999' } },
          { cells: { c0: 'September 2000', c1: 'June 2002', c2: '−84.2%', c3: 'December 2014' } },
          { cells: { c0: 'December 2021', c1: 'September 2022', c2: '−40.4%', c3: 'May 2023' } },
          { cells: { c0: 'November 2024', c1: 'April 2025', c2: '−35.8%', c3: 'June 2025' } },
          { cells: { c0: 'September 2025', c1: 'December 2026', c2: '−70.7%', c3: 'Not yet' } },
        ]}
      />
      <p>
        The first eight all got back to their record, but the wait varied enormously. The fall
        that began in September 2000 took more than 14 years to recover. The latest one is the
        third deepest of the nine. That is a record of what happened, not a guide to what will.
      </p>

      <h2>What comes next</h2>
      <ul>
        <li>
          <strong>The cash gap.</strong> Whether it shrinks to about $5 billion over the six
          months to May, as Oracle expects.
        </li>
        <li>
          <strong>The order book.</strong> Whether it grows again, now that the contracts caught
          by the new rule have been removed.
        </li>
        <li>
          <strong>The next sites.</strong> Whether Shackelford and the data centres after it
          open on time, since Oracle’s revenue depends on them.
        </li>
      </ul>

      <h2>What this cannot tell you</h2>
      <p>
        These are results for one quarter. Forecasts are Oracle’s own, or analysts’ as reported,
        not ours. The share-price history is a record of what happened before, not a prediction.
        This article is general information and does not take into account your objectives,
        financial situation or needs.
      </p>
    </>
  ),
  'micron-q1-fy27-results': () => (
    <>

      <h2>The short version</h2>
      <p>
        Micron, which makes the memory chips used in data centres, computers, phones and cars,
        reported its results for the three months to 3 December 2026, the first quarter of its
        financial year, after the market closed on 17 December. In short:
      </p>
      <ul>
        <li>
          <strong>Revenue:</strong> a record $63,613 million, up from $13,643 million a year
          earlier, against the $62.12 billion analysts expected (LSEG).
        </li>
        <li>
          <strong>Prices, not volume:</strong> the average price of its main memory chips rose
          about 250% in a year. The amount it sold rose by a little over 20%.
        </li>
        <li>
          <strong>Profit:</strong> net income of $47,211 million, nine times what it was a year
          earlier. Micron kept 74 cents of every dollar of sales as profit.
        </li>
        <li>
          <strong>The forecast:</strong> $68.0 billion for the quarter to early March, give or
          take $1.5 billion, against the $67.64 billion analysts expected (LSEG).
        </li>
        <li>
          <strong>The shares:</strong> down 6.2% on 18 December. They are still up 180.3% this
          year, and 34.1% below their June record.
        </li>
      </ul>

      <h2>The quarter against a year earlier</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="The quarter against a year earlier"
        columns={[
          { key: 'c0', label: 'Measure', width: '40%' },
          { key: 'c1', label: 'Sep–early Dec 2026', numeric: true, width: '20%' },
          { key: 'c2', label: 'A year earlier', numeric: true, width: '20%' },
          { key: 'c3', label: 'Change', numeric: true, width: '20%' },
        ]}
        rows={[
          { cells: { c0: 'Revenue', c1: '$63,613M', c2: '$13,643M', c3: '+366%' } },
          { cells: { c0: 'Cloud memory', c1: '$20,909M', c2: '$5,284M', c3: '+296%' } },
          { cells: { c0: 'Core data centre', c1: '$20,892M', c2: '$2,379M', c3: '+778%' } },
          { cells: { c0: 'Mobile and computers', c1: '$13,485M', c2: '$4,255M', c3: '+217%' } },
          { cells: { c0: 'Cars and embedded', c1: '$8,323M', c2: '$1,720M', c3: '+384%' } },
          { cells: { c0: 'Operating income', c1: '$52,763M', c2: '$6,136M', c3: '+760%' } },
          { cells: { c0: 'Net income', c1: '$47,211M', c2: '$5,240M', c3: '+801%' } },
          { cells: { c0: 'Earnings per share', c1: '$41.19', c2: '$4.60', c3: '+795%' } },
          { cells: { c0: 'Adjusted earnings per share', c1: '$39.93', c2: '$4.77', c3: '+737%' } },
        ]}
      />
      <p>
        Micron’s gross margin, the share of revenue left after the cost of making its chips, was{' '}
        <strong>86.7%</strong>, against 56.0% a year earlier. That was almost the same as the
        quarter before, when it was 86.8%.
      </p>

      <h2>Why revenue more than quadrupled</h2>
      <p>
        Memory comes in two main kinds. DRAM is the fast memory a computer works from, and NAND
        is the storage that keeps data when the power is off. Micron’s Form 10-Q splits the
        growth in each into price and volume, compared with a year earlier:
      </p>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="Why revenue more than quadrupled"
        columns={[
          { key: 'c0', label: 'Measure', width: '40%' },
          { key: 'c1', label: 'Sales', numeric: true, width: '20%' },
          { key: 'c2', label: 'Average price', width: '20%' },
          { key: 'c3', label: 'Amount sold', width: '20%' },
        ]}
        rows={[
          { cells: { c0: 'DRAM', c1: '+330%', c2: 'up about 250%', c3: 'up by a low-20s percentage' } },
          { cells: { c0: 'NAND', c1: '+505%', c2: 'up about 420%', c3: 'up by a mid-teens percentage' } },
        ]}
      />
      <p>
        So most of the growth is price. Demand for chips to run artificial intelligence (AI) has
        outrun what Micron and its rivals can make. That works both ways: when prices fall,
        sales and profit can fall just as quickly.
      </p>
      <p>
        Prices are still rising, but more slowly. Against the quarter before, DRAM prices were
        up about 10%, and NAND prices by a low-20s percentage.
      </p>

      <h2>What Micron now expects</h2>
      <p>
        For the quarter to early March, Micron forecasts:
      </p>
      <ul>
        <li>
          <strong>Revenue:</strong> $68.0 billion, give or take $1.5 billion. Its forecast for
          this quarter was $61.5 billion, and it reported $63.6 billion.
        </li>
        <li>
          <strong>Gross margin:</strong> about 87%, the same as now.
        </li>
        <li>
          <strong>Adjusted earnings per share:</strong> $43.50, give or take $1.00.
        </li>
      </ul>
      <p>
        Its chief executive, Sanjay Mehrotra, said: “We still see supply-demand conditions
        remaining tight in calendar 2027 and 2028.” He said its high-bandwidth memory, the
        stacked chips that sit beside AI processors, is sold out for 2027, with prices and
        volumes agreed.
      </p>
      <p>
        There were softer notes too. Mehrotra said demand from consumers “has softened in the
        near term.” Micron expects the number of phones sold worldwide to fall by a high-teens
        percentage in 2026, more than it expected before, and sales of personal computers to
        fall by a low double-digit percentage in both 2026 and 2027.
      </p>

      <h2>Contracts meant to smooth the ride</h2>
      <p>
        Memory has a long history of booms and busts. Micron is trying to change that by signing
        customers to contracts that run for several years, under which they must pay for an
        agreed amount even if they do not take it.
      </p>
      <ul>
        <li>
          It had <strong>29</strong> of these agreements at the end of the quarter, up from 19
          three months earlier.
        </li>
        <li>
          They are worth at least <strong>$172 billion</strong> in future sales, based on
          minimum prices. About a quarter of that should come in the next 12 months.
        </li>
        <li>
          Customers have put down <strong>$41 billion</strong> in financial commitments under
          these and other agreements, most of it cash.
        </li>
      </ul>
      <p>
        Most of these contracts set a lowest and a highest price, so Micron gives up some of the
        gain if prices keep rising in return for a floor if they fall.
      </p>
      <p>
        On 16 December, the day before its results, Micron also announced a deal worth about
        $8.5 billion with Apple, to make memory for the chips that connect Apple’s devices to
        mobile networks. Production is expected to begin in 2028.
      </p>

      <h2>Cash, and $19 billion of buybacks in nine days</h2>
      <p>
        Micron’s operations brought in <strong>$48.2 billion</strong> of cash in the quarter.
        After $11.7 billion spent on factories and equipment, $36.5 billion was left. It ended
        the quarter with $119.15 billion of cash and investments.
      </p>
      <p>
        It bought back none of its own shares during the quarter. Then, between 9 and 17
        December, it bought <strong>25 million</strong> shares for <strong>$19.12
        billion</strong>. On 17 December its board approved another <strong>$36
        billion</strong>, leaving $52.04 billion it can still spend.
      </p>

      <h2>How the shares reacted</h2>
      <p>
        Micron’s shares rose 7.2% on 17 December, before its results, to{' '}
        <strong>$859.81</strong>. On 18 December they opened 7.2% lower, at{' '}
        <strong>$797.88</strong>, and closed at <strong>$806.37</strong>, down{' '}
        <strong>6.2%</strong>. The S&P 500 rose 1.5% and the Nasdaq Composite rose 1.9% the same
        day. On 21 December they slipped to <strong>$800.00</strong>.
      </p>
      <p>
        CNBC quoted one analyst, Ben Bajarin of Creative Strategies, on what was worrying
        investors: “The concern right now for everybody remains what happens in 2028?”
      </p>
      <p>
        The past year has been extreme in both directions. Micron’s shares closed at $312.15 on
        5 January and almost quadrupled to a record <strong>$1,213.56</strong> on 25 June. By 20
        November they had halved, to <strong>$594.51</strong>. They then rose 44.6% in four
        weeks, to the day of these results.
      </p>
      <p>
        They are up <strong>180.3%</strong> this year, and <strong>34.1%</strong> below that
        record.
      </p>

      <h2>How Micron shares usually react to results</h2>
      <p>
        We measured all 43 of Micron’s results releases before this one, from March 2016 to
        September 2026. Micron reports after the market closes, so we compared the close on the
        next trading day with the close before the release.
      </p>
      <ul>
        <li>
          The middle move, up or down, was <strong>5.4%</strong>.
        </li>
        <li>
          23 of the 43 moved the shares by 5% or more, and 9 by 10% or more.
        </li>
        <li>
          The largest fall was <strong>16.2%</strong> in December 2024.
        </li>
        <li>
          The largest rise was <strong>15.7%</strong> in June 2026.
        </li>
        <li>
          The shares rose after 20 of the 43 and fell after 23.
        </li>
      </ul>
      <p>
        So a 6.2% fall is a little more than usual for Micron: 23 of the 43 moves were smaller.
      </p>

      <h2>How far Micron has fallen before</h2>
      <p>
        Counting dividends, Micron’s shares have fallen 50% or more five times since June 1984,
        when they began trading. These are measured from a record close to the lowest close
        before the shares got back to it:
      </p>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="How far Micron has fallen before"
        columns={[
          { key: 'c0', label: 'Record close', width: '40%' },
          { key: 'c1', label: 'Lowest point', width: '20%' },
          { key: 'c2', label: 'Fall', numeric: true, width: '20%' },
          { key: 'c3', label: 'Back at the record', width: '20%' },
        ]}
        rows={[
          { cells: { c0: 'September 1984', c1: 'December 1986', c2: '−91.3%', c3: 'July 1993' } },
          { cells: { c0: 'September 1995', c1: 'July 1996', c2: '−81.7%', c3: 'February 2000' } },
          { cells: { c0: 'July 2000', c1: 'November 2008', c2: '−98.2%', c3: 'January 2022' } },
          { cells: { c0: 'June 2024', c1: 'April 2025', c2: '−57.6%', c3: 'September 2025' } },
          { cells: { c0: 'June 2026', c1: 'November 2026', c2: '−51.0%', c3: 'Not yet' } },
        ]}
      />
      <p>
        The first four all got back to their record, but two of them took a very long time.
        After July 2000 the shares lost 98.2% of their value and did not get back to that record
        until January 2022, more than 21 years later. The latest fall is the smallest of the
        five so far. That is a record of what happened, not a guide to what will.
      </p>

      <h2>What comes next</h2>
      <ul>
        <li>
          <strong>Prices.</strong> Whether memory prices keep rising, since they explain most of
          the growth so far.
        </li>
        <li>
          <strong>2028.</strong> Whether supply stays short once new factories open. Micron
          expects the first chips from its new Idaho factory in the middle of 2027.
        </li>
        <li>
          <strong>Buybacks.</strong> How much of the $52.04 billion Micron spends, and how fast.
        </li>
      </ul>

      <h2>What this cannot tell you</h2>
      <p>
        These are results for one quarter. Forecasts are Micron’s own, or analysts’ as reported,
        not ours. The share-price history is a record of what happened before, not a prediction.
        This article is general information and does not take into account your objectives,
        financial situation or needs.
      </p>
    </>
  ),
  'adobe-q4-fy26-results': () => (
    <>

      <h2>The short version</h2>
      <p>
        Adobe, which makes Photoshop, Acrobat and marketing software, reported its results for
        the three months to 27 November 2026, the last quarter of its financial year, after the
        market closed on 9 December. In short:
      </p>
      <ul>
        <li>
          <strong>Revenue:</strong> a record $6,866 million, up 11% from $6,194 million a year
          earlier, against the $6.83 billion analysts expected (LSEG).
        </li>
        <li>
          <strong>Profit:</strong> adjusted earnings of $6.38 a share, up 16%, against the $6.33
          analysts expected (LSEG).
        </li>
        <li>
          <strong>The forecast:</strong> revenue of $27.90 to $28.10 billion for the year to
          November 2027. Analysts expected $29.02 billion (LSEG).
        </li>
        <li>
          <strong>Creative software:</strong> Adobe expects subscription revenue from its
          creative tools to be about flat next year. It grew 9% this year.
        </li>
        <li>
          <strong>The shares:</strong> down 2.0% on 10 December. They are 70.6% below their
          record of November 2021.
        </li>
      </ul>

      <h2>The quarter against a year earlier</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="The quarter against a year earlier"
        columns={[
          { key: 'c0', label: 'Measure', width: '40%' },
          { key: 'c1', label: 'Sep–Nov 2026', numeric: true, width: '20%' },
          { key: 'c2', label: 'A year earlier', numeric: true, width: '20%' },
          { key: 'c3', label: 'Change', numeric: true, width: '20%' },
        ]}
        rows={[
          { cells: { c0: 'Revenue', c1: '$6,866M', c2: '$6,194M', c3: '+11%' } },
          { cells: { c0: 'Operating income', c1: '$2,418M', c2: '$2,261M', c3: '+7%' } },
          { cells: { c0: 'Net income', c1: '$1,865M', c2: '$1,856M', c3: '0%' } },
          { cells: { c0: 'Earnings per share', c1: '$4.80', c2: '$4.45', c3: '+8%' } },
          { cells: { c0: 'Adjusted earnings per share', c1: '$6.38', c2: '$5.50', c3: '+16%' } },
        ]}
      />
      <p>
        Net income barely changed because Adobe paid more tax: $511 million, up from $408
        million. Before tax, its profit rose 5%. Even so, earnings per share rose 8%, because
        Adobe has been buying back its own shares, so the same profit is split between fewer of
        them: 388 million, down from 417 million a year earlier.
      </p>
      <p>
        For the whole financial year, revenue rose 12% to $26,642 million and adjusted earnings
        were $24.52 a share.
      </p>

      <h2>Which parts of Adobe grew</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="Which parts of Adobe grew"
        columns={[
          { key: 'c0', label: 'Measure', width: '40%' },
          { key: 'c1', label: 'Sep–Nov 2026', numeric: true, width: '30%' },
          { key: 'c2', label: 'Growth', numeric: true, width: '30%' },
        ]}
        rows={[
          { cells: { c0: 'Creativity (Photoshop, Illustrator, Premiere)', c1: '$3.01B', c2: '+6%' } },
          { cells: { c0: 'Productivity (Acrobat and PDFs)', c1: '$1.95B', c2: '+14%' } },
          { cells: { c0: 'Customer experience (marketing software)', c1: '$1.69B', c2: '+20%' } },
        ]}
      />
      <p>
        These are sales of subscriptions. Creative software, the largest part, grew the slowest,
        and slower than the 9% it managed over the whole year.
      </p>
      <p>
        The customer experience figure had some help. In April Adobe paid $1.87 billion for
        Semrush, whose software helps companies get found in search engines, and its sales have
        counted since then.
      </p>
      <p>
        Businesses and other organisations now bring in more than two-thirds of Adobe’s
        subscription sales, and that part grew by more than 10%. More than 1,800 customers each
        pay it over $1 million a year.
      </p>

      <h2>The number that missed</h2>
      <p>
        Adobe sells most of its software by subscription, so the figure many people watch is its
        annualised recurring revenue: what its current subscriptions would bring in over a year.
        It ended the year at <strong>$28.10 billion</strong>, up <strong>9.5%</strong>. Adobe’s
        own target was 10.2%.
      </p>
      <p>
        Its interim finance chief, Steve Day, gave two reasons:
      </p>
      <ul>
        <li>
          <strong>Fewer new individual customers.</strong> People are finding software in new
          ways, including through artificial intelligence (AI) assistants, and Day said this
          meant “weaker conversion”, or fewer visitors becoming paying customers.
        </li>
        <li>
          <strong>Smaller deals with big companies.</strong> He said “increased scrutiny on
          software spend” affected how much more they bought.
        </li>
      </ul>
      <p>
        Adobe expects that measure to grow only about <strong>3%</strong> next year. It also
        said it will stop reporting it every quarter, and will update it once a year instead,
        because it sees it as less useful as more customers pay by use.
      </p>

      <h2>What Adobe now expects</h2>
      <p>
        For the year to November 2027, Adobe forecasts:
      </p>
      <ul>
        <li>
          <strong>Revenue:</strong> $27.90 to $28.10 billion. That is 4.7% to 5.5% more than
          this year, after growth of 12%.
        </li>
        <li>
          <strong>Adjusted earnings per share:</strong> $28.00 to $28.20, up from $24.52.
        </li>
      </ul>
      <p>
        Even that growth gets some help. The new year has 53 weeks instead of 52, and Adobe says
        the extra week adds about <strong>$520 million</strong>. Without it, revenue would grow
        by about 2.8% to 3.5%.
      </p>
      <p>
        It expects its three businesses to do very differently. These are their subscription
        sales this year, how much they grew, and the growth Adobe expects next year:
      </p>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="What Adobe now expects"
        columns={[
          { key: 'c0', label: 'Measure', width: '40%' },
          { key: 'c1', label: 'This year', numeric: true, width: '20%' },
          { key: 'c2', label: 'Growth', numeric: true, width: '20%' },
          { key: 'c3', label: 'Next year', width: '20%' },
        ]}
        rows={[
          { cells: { c0: 'Creativity (Photoshop, Illustrator, Premiere)', c1: '$11.89B', c2: '+9%', c3: 'About flat' } },
          { cells: { c0: 'Productivity (Acrobat and PDFs)', c1: '$7.49B', c2: '+15%', c3: 'High single digits' } },
          { cells: { c0: 'Customer experience (marketing software)', c1: '$6.39B', c2: '+18%', c3: 'Low double digits' } },
        ]}
      />
      <p>
        For the quarter to early March, it forecasts revenue of $7.30 to $7.35 billion, which
        includes the extra week.
      </p>

      <h2>Why creative software is expected to stall</h2>
      <p>
        Three things came up on the results call:
      </p>
      <ul>
        <li>
          <strong>More people are using it free.</strong> Over 140 million people a month now
          use Adobe’s free creative tools, up more than 70% in a year. Day said Adobe still
          needs “to journey those individuals to paid plans”.
        </li>
        <li>
          <strong>No general price rise.</strong> Adobe raised prices widely in each of the past
          two years. Its forecast assumes it will not do that in the new one.
        </li>
        <li>
          <strong>AI itself.</strong> Adobe believes AI will help it overall. But its chief
          executive also said: “In some areas, AI is a headwind for us.”
        </li>
      </ul>
      <p>
        Running AI also costs money. Day said it will probably take about 1 point off Adobe’s
        gross margin, the share of sales left after the cost of providing its software. Adobe
        expects to save enough elsewhere to keep its adjusted operating margin at about 45%, the
        same as this year. An analyst asked why it was not spending more on AI and accepting a
        lower margin. Day said 45% was “appropriate for the business”.
      </p>

      <h2>Is AI helping or hurting?</h2>
      <p>
        Adobe reports what it calls AI-first revenue: sales of products built around AI from the
        start. It was more than <strong>$450 million</strong> for the year, more than three
        times the year before, and Adobe expects more than <strong>$850 million</strong> next
        year. That is still less than 2% of this year’s revenue.
      </p>
      <p>
        One question hanging over Adobe is whether AI tools from other companies let people do
        without it. Adobe’s new chief executive, Anil Chakravarthy, said of its customers that
        there is “a lot more competition for their attention and spend.” Adobe’s answer is to
        put its tools inside other companies’ AI assistants, including ChatGPT, Claude and
        Gemini, and to let more people start for free.
      </p>
      <p>
        These were the first results since Chakravarthy took over from Shantanu Narayen, who was
        still chief executive at the September results.
      </p>

      <h2>Cash and returns</h2>
      <p>
        Adobe’s operations brought in <strong>$2,802 million</strong> of cash in the quarter,
        down 11%. For the whole year they brought in $10.45 billion, and it expects about $11
        billion next year.
      </p>
      <p>
        It spent $2,024 million buying back about 8.2 million of its shares in the quarter. Over
        the year it spent $8.84 billion, which cut the number of shares by 7%. It can still
        spend $22.53 billion under its current plan.
      </p>

      <h2>How the shares reacted</h2>
      <p>
        Adobe’s shares fell 5.7% on 9 December, before the results, to <strong>$208.10</strong>.
        On 10 December they opened 5.0% lower, at $197.71, but recovered most of that to close
        at <strong>$204.01</strong>, down <strong>2.0%</strong>. That was less than the market:
        the S&P 500 fell 2.9% and the Nasdaq Composite fell 3.0% the same day.
      </p>
      <p>
        They closed at <strong>$202.61</strong> on 21 December, close to this year’s lowest
        close of $193.41, on 25 June. They are down <strong>42.1%</strong> this year.
      </p>
      <p>
        The fall has lasted five years. Adobe’s shares closed at a record{' '}
        <strong>$688.37</strong> on 19 November 2021, and are now <strong>70.6%</strong> below
        it.
      </p>

      <h2>How Adobe shares usually react to results</h2>
      <p>
        We measured all 43 of Adobe’s results releases before this one, from March 2016 to
        September 2026. Adobe reports after the market closes, except three times, in December
        2020, December 2021 and September 2022, when it reported before the open. We compared
        the close on the next trading day with the close before the release.
      </p>
      <ul>
        <li>
          The middle move, up or down, was <strong>4.2%</strong>.
        </li>
        <li>
          18 of the 43 moved the shares by 5% or more, and 7 by 10% or more.
        </li>
        <li>
          The largest fall was <strong>16.8%</strong> in September 2022.
        </li>
        <li>
          The largest rise was <strong>17.7%</strong> in March 2020.
        </li>
        <li>
          The shares rose after 18 of the 43 and fell after 25.
        </li>
      </ul>
      <p>
        So a 2.0% fall is a small move for Adobe on results: only 9 of the 43 moved less.
      </p>

      <h2>How far Adobe has fallen before</h2>
      <p>
        Counting dividends, Adobe’s shares have fallen 40% or more nine times since August 1986,
        when they began trading. These are measured from a record close to the lowest close
        before the shares got back to it:
      </p>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="How far Adobe has fallen before"
        columns={[
          { key: 'c0', label: 'Record close', width: '40%' },
          { key: 'c1', label: 'Lowest point', width: '20%' },
          { key: 'c2', label: 'Fall', numeric: true, width: '20%' },
          { key: 'c3', label: 'Back at the record', width: '20%' },
        ]}
        rows={[
          { cells: { c0: 'May 1987', c1: 'October 1987', c2: '−72.7%', c3: 'May 1989' } },
          { cells: { c0: 'June 1989', c1: 'October 1989', c2: '−47.5%', c3: 'February 1990' } },
          { cells: { c0: 'May 1990', c1: 'October 1990', c2: '−64.8%', c3: 'March 1991' } },
          { cells: { c0: 'January 1992', c1: 'October 1992', c2: '−61.3%', c3: 'May 1993' } },
          { cells: { c0: 'June 1993', c1: 'September 1993', c2: '−54.4%', c3: 'October 1994' } },
          { cells: { c0: 'December 1995', c1: 'August 1998', c2: '−65.7%', c3: 'May 1999' } },
          { cells: { c0: 'November 2000', c1: 'August 2002', c2: '−79.9%', c3: 'November 2006' } },
          { cells: { c0: 'October 2007', c1: 'March 2009', c2: '−66.7%', c3: 'July 2013' } },
          { cells: { c0: 'November 2021', c1: 'June 2026', c2: '−71.9%', c3: 'Not yet' } },
        ]}
      />
      <p>
        The first eight all got back to their record. The slowest took about six years. The
        latest fall is the third deepest of the nine, and it has already lasted five years. That
        is a record of what happened, not a guide to what will.
      </p>

      <h2>What comes next</h2>
      <ul>
        <li>
          <strong>Creative software.</strong> Whether it holds steady, as Adobe expects, or
          starts to shrink.
        </li>
        <li>
          <strong>AI products.</strong> Whether AI-first revenue gets to more than $850 million.
        </li>
        <li>
          <strong>New customers.</strong> Whether more of the people using Adobe’s free tools
          start to pay.
        </li>
      </ul>

      <h2>What this cannot tell you</h2>
      <p>
        These are results for one quarter. Forecasts are Adobe’s own, or analysts’ as reported,
        not ours. The share-price history is a record of what happened before, not a prediction.
        This article is general information and does not take into account your objectives,
        financial situation or needs.
      </p>
    </>
  ),
  'costco-q1-fy27-results': () => (
    <>

      <h2>The short version</h2>
      <p>
        Costco, the chain of members-only warehouse stores, reported its results for the 12
        weeks to 22 November 2026, the first quarter of its financial year, after the market
        closed on 10 December. In short:
      </p>
      <ul>
        <li>
          <strong>Sales:</strong> $74,355 million, up 12.7% from $65,978 million a year earlier.
          Total revenue, which includes membership fees, was $75.77 billion, against the $75.04
          billion analysts expected (LSEG).
        </li>
        <li>
          <strong>Like-for-like sales:</strong> up 11.0%. Leaving out changes in petrol prices
          and exchange rates, they rose 7.7%.
        </li>
        <li>
          <strong>Profit:</strong> net income rose 26% to $2,514 million. Leaving out one-off
          gains in both years, it rose 13.5%.
        </li>
        <li>
          <strong>The special dividend:</strong> Costco paid shareholders $30 a share on 4
          December, $13.3 billion in all.
        </li>
        <li>
          <strong>The shares:</strong> down 1.6% on 11 December, and 7.5% below their November
          record.
        </li>
      </ul>

      <h2>The quarter against a year earlier</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="The quarter against a year earlier"
        columns={[
          { key: 'c0', label: 'Measure', width: '40%' },
          { key: 'c1', label: '12 weeks to 22 Nov 2026', numeric: true, width: '20%' },
          { key: 'c2', label: 'A year earlier', numeric: true, width: '20%' },
          { key: 'c3', label: 'Change', numeric: true, width: '20%' },
        ]}
        rows={[
          { cells: { c0: 'Net sales', c1: '$74,355M', c2: '$65,978M', c3: '+13%' } },
          { cells: { c0: 'Membership fees', c1: '$1,412M', c2: '$1,329M', c3: '+6%' } },
          { cells: { c0: 'Operating income', c1: '$2,920M', c2: '$2,463M', c3: '+19%' } },
          { cells: { c0: 'Net income', c1: '$2,514M', c2: '$2,001M', c3: '+26%' } },
          { cells: { c0: 'Earnings per share', c1: '$5.66', c2: '$4.50', c3: '+26%' } },
        ]}
      />

      <h2>What was in the profit</h2>
      <p>
        Costco listed three unusual gains, worth <strong>$0.73</strong> a share between them:
      </p>
      <ul>
        <li>
          <strong>$0.34</strong> from tax: part of the special dividend went to staff through
          their retirement plan, and Costco can deduct that from its taxable profit.
        </li>
        <li>
          <strong>$0.26</strong> from tariff refunds, after the part it spent on lower prices.
        </li>
        <li>
          <strong>$0.13</strong> from tax on shares paid to staff. A year earlier the same item
          was worth $0.16.
        </li>
      </ul>
      <p>
        Take those out of both years and earnings per share rose <strong>13.6%</strong>, to
        $4.93 from $4.34. CNBC said that was a slight miss against what analysts expected.
      </p>

      <h2>Where the growth came from</h2>
      <p>
        Like-for-like sales compare the same stores with a year earlier. The second column
        leaves out petrol prices and exchange rates, which Costco cannot control:
      </p>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="Where the growth came from"
        columns={[
          { key: 'c0', label: 'Measure', width: '40%' },
          { key: 'c1', label: 'As reported', numeric: true, width: '30%' },
          { key: 'c2', label: 'Without petrol prices and currency', numeric: true, width: '30%' },
        ]}
        rows={[
          { cells: { c0: 'United States', c1: '+12.2%', c2: '+8.3%' } },
          { cells: { c0: 'Canada', c1: '+5.9%', c2: '+4.8%' } },
          { cells: { c0: 'Other countries', c1: '+9.9%', c2: '+7.3%' } },
          { cells: { c0: 'All of Costco', c1: '+11.0%', c2: '+7.7%' } },
        ]}
      />
      <p>
        People came more often and spent more. The number of shopping trips rose{' '}
        <strong>4.5%</strong>, and the average amount spent on each rose 6.2%, or 3% without
        petrol prices and currency. Online sales rose <strong>19.6%</strong>.
      </p>
      <p>
        Costco’s petrol stations stood out. Their sales rose by more than 40%, mostly because
        petrol cost more than a year ago.
      </p>

      <h2>What sold well</h2>
      <ul>
        <li>
          <strong>Petrol, pharmacy and travel:</strong> up more than 30% together.
        </li>
        <li>
          <strong>Goods other than food:</strong> up by a high single-digit percentage. Gift
          cards, housewares and sporting goods did best.
        </li>
        <li>
          <strong>Fresh food:</strong> up by a mid to high single-digit percentage, led by meat
          and bakery.
        </li>
        <li>
          <strong>Packaged food and household goods:</strong> up by a mid single-digit
          percentage.
        </li>
      </ul>
      <p>
        Costco’s own brand, Kirkland Signature, reached <strong>$100 billion</strong> of sales
        in the last financial year, about a third of everything Costco sold. It keeps cutting
        those prices. Its organic olive oil went from $16.89 to $15.59 in the quarter, and its
        macadamia nuts from $15.69 to $13.99.
      </p>
      <p>
        Costco said its prices overall rose by a low single-digit percentage. Nuts, rice, beef
        and berries cost more, while eggs, coffee, oils and bacon cost less.
      </p>

      <h2>Why the membership fee matters so much</h2>
      <p>
        Costco sells goods for very little more than it pays for them. Its gross margin, the
        share of sales left after the cost of the goods, was <strong>11.23%</strong>, slightly
        less than the 11.32% of a year earlier.
      </p>
      <p>
        Membership fees are different, because they cost very little to collect. They brought in{' '}
        <strong>$1,412 million</strong>, which is only 2% of revenue but equal to about 48% of
        operating income.
      </p>
      <ul>
        <li>
          <strong>Members:</strong> 84.6 million paid memberships, up 4%.
        </li>
        <li>
          <strong>Renewals:</strong> 92.4% of members in the US and Canada renewed, and 90.0%
          worldwide. Both were slightly higher than three months earlier.
        </li>
        <li>
          <strong>Executive members:</strong> 43.5 million, up 9.6%. Costco says they spend
          three times as much on average as members on its basic plan.
        </li>
      </ul>

      <h2>Is there room left to grow?</h2>
      <p>
        Analysts asked about this in several ways. Paid membership is growing 4% a year. Gary
        Millerchip, the finance chief, said that is about what Costco expects for now, because
        membership jumps most when it opens in new places in Asia, and none are planned this
        year. More of the growth now comes from each member spending more.
      </p>
      <p>
        One analyst pointed to competition: Walmart now sells a membership that also covers its
        Sam’s Club warehouses, for $120. Chief executive Ron Vachris said Costco has more
        benefits coming that only executive members will get.
      </p>

      <h2>Tariff refunds, on their way to shoppers</h2>
      <p>
        In February 2026 the US Supreme Court ruled that a set of import taxes brought in the
        year before was unlawful, and the government has been paying companies back. Costco
        received <strong>$305 million</strong> in the quarter, including interest, and{' '}
        <strong>$489 million</strong> in total. It says that is more than 90% of what it
        expects.
      </p>
      <p>
        Millerchip said “our commitment is to give the majority of tariff refunds back to
        members” through lower prices. That means the refunds will cut profit in the next
        quarter instead of adding to it, because Costco will be spending more of the money than
        it receives. He expects that to be the last quarter they matter.
      </p>

      <h2>What the $30 dividend costs</h2>
      <p>
        Costco’s special dividend took <strong>$13.3 billion</strong> out of its bank account on
        4 December. It had $22.3 billion of cash at the end of the quarter.
      </p>
      <p>
        That money was earning interest. Costco says losing it will cut its earnings by{' '}
        <strong>$0.18 to $0.20</strong> a share next quarter, $0.22 to $0.24 the quarter after,
        and $0.31 to $0.34 in the last quarter of its financial year.
      </p>
      <p>
        Why pay it out at all? An analyst put Costco’s special dividends at more than $30
        billion over about 15 years, and asked if the money would be better spent on the
        business. Vachris said growth comes first, and that Costco pays out only what is left.
        It spent $2.2 billion on new and existing buildings and equipment in the quarter, and
        plans about <strong>$7.5 billion</strong> for the year.
      </p>
      <p>
        The regular dividend is much smaller: <strong>$1.47</strong> a share each quarter, up
        13% from $1.30. In November Costco’s board also approved a new plan to buy back up to $4
        billion of its shares.
      </p>

      <h2>What Costco plans next</h2>
      <p>
        Costco does not forecast its sales or profit. It does report sales for each month, and
        the figures for December come out on 6 January.
      </p>
      <p>
        It opened 12 warehouses in the quarter and runs <strong>951</strong> around the world,
        including 655 in the US and 15 in Australia. It plans to open 33 this financial year,
        five of them replacing older ones, and says it is on track to reach 1,000 by the end of
        its 2028 financial year.
      </p>

      <h2>How the shares reacted</h2>
      <p>
        Costco’s shares closed at <strong>$1,066.32</strong> on 10 December, before the results.
        On 11 December they opened 0.3% higher and closed at <strong>$1,048.88</strong>, down{' '}
        <strong>1.6%</strong>. The S&P 500 rose 0.3% the same day. They kept slipping, to
        $1,011.81 on 15 December, and closed at <strong>$1,030.56</strong> on 21 December.
      </p>
      <p>
        They are up <strong>19.5%</strong> this year, or 23.6% counting dividends, and{' '}
        <strong>7.5%</strong> below their record close of <strong>$1,113.74</strong> on 16
        November. Part of that gap is the $30 dividend itself, since a share is worth less once
        the cash has been paid out. Counting dividends, they are 6.7% below their record.
      </p>

      <h2>How Costco shares usually react to results</h2>
      <p>
        We measured all 43 of Costco’s results releases before this one, from March 2016 to
        September 2026. Costco reports after the market closes, so we compared the close on the
        next trading day with the close before the release.
      </p>
      <ul>
        <li>
          The middle move, up or down, was <strong>2.1%</strong>.
        </li>
        <li>
          7 of the 43 moved the shares by 5% or more, and none by 10% or more.
        </li>
        <li>
          The largest fall was <strong>8.6%</strong> in December 2018.
        </li>
        <li>
          The largest rise was <strong>6.6%</strong> in December 2021.
        </li>
        <li>
          The shares rose after 19 of the 43, fell after 23 and were unchanged after one.
        </li>
      </ul>
      <p>
        Costco’s shares usually move little on results. One reason, CNBC noted, is that it
        reports its sales every month, so much of the news is already known. A 1.6% fall is an
        ordinary move: 17 of the 43 were smaller.
      </p>

      <h2>How far Costco has fallen before</h2>
      <p>
        Counting dividends, Costco’s shares have fallen 30% or more seven times since July 1986,
        the start of our price history. These are measured from a record close to the lowest
        close before the shares got back to it:
      </p>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="How far Costco has fallen before"
        columns={[
          { key: 'c0', label: 'Record close', width: '40%' },
          { key: 'c1', label: 'Lowest point', width: '20%' },
          { key: 'c2', label: 'Fall', numeric: true, width: '20%' },
          { key: 'c3', label: 'Back at the record', width: '20%' },
        ]}
        rows={[
          { cells: { c0: 'July 1986', c1: 'September 1986', c2: '−33.0%', c3: 'February 1987' } },
          { cells: { c0: 'August 1987', c1: 'December 1987', c2: '−53.2%', c3: 'April 1991' } },
          { cells: { c0: 'September 1991', c1: 'January 1995', c2: '−61.7%', c3: 'May 1997' } },
          { cells: { c0: 'July 1998', c1: 'October 1998', c2: '−31.8%', c3: 'December 1998' } },
          { cells: { c0: 'May 2000', c1: 'December 2002', c2: '−53.4%', c3: 'July 2006' } },
          { cells: { c0: 'July 2008', c1: 'March 2009', c2: '−48.0%', c3: 'December 2010' } },
          { cells: { c0: 'April 2022', c1: 'May 2022', c2: '−31.4%', c3: 'December 2023' } },
        ]}
      />
      <p>
        All seven got back to their record. The slowest took about six years. Costco’s shares
        today are nowhere near a fall of that size. That is a record of what happened, not a
        guide to what will.
      </p>

      <h2>What comes next</h2>
      <ul>
        <li>
          <strong>December sales.</strong> Costco reports them on 6 January.
        </li>
        <li>
          <strong>The next quarter’s profit.</strong> It loses interest on the $13.3 billion it
          paid out and spends more tariff refunds on lower prices.
        </li>
        <li>
          <strong>Renewals.</strong> Whether the share of members who renew keeps rising.
        </li>
      </ul>

      <h2>What this cannot tell you</h2>
      <p>
        These are results for one quarter. Forecasts are Costco’s own, or analysts’ as reported,
        not ours. The share-price history is a record of what happened before, not a prediction.
        This article is general information and does not take into account your objectives,
        financial situation or needs.
      </p>
    </>
  ),
  'fedex-september-2026-quarter-results': () => (
    <>

      <h2>The short version</h2>
      <p>
        FedEx, the parcel and air freight company, reported its results for the three months to
        30 September 2026 after the market closed on 28 October. They are still its most recent.
        FedEx used to report each December, but in June it moved the end of its financial year
        from May to December. In short:
      </p>
      <ul>
        <li>
          <strong>Revenue:</strong> $22,855 million, up 12% from $20,432 million a year earlier,
          against the $22.42 billion analysts expected (LSEG).
        </li>
        <li>
          <strong>Adjusted profit:</strong> $3.74 a share, up 28%, against the $3.36 analysts
          expected (LSEG).
        </li>
        <li>
          <strong>Net income:</strong> down 55% to $290 million, after a $1.2 billion loss on
          the shares it still owns in FedEx Freight.
        </li>
        <li>
          <strong>The forecast:</strong> adjusted earnings of $18.00 to $18.60 a share for 2026,
          up from $16.90 to $18.10.
        </li>
        <li>
          <strong>The shares:</strong> up 1.1% on 29 October. On 21 December they closed at
          $303.07, 10.7% below their August record.
        </li>
      </ul>

      <h2>The quarter against a year earlier</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="The quarter against a year earlier"
        columns={[
          { key: 'c0', label: 'Measure', width: '40%' },
          { key: 'c1', label: 'Jul–Sep 2026', numeric: true, width: '20%' },
          { key: 'c2', label: 'A year earlier', numeric: true, width: '20%' },
          { key: 'c3', label: 'Change', numeric: true, width: '20%' },
        ]}
        rows={[
          { cells: { c0: 'Revenue', c1: '$22,855M', c2: '$20,432M', c3: '+12%' } },
          { cells: { c0: 'Deliveries within the US', c1: '$14,710M', c2: '$13,392M', c3: '+10%' } },
          { cells: { c0: 'International', c1: '$7,465M', c2: '$6,363M', c3: '+17%' } },
          { cells: { c0: 'Operating income', c1: '$1,067M', c2: '$972M', c3: '+10%' } },
          { cells: { c0: 'Net income', c1: '$290M', c2: '$645M', c3: '−55%' } },
          { cells: { c0: 'Earnings per share', c1: '$1.21', c2: '$2.73', c3: '−56%' } },
          { cells: { c0: 'Adjusted earnings per share', c1: '$3.74', c2: '$2.93', c3: '+28%' } },
        ]}
      />
      <p>
        These figures leave out FedEx Freight, the trucking business it split off in June, in
        both years.
      </p>
      <p>
        About a third of the growth in revenue came from fuel. FedEx adds a charge to its prices
        when fuel costs more, and that added about 4 points to the 12%. Its own fuel bill rose{' '}
        <strong>64%</strong>, to $1,270 million. FedEx said the extra charges did little for its
        profit.
      </p>

      <h2>Why net income fell</h2>
      <p>
        On 1 June FedEx made FedEx Freight, which hauls large loads by truck, into a separate
        company with its own shares. It kept <strong>19.9%</strong> of them. Accounting rules
        say FedEx must record any change in their value as a profit or a loss, and in this
        quarter they fell by <strong>$1.2 billion</strong>. They were worth $3.3 billion at the
        end of September.
      </p>
      <p>
        That took $5.18 off earnings per share. Two other items added back part of it, including
        a $627 million gain from paying off debt for less than it was worth on its books.
      </p>
      <p>
        None of this says much about delivering parcels, which is why FedEx also gives an
        adjusted figure. FedEx says it must sell the shares within 24 months of the split to
        keep the deal tax-efficient.
      </p>

      <h2>Where the growth came from</h2>
      <ul>
        <li>
          <strong>Fewer cheap parcels, more valuable ones.</strong> In the US, the number of
          parcels sent by its faster, priority services rose 4%, while its cheapest home
          delivery service, ground economy, fell 4%.
        </li>
        <li>
          <strong>Higher prices.</strong> FedEx earned 7% more per parcel in the US and 17% more
          abroad.
        </li>
        <li>
          <strong>Data centres.</strong> Moving equipment for data centres helped its
          international freight revenue rise 28%.
        </li>
      </ul>
      <p>
        FedEx is also raising its list prices. They go up by an average of <strong>5.9%</strong>{' '}
        on 4 January 2027.
      </p>

      <h2>Why it earns so little abroad</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="Why it earns so little abroad"
        columns={[
          { key: 'c0', label: 'Measure', width: '40%' },
          { key: 'c1', label: 'Operating profit', numeric: true, width: '30%' },
          { key: 'c2', label: 'Profit from each $100 of sales', numeric: true, width: '30%' },
        ]}
        rows={[
          { cells: { c0: 'Deliveries within the US', c1: '$946M', c2: '$6.40, was $6.60' } },
          { cells: { c0: 'International', c1: '$220M', c2: '$2.90, was $3.00' } },
        ]}
      />
      <p>
        FedEx makes far less on its international business. An analyst said on the call that its
        rival UPS makes 15% there, against 4% for FedEx once one-off costs are left out. FedEx’s
        target is an 8% margin by 2029.
      </p>
      <p>
        Most of the work is in Europe, where FedEx has too much capacity for deliveries inside
        single countries. It plans to cut that capacity by 20% in Italy, 30% in the UK and 40%
        in France, and expects changes in Europe to add <strong>$650 million</strong> to yearly
        profit by 2029. The number of these parcels it carried abroad fell 11% in the quarter,
        which it says is deliberate.
      </p>
      <p>
        In September it also paid €2.2 billion for a 37% stake in the company that owns InPost,
        which runs parcel lockers in Europe. The plan is for InPost to handle more home
        shoppers’ parcels, while FedEx concentrates on businesses.
      </p>

      <h2>Joining two delivery networks into one</h2>
      <p>
        FedEx has long run separate networks for express and ground parcels, and it is combining
        them under a plan called Network 2.0. About 65% of the parcels it means to move now go
        through the combined sites, and it has closed more than 260 stations. It expects this
        and related changes to save about <strong>$1 billion</strong> by the end of 2026 and{' '}
        <strong>$2 billion</strong> in total by the end of 2027.
      </p>

      <h2>What FedEx now expects</h2>
      <p>
        For the 2026 calendar year, FedEx forecasts:
      </p>
      <ul>
        <li>
          <strong>Revenue:</strong> up about 12%, from about 11% before.
        </li>
        <li>
          <strong>Adjusted earnings per share:</strong> $18.00 to $18.60, from $16.90 to $18.10
          before.
        </li>
        <li>
          <strong>Adjusted free cash flow</strong>, the cash left after running the business and
          paying for planes, trucks and buildings: about $4 billion.
        </li>
      </ul>
      <p>
        That implies revenue growth of about 10% in the final three months of the year, which
        include the busy season before Christmas.
      </p>
      <p>
        FedEx named three costs that will hold back profit in those three months:
      </p>
      <ul>
        <li>
          <strong>$130 million</strong> more for trucks and drivers it hires in, because drivers
          are harder to find.
        </li>
        <li>
          <strong>$100 million</strong> from a new pay deal with its pilots.
        </li>
        <li>
          <strong>$80 million</strong> more for looking after its aircraft.
        </li>
      </ul>
      <p>
        It called these temporary, and expects its US profit margin to rise in 2027.
      </p>

      <h2>Money it is holding for customers</h2>
      <p>
        FedEx had <strong>$8.0 billion</strong> of cash at the end of September, but about{' '}
        <strong>$2.7 billion</strong> of it is due to go back to customers. In February the US
        Supreme Court struck down a set of import taxes. FedEx had collected those taxes from
        customers when it brought their parcels into the country, and it is passing on the
        refunds it gets from the government.
      </p>
      <p>
        It bought back <strong>$2.0 billion</strong> of its own shares between June and
        September, and it can still spend $4.3 billion. On 1 October it sold another business,
        FedEx Supply Chain, for about $1.4 billion.
      </p>

      <h2>How the shares reacted</h2>
      <p>
        FedEx’s shares closed at <strong>$304.58</strong> on 28 October, before the results. On
        29 October they opened 1.0% lower, then rose to close at <strong>$307.82</strong>, up{' '}
        <strong>1.1%</strong>, on a day the S&P 500 fell 0.3%.
      </p>
      <p>
        Since then they have gone up and come back. They reached $329.40 on 4 November, fell to
        $289.70 on 15 December, and closed at <strong>$303.07</strong> on 21 December, almost
        where they were before the results. That is <strong>10.7%</strong> below their record
        close of <strong>$339.35</strong> on 13 August.
      </p>
      <p>
        Counting dividends and the FedEx Freight shares handed to shareholders in June, they are
        up <strong>31.7%</strong> this year.
      </p>

      <h2>How FedEx shares usually react to results</h2>
      <p>
        We measured all 42 of FedEx’s results releases before this one, from March 2016 to June
        2026. FedEx reports after the market closes, so we compared the close on the next
        trading day with the close before the release. In September 2022 it gave its main
        figures a week early, so we counted that day instead.
      </p>
      <ul>
        <li>
          The middle move, up or down, was <strong>4.7%</strong>.
        </li>
        <li>
          19 of the 42 moved the shares by 5% or more, and 9 by 10% or more.
        </li>
        <li>
          The largest fall was <strong>21.4%</strong> in September 2022.
        </li>
        <li>
          The largest rise was <strong>15.5%</strong> in June 2024.
        </li>
        <li>
          The shares rose after 21 of the 42 and fell after 21.
        </li>
      </ul>
      <p>
        So a 1.1% rise is one of FedEx’s smallest moves on results: only 4 of the 42 were
        smaller.
      </p>

      <h2>How far FedEx has fallen before</h2>
      <p>
        Counting dividends, FedEx’s shares have fallen 40% or more nine times since April 1978,
        when they began trading. These are measured from a record close to the lowest close
        before the shares got back to it:
      </p>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="How far FedEx has fallen before"
        columns={[
          { key: 'c0', label: 'Record close', width: '40%' },
          { key: 'c1', label: 'Lowest point', width: '20%' },
          { key: 'c2', label: 'Fall', numeric: true, width: '20%' },
          { key: 'c3', label: 'Back at the record', width: '20%' },
        ]}
        rows={[
          { cells: { c0: 'October 1978', c1: 'October 1978', c2: '−46.0%', c3: 'September 1979' } },
          { cells: { c0: 'June 1981', c1: 'May 1982', c2: '−40.9%', c3: 'November 1982' } },
          { cells: { c0: 'November 1983', c1: 'April 1984', c2: '−42.0%', c3: 'July 1985' } },
          { cells: { c0: 'October 1987', c1: 'November 1990', c2: '−60.4%', c3: 'January 1994' } },
          { cells: { c0: 'September 1997', c1: 'October 1998', c2: '−46.3%', c3: 'December 1998' } },
          { cells: { c0: 'May 1999', c1: 'March 2000', c2: '−49.7%', c3: 'May 2003' } },
          { cells: { c0: 'February 2007', c1: 'March 2009', c2: '−71.3%', c3: 'September 2013' } },
          { cells: { c0: 'January 2018', c1: 'March 2020', c2: '−66.0%', c3: 'October 2020' } },
          { cells: { c0: 'May 2021', c1: 'September 2022', c2: '−53.7%', c3: 'June 2024' } },
        ]}
      />
      <p>
        All nine got back to their record. Five of them took longer than two years, and the
        slowest took more than six and a half. That is a record of what happened, not a guide to
        what will.
      </p>

      <h2>What comes next</h2>
      <ul>
        <li>
          <strong>The busy season.</strong> FedEx’s next results will cover October to December,
          its busiest months.
        </li>
        <li>
          <strong>The new prices.</strong> Whether customers accept the 5.9% rise on 4 January.
        </li>
        <li>
          <strong>FedEx Freight.</strong> When FedEx sells its 19.9%, and for how much.
        </li>
        <li>
          <strong>A new finance chief.</strong> Jamere Jackson, who held that job at the
          car-parts chain AutoZone, was due to start on 30 November.
        </li>
      </ul>

      <h2>What this cannot tell you</h2>
      <p>
        These are results for one quarter. Forecasts are FedEx’s own, or analysts’ as reported,
        not ours. The share-price history is a record of what happened before, not a prediction.
        This article is general information and does not take into account your objectives,
        financial situation or needs.
      </p>
    </>
  ),
  'nike-q2-fy27-results': () => (
    <>

      <h2>The short version</h2>
      <p>
        Nike reported its results for the three months to 30 November 2026, the second quarter
        of its financial year, after the market closed on 17 December. In short:
      </p>
      <ul>
        <li>
          <strong>Revenue:</strong> $11,023 million, down 11% from $12,427 million a year
          earlier, and just below the $11.10 billion analysts expected (LSEG).
        </li>
        <li>
          <strong>Profit:</strong> net income fell 31% to $543 million. That is $0.37 a share,
          against the $0.38 analysts expected (LSEG).
        </li>
        <li>
          <strong>China:</strong> sales fell 29%.
        </li>
        <li>
          <strong>The forecast:</strong> unchanged. Nike still expects revenue to fall by a high
          single-digit percentage in the year to May 2027.
        </li>
        <li>
          <strong>The shares:</strong> down 6.6% on 18 December. They are 81.8% below their
          record of November 2021.
        </li>
      </ul>

      <h2>The quarter against a year earlier</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="The quarter against a year earlier"
        columns={[
          { key: 'c0', label: 'Measure', width: '40%' },
          { key: 'c1', label: 'Sep–Nov 2026', numeric: true, width: '20%' },
          { key: 'c2', label: 'A year earlier', numeric: true, width: '20%' },
          { key: 'c3', label: 'Change', numeric: true, width: '20%' },
        ]}
        rows={[
          { cells: { c0: 'Revenue', c1: '$11,023M', c2: '$12,427M', c3: '−11%' } },
          { cells: { c0: 'Gross profit', c1: '$4,499M', c2: '$5,045M', c3: '−11%' } },
          { cells: { c0: 'Operating income', c1: '$820M', c2: '$1,006M', c3: '−18%' } },
          { cells: { c0: 'Net income', c1: '$543M', c2: '$792M', c3: '−31%' } },
          { cells: { c0: 'Earnings per share', c1: '$0.37', c2: '$0.53', c3: '−30%' } },
        ]}
      />
      <p>
        Profit fell further than sales. Nike cut its marketing spending by 10% and its other
        running costs by 9%, but that was not enough to make up for the lost sales. It also paid
        more tax: 31.5% of its profit, up from 20.7%, mainly because of a write-down linked to
        its business in China.
      </p>
      <p>
        One figure improved slightly. Nike’s gross margin, the share of sales left after the
        cost of the goods, rose to <strong>40.8%</strong> from 40.6%. Lower product costs
        helped, partly because it paid less in tariffs in North America, but bigger discounts
        took back some of the gain.
      </p>

      <h2>Where sales fell</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="Where sales fell"
        columns={[
          { key: 'c0', label: 'Measure', width: '40%' },
          { key: 'c1', label: 'Revenue', numeric: true, width: '30%' },
          { key: 'c2', label: 'Change on a year earlier', numeric: true, width: '30%' },
        ]}
        rows={[
          { cells: { c0: 'North America', c1: '$5,210M', c2: '−8%' } },
          { cells: { c0: 'Europe, Middle East and Africa', c1: '$2,975M', c2: '−12%' } },
          { cells: { c0: 'Asia Pacific and Latin America', c1: '$1,614M', c2: '−3%' } },
          { cells: { c0: 'Greater China', c1: '$1,014M', c2: '−29%' } },
        ]}
      />
      <p>
        Sales through other retailers fell 12%, to $6,592 million. Sales through Nike’s own
        shops and website fell 9%, to $4,221 million, with online sales down 13%. In North
        America and China, other retailers cut back much faster than Nike’s own sales fell:
      </p>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="Where sales fell"
        columns={[
          { key: 'c0', label: 'Measure', width: '40%' },
          { key: 'c1', label: 'Sales to other retailers', numeric: true, width: '30%' },
          { key: 'c2', label: 'Nike’s own shops and website', numeric: true, width: '30%' },
        ]}
        rows={[
          { cells: { c0: 'North America', c1: '−10%', c2: '−4%' } },
          { cells: { c0: 'Europe, Middle East and Africa', c1: '−11%', c2: '−14%' } },
          { cells: { c0: 'Asia Pacific and Latin America', c1: '−2%', c2: '−5%' } },
          { cells: { c0: 'Greater China', c1: '−39%', c2: '−16%' } },
        ]}
      />
      <p>
        By type of product, shoes fell 12%, clothes 9% and equipment 7%. Over the first half of
        its financial year, Nike’s revenue fell 8%, so this quarter was worse than the one
        before.
      </p>

      <h2>Sports gear held up. Fashion did not</h2>
      <p>
        For the first time, Nike split its sales by type of product:
      </p>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="Sports gear held up. Fashion did not"
        columns={[
          { key: 'c0', label: 'Measure', width: '40%' },
          { key: 'c1', label: 'Revenue', numeric: true, width: '30%' },
          { key: 'c2', label: 'Change on a year earlier', numeric: true, width: '30%' },
        ]}
        rows={[
          { cells: { c0: 'Nike Sportswear (everyday shoes and clothes)', c1: '$5,444M', c2: '−16%' } },
          { cells: { c0: 'Performance Sports (running, basketball, football, training)', c1: '$3,696M', c2: '−1%' } },
          { cells: { c0: 'Jordan', c1: '$1,673M', c2: '−13%' } },
          { cells: { c0: 'Converse', c1: '$218M', c2: '−27%' } },
        ]}
      />
      <p>
        So sales of products made for playing sport barely moved, and the finance chief, Dave
        Denton, said they would have grown without China. The fall came mostly from Sportswear,
        Nike’s biggest line, which lost more than <strong>$1 billion</strong> of sales.
      </p>
      <p>
        Nike says some of this is deliberate. It is sending less to shops and cutting discounts
        on those products, so that more of them sell at full price later.
      </p>

      <h2>Why its biggest market shrank</h2>
      <p>
        North America brings in almost half of Nike’s sales, and it fell 8% after growing in the
        quarter before. Nike gave several reasons:
      </p>
      <ul>
        <li>
          <strong>Old favourites.</strong> Some Jordan and Sportswear products are not selling
          well, so Nike is sending fewer of them.
        </li>
        <li>
          <strong>Discounts.</strong> Shops were cutting prices more, and Denton said shoppers
          were a little more cautious.
        </li>
        <li>
          <strong>Tariffs.</strong> Nike says it still faces more than <strong>$1
          billion</strong> of extra US import taxes, even though it paid less in this quarter
          than a year earlier.
        </li>
        <li>
          <strong>Delays at ports.</strong> These will carry on into the first half of 2027.
          Nike expects them to hold back several hundred million dollars of sales.
        </li>
      </ul>

      <h2>What is working</h2>
      <p>
        Nike pointed to two new shoes:
      </p>
      <ul>
        <li>
          <strong>Caitlin 1</strong>, the first shoe for the basketball player Caitlin Clark.
          More than a third of the people who bought from the collection on Nike’s website and
          app were new to Nike Basketball.
        </li>
        <li>
          <strong>Vegam Run</strong>, a cheaper running shoe designed for India. It went from an
          idea to going on sale online in about five months, and 75% of the first batch sold in
          three days. Nike plans to make nearly 2.5 million pairs this financial year and sell
          them in other countries too.
        </li>
      </ul>

      <h2>What is happening in China</h2>
      <p>
        Nike is changing how it sells online there. Chief executive Elliott Hill said its goods
        had been sold through more than 2,000 online outlets that looked alike and relied on
        discounts. In January it will cut that to <strong>five</strong>: its own website and
        app, and its stores on Tmall, JD and Douyin.
      </p>
      <p>
        That means the change has mostly still to come. Nike says its effect is already included
        in its forecast for the year.
      </p>
      <p>
        China also earns Nike less than it did. Its operating profit there was $135 million,
        down 29% from $190 million.
      </p>

      <h2>What Nike now expects</h2>
      <p>
        For the year to May 2027, Nike still expects:
      </p>
      <ul>
        <li>
          <strong>Revenue:</strong> down by a high single-digit percentage.
        </li>
        <li>
          <strong>Operating margin:</strong> about <strong>6%</strong> of sales, before the cost
          of its savings plan.
        </li>
        <li>
          <strong>Adjusted earnings per share:</strong> $1.15 to $1.35, which also leaves out
          about $0.15 for that plan.
        </li>
      </ul>
      <p>
        Denton said cutting back supply would keep holding down revenue for the rest of this
        financial year “and into ’28”.
      </p>
      <p>
        The savings plan is called Pace. Nike expects it to save about <strong>$2.5
        billion</strong> a year by its 2031 financial year, and to cost about $1.3 billion to
        carry out. In October it had described the same $2.5 billion as the total it would save
        by then, not a yearly figure. The plan includes job cuts, and CNBC said they would be
        Nike’s third round this year.
      </p>
      <p>
        At an investor day in November it set a target of $3.00 to $3.50 of adjusted earnings a
        share by that same year.
      </p>
      <p>
        It also wants about $5 billion of extra revenue by then, and expects about 90% of its
        growth to come from 23 countries.
      </p>

      <h2>Cash and stock</h2>
      <p>
        Nike had <strong>$7.1 billion</strong> in cash and short-term investments, about $1.3
        billion less than a year earlier. It paid about $617 million in dividends in the quarter
        and repaid $1 billion of debt.
      </p>
      <p>
        Its inventories, the goods it has made but not yet sold, were worth <strong>$7,473
        million</strong>, down 3%. Sales fell by more than that, which means it holds slightly
        more stock for each dollar of sales than it did a year ago.
      </p>

      <h2>How the shares reacted</h2>
      <p>
        Nike’s shares closed at <strong>$34.01</strong> on 17 December, before the results. On
        18 December they opened 2.9% lower and kept falling, to close at{' '}
        <strong>$31.75</strong>, down <strong>6.6%</strong> and their lowest close of 2026. The
        S&P 500 rose 1.5% the same day and the Nasdaq Composite rose 1.9%.
      </p>
      <p>
        They closed at <strong>$32.39</strong> on 21 December. They are down{' '}
        <strong>49.2%</strong> this year.
      </p>
      <p>
        Their record close was <strong>$177.51</strong>, on 5 November 2021. They are now{' '}
        <strong>81.8%</strong> below it.
      </p>

      <h2>How Nike shares usually react to results</h2>
      <p>
        We measured all 43 of Nike’s results releases before this one, from March 2016 to
        October 2026. Nike reports after the market closes, so we compared the close on the next
        trading day with the close before the release.
      </p>
      <ul>
        <li>
          The middle move, up or down, was <strong>6.3%</strong>.
        </li>
        <li>
          24 of the 43 moved the shares by 5% or more, and 10 by 10% or more.
        </li>
        <li>
          The largest fall was <strong>20.0%</strong> in June 2024.
        </li>
        <li>
          The largest rise was <strong>15.5%</strong> in June 2021.
        </li>
        <li>
          The shares rose after 19 of the 43 and fell after 24.
        </li>
      </ul>
      <p>
        So a 6.6% fall is close to a typical move for Nike on results: 24 of the 43 were
        smaller.
      </p>

      <h2>How far Nike has fallen before</h2>
      <p>
        Counting dividends, Nike’s shares have fallen 40% or more six times since December 1980,
        when they began trading. These are measured from a record close to the lowest close
        before the shares got back to it:
      </p>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="How far Nike has fallen before"
        columns={[
          { key: 'c0', label: 'Record close', width: '40%' },
          { key: 'c1', label: 'Lowest point', width: '20%' },
          { key: 'c2', label: 'Fall', numeric: true, width: '20%' },
          { key: 'c3', label: 'Back at the record', width: '20%' },
        ]}
        rows={[
          { cells: { c0: 'December 1982', c1: 'October 1984', c2: '−75.2%', c3: 'June 1988' } },
          { cells: { c0: 'July 1990', c1: 'October 1990', c2: '−44.5%', c3: 'January 1991' } },
          { cells: { c0: 'December 1992', c1: 'December 1993', c2: '−51.1%', c3: 'July 1995' } },
          { cells: { c0: 'February 1997', c1: 'February 2000', c2: '−64.4%', c3: 'February 2004' } },
          { cells: { c0: 'June 2008', c1: 'March 2009', c2: '−44.2%', c3: 'March 2010' } },
          { cells: { c0: 'November 2021', c1: 'December 2026', c2: '−80.2%', c3: 'Not yet' } },
        ]}
      />
      <p>
        The first five all got back to their record. The latest fall is the deepest, and its
        lowest point so far came the day after these results. That is a record of what happened,
        not a guide to what will.
      </p>

      <h2>What comes next</h2>
      <ul>
        <li>
          <strong>China in January.</strong> How much business Nike loses when it cuts its
          online outlets there.
        </li>
        <li>
          <strong>Sportswear and Jordan.</strong> Whether their sales fall more slowly once Nike
          has sent less to shops.
        </li>
        <li>
          <strong>Tariffs.</strong> Nike now expects them to weigh on its North American
          business towards the end of its financial year.
        </li>
      </ul>

      <h2>What this cannot tell you</h2>
      <p>
        These are results for one quarter. Forecasts are Nike’s own, or analysts’ as reported,
        not ours. The share-price history is a record of what happened before, not a prediction.
        This article is general information and does not take into account your objectives,
        financial situation or needs.
      </p>
    </>
  ),
  'accenture-q1-fy27-results': () => (
    <>

      <h2>The short version</h2>
      <p>
        Accenture, the consulting and technology services company, reported its results for the
        three months to 30 November 2026, the first quarter of its financial year, before the
        market opened on 17 December. In short:
      </p>
      <ul>
        <li>
          <strong>Revenue:</strong> $19,436 million, up 4% from $18,742 million a year earlier,
          against the $19.33 billion analysts expected (FactSet). At constant exchange rates it
          rose 5%.
        </li>
        <li>
          <strong>Profit:</strong> earnings of $4.06 a share, against the $3.94 analysts
          expected (FactSet).
        </li>
        <li>
          <strong>New orders:</strong> $21.5 billion, up 2%.
        </li>
        <li>
          <strong>The forecast:</strong> revenue growth of 3% to 6% for the year, before
          exchange rates, is unchanged. The profit forecast is lower, at $14.11 to $14.53 a
          share, because of exchange rates.
        </li>
        <li>
          <strong>The shares:</strong> down 3.1% on the day. They are 47.4% below their record
          of December 2021.
        </li>
      </ul>

      <h2>The quarter against a year earlier</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="The quarter against a year earlier"
        columns={[
          { key: 'c0', label: 'Measure', width: '40%' },
          { key: 'c1', label: 'Sep–Nov 2026', numeric: true, width: '20%' },
          { key: 'c2', label: 'A year earlier', numeric: true, width: '20%' },
          { key: 'c3', label: 'Change', numeric: true, width: '20%' },
        ]}
        rows={[
          { cells: { c0: 'Revenue', c1: '$19,436M', c2: '$18,742M', c3: '+4%' } },
          { cells: { c0: 'Operating income', c1: '$3,338M', c2: '$2,874M', c3: '+16%' } },
          { cells: { c0: 'Net income', c1: '$2,488M', c2: '$2,242M', c3: '+11%' } },
          { cells: { c0: 'Earnings per share', c1: '$4.06', c2: '$3.54', c3: '+15%' } },
        ]}
      />
      <p>
        The jump in profit looks bigger than it was. A year earlier Accenture spent <strong>$308
        million</strong> on what it called business optimisation, mostly payments to staff who
        were losing their jobs. Leaving that out, last year’s earnings were $3.94 a share, and
        this quarter’s rose <strong>3%</strong>.
      </p>
      <p>
        Even that 3% owed a lot to share buybacks. Accenture says having fewer shares added
        $0.16 to earnings per share. The whole rise was $0.12, because lower income from outside
        its main business took some away.
      </p>

      <h2>Where the growth came from</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="Where the growth came from"
        columns={[
          { key: 'c0', label: 'Measure', width: '40%' },
          { key: 'c1', label: 'Revenue', numeric: true, width: '20%' },
          { key: 'c2', label: 'Change on a year earlier', numeric: true, width: '20%' },
          { key: 'c3', label: 'At constant exchange rates', numeric: true, width: '20%' },
        ]}
        rows={[
          { cells: { c0: 'Americas', c1: '$9.51B', c2: '+5%', c3: '+5%' } },
          { cells: { c0: 'Europe, Middle East and Africa', c1: '$7.19B', c2: '+4%', c3: '+6%' } },
          { cells: { c0: 'Asia Pacific', c1: '$2.74B', c2: '0%', c3: '+2%' } },
        ]}
      />
      <p>
        Accenture earns its money in two ways, and they are almost the same size:
      </p>
      <ul>
        <li>
          <strong>Consulting</strong>, which is advice and projects with an end date: $9.82
          billion, up 4%.
        </li>
        <li>
          <strong>Managed services</strong>, which means running part of a client’s business for
          years at a time: $9.62 billion, up 3%.
        </li>
      </ul>
      <p>
        Its clients did very different things, depending on their industry:
      </p>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="Where the growth came from"
        columns={[
          { key: 'c0', label: 'Measure', width: '40%' },
          { key: 'c1', label: 'Revenue', numeric: true, width: '30%' },
          { key: 'c2', label: 'Change on a year earlier', numeric: true, width: '30%' },
        ]}
        rows={[
          { cells: { c0: 'Products (carmakers, factories, consumer goods, shops)', c1: '$5.74B', c2: '0%' } },
          { cells: { c0: 'Health and public service', c1: '$4.15B', c2: '+9%' } },
          { cells: { c0: 'Financial services', c1: '$3.62B', c2: '+1%' } },
          { cells: { c0: 'Communications, media and technology', c1: '$3.31B', c2: '+7%' } },
          { cells: { c0: 'Resources', c1: '$2.61B', c2: '+4%' } },
        ]}
      />
      <p>
        The biggest group, products, did not grow at all. Chief executive Julie Sweet said those
        clients are being held back by tariffs, war and interest rates, and that she expects
        slow growth there “for a while”. She was more hopeful about banks and insurers, where
        she said the slow quarter was mostly about the timing of large deals.
      </p>
      <p>
        New orders were worth 1.1 times the revenue of the quarter, so it signed more work than
        it completed. Thirty-two clients each signed for $100 million or more.
      </p>

      <h2>Does AI help or hurt a consulting company?</h2>
      <p>
        An analyst asked about this on the results call. Artificial intelligence (AI) could mean
        a lot of new projects for Accenture. It could also mean that some of the work now done
        by its 815,000 people gets cheaper.
      </p>
      <p>
        Sweet said the best guide to how Accenture sees it is its own forecast. That already
        assumes it will pass on some savings from AI to clients and not get that money back.
      </p>
      <p>
        She also said the market itself has not improved: “discretionary spending is not
        improving. It goes up and down.” Discretionary spending means projects a client could
        easily put off.
      </p>
      <p>
        AI is already hurting one part of the business. Accenture has a service called Trust and
        Safety, which includes checking what people post online, with sales of a little over{' '}
        <strong>$1 billion</strong>. Sweet said it was “being kind of disproportionately
        impacted by AI”.
      </p>
      <p>
        Accenture as a whole is still getting bigger. Its 815,000 people are about 4% more than
        the 784,000 of a year earlier, though it has also been buying companies. It says 93% of
        their available time went on work for clients, the same as a year ago.
      </p>
      <p>
        One area growing quickly is protection against hackers. Accenture says that business had
        sales of about $12 billion last year, and that it grew by a “very strong” double-digit
        percentage again this quarter.
      </p>

      <h2>What it is buying, and who it works for</h2>
      <ul>
        <li>
          <strong>Cars.</strong> Accenture bought 70% of IAV, a car engineering business, from
          Volkswagen. It works on cars that are run mostly by software.
        </li>
        <li>
          <strong>Security.</strong> It has put three businesses that protect industrial
          equipment together under one of them, Dragos.
        </li>
        <li>
          <strong>Qantas.</strong> The Australian airline has signed a deal of several years
          with Accenture to modernise its systems, which include more than 1,000 old computer
          programs.
        </li>
      </ul>

      <h2>What Accenture now expects</h2>
      <p>
        For the quarter to February 2027, it forecasts revenue of <strong>$17.85 to $18.50
        billion</strong>. Analysts expected $18.67 billion (FactSet). Accenture expects exchange
        rates to take about 3% off the total.
      </p>
      <p>
        For the year to August 2027, it forecasts:
      </p>
      <ul>
        <li>
          <strong>Revenue growth of 3% to 6%</strong> before exchange rates. About 2.5 points of
          that come from companies it is buying.
        </li>
        <li>
          <strong>Earnings of $14.11 to $14.53 a share</strong>, down from $14.39 to $14.81 in
          October.
        </li>
        <li>
          <strong>Free cash flow of $11.0 to $11.8 billion</strong>, the cash left after running
          the business and paying for equipment.
        </li>
      </ul>
      <p>
        Accenture says the lower profit forecast is only about exchange rates. It earns a lot of
        its money in other currencies, and that money is worth fewer dollars when the dollar is
        stronger.
      </p>
      <p>
        It also expects to keep between 15.9% and 16.1% of its revenue as operating profit over
        the year, slightly more than last year. In this quarter it kept 17.2%, against 17.0% a
        year earlier without the job-cut costs. It said the profit in the new contracts it
        signed was about the same as before, in a market it called very competitive.
      </p>

      <h2>Cash and returns</h2>
      <p>
        Accenture ended the quarter with <strong>$7.4 billion</strong> of cash, down from $12.8
        billion three months earlier. Most of that went on buying other companies, which cost{' '}
        <strong>$4.6 billion</strong>. About $3 billion of it was for businesses that protect
        industrial equipment from hackers.
      </p>
      <p>
        It also bought back $1.8 billion of its own shares and paid about $1.0 billion in
        dividends. Free cash flow was $783 million, down from $1.5 billion a year earlier.
      </p>

      <h2>How the shares reacted</h2>
      <p>
        Accenture’s shares closed at <strong>$220.90</strong> on 16 December. On 17 December,
        after the results, they opened 2.8% higher. Then they turned round and fell as low as
        $210.63, before closing at <strong>$213.98</strong>, down <strong>3.1%</strong>. That
        stands out, because it was a strong day for the market: the S&P 500 rose 3.2% and the
        Nasdaq Composite rose 4.1%.
      </p>
      <p>
        They got that back the next day and closed at <strong>$218.71</strong> on 21 December.
        They are down <strong>18.5%</strong> this year, although they are well above this year’s
        lowest close of $124.44, on 30 June.
      </p>
      <p>
        Their record close was <strong>$415.42</strong>, on 29 December 2021, and they are now{' '}
        <strong>47.4%</strong> below it.
      </p>

      <h2>How Accenture shares usually react to results</h2>
      <p>
        We measured all 43 of Accenture’s results releases before this one, from March 2016 to
        October 2026. Accenture reports before the market opens, so we compared the close that
        day with the close the day before.
      </p>
      <ul>
        <li>
          The middle move, up or down, was <strong>4.5%</strong>.
        </li>
        <li>
          18 of the 43 moved the shares by 5% or more, and 2 by 10% or more.
        </li>
        <li>
          The largest fall was <strong>18.0%</strong> in June 2026.
        </li>
        <li>
          The largest rise was <strong>15.8%</strong> in October 2026.
        </li>
        <li>
          The shares rose after 20 of the 43 and fell after 23.
        </li>
      </ul>
      <p>
        The largest rise and the largest fall both came this year, in back-to-back releases. A
        3.1% fall is a little less than the usual move: 17 of the 43 were smaller.
      </p>

      <h2>How far Accenture has fallen before</h2>
      <p>
        Counting dividends, Accenture’s shares have fallen 30% or more five times since July
        2001, when they began trading. These are measured from a record close to the lowest
        close before the shares got back to it:
      </p>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="How far Accenture has fallen before"
        columns={[
          { key: 'c0', label: 'Record close', width: '40%' },
          { key: 'c1', label: 'Lowest point', width: '20%' },
          { key: 'c2', label: 'Fall', numeric: true, width: '20%' },
          { key: 'c3', label: 'Back at the record', width: '20%' },
        ]}
        rows={[
          { cells: { c0: 'March 2002', c1: 'October 2002', c2: '−59.2%', c3: 'January 2006' } },
          { cells: { c0: 'July 2007', c1: 'April 2009', c2: '−37.5%', c3: 'December 2009' } },
          { cells: { c0: 'February 2020', c1: 'March 2020', c2: '−33.5%', c3: 'June 2020' } },
          { cells: { c0: 'December 2021', c1: 'March 2023', c2: '−39.7%', c3: 'February 2025' } },
          { cells: { c0: 'February 2025', c1: 'June 2026', c2: '−68.2%', c3: 'Not yet' } },
        ]}
      />
      <p>
        The first four all got back to their record. The latest fall is the deepest.
      </p>
      <p>
        Counting dividends moves the latest record to February 2025. The share price itself was
        highest in December 2021, but someone who had held the shares and received the dividends
        since then was better off by February 2025. That is a record of what happened, not a
        guide to what will.
      </p>

      <h2>What comes next</h2>
      <ul>
        <li>
          <strong>Clients’ budgets.</strong> Many companies set them in January. Accenture said
          it will know more then.
        </li>
        <li>
          <strong>The next quarter.</strong> Accenture said its profit margin could shrink,
          because of what it is spending on research, staff and buying companies.
        </li>
        <li>
          <strong>Exchange rates.</strong> If the dollar moves again, so will the profit
          forecast.
        </li>
      </ul>

      <h2>What this cannot tell you</h2>
      <p>
        These are results for one quarter. Forecasts are Accenture’s own, or analysts’ as
        reported, not ours. The share-price history is a record of what happened before, not a
        prediction. This article is general information and does not take into account your
        objectives, financial situation or needs.
      </p>
    </>
  ),
  'lululemon-q3-2026-results': () => (
    <>

      <h2>The short version</h2>
      <p>
        Lululemon, which sells yoga and sports clothes, reported its results for the three
        months to 1 November 2026, the third quarter of its financial year, after the market
        closed on 8 December. In short:
      </p>
      <ul>
        <li>
          <strong>Revenue:</strong> $2,343 million, down 9% from $2,566 million a year earlier,
          against the $2.31 billion analysts expected (LSEG).
        </li>
        <li>
          <strong>Profit:</strong> earnings of $1.74 a share, down from $2.59. That includes
          $0.56 from tariff refunds, which will not happen every quarter.
        </li>
        <li>
          <strong>The forecast:</strong> revenue of $10.26 to $10.36 billion for the year, cut
          from $10.35 to $10.50 billion.
        </li>
        <li>
          <strong>Shoes:</strong> it will stop selling them in the first half of 2027.
        </li>
        <li>
          <strong>The shares:</strong> up 3.7% on 9 December. By 21 December they were down
          56.7% for the year.
        </li>
      </ul>

      <h2>The quarter against a year earlier</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="The quarter against a year earlier"
        columns={[
          { key: 'c0', label: 'Measure', width: '40%' },
          { key: 'c1', label: 'Aug–Oct 2026', numeric: true, width: '20%' },
          { key: 'c2', label: 'A year earlier', numeric: true, width: '20%' },
          { key: 'c3', label: 'Change', numeric: true, width: '20%' },
        ]}
        rows={[
          { cells: { c0: 'Revenue', c1: '$2,343M', c2: '$2,566M', c3: '−9%' } },
          { cells: { c0: 'Gross profit', c1: '$1,338M', c2: '$1,426M', c3: '−6%' } },
          { cells: { c0: 'Operating income', c1: '$266M', c2: '$436M', c3: '−39%' } },
          { cells: { c0: 'Net income', c1: '$191M', c2: '$307M', c3: '−38%' } },
          { cells: { c0: 'Earnings per share', c1: '$1.74', c2: '$2.59', c3: '−33%' } },
        ]}
      />

      <h2>What the tariff refunds hide</h2>
      <p>
        In the quarter Lululemon got back <strong>$85.5 million</strong> of import taxes it had
        already paid, after a set of US tariffs was struck down in court. That made its profit
        look better than its business was.
      </p>
      <p>
        Without the refunds, operating income would have been about <strong>$181
        million</strong>, down 59% instead of 39%. Earnings would have been about $1.18 a share
        instead of $1.74.
      </p>
      <p>
        The same goes for its gross margin, the share of sales left after the cost of the goods.
        It rose to 57.1% from 55.6%. Without the refunds it would have fallen, to about 53.5%.
      </p>
      <p>
        CNBC said analysts had expected $1.11 a share, but that it was not clear whether that
        figure could be compared with the $1.74.
      </p>

      <h2>Two very different businesses</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="Two very different businesses"
        columns={[
          { key: 'c0', label: 'Measure', width: '40%' },
          { key: 'c1', label: 'Change in revenue', numeric: true, width: '30%' },
          { key: 'c2', label: 'Change in like-for-like sales', numeric: true, width: '30%' },
        ]}
        rows={[
          { cells: { c0: 'Americas', c1: '−16%', c2: '−19%' } },
          { cells: { c0: 'China', c1: '+12%', c2: '+7%' } },
          { cells: { c0: 'Rest of the world', c1: '+2%', c2: '−10%' } },
          { cells: { c0: 'All of Lululemon', c1: '−9%', c2: '−13%' } },
        ]}
      />
      <p>
        Like-for-like sales leave out the effect of opening new shops. The problem is in the
        Americas, and above all in the United States, where revenue fell 17%. China, now 22% of
        its revenue, is still growing.
      </p>
      <p>
        China’s growth looks better than it was, though. A stronger Chinese currency made its
        sales worth more in US dollars. Without that, revenue in China rose <strong>5%</strong>,
        and like-for-like sales did not grow at all.
      </p>
      <p>
        China matters more and more to its profit. It earned <strong>$210 million</strong> of
        operating profit, up 21% from $173 million, while the Americas earned $385 million, down
        26% from $517 million. Those figures leave out head office costs, and the Americas one
        includes the tariff refunds.
      </p>
      <p>
        Finance chief Meghan Frank said sales of leggings got worse than they had been in the
        quarter before.
      </p>

      <h2>What sold, and where</h2>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="What sold, and where"
        columns={[
          { key: 'c0', label: 'Measure', width: '40%' },
          { key: 'c1', label: 'Revenue', numeric: true, width: '30%' },
          { key: 'c2', label: 'Change on a year earlier', numeric: true, width: '30%' },
        ]}
        rows={[
          { cells: { c0: 'Women’s clothes', c1: '$1,500M', c2: '−9%' } },
          { cells: { c0: 'Men’s clothes', c1: '$563M', c2: '−5%' } },
          { cells: { c0: 'Accessories and other products', c1: '$280M', c2: '−14%' } },
        ]}
      />
      <p>
        Sales in its shops fell 6%, even though it had 41 more of them than a year earlier, 837
        in all. Online sales fell 14%, to $919 million.
      </p>
      <p>
        Australia was a weak spot too. Frank said rival brands there were discounting heavily
        and that this was hurting Lululemon, which does not run sales across its whole range.
      </p>

      <h2>Costs went up while sales went down</h2>
      <p>
        Lululemon spent <strong>$1,070 million</strong> on running its shops, head office and
        marketing, up 8% from $988 million. That took 45.7% of its sales, against 38.5% a year
        earlier. Marketing and staff costs at head office rose the most.
      </p>
      <p>
        So profit was squeezed from both sides. Gross profit fell by $88 million while these
        costs rose by $82 million.
      </p>

      <h2>What the new boss says went wrong</h2>
      <p>
        These were the first results under Heidi O’Neill, who used to work at Nike and became
        chief executive in September. She was blunt about the reasons. “We failed to innovate
        swiftly, and our assortment got too broad,” she said. She added that some of its
        best-known products “became stale” as competition grew.
      </p>
      <p>
        She said shoppers and staff had told her the same thing: get back to clothes for
        exercise.
      </p>
      <p>
        Her plans so far:
      </p>
      <ul>
        <li>
          <strong>Fewer products.</strong> Lululemon will cut the number of items it sells,
          starting in spring 2027.
        </li>
        <li>
          <strong>No more shoes.</strong> Leaving that business will cost $30 to $35 million
          this quarter.
        </li>
        <li>
          <strong>Faster design.</strong> Lululemon has been taking 90 weeks to develop a
          product. She wants that down to 50 weeks or less.
        </li>
        <li>
          <strong>Fewer new shops.</strong> She said “every store needs to earn its place”.
          Lululemon has cut what it plans to spend on shops, computer systems and equipment this
          year to about $635 million, from $680 to $700 million.
        </li>
      </ul>
      <p>
        She does not expect a quick recovery. She said “2027 will be a reset year”, with the
        benefits to sales starting in 2028. Frank said profit margins would come under some
        pressure again in 2027.
      </p>

      <h2>What Lululemon now expects</h2>
      <p>
        For the three months to January, which include Christmas, it forecasts:
      </p>
      <ul>
        <li>
          <strong>Revenue:</strong> $3.03 to $3.13 billion, down 14% to 17%. That would be a
          faster fall than in this quarter.
        </li>
        <li>
          <strong>Earnings per share:</strong> $3.03 to $3.29, or $3.26 to $3.48 without the
          cost of leaving shoes. A year earlier it was $5.01.
        </li>
      </ul>
      <p>
        For the full year it forecasts earnings of $9.34 to $9.59 a share, down from $13.26 last
        year. That includes $1.43 from tariff refunds.
      </p>
      <p>
        Frank said sales had been going as expected until the Thanksgiving weekend, when they
        slowed in the US, mostly online.
      </p>
      <p>
        This was the third time this year that Lululemon had cut its forecast for the full year.
      </p>

      <h2>Cash and stock</h2>
      <p>
        Lululemon had <strong>$1.2 billion</strong> of cash at the end of the quarter. It spent
        $280 million buying back 2.6 million of its own shares, at an average of about $109
        each. They closed at $89.94 on 21 December. Its board has allowed it to spend another
        $1.0 billion.
      </p>
      <p>
        Its inventories, the goods it has not yet sold, were worth <strong>$2.0
        billion</strong>, the same as a year earlier, even though sales had fallen 9%. Counted
        in items, they were down 6%.
      </p>

      <h2>How the shares reacted</h2>
      <p>
        Lululemon’s shares closed at <strong>$96.12</strong> on 8 December, before the results.
        On 9 December they opened 3.2% lower, then turned round and closed at{' '}
        <strong>$99.64</strong>, up <strong>3.7%</strong>, on a day the S&P 500 hardly moved.
      </p>
      <p>
        It did not last. They fell 5.5% the day after, and closed at <strong>$89.94</strong> on
        21 December, their lowest close of 2026. They are down <strong>56.7%</strong> this year.
      </p>
      <p>
        Their record close was <strong>$511.29</strong>, on 29 December 2023. They are now{' '}
        <strong>82.4%</strong> below it.
      </p>

      <h2>How Lululemon shares usually react to results</h2>
      <p>
        We measured all 43 of Lululemon’s results releases before this one, from March 2016 to
        September 2026. Lululemon reports after the market closes, except twice in 2016, when it
        reported before the open. We compared the close on the next trading day with the close
        before the release.
      </p>
      <ul>
        <li>
          The middle move, up or down, was <strong>9.2%</strong>.
        </li>
        <li>
          32 of the 43 moved the shares by 5% or more, and 19 by 10% or more.
        </li>
        <li>
          The largest fall was <strong>23.4%</strong> in March 2017.
        </li>
        <li>
          The largest rise was <strong>16.3%</strong> in May 2018.
        </li>
        <li>
          The shares rose after 25 of the 43 and fell after 18.
        </li>
      </ul>
      <p>
        So a 3.7% rise is a small move for Lululemon on results: only 5 of the 43 were smaller.
      </p>

      <h2>How far Lululemon has fallen before</h2>
      <p>
        Lululemon’s shares have fallen 40% or more five times since July 2007, when they began
        trading. These are measured from a record close to the lowest close before the shares
        got back to it:
      </p>
      <DataTable
        wrapHeaders
        minWidth="520px"
        caption="How far Lululemon has fallen before"
        columns={[
          { key: 'c0', label: 'Record close', width: '40%' },
          { key: 'c1', label: 'Lowest point', width: '20%' },
          { key: 'c2', label: 'Fall', numeric: true, width: '20%' },
          { key: 'c3', label: 'Back at the record', width: '20%' },
        ]}
        rows={[
          { cells: { c0: 'October 2007', c1: 'March 2009', c2: '−92.3%', c3: 'December 2010' } },
          { cells: { c0: 'June 2013', c1: 'June 2014', c2: '−54.7%', c3: 'February 2018' } },
          { cells: { c0: 'February 2020', c1: 'March 2020', c2: '−47.3%', c3: 'May 2020' } },
          { cells: { c0: 'November 2021', c1: 'May 2022', c2: '−46.1%', c3: 'December 2023' } },
          { cells: { c0: 'December 2023', c1: 'December 2026', c2: '−82.4%', c3: 'Not yet' } },
        ]}
      />
      <p>
        The first four all got back to their record. The latest fall is the second deepest, and
        it reached its lowest point so far on 21 December. That is a record of what happened,
        not a guide to what will.
      </p>

      <h2>What comes next</h2>
      <ul>
        <li>
          <strong>Christmas.</strong> Whether sales in the US recover after a slow Thanksgiving
          weekend.
        </li>
        <li>
          <strong>The plan.</strong> O’Neill will set out a three-year plan with the next
          results, in March.
        </li>
        <li>
          <strong>New products.</strong> Whether fewer, newer items bring shoppers back in 2027.
        </li>
      </ul>

      <h2>What this cannot tell you</h2>
      <p>
        These are results for one quarter. Forecasts are Lululemon’s own, or analysts’ as
        reported, not ours. The share-price history is a record of what happened before, not a
        prediction. This article is general information and does not take into account your
        objectives, financial situation or needs.
      </p>
    </>
  ),
};

/**
 * An article's figure for the index's featured card — optional by design.
 *
 * ⚠️ `Partial`, deliberately, where `ARTICLE_BODIES` is total. A body is
 * mandatory because an article without one is a blank page; a figure is not,
 * because the owner's constraint is that "the article may or may not have any
 * figures" and the featured card collapses cleanly without it. Making this total
 * would force a drawing to exist for every commentary piece, which is how
 * placeholder art gets shipped.
 */
export const FIGURES: Partial<Record<ArticleSlug, () => React.ReactNode>> = {
  'how-far-do-asx-shares-fall': FallByMarketFigure,
};
