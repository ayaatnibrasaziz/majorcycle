/**
 * Articles — one registry, and it is the only place an article exists.
 *
 * ── Why this is a second registry rather than a `kind` field on `lib/learn.ts` ─
 *
 * They answer different questions and they age differently. A Learn article
 * explains a term and does not expire, so `/learn` is grouped by subject and
 * carries no dates in its list. An article here reports a MEASUREMENT taken on a
 * stated day — every one of them will be overtaken, and saying when it was taken
 * is half of being honest about it. Folding both into one list would force one
 * shape onto both, and the shape that loses is the dated one, because a date
 * column on an explainer implies a shelf life it does not have.
 *
 * Everything structural is copied from `lib/learn.ts` deliberately, because that
 * file's reasons all still apply:
 *
 * ⚠️ **NO REACT IN THIS FILE, and it is load-bearing.** `lib/seo.ts` imports it,
 * `proxy.ts` imports `lib/seo.ts`, and `proxy.ts` runs as middleware — on every
 * single request to the site. Pull a component in here and every article body
 * joins the middleware bundle. Bodies and figures live in
 * `app/(public)/articles/content.tsx`, keyed by slug, and TypeScript requires
 * one body per slug so the two cannot drift apart.
 *
 * ⚠️ **`lib/seo.ts` DERIVES its `/articles/<slug>` entries from this list.** That
 * one derivation is what makes the middleware let a signed-out reader through,
 * the sitemap list the page, `pageMetadata()` accept its path, and the public
 * header render full chrome. An article registered here needs nothing else
 * remembered; an article NOT registered here renders perfectly and is invisible
 * to Google, which is the failure mode CLAUDE.md 11c keeps describing.
 */

/** The three kinds of piece this section carries. */
export type ArticleKind = 'analysis' | 'commentary' | 'how-to';

/**
 * A run of text with two kinds of emphasis, expressed as DATA rather than JSX.
 *
 * The index rows and the featured card both need a bolded figure inside a
 * sentence, and this file may not import React (see the header). So the prose is
 * segments, and `components/articles/RichText.tsx` is the single renderer.
 *
 * ⚠️ `figure` is not a styling choice — it marks a NUMBER, and the renderer sets
 * it in the mono face with tabular figures so a column of findings lines up.
 * Using `strong` for a number would look almost right and break the alignment.
 */
export type RichPart =
  | string
  | { readonly strong: string }
  | { readonly figure: string };

export interface ArticleFact {
  /** The number itself — rendered in the mono face. */
  readonly value: string;
  /** What it counts. */
  readonly label: string;
}

export interface Article {
  /**
   * URL segment. Never changed once published — a changed slug is a dead link
   * everywhere the old one was ever shared.
   */
  readonly slug: string;
  /** `<h1>`, and the browser title when there is no `searchTitle`. */
  readonly title: string;
  /**
   * The title Google and a share card show, when it should differ from the `<h1>`.
   *
   * SEO audit 2026-11-19: the `<h1>` is written for a reader already on the page
   * ("Nvidia's results for the quarter to October 2026, explained"), and it was
   * also the only title a searcher ever saw — at a 0.6% click rate. This one is
   * written for the results page: the words people type ("Q3 2026 earnings"),
   * the checked figure, and at most 60 characters so Google shows it whole.
   * Rendered exactly as written, without " | MajorCycle" (Google prints the site
   * name above the title already). Every figure in it must be one the article's
   * own summary or question already states; `articles.spec.ts` caps the length.
   */
  readonly searchTitle?: string;
  /** The question a real person types, in their words rather than ours. */
  readonly question: string;
  /**
   * The direct answer, rendered immediately under the heading before any prose.
   *
   * A required FIELD, exactly as in `lib/learn.ts`: an article physically cannot
   * be published without one, so throat-clearing is not the path of least
   * resistance. `ArticleDoc` renders it, and `articles.spec.ts` caps its length
   * so it can never push the compliance notice below the fold at 375px.
   */
  readonly answer: string;
  /** One honest sentence for the meta description and the search result. */
  readonly summary: string;
  readonly kind: ArticleKind;
  /**
   * The featured card's body — the deck.
   *
   * Separate from `summary` because they are written for different readers: the
   * summary is what a stranger sees under a blue link on Google, the deck is
   * what a reader sees on our own page having already decided to look.
   */
  readonly deck: readonly RichPart[];
  /**
   * The row's one-line FINDING — never a summary.
   *
   * Owner's design decision, recorded in `design-system.md`: on this site the
   * number is the thing worth scanning, and it is what replaces the thumbnail
   * every competitor leads with.
   */
  readonly finding: readonly RichPart[];
  /** Up to three figures for the featured card's pills. */
  readonly facts: readonly ArticleFact[];
  /** Which market the piece is about — the row's trailing pill. */
  readonly region: string;
  /** ISO date it went up. */
  readonly published: string;
  /**
   * ISO date its figures were last checked against the running product.
   *
   * ⚠️ CLAUDE.md 11k. An article reporting a measurement has a shelf life; the
   * honest version says when it was taken and when it was last confirmed.
   */
  readonly reviewed: string;
  /**
   * Reading time in whole minutes.
   *
   * ⚠️ A claim ABOUT the body, so it can drift the moment the prose is edited —
   * silently, and while still looking plausible. `articles.spec.ts` counts the
   * words on the RENDERED page and fails if this is more than 2 minutes out,
   * which is the only place the two can be compared.
   */
  readonly minutes: number;
  /**
   * Optional wording for the "Try it yourself" box that closes the article.
   *
   * ⚠️ The default sentence is about measuring falls and recoveries, which fits the
   * drawdown pieces and not every article (owner, 17 Nov 2026, on the home-loans
   * piece). Whatever is written here must describe what a FREE account shows.
   */
  readonly ctaText?: string;
}

/**
 * ⚠️ `satisfies`, NOT `: readonly Article[]`.
 *
 * An explicit annotation widens every `slug` to `string`, which destroys the
 * point of `ArticleSlug` below: the body map in
 * `app/(public)/articles/content.tsx` is keyed by that union, and it is what
 * makes TypeScript refuse to compile an article registered without a body.
 * Annotate this and the map's key type becomes `string`, the completeness check
 * evaporates, and the first symptom is a blank article page.
 */
export const ARTICLES = [
  {
    slug: 'how-far-do-asx-shares-fall',
    title: 'How far do ASX shares actually fall?',
    question: 'How much does an Australian share normally fall?',
    answer:
      'The typical ASX 200 company falls about 21.7% in an ordinary pullback, against 18.9% in the S&P 500. That gap is about company size rather than about Australia: compare the sixty largest in each and Australia is the shallower of the two, 18.5% against 19.2%.',
    // ⚠️ 147 characters, and it is the META DESCRIPTION as well as the index
    // summary — `seo.spec.ts` caps it at 155 because Google truncates near there.
    // The first version ran to 179 and lost the finding, which is the only part a
    // searcher would click for.
    summary:
      'Every pullback in the ASX 200, S&P 500 and TSX 60 since 2000. Australian shares look like they fall harder — match them for size and that reverses.',
    kind: 'analysis',
    deck: [
      'We measured every pullback in the ASX 200, the S&P 500 and the TSX 60 since 2000. The headline says Australian shares fall harder — ',
      { strong: 'control for company size and that reverses.' },
    ],
    finding: [
      'The whole index falls ',
      { figure: '−21.7%' },
      ' against ',
      { figure: '−18.9%' },
      ' in the US. Match them for size and Australia is the shallower of the two.',
    ],
    facts: [
      { value: '761', label: 'companies' },
      { value: '−21.7%', label: 'whole ASX 200' },
      { value: '−18.5%', label: 'largest 60 only' },
    ],
    region: 'Australia',
    // ⚠️ 26 August until 2026-08-29, which had become impossible: after the study
    // was re-run so every figure shares ONE as-at date, the price window ends on
    // 27 August — a day AFTER the stated publication. A piece whose credibility
    // rests on saying when it was measured cannot claim to predate its own data.
    published: '2026-08-29',
    reviewed: '2026-08-29',
    // 1,561 words — measured on the rendered page, not estimated. It was 6 at
    // 1,430 words; the banks section added 131 and pushed the honest figure to 8.
    // Re-measure rather than re-estimate whenever the prose is touched: four of
    // the eight Learn articles were a minute out at their first audit, all inside
    // the guard's tolerance, purely from re-rounding a number that had already
    // been rounded once.
    //
    // ⚠️ The measurement excludes the closing call to action, which is why that
    // block is rendered outside `[data-article-body]` — see `ArticleDoc`. Counted
    // in, every article's stated reading time would drift up by the same 40 words
    // of furniture.
    minutes: 8,
  },
  {
    slug: 'how-long-does-an-asx-share-take-to-recover',
    title: 'How long does an ASX share take to recover?',
    question: 'How long does it take for a share to recover after it falls?',
    answer:
      'About half of all 20% falls in the ASX 200 were back to the old price within a year, and three quarters within three years. One in eight is still below its old price today — and almost all of the falls that stay down for years are the very deepest ones.',
    summary:
      'Every 20% fall in the ASX 200 since 2000, and how long each took to come back. Half recover inside a year. One in eight is still down.',
    kind: 'analysis',
    deck: [
      'We started a clock on every 20% fall in the ASX 200 since 2000 and stopped it on the day the price got back. ',
      { strong: 'Half were back inside a year, and the depth of the fall decides almost everything.' },
    ],
    finding: [
      'Half of all 20% falls were back inside a year, and ',
      { figure: '12.4%' },
      ' are still below their old price. The depth of the fall decides almost everything.',
    ],
    facts: [
      { value: '1,260', label: 'falls measured' },
      { value: '51.7%', label: 'back within a year' },
      { value: '3.6%', label: 'down over 5 years' },
    ],
    region: 'Australia',
    published: '2026-08-30',
    reviewed: '2026-08-30',
    // 1,256 words — measured on the rendered page with `innerText`, not estimated
    // from the draft. Re-measure rather than re-round whenever the prose is
    // touched; `articles.spec.ts` is the only place the two can be compared.
    minutes: 6,
  },
  {
    slug: 'asx-200-shares-furthest-below-their-highs',
    title: 'ASX 200 shares furthest below their highs',
    question: 'Which ASX shares have fallen the most?',
    answer:
      'Eighty-eight of the 201 companies in the ASX 200 sit more than 20% below their own one-year high, and sixteen are more than half below. The falls are spread right across the market rather than concentrated in one industry, which is what makes this run unusual.',
    summary:
      'Every ASX 200 company ranked by how far it sits below its own one-year high, as at 27 August 2026. Forty-four per cent are down more than 20%.',
    kind: 'analysis',
    deck: [
      'Every ASX 200 company ranked by how far it sits below its own one-year high. ',
      { strong: 'Nearly half the index is down more than 20%, and no industry was spared.' },
    ],
    finding: [
      { figure: '88' },
      ' of the 201 ASX 200 companies sit more than 20% below their own one-year high, and ',
      { figure: '16' },
      ' are more than half below.',
    ],
    facts: [
      { value: '88 of 201', label: 'down over 20%' },
      { value: '−17.5%', label: 'middle company' },
      { value: '6', label: 'near their high' },
    ],
    region: 'Australia',
    published: '2026-08-30',
    reviewed: '2026-08-30',
    // 1,199 words, measured on the rendered page.
    minutes: 6,
  },
  {
    slug: 'sp-500-shares-furthest-below-their-highs',
    title: 'S&P 500 shares furthest below their highs',
    question: 'Which S&P 500 stocks are furthest below their 52-week highs?',
    answer:
      'The S&P 500 is close to its high, and that hides an unusual split. One hundred and forty-three of its companies are more than 20% below their own one-year high, and 44 of the 83 technology companies are — while the very largest companies sit near their peaks.',
    summary:
      'Every S&P 500 company ranked by how far it sits below its own one-year high, as at 27 August 2026. The index looks calm. Half of technology does not.',
    kind: 'analysis',
    deck: [
      'The index is near its high and 143 of its companies are more than 20% below theirs. ',
      { strong: 'The split is technology, and it is not the giants.' },
    ],
    finding: [
      { figure: '143' },
      ' of 499 are more than 20% below their own one-year high, and ',
      { figure: '44 of 83' },
      ' technology companies are.',
    ],
    facts: [
      { value: '143 of 499', label: 'down over 20%' },
      { value: '53%', label: 'of technology' },
      { value: '−11.7%', label: 'middle company' },
    ],
    region: 'United States',
    published: '2026-08-30',
    reviewed: '2026-08-30',
    // 1,074 words, measured on the rendered page.
    minutes: 5,
  },
  {
    slug: 'tsx-60-shares-furthest-below-their-highs',
    title: 'TSX 60 shares furthest below their highs',
    question: 'Which Canadian shares have fallen the most?',
    answer:
      'Ten of the 60 companies in the S&P/TSX 60 sit more than 20% below their own one-year high, and not one is down more than 40%. Canada is by a wide margin the calmest of the three markets we cover, and almost all of its damage is in a single sector.',
    summary:
      'Every S&P/TSX 60 company ranked by how far it sits below its own one-year high, as at 27 August 2026. Not one is down more than 40%.',
    kind: 'analysis',
    deck: [
      'The whole index, not a selection — all sixty companies ranked on the same day. ',
      { strong: 'Only ten are down more than 20%, and four of them are Canada’s five technology companies.' },
    ],
    finding: [
      'Only ',
      { figure: '10' },
      ' of the 60 are more than 20% below their own high, and not one is down more than ',
      { figure: '40%' },
      '.',
    ],
    facts: [
      { value: '10 of 60', label: 'down over 20%' },
      { value: '−39.1%', label: 'deepest fall' },
      { value: '0', label: 'down over 40%' },
    ],
    region: 'Canada',
    published: '2026-08-30',
    reviewed: '2026-08-30',
    // 879 words, measured on the rendered page.
    minutes: 4,
  },
  {
    slug: 'asx-tech-shares-how-far-have-they-fallen',
    title: 'ASX tech shares are down by half. How unusual is that?',
    searchTitle: 'ASX tech shares down 53.2%: how unusual is that fall?',
    question: 'How far have ASX tech shares fallen?',
    answer:
      'The ASX 200 sits 6.2% below its high. The typical technology company in it sits 53.2% below its own, twice the 25.2% it normally falls. Their past falls recovered faster than the rest of the market’s, but eight of the fifteen are now deeper than any fall they have come back from.',
    summary:
      'ASX 200 tech companies against their own history, as at 15 October 2026. Down twice their normal fall, and eight deeper than any they came back from.',
    kind: 'analysis',
    deck: [
      'The index is 6.2% off its high and its technology companies are down 53.2%. ',
      { strong: 'Measured against their own history, this is the fall that is different.' },
    ],
    finding: [
      'The middle technology company is ',
      { figure: '−53.2%' },
      ' below its high against a normal fall of ',
      { figure: '−25.2%' },
      ', and ',
      { figure: '8 of 15' },
      ' are deeper than any fall they have recovered from.',
    ],
    facts: [
      { value: '15', label: 'companies' },
      { value: '−53.2%', label: 'middle company' },
      { value: '8 of 15', label: 'past their record' },
    ],
    region: 'Australia',
    published: '2026-10-17',
    reviewed: '2026-10-17',
    minutes: 8,
  },
  {
    slug: 'netflix-q3-2026-results',
    title: 'Netflix’s third-quarter 2026 results, explained',
    searchTitle: 'Netflix Q3 2026 earnings: why the shares fell',
    question: 'Why did Netflix shares fall after its Q3 2026 results?',
    answer:
      'Netflix’s third-quarter revenue of $12.87 billion landed almost exactly on its own forecast, and its operating profit came in 4.5% above it. But it cut its 2026 advertising revenue outlook from about $3 billion to about $2.7 billion. The next day the shares fell 5.3%, closing 51.4% below their June 2025 record.',
    summary:
      'Netflix’s Q3 2026 results against its own forecast: revenue, profit, the cut to its ad revenue outlook, the layoffs, and where the shares sit.',
    kind: 'commentary',
    deck: [
      'Profit came in 4.5% above Netflix’s own forecast, and the shares fell 5.3% the next day. ',
      { strong: 'The number that changed was advertising.' },
    ],
    finding: [
      'Operating profit ',
      { figure: '4.5%' },
      ' above its own forecast, ad outlook cut to ',
      { figure: '$2.7B' },
      ', shares ',
      { figure: '−51.4%' },
      ' from their record.',
    ],
    facts: [
      { value: '+4.5%', label: 'profit vs forecast' },
      { value: '$2.7B', label: '2026 ad outlook' },
      { value: '−51.4%', label: 'below its record' },
    ],
    region: 'United States',
    published: '2026-10-22',
    reviewed: '2026-10-22',
    minutes: 9,
  },
  {
    slug: 'meta-q3-2026-results',
    title: 'Meta’s third-quarter 2026 results, explained',
    searchTitle: 'Meta Q3 2026 earnings: a $9.9 billion charge, and the shares',
    question: 'Why did Meta shares fall after its Q3 2026 results?',
    answer:
      'Meta’s third-quarter revenue of $64.60 billion came in above the top of its own forecast, up 26% on a year earlier. Its operating profit fell 37% because of a $9.89 billion legal charge, and it announced new non-voting shares that will work like a two-for-one stock split in January. The shares fell 7.0% the next day.',
    summary:
      'Meta’s Q3 2026 results against its own forecast: revenue, the $9.9 billion legal charge, its spending, the new Class C shares, and where the shares sit.',
    kind: 'commentary',
    deck: [
      'Revenue beat Meta’s own forecast, and the shares fell 7.0% the next day. ',
      { strong: 'A legal charge cut its profit, and a new class of shares is coming.' },
    ],
    finding: [
      'Revenue ',
      { figure: '$64.60B' },
      ' above its own range, operating profit ',
      { figure: '−37%' },
      ', shares ',
      { figure: '−7.0%' },
      ' the next day.',
    ],
    facts: [
      { value: '$64.60B', label: 'revenue' },
      { value: '−37%', label: 'operating profit' },
      { value: '−17.9%', label: 'below its record' },
    ],
    region: 'United States',
    published: '2026-10-23',
    reviewed: '2026-10-23',
    minutes: 9,
  },
  {
    slug: 'tesla-q3-2026-results',
    title: 'Tesla’s third-quarter 2026 results, explained',
    searchTitle: 'Tesla Q3 2026 earnings: the profit squeeze, explained',
    question: 'Why did Tesla shares fall after its Q3 2026 results?',
    answer:
      'Tesla’s third-quarter revenue was $28.05 billion, flat on a year earlier. Its operating profit fell 56%, and it cut its 2026 spending plan to more than $20 billion, from more than $25 billion. Its board has formed a committee to explore a closer tie with SpaceX. The shares fell 3.1% the next day.',
    summary:
      'Tesla’s Q3 2026 results from its own filings: revenue, the profit squeeze, spending, Robotaxi, the SpaceX committee, and where the shares sit.',
    kind: 'commentary',
    deck: [
      'Revenue was flat, operating profit fell 56%, and the shares fell 3.1% the next day. ',
      { strong: 'Tesla cut its spending plan, and its board is looking at SpaceX.' },
    ],
    finding: [
      'Revenue ',
      { figure: '$28.05B' },
      ', operating profit ',
      { figure: '−56%' },
      ', shares ',
      { figure: '−23.5%' },
      ' from their record.',
    ],
    facts: [
      { value: '$28.05B', label: 'revenue' },
      { value: '−56%', label: 'operating profit' },
      { value: '−23.5%', label: 'below its record' },
    ],
    region: 'United States',
    published: '2026-10-23',
    reviewed: '2026-10-23',
    minutes: 8,
  },
  {
    slug: 'nextdc-shares-power-poles',
    title: 'Why NEXTDC shares fell 42% in one day',
    question: 'Why did NEXTDC shares fall 42% in one day?',
    answer:
      'NEXTDC shares fell 41.7% on 21 October, wiping about A$2.9 billion off its value, after it cut its forecasts for the year to June 2027. Power work its M3 Melbourne data centre needs has been suspended after community opposition, so it cannot count on billing for that capacity this financial year.',
    summary:
      'NEXTDC lost A$2.9 billion of market value in a day. What residents did, why the power matters, what NEXTDC changed, and how far it has fallen before.',
    kind: 'commentary',
    deck: [
      'The shares fell 41.7% in a day, the worst since NEXTDC listed in 2010. ',
      { strong: 'The power its Melbourne data centre needs is held up by community opposition.' },
    ],
    finding: [
      'Shares ',
      { figure: '−41.7%' },
      ' in a day, about ',
      { figure: 'A$2.9B' },
      ' of value gone, ',
      { figure: '−69.6%' },
      ' from their record.',
    ],
    facts: [
      { value: '−41.7%', label: 'on 21 October' },
      { value: 'A$2.9B', label: 'of value lost' },
      { value: '−69.6%', label: 'below its record' },
    ],
    region: 'Australia',
    published: '2026-10-25',
    reviewed: '2026-10-25',
    minutes: 8,
  },
  {
    slug: 'rba-rate-rises-asx-bank-shares',
    title: 'What happened to ASX bank shares each time the RBA raised rates',
    searchTitle: 'ASX bank shares and RBA rate rises: every move since 2022',
    question: 'What happens to ASX bank shares when the RBA raises rates?',
    answer:
      'Across 17 RBA rate rises since 2022, the big four banks’ shares barely moved on the day: the average move was almost exactly zero, because the rise was usually expected. The big moves came on the two days the RBA surprised the market. In 2026, the banks’ own results moved their shares far more than any decision did.',
    summary:
      'The RBA has raised rates 17 times since 2022. We measured how CBA, Westpac, NAB and ANZ shares moved each time, and what made the big days different.',
    kind: 'commentary',
    deck: [
      'Across 17 rate rises since 2022, the big four banks barely moved on the day. ',
      { strong: 'The big days were the two the RBA surprised the market.' },
    ],
    finding: [
      'An average move of ',
      { figure: '+0.04%' },
      ' on decision day. The surprises: ',
      { figure: '+4.39%' },
      ' and ',
      { figure: '−2.37%' },
      '.',
    ],
    facts: [
      { value: '17', label: 'rate rises since 2022' },
      { value: '+0.04%', label: 'average move on the day' },
      { value: '+4.39%', label: 'the best surprise day' },
    ],
    region: 'Australia',
    published: '2026-10-28',
    reviewed: '2026-10-28',
    minutes: 12,
  },
  {
    slug: 'microsoft-q1-fy27-results',
    title: 'Microsoft’s September-quarter 2026 results, explained',
    searchTitle: 'Microsoft Q1 FY27 earnings: Azure, OpenAI and spending',
    question: 'What did Microsoft report for the September quarter of 2026?',
    answer:
      'Microsoft’s revenue for the three months to September 2026 was $92.3 billion, up 19% and above its own forecast. Azure grew 48%. Its cash spending on property and equipment doubled, to $39.4 billion, and free cash flow fell 27%. After hours the shares rose 2.9%, but by the next day’s close they were 0.2% lower.',
    summary:
      'Microsoft’s results for the quarter to September 2026, from its own release: revenue, Azure, the OpenAI effect, spending and free cash flow.',
    kind: 'commentary',
    deck: [
      'Revenue rose 19% and Azure grew 48%. ',
      { strong: 'Spending on property and equipment more than doubled.' },
    ],
    finding: [
      'Azure ',
      { figure: '+48%' },
      ', spending ',
      { figure: '$39.4B' },
      ', shares ',
      { figure: '−0.2%' },
      ' the next day.',
    ],
    facts: [
      { value: '$92.3B', label: 'revenue' },
      { value: '+48%', label: 'Azure growth' },
      { value: '$39.4B', label: 'spent on property and equipment' },
    ],
    region: 'United States',
    published: '2026-10-30',
    reviewed: '2026-10-30',
    minutes: 8,
  },
  {
    slug: 'alphabet-q3-2026-results',
    title: 'Alphabet’s third-quarter 2026 results, explained',
    searchTitle: 'Alphabet Q3 2026 earnings: why cash flow turned negative',
    question: 'Why did Alphabet’s free cash flow turn negative in Q3 2026?',
    answer:
      'Alphabet’s third-quarter revenue was $127.6 billion, up 25%, and Google Cloud’s more than doubled. Its cash spending, $51.4 billion, was more than its operations brought in, and a loss on its SpaceX shares cut net income 24%. The next day, its shares fell 12.6%, their biggest fall after results in more than ten years.',
    summary:
      'Alphabet’s Q3 2026 results from its own release: revenue, Google Cloud, why profit fell, record spending, negative free cash flow and the shares.',
    kind: 'commentary',
    deck: [
      'Revenue rose 25% and Google Cloud more than doubled. ',
      { strong: 'Spending ran ahead of the cash coming in.' },
    ],
    finding: [
      'Cloud ',
      { figure: '+103%' },
      ', free cash flow ',
      { figure: '−$9.1B' },
      ', shares ',
      { figure: '−12.6%' },
      ' the next day.',
    ],
    facts: [
      { value: '$127.6B', label: 'revenue' },
      { value: '+103%', label: 'Google Cloud growth' },
      { value: '−$9.1B', label: 'free cash flow' },
    ],
    region: 'United States',
    published: '2026-10-30',
    reviewed: '2026-10-30',
    minutes: 7,
  },
  {
    slug: 'eli-lilly-q3-2026-results',
    title: 'Eli Lilly’s third-quarter 2026 results, explained',
    searchTitle: 'Eli Lilly Q3 2026 earnings: revenue up 39% as prices fell',
    question: 'How did Eli Lilly grow revenue 39% while its prices fell 15%?',
    answer:
      'Eli Lilly’s third-quarter revenue rose 39% to $24.4 billion, even though its prices were 15% lower than a year earlier: it sold 53% more. It raised its 2026 revenue outlook for a third time, to $91 billion to $92 billion, and its shares rose 6.6% to a record close.',
    summary:
      'Eli Lilly’s Q3 2026 results from its own filings: lower prices, 53% more volume, Mounjaro and Zepbound, Novo Nordisk, and a forecast raised three times.',
    kind: 'commentary',
    deck: [
      'Revenue rose 39% while prices fell 15%. ',
      { strong: 'Two dollars in every three came from three medicines.' },
    ],
    finding: [
      'Volume ',
      { figure: '+53%' },
      ', prices ',
      { figure: '−15%' },
      ', shares ',
      { figure: '+6.6%' },
      ' on results day.',
    ],
    facts: [
      { value: '$24.4B', label: 'revenue' },
      { value: '$10.7B', label: 'Mounjaro revenue' },
      { value: '66%', label: 'of 2026 revenue from three medicines' },
    ],
    region: 'United States',
    published: '2026-10-30',
    reviewed: '2026-10-30',
    minutes: 8,
  },
  {
    slug: 'intel-q3-2026-results',
    title: 'Intel’s third-quarter 2026 results, explained',
    searchTitle: 'Intel Q3 2026 earnings: why the shares fell 28.6%',
    question: 'Why did Intel’s shares fall 28.6% after it beat its own forecast?',
    answer:
      'Intel’s third-quarter revenue rose 21% to $16.5 billion, ahead of its own forecast, and its data-centre sales rose 78%. But it forecast lower revenue and a gross margin six points lower for the fourth quarter, blaming a memory-driven PC slump, and its shares fell 28.6% the next day, their worst day since at least 1980.',
    summary:
      'Intel’s Q3 2026 results from its own filings: data-centre sales up 78%, a weaker fourth-quarter forecast, a memory-driven PC slump, and the shares’ fall.',
    kind: 'commentary',
    deck: [
      'Revenue rose 21% and data-centre sales 78%. ',
      { strong: 'The forecast for the next quarter was lower.' },
    ],
    finding: [
      'Data centre ',
      { figure: '+78%' },
      ', next quarter’s revenue ',
      { figure: '$15–16B' },
      ', shares ',
      { figure: '−28.6%' },
      ' the next day.',
    ],
    facts: [
      { value: '$16.5B', label: 'revenue' },
      { value: '+78%', label: 'data-centre growth' },
      { value: '$15–16B', label: 'fourth-quarter revenue forecast' },
    ],
    region: 'United States',
    published: '2026-10-31',
    reviewed: '2026-10-31',
    minutes: 7,
  },
  {
    slug: 'amazon-q3-2026-results',
    title: 'Amazon’s third-quarter 2026 results, explained',
    searchTitle: 'Amazon Q3 2026 earnings: AWS up 39%, a $42 billion outflow',
    question: 'How did Amazon post its best margin and a $42 billion cash outflow?',
    answer:
      'Amazon’s third-quarter revenue rose 12% to $201.9 billion, AWS grew 39%, its fastest in nearly five years, and its operating margin was its highest ever. But it spent $77.3 billion on property and equipment, its free cash flow over the past year was an outflow of $42.4 billion, and its shares fell 1.4% the next day.',
    summary:
      'Amazon’s Q3 2026 results from its own filings: AWS up 39%, a record operating margin, $77 billion of spending in a quarter, and a $42 billion cash outflow.',
    kind: 'commentary',
    deck: [
      'AWS grew 39% and the operating margin was Amazon’s highest ever. ',
      { strong: 'Over the past year, spending ran $42.4 billion ahead of the cash coming in.' },
    ],
    finding: [
      'AWS ',
      { figure: '+39%' },
      ', free cash flow ',
      { figure: '−$42.4B' },
      ', shares ',
      { figure: '−1.4%' },
      ' the next day.',
    ],
    facts: [
      { value: '$201.9B', label: 'revenue' },
      { value: '+39%', label: 'AWS growth' },
      { value: '$77.3B', label: 'spent on property and equipment' },
    ],
    region: 'United States',
    published: '2026-10-31',
    reviewed: '2026-10-31',
    minutes: 5,
  },
  {
    slug: 'sandisk-q1-fy27-results',
    title: 'Sandisk’s first-quarter fiscal 2027 results, explained',
    searchTitle: 'Sandisk Q1 FY27 earnings: revenue up 378%, explained',
    question: 'How did Sandisk go from $112 million of profit to $8.1 billion in a year?',
    answer:
      'Sandisk’s revenue rose 378% to $11.0 billion in the three months to 2 October, its gross margin was 85.0%, and it made $8.1 billion of net income, against $112 million a year earlier. It also announced an 8-for-1 share split. The next day, its shares fell 13.5%, to $1,150.89, 50.7% below their June record close.',
    summary:
      'Sandisk’s results from its own filings: revenue up 378%, an 85% gross margin, data-centre sales up 61% in three months, and an 8-for-1 share split.',
    kind: 'commentary',
    deck: [
      'Revenue rose 378%, at a gross margin of 85%. ',
      { strong: 'The memory shortage that hurt Intel paid Sandisk.' },
    ],
    finding: [
      'Revenue ',
      { figure: '+378%' },
      ', net income ',
      { figure: '$8.1B' },
      ', shares ',
      { figure: '−13.5%' },
      ' the next day.',
    ],
    facts: [
      { value: '$11.0B', label: 'revenue' },
      { value: '85.0%', label: 'gross margin' },
      { value: '$8.1B', label: 'net income' },
    ],
    region: 'United States',
    published: '2026-10-31',
    reviewed: '2026-10-31',
    minutes: 5,
  },
  {
    slug: 'servicenow-q3-2026-results',
    title: 'ServiceNow’s third-quarter 2026 results, explained',
    searchTitle: 'ServiceNow Q3 2026 earnings: why the shares fell 26.9%',
    question: 'Why did ServiceNow’s shares fall 26.9% after it beat its own forecast?',
    answer:
      'ServiceNow’s subscription revenue rose 21% to $3.99 billion in the third quarter of 2026, above the top of its own forecast, and it raised its targets for the year. But it forecast slower growth in the revenue it has under contract, and its shares fell 26.9% the next day, their worst day since it listed in 2012.',
    summary:
      'ServiceNow’s Q3 2026 results from its own filings: revenue up 21%, a lower backlog forecast, $9.2 billion of deals, and its worst day since 2012.',
    kind: 'commentary',
    deck: [
      'Subscription revenue rose 21%, above its own forecast. ',
      { strong: 'Its forecast for revenue under contract was the lowest in five quarters.' },
    ],
    finding: [
      'Subscription revenue ',
      { figure: '+21%' },
      ', backlog forecast ',
      { figure: '18.5%' },
      ', shares ',
      { figure: '−26.9%' },
      ' the next day.',
    ],
    facts: [
      { value: '$3.99B', label: 'subscription revenue' },
      { value: '$1.7B', label: 'AI contracts target' },
      { value: '$9.2B', label: 'spent on acquisitions this year' },
    ],
    region: 'United States',
    published: '2026-10-31',
    reviewed: '2026-10-31',
    minutes: 6,
  },
  {
    slug: 'nab-fy26-results',
    title: 'NAB’s full-year 2026 results, explained',
    searchTitle: 'NAB 2026 results: cash earnings down 13.4%, shares down 5.4%',
    question: 'Why did NAB’s shares fall 5.4% on a day the ASX 200 rose 2.6%?',
    answer:
      'NAB’s cash earnings fell 13.4% to $6.14 billion in the year to September 2026, mostly because of a $1.35 billion software write-down. Without it, earnings were flat. But its charge for bad debts nearly doubled, and its shares fell 5.4% on results day, while the ASX 200 rose 2.6%.',
    summary:
      'NAB’s 2026 results from its own reports: cash earnings down 13.4%, bad-debt charges up 86%, and a 5.4% fall on a day the ASX 200 rose 2.6%.',
    kind: 'commentary',
    deck: [
      'Cash earnings fell 13.4%, mostly from a software write-down. ',
      { strong: 'Its charge for bad debts nearly doubled.' },
    ],
    finding: [
      'Cash earnings ',
      { figure: '−13.4%' },
      ', bad debts ',
      { figure: '+86%' },
      ', shares ',
      { figure: '−5.4%' },
      ' on results day.',
    ],
    facts: [
      { value: '$6.14B', label: 'cash earnings' },
      { value: '$1.55B', label: 'bad-debt charge' },
      { value: '85c', label: 'final dividend, fully franked' },
    ],
    region: 'Australia',
    published: '2026-11-07',
    reviewed: '2026-11-07',
    minutes: 6,
  },
  {
    slug: 'amd-q3-2026-results',
    title: 'AMD’s third-quarter 2026 results, explained',
    searchTitle: 'AMD Q3 2026 earnings: why 80% growth barely moved the shares',
    question: 'Why did AMD’s shares barely move after it forecast 80% growth?',
    answer:
      'AMD’s revenue rose 45% to a record $13.4 billion in the third quarter of 2026, as its data centre sales nearly doubled, and it said it expects revenue to grow more than 80% in 2027. Its shares rose just 1.0% the next day, one of their quietest results days since 2016, after a 19.3% fall in the three sessions before.',
    summary:
      'AMD’s Q3 2026 results from its own filings: revenue up 45%, data centre up 97%, a forecast of 80% growth in 2027, and why the shares barely moved.',
    kind: 'commentary',
    deck: [
      'Revenue rose 45% and data-centre sales 97%. ',
      { strong: 'Free cash flow fell as inventory rose $3 billion.' },
    ],
    finding: [
      'Data centre ',
      { figure: '+97%' },
      ', free cash flow ',
      { figure: '−64%' },
      ', shares ',
      { figure: '+1.0%' },
      ' the next day.',
    ],
    facts: [
      { value: '$13.4B', label: 'revenue' },
      { value: '+97%', label: 'data-centre growth' },
      { value: '>80%', label: 'revenue growth AMD expects in 2027' },
    ],
    region: 'United States',
    published: '2026-11-07',
    reviewed: '2026-11-07',
    minutes: 6,
  },
  {
    slug: 'apple-q4-2026-results',
    title: 'Apple’s fourth-quarter 2026 results, explained',
    searchTitle: 'Apple Q4 2026 earnings: a record forecast, yet shares fell',
    question: 'Why did Apple’s shares fall after it forecast its best quarter ever?',
    answer:
      'Apple’s revenue rose 12% to $114.5 billion in its September quarter, and it said the December quarter would be “the best quarter for revenue in the history of the company”. But it forecast a lower gross margin, blaming higher memory costs, and its shares fell 1.9% the next day, while the S&P 500 rose 0.4%.',
    summary:
      'Apple’s Q4 2026 results from its own filings: revenue up 12%, a record December-quarter forecast, a lower margin forecast, and why the shares fell.',
    kind: 'commentary',
    deck: [
      'Revenue rose 12% and iPhone sales 17%. ',
      { strong: 'But Apple forecast a lower margin, blaming memory costs.' },
    ],
    finding: [
      'iPhone ',
      { figure: '+17%' },
      ', margin forecast ',
      { figure: '45–46%' },
      ', shares ',
      { figure: '−1.9%' },
      ' the next day.',
    ],
    facts: [
      { value: '$114.5B', label: 'revenue' },
      { value: '+17%', label: 'iPhone growth' },
      { value: '45–46%', label: 'gross margin Apple expects next quarter' },
    ],
    region: 'United States',
    published: '2026-11-07',
    reviewed: '2026-11-07',
    minutes: 7,
  },
  {
    slug: 'westpac-fy26-results',
    title: 'Westpac’s full-year 2026 results, explained',
    searchTitle: 'Westpac 2026 results: bad debts doubled, yet shares rose',
    question: 'Why did Westpac’s shares rise after its bad-debt charge doubled?',
    answer:
      'Westpac’s profit was flat at $7.0 billion, excluding one-off items, in the year to September 2026, and its charge for bad debts doubled to $864 million. But one analyst said that charge was lower than he expected, and its shares rose 1.0% on results day, while the ASX 200 fell 0.6%.',
    summary:
      'Westpac’s 2026 results from its own reports: profit flat at $7.0 billion, bad-debt charges doubled, and a 1.0% rise on a day the ASX 200 fell 0.6%.',
    kind: 'commentary',
    deck: [
      'Profit was flat and its bad-debt charge doubled. ',
      { strong: 'Its shares still rose as the market fell.' },
    ],
    finding: [
      'Bad debts ',
      { figure: '+104%' },
      ', profit ',
      { figure: 'flat' },
      ', shares ',
      { figure: '+1.0%' },
      ' on results day.',
    ],
    facts: [
      { value: '$7.0B', label: 'profit, excluding one-off items' },
      { value: '$864M', label: 'bad-debt charge' },
      { value: '77c', label: 'final dividend, fully franked' },
    ],
    region: 'Australia',
    published: '2026-11-07',
    reviewed: '2026-11-07',
    minutes: 6,
  },
  {
    slug: 'palantir-q3-2026-results',
    title: 'Palantir’s third-quarter 2026 results, explained',
    searchTitle: 'Palantir Q3 2026 earnings: revenue up 96%, shares fell',
    question: 'Why did Palantir’s shares fall after its revenue nearly doubled?',
    answer:
      'Palantir’s revenue rose 96% to $2.31 billion in the third quarter of 2026, above analysts’ forecasts, and it raised its forecast for the year. But the value of the new contracts it signed grew just 6%, and its shares fell 1.6% the next day, the smallest move after any of its results since it listed.',
    summary:
      'Palantir’s Q3 2026 results from its own filings: revenue up 96%, new contract value up just 6%, and its smallest results-day move since it listed.',
    kind: 'commentary',
    deck: [
      'Revenue rose 96% and passed $2 billion for the first time. ',
      { strong: 'But new contract value grew just 6%.' },
    ],
    finding: [
      'Revenue ',
      { figure: '+96%' },
      ', new contracts ',
      { figure: '+6%' },
      ', shares ',
      { figure: '−1.6%' },
      ' the next day.',
    ],
    facts: [
      { value: '$2.31B', label: 'revenue' },
      { value: '+148%', label: 'US commercial growth' },
      { value: '$4.9B', label: 'remaining performance obligations, flat on June' },
    ],
    region: 'United States',
    published: '2026-11-07',
    reviewed: '2026-11-07',
    minutes: 7,
  },
  {
    slug: 'arm-q2-fy27-results',
    title: 'Arm’s results for the quarter to September 2026, explained',
    searchTitle: 'Arm Q2 FY27 earnings: record revenue, shares down 13.1%',
    question: 'Why did Arm’s shares fall 13% after record revenue?',
    answer:
      'Arm’s revenue rose 27% to a record $1.44 billion in the quarter to September 2026, above analysts’ forecasts. But its royalties, the fee it earns on every chip made with its designs, grew just 8%, and its shares fell 13.1% the next day, a day the Nasdaq Composite fell 5.5%.',
    summary:
      'Arm’s quarter from its own filings: record revenue up 27%, royalties up just 8%, and a 13.1% fall on a day the Nasdaq fell 5.5%.',
    kind: 'commentary',
    deck: [
      'Revenue rose 27% to a record. ',
      { strong: 'But royalties grew just 8%.' },
    ],
    finding: [
      'Revenue ',
      { figure: '+27%' },
      ', royalties ',
      { figure: '+8%' },
      ', shares ',
      { figure: '−13.1%' },
      ' the next day.',
    ],
    facts: [
      { value: '$1.44B', label: 'revenue' },
      { value: '+50%', label: 'licence revenue growth' },
      { value: '$1.54B', label: 'revenue Arm expects next quarter' },
    ],
    region: 'United States',
    published: '2026-11-07',
    reviewed: '2026-11-07',
    minutes: 6,
  },
  {
    slug: 'astera-labs-q3-2026-results',
    title: 'Astera Labs’ third-quarter 2026 results, explained',
    searchTitle: 'Astera Labs Q3 2026 earnings: revenue up 154%, shares fell',
    question: 'Why did Astera Labs’ shares fall after its revenue rose 154%?',
    answer:
      'Astera Labs’ revenue rose 154% to a record $584.9 million in the third quarter of 2026, above analysts’ forecasts, and it forecast $730 million to $750 million for the next quarter. But its shares fell 4.4% the next day, while the Nasdaq Composite rose 1.4%, and a further 19.6% the day after.',
    summary:
      'Astera Labs’ quarter from its own filings: revenue up 154%, a forecast above analysts’, and shares down 4.4% and then 19.6%.',
    kind: 'commentary',
    deck: [
      'Revenue rose 154% to a record. ',
      { strong: 'The shares fell for two days.' },
    ],
    finding: [
      'Revenue ',
      { figure: '+154%' },
      ', next day ',
      { figure: '−4.4%' },
      ', the day after ',
      { figure: '−19.6%' },
      '.',
    ],
    facts: [
      { value: '$584.9M', label: 'revenue' },
      { value: '$730M–$750M', label: 'revenue Astera expects next quarter' },
      { value: '−62.8%', label: 'below its June record' },
    ],
    region: 'United States',
    published: '2026-11-07',
    reviewed: '2026-11-07',
    minutes: 5,
  },
  {
    slug: 'novo-nordisk-q3-2026-results',
    title: 'Novo Nordisk’s third-quarter 2026 results, explained',
    searchTitle: 'Novo Nordisk Q3 2026 results: outlook raised, shares up 5%',
    question: 'Why did Novo Nordisk raise its outlook again?',
    answer:
      'Novo Nordisk’s sales rose 4% at constant exchange rates in the third quarter of 2026, to DKK 79.2 billion, and its new Wegovy pill sold DKK 5.4 billion. It raised its outlook for the year, and its US-listed shares rose 5.0% on results day, though they remain about 70% below their 2024 record.',
    summary:
      'Novo Nordisk’s quarter from its own report: sales and profit ahead of forecasts, a higher outlook, and a 5% rise.',
    kind: 'commentary',
    deck: [
      'Sales rose 4% and the Wegovy pill sold DKK 5.4 billion. ',
      { strong: 'Novo raised its outlook for the year.' },
    ],
    finding: [
      'Sales ',
      { figure: '+4%' },
      ', Wegovy pill ',
      { figure: 'DKK 5.4B' },
      ', shares ',
      { figure: '+5.0%' },
      ' on results day.',
    ],
    facts: [
      { value: 'DKK 79.2B', label: 'sales' },
      { value: 'DKK 5.4B', label: 'Wegovy pill sales' },
      { value: '−2% to +2%', label: 'sales growth Novo now expects in 2026' },
    ],
    region: 'United States',
    published: '2026-11-07',
    reviewed: '2026-11-07',
    minutes: 5,
  },
  {
    slug: 'xero-h1-fy27-results',
    title: 'Xero’s half-year 2026 results, explained',
    searchTitle: 'Xero H1 FY27 results: revenue up 46%, profit down 86%',
    question: 'Why did Xero’s profit fall 86% when its revenue rose 46%?',
    answer:
      'Xero’s revenue rose 46% to NZ$1.75 billion in the six months to September 2026, but its net profit fell 86% to NZ$18.5 million, mainly because of Melio, the US business it bought. Its shares rose 6.1% on results day, when it also announced a buy-back of up to A$1 billion, and are still 61.3% below their record.',
    summary:
      'Xero’s revenue rose 46% and its profit fell 86%. Why both are true, what the A$1 billion buy-back means, and how far the shares have fallen.',
    kind: 'commentary',
    deck: [
      'Revenue rose 46% and net profit fell 86%. ',
      { strong: 'Xero also announced a buy-back of up to A$1 billion.' },
    ],
    finding: [
      'Revenue ',
      { figure: '+46%' },
      ', net profit ',
      { figure: '−86%' },
      ', shares ',
      { figure: '+6.1%' },
      ' on results day.',
    ],
    facts: [
      { value: 'NZ$1.75B', label: 'revenue' },
      { value: 'NZ$18.5M', label: 'net profit' },
      { value: 'A$1B', label: 'buy-back, over 12 months' },
    ],
    region: 'Australia',
    published: '2026-11-13',
    reviewed: '2026-11-13',
    minutes: 9,
  },
  {
    slug: 'life360-q3-2026-results',
    title: 'Life360’s third-quarter 2026 results, explained',
    searchTitle: 'Life360 Q3 2026 earnings: revenue up 40%, shares down 15.3%',
    question: 'Why did Life360’s shares fall 15.3% when its revenue rose 40%?',
    answer:
      'Life360’s revenue rose 40% to US$174.1 million in the September 2026 quarter, and it added a record 188,000 Paying Circles for a third quarter. But it cut the top of its advertising forecast and warned US price rises would slow sign-ups, and its ASX shares fell 15.3% on results day, their fifth such fall in a row.',
    summary:
      'Life360’s revenue rose 40% and its shares fell 15.3%, their fifth results-day fall in a row. What it reported, and why the shares fell.',
    kind: 'commentary',
    deck: [
      'Revenue rose 40% and it added a record 188,000 Paying Circles for a third quarter. ',
      { strong: 'But it cut the top of its advertising forecast.' },
    ],
    finding: [
      'Revenue ',
      { figure: '+40%' },
      ', advertising forecast top ',
      { figure: 'US$102M' },
      ', shares ',
      { figure: '−15.3%' },
      ' on results day.',
    ],
    facts: [
      { value: 'US$174.1M', label: 'revenue' },
      { value: '107.7M', label: 'monthly active users' },
      { value: '5', label: 'results-day falls in a row' },
    ],
    region: 'Australia',
    published: '2026-11-15',
    reviewed: '2026-11-15',
    minutes: 8,
  },
  {
    slug: 'home-loans-record-fall-bank-shares',
    title: 'Australia’s home loans just had their biggest fall on record',
    searchTitle: 'Home loans fell a record 15.5%: what it means for banks',
    question: 'What does the record fall in home loans mean for the banks?',
    answer:
      'New home loans fell 15.5% in the September quarter and investor loans 32.3%, the biggest falls since the ABS series began in 2002. The RBA blames higher rates and the budget’s tax changes. The banks expect fewer new loans and lower house prices, but so far their shares have not fallen with the housing market.',
    summary:
      'New home loans fell 15.5% and investor loans 32.3% in three months, both records. Why, what the banks expect, and what bank shares did in past downturns.',
    kind: 'commentary',
    deck: [
      'Investor loans fell almost twice as far as the previous record. ',
      { strong: 'Bank shares have not followed house prices down, so far.' },
    ],
    finding: [
      'New home loans ',
      { figure: '−15.5%' },
      ', investor loans ',
      { figure: '−32.3%' },
      ', both records since 2002.',
    ],
    facts: [
      { value: '$81.2B', label: 'new home loans in the quarter' },
      { value: '4.85%', label: 'cash rate after five rises' },
      { value: '73.0%', label: 'of home loans held by the big four' },
    ],
    region: 'Australia',
    published: '2026-11-16',
    reviewed: '2026-11-16',
    minutes: 14,
    ctaText:
      'Each of the big four banks has its own page on MajorCycle: its price history, how far it has fallen and recovered before, and its fundamentals. The same pages cover every stock we track in the US, Australia and Canada.',
  },
  {
    slug: 'coca-cola-q3-2026-results',
    title: 'Coca-Cola’s third-quarter 2026 results, explained',
    searchTitle: 'Coca-Cola Q3 2026 earnings: volume up 5%, shares down 1.6%',
    question: 'Why did Coca-Cola’s shares fall after it raised its forecast for the third time?',
    answer:
      'Coca-Cola’s revenue rose 7% to $13.4 billion in the third quarter of 2026, above analysts’ forecasts, and it raised its forecast for the year for the third time. Its shares still fell 1.6% on results day, which CNBC linked to a gloomy view of the consumer, but on 28 October they were up 31.2% this year.',
    summary:
      'Coca-Cola’s Q3 2026 from its own filings: volume up 5%, a forecast raised for the third time this year, a $6 billion tax case, and a 1.6% fall.',
    kind: 'commentary',
    deck: [
      'Volume rose 5% and Coca-Cola raised its forecast for the third time this year. ',
      { strong: 'Its shares still fell on results day.' },
    ],
    finding: [
      'Volume ',
      { figure: '+5%' },
      ', comparable earnings per share ',
      { figure: '+11%' },
      ', shares ',
      { figure: '−1.6%' },
      ' on results day.',
    ],
    facts: [
      { value: '$13.4B', label: 'revenue' },
      { value: '$0.91', label: 'comparable earnings per share, up 11%' },
      { value: '$6.0B', label: 'paid to the IRS while Coca-Cola appeals' },
    ],
    region: 'United States',
    published: '2026-10-29',
    reviewed: '2026-10-29',
    minutes: 8,
  },
  {
    slug: 'mcdonalds-q3-2026-results',
    title: 'McDonald’s third-quarter 2026 results, explained',
    searchTitle: 'McDonald’s Q3 2026 earnings: US sales fell, shares rose 6.5%',
    question: 'Why did McDonald’s shares rise 6.5% when its US sales fell?',
    answer:
      'McDonald’s US sales fell 0.2% in the third quarter of 2026, less than analysts expected, and it said they turned positive in September. Its earnings per share rose 10%, and its shares rose 6.5% on results day, their biggest results-day rise in ten years, though they were still 18.5% below their February record.',
    summary:
      'McDonald’s Q3 2026 from its own filings: US sales down 0.2%, a new value plan, profit up 10%, and the shares’ best results day in ten years.',
    kind: 'commentary',
    deck: [
      'US sales slipped 0.2%, and turned positive in September. ',
      { strong: 'The shares had their best results day in ten years.' },
    ],
    finding: [
      'US sales ',
      { figure: '−0.2%' },
      ', earnings per share ',
      { figure: '+10%' },
      ', shares ',
      { figure: '+6.5%' },
      ' on results day.',
    ],
    facts: [
      { value: '$38B+', label: 'sales at all its restaurants' },
      { value: '1,900', label: 'US restaurants testing new low-price bundles' },
      { value: '$1.93', label: 'quarterly dividend, up 4%' },
    ],
    region: 'United States',
    published: '2026-11-06',
    reviewed: '2026-11-06',
    minutes: 8,
  },
  {
    slug: 'applied-materials-q4-fy26-results',
    title: 'Applied Materials’ fourth-quarter 2026 results, explained',
    searchTitle: 'Applied Materials Q4 FY26 earnings: why the shares fell',
    question: 'Why did Applied Materials’ shares fall after its revenue rose 53%?',
    answer:
      'Applied Materials’ revenue rose 53% to a record $10.41 billion in the quarter to October 2026, above analysts’ forecasts, and it expects 58% growth in the next quarter. Its shares still fell 2.7% the next day, leaving them 48.8% below their June record, though up 44.2% this year.',
    summary:
      'Applied Materials’ quarter from its own filings: record revenue up 53%, a 58% growth forecast, a $653 million investment loss, and a 2.7% fall.',
    kind: 'commentary',
    deck: [
      'Revenue rose 53% to a record, and Applied forecast 58% growth. ',
      { strong: 'The shares are still half their June record.' },
    ],
    finding: [
      'Revenue ',
      { figure: '+53%' },
      ', next quarter ',
      { figure: '+58%' },
      ', shares ',
      { figure: '−2.7%' },
      ' the next day.',
    ],
    facts: [
      { value: '$10.41B', label: 'revenue, a record' },
      { value: '+30%', label: 'industry equipment spending Applied expects in 2027' },
      { value: '−48.8%', label: 'below the June record' },
    ],
    region: 'United States',
    published: '2026-11-14',
    reviewed: '2026-11-14',
    minutes: 6,
  },
  {
    slug: 'cisco-q1-fy27-results',
    title: 'Cisco’s results for the quarter to October 2026, explained',
    searchTitle: 'Cisco Q1 FY27 earnings: revenue up 24%, shares down 6.2%',
    question: 'Why did Cisco’s shares fall 6.2% after its fastest growth in 15 years?',
    answer:
      'Cisco’s revenue rose 24% to a record $18.5 billion in the quarter to October 2026, its fastest growth in more than 15 years, and it raised its forecast for the year. But its orders grew more slowly than the quarter before and its margin fell, and its shares fell 6.2% the next day.',
    summary:
      'Cisco’s quarter from its own filings: revenue up 24%, a higher forecast, orders growing more slowly, a lower margin, and a 6.2% fall.',
    kind: 'commentary',
    deck: [
      'Revenue rose 24%, Cisco’s fastest growth in more than 15 years. ',
      { strong: 'But orders grew more slowly and the margin fell.' },
    ],
    finding: [
      'Revenue ',
      { figure: '+24%' },
      ', orders ',
      { figure: '+21%' },
      ', shares ',
      { figure: '−6.2%' },
      ' the next day.',
    ],
    facts: [
      { value: '$18.5B', label: 'revenue, a record' },
      { value: '$9B', label: 'AI revenue Cisco expects from the largest cloud companies this year' },
      { value: '63.7%', label: 'gross margin, down from 65.5%' },
    ],
    region: 'United States',
    published: '2026-11-17',
    reviewed: '2026-11-17',
    minutes: 7,
  },
  {
    slug: 'nebius-q3-2026-results',
    title: 'Nebius’s third-quarter 2026 results, explained',
    searchTitle: 'Nebius Q3 2026 earnings: revenue up 571%, shares down 16.8%',
    question: 'Why did Nebius’s shares fall 16.8% when its revenue rose 571%?',
    answer:
      'Nebius’s revenue rose 571% to $980.8 million in the third quarter of 2026, above analysts’ forecasts, but about a third of it will not repeat, and it said some new capacity would arrive months late. Its shares fell 16.8% on results day, their biggest results-day fall since trading resumed in 2024.',
    summary:
      'Nebius’s quarter from its own filings: revenue up 571%, a third of it one-off, a delayed 2026, $40 billion of spending planned, and a 16.8% fall.',
    kind: 'commentary',
    deck: [
      'Revenue rose 571%, but a third of it will not repeat. ',
      { strong: 'Some new capacity is months late.' },
    ],
    finding: [
      'Revenue ',
      { figure: '+571%' },
      ', one-off ',
      { figure: '$325M' },
      ', shares ',
      { figure: '−16.8%' },
      ' on results day.',
    ],
    facts: [
      { value: '$980.8M', label: 'revenue' },
      { value: '$12–13B', label: 'revenue Nebius expects in 2027' },
      { value: '$40–45B', label: 'spending Nebius plans in 2027' },
    ],
    region: 'United States',
    published: '2026-11-18',
    reviewed: '2026-11-18',
    minutes: 6,
  },
  {
    slug: 'nvidia-q3-fy27-results',
    title: 'Nvidia’s results for the quarter to October 2026, explained',
    searchTitle: 'Nvidia Q3 FY27 earnings: revenue doubled. Why shares fell',
    question: 'Why did Nvidia’s shares fall when its revenue doubled?',
    answer:
      'Nvidia’s revenue more than doubled to $115.8 billion in the quarter to October 2026. Its shares still fell 2.9% the next day, then 14.0% on 20 November, the day Reuters reported an SEC inquiry into its accounting, leaving them 47.5% below their October record.',
    summary:
      'Nvidia’s quarter from its own filings: revenue up 103%, a $130 billion forecast with an extra week, a new chief executive, and an SEC inquiry.',
    kind: 'commentary',
    deck: [
      'Revenue more than doubled, in Nvidia’s first results since its chief executive resigned. ',
      { strong: 'Its shares still fell.' },
    ],
    finding: [
      'Revenue ',
      { figure: '+103%' },
      ', next quarter ',
      { figure: '+12.2%' },
      ', shares ',
      { figure: '−2.9%' },
      ' the next day.',
    ],
    facts: [
      { value: '$115.8B', label: 'revenue' },
      { value: '+4.2%', label: 'next quarter’s forecast, per week' },
      { value: '−47.5%', label: 'below the October record, 20 Nov' },
    ],
    region: 'United States',
    published: '2026-11-19',
    reviewed: '2026-11-21',
    minutes: 7,
  },
  {
    slug: 'palo-alto-networks-q1-fy27-results',
    title: 'Palo Alto Networks’ results for the quarter to October 2026, explained',
    searchTitle: 'Palo Alto Q1 FY27 earnings: revenue up 39%, shares up 6.4%',
    question: 'How much of Palo Alto Networks’ 39% growth did it buy?',
    answer:
      'Palo Alto Networks’ revenue rose 39% to $3,445 million in the quarter to October 2026, much of it from two companies it bought this year, and it raised its forecast for the year. Its shares rose 6.4% the next day, on a day the S&P 500 fell 2.0%.',
    summary:
      'Palo Alto Networks’ quarter from its own filings: revenue up 39%, much of it bought, profit down, a higher forecast, a $4.5B AI deal, and a 6.4% rise.',
    kind: 'commentary',
    deck: [
      'Revenue rose 39%, much of it from two companies Palo Alto bought this year. ',
      { strong: 'It raised its forecast, and its shares rose.' },
    ],
    finding: [
      'Revenue ',
      { figure: '+39%' },
      ', operating income ',
      { figure: '−69%' },
      ', shares ',
      { figure: '+6.4%' },
      ' the next day.',
    ],
    facts: [
      { value: '$3,445M', label: 'revenue' },
      { value: '$24.1B', label: 'paid for CyberArk and Chronosphere' },
      { value: '$4.5B', label: 'in shares for Applied Compute, an AI start-up' },
    ],
    region: 'United States',
    published: '2026-11-20',
    reviewed: '2026-11-20',
    minutes: 10,
  },
  {
    slug: 'anthropic-lock-up-dates',
    title: 'Anthropic’s lock-up: the 23 dates its shareholders can start selling',
    searchTitle: 'Anthropic lock-up: the 23 dates $ANT insiders can sell',
    question: 'When can Anthropic’s staff, investors and founders sell their shares?',
    answer:
      'Anthropic sold 980 million shares in its IPO, out of about 13.2 billion. Its prospectus lists 23 dates on which more can start to be sold, beginning with up to 315 million shares held by staff on the first day of trading and ending with its seven co-founders, about a year later.',
    summary:
      'Anthropic’s prospectus lists 23 dates when locked-up shares can be sold, from up to 315 million on day one to its founders about a year later.',
    kind: 'commentary',
    deck: [
      'Anthropic sold 980 million shares in its IPO. ',
      { strong: 'Most of its 13.2 billion shares are still locked up.' },
    ],
    finding: [
      'Sold ',
      { figure: '980M' },
      ' of ',
      { figure: '13.2B' },
      ' shares; release dates ',
      { figure: '23' },
      '.',
    ],
    facts: [
      { value: '23', label: 'dates locked-up shares can start to be sold' },
      { value: '315M', label: 'shares staff could sell from day one' },
      { value: '303M', label: 'shares that can be sold from 15 December' },
    ],
    region: 'United States',
    published: '2026-11-23',
    reviewed: '2026-11-23',
    minutes: 8,
    ctaText:
      'Every stock we track in the US, Australia and Canada has its own page, with its price history, how far it sits below its high, and its fundamentals.',
  },
  {
    slug: 'biggest-ipos-before-anthropic',
    title: 'The 13 biggest IPOs before Anthropic all fell below their first-day close',
    searchTitle: 'Biggest IPOs before Anthropic: all 13 fell below day one',
    question: 'What happened to the biggest IPOs after their first day of trading?',
    answer:
      'Renaissance Capital lists 13 US IPOs since 2008 among the 25 largest ever. Every one later closed below its first-day close, eight of them the next trading day, and 12 fell below their IPO price. Five are above that first close today; eight are below it.',
    summary:
      'Every US IPO since 2008 among the 25 largest ever later closed below its first-day close, and 12 fell below their IPO price. Here is each one.',
    kind: 'commentary',
    deck: [
      'Anthropic closed its first day at $97.17 and its second at $88.91. ',
      { strong: 'Every one of the 13 biggest US IPOs since 2008 later closed below its first-day close.' },
    ],
    finding: [
      'Below day one: ',
      { figure: '13 of 13' },
      '; below the IPO price: ',
      { figure: '12' },
      '; above day one today: ',
      { figure: '5' },
      '.',
    ],
    facts: [
      { value: '13 of 13', label: 'closed below their first-day close' },
      { value: '8', label: 'did it the very next trading day' },
      { value: '12', label: 'closed below their IPO price' },
    ],
    region: 'United States',
    published: '2026-11-24',
    reviewed: '2026-11-24',
    minutes: 8,
    ctaText:
      'Every stock we track in the US, Australia and Canada has its own page, with its price history, how far it sits below its high, and its fundamentals.',
  },
  {
    slug: 'salesforce-q3-fy27-results',
    title: 'Salesforce’s results for the quarter to October 2026, explained',
    searchTitle: 'Salesforce Q3 FY27 earnings: revenue +13%, shares down 4.9%',
    question: 'Why did Salesforce shares fall after a record quarter?',
    answer:
      'Salesforce’s revenue rose 13% to $11,630 million in the quarter to October 2026, ahead of its own forecast, but it expects slower growth in the next quarter, both in revenue and in the contracts it has signed. Its shares fell 4.9% the next day, after being down as much as 12.7%.',
    summary:
      'Salesforce’s quarter from its own filings: revenue up 13%, 8.8% without Informatica, profit down as a debt-funded buyback lifted EPS, a weaker forecast.',
    kind: 'commentary',
    deck: [
      'Revenue rose 13%, and faster without the company it bought last year. ',
      { strong: 'Its forecast for the next quarter was slower, and its shares fell.' },
    ],
    finding: [
      'Revenue ',
      { figure: '+13%' },
      ', net income ',
      { figure: '−2%' },
      ', shares ',
      { figure: '−4.9%' },
      ' the next day.',
    ],
    facts: [
      { value: '$11,630M', label: 'revenue' },
      { value: '133M', label: 'shares bought back with $25B of borrowed money' },
      { value: '~9%', label: 'expected growth in signed contracts, down from 14%' },
    ],
    region: 'United States',
    published: '2026-12-07',
    reviewed: '2026-12-07',
    minutes: 10,
  },
  {
    slug: 'snowflake-q3-fy27-results',
    title: 'Snowflake’s results for the quarter to October 2026, explained',
    searchTitle: 'Snowflake Q3 FY27 earnings: revenue +43%, shares down 5.1%',
    question: 'Why did Snowflake shares fall after revenue grew 43%?',
    answer:
      'Snowflake’s product revenue rose 45% to $1,682 million in the quarter to October 2026, its fourth quarter in a row of faster growth, but its adjusted profit per share missed forecasts and its margins on AI work are thinner. Its shares rose 10% after hours and closed 5.1% lower the next day.',
    summary:
      'Snowflake’s quarter from its own filings: growth sped up to 45%, almost none of it bought; AI work thinned margins and a write-down hit adjusted profit.',
    kind: 'commentary',
    deck: [
      'Growth sped up for the fourth quarter running. ',
      { strong: 'Margins on AI work are thinner, and the shares gave back an after-hours jump.' },
    ],
    finding: [
      'Revenue ',
      { figure: '+43%' },
      ', product gross margin ',
      { figure: '69.2%' },
      ', shares ',
      { figure: '−5.1%' },
      ' the next day.',
    ],
    facts: [
      { value: '$1,682M', label: 'product revenue, up 45%' },
      { value: '42.4%', label: 'revenue growth counting Observe in both years' },
      { value: '$48.7M', label: 'write-down the adjusted profit does not remove' },
    ],
    region: 'United States',
    published: '2026-12-08',
    reviewed: '2026-12-08',
    minutes: 10,
  },
  {
    slug: 'marvell-q3-fy27-results',
    title: 'Marvell’s results for the quarter to October 2026, explained',
    searchTitle: 'Marvell Q3 FY27 earnings: revenue +52%, a $3.9B forecast',
    question: 'Why did Marvell shares barely move after revenue rose 52%?',
    answer:
      'Marvell’s revenue rose 52% to a record $3,155 million in the quarter to October 2026, and it forecast $3.9 billion for the next quarter, above analysts’ estimates. Its shares barely moved the next day, up 0.2%, after falling by more than half since June, much of it around its deal to buy Lumentum.',
    summary:
      'Marvell’s quarter from its own filings: revenue up 52%, one customer at 22% of sales, an $8.1 billion warrant, and what the Lumentum deal is worth now.',
    kind: 'commentary',
    deck: [
      'Data centres now bring in 84% of Marvell’s revenue. ',
      { strong: 'Its shares have more than halved since June, much of it around the Lumentum deal.' },
    ],
    finding: [
      'Revenue ',
      { figure: '+52%' },
      ', next-quarter forecast ',
      { figure: '$3.9B' },
      ', shares ',
      { figure: '+0.2%' },
      ' the next day.',
    ],
    facts: [
      { value: '22%', label: 'of revenue from one customer, up from 11%' },
      { value: '$8.1B', label: 'warrant given to a customer, to come off revenue' },
      { value: '$683.60', label: 'the Lumentum deal per share at Marvell’s 4 December close, from $1,132' },
    ],
    region: 'United States',
    published: '2026-12-10',
    reviewed: '2026-12-10',
    minutes: 9,
  },
  {
    slug: 'crowdstrike-q3-fy27-results',
    title: 'CrowdStrike’s results for the quarter to October 2026, explained',
    searchTitle: 'CrowdStrike Q3 FY27 earnings and the $43.9B Zscaler deal',
    question: 'Why did CrowdStrike shares fall on a day the market rallied?',
    answer:
      'CrowdStrike’s revenue rose 28% to $1,583 million in the quarter to October 2026, and it added a record $419 million of annual recurring revenue. It also agreed to buy Zscaler for about $43.9 billion in shares. Its shares fell 8.9% that day, while the S&P 500 rose 4.7%.',
    summary:
      'CrowdStrike’s quarter from its own filings: record net new ARR, a higher forecast, the Zscaler deal’s terms, and how far the shares fell and recovered.',
    kind: 'commentary',
    deck: [
      'Net new ARR rose 58% to a record $419.2 million. ',
      { strong: 'The shares fell 8.9% on the day of the Zscaler deal, then recovered within a week.' },
    ],
    finding: [
      'Revenue ',
      { figure: '+28%' },
      ', Zscaler deal ',
      { figure: '$43.9B' },
      ', shares ',
      { figure: '−8.9%' },
      ' that day.',
    ],
    facts: [
      { value: '$419.2M', label: 'net new ARR in the quarter, up from $265.3 million' },
      { value: '1.135', label: 'CrowdStrike shares for each Zscaler share' },
      { value: '+4.7%', label: 'the S&P 500 on the day CrowdStrike fell 8.9%' },
    ],
    region: 'United States',
    published: '2026-12-09',
    reviewed: '2026-12-09',
    minutes: 8,
  },
  {
    slug: 'dell-q3-fy27-results',
    title: 'Dell’s results for the quarter to October 2026, explained',
    searchTitle: 'Dell Q3 FY27 earnings: revenue +103%, a $132B AI backlog',
    question: 'Why did Dell shares barely move after revenue doubled?',
    answer:
      'Dell’s revenue more than doubled, up 103% to $54.9 billion in the quarter to October 2026, and it raised its forecast for the year to $202 billion. Its shares opened 9.4% lower the next day and closed up 0.6%, after falling by about half from their September record.',
    summary:
      'Dell’s quarter from its own filings: AI server revenue up 291%, a $132.3 billion backlog, a raised forecast, and its smallest results-day move since 2018.',
    kind: 'commentary',
    deck: [
      'Servers, networking and storage now bring in 76% of Dell’s revenue. ',
      { strong: 'Its shares fell by more than half between September and 20 November.' },
    ],
    finding: [
      'Revenue ',
      { figure: '+103%' },
      ', AI backlog ',
      { figure: '$132.3B' },
      ', shares ',
      { figure: '+0.6%' },
      ' the next day.',
    ],
    facts: [
      { value: '$22.0B', label: 'AI server revenue in the quarter, up 291%' },
      { value: '$202B', label: 'revenue forecast for the year, up from $167 billion in May' },
      { value: '14.2%', label: 'adjusted operating margin, up from 9.3%' },
    ],
    region: 'United States',
    published: '2026-12-11',
    reviewed: '2026-12-11',
    minutes: 8,
  },
  {
    slug: 'walmart-q3-fy27-results',
    title: 'Walmart’s results for the quarter to October 2026, explained',
    searchTitle: 'Walmart Q3 FY27 earnings: sales +5.2%, outlook raised again',
    question: 'What did Walmart’s results for the quarter to October 2026 show?',
    answer:
      'Walmart’s revenue rose 5.2% to $188.8 billion in the quarter to October 2026, a little above analysts’ estimates, and it raised its forecasts for the year again. Its shares fell 1.0% that day, while the S&P 500 fell 2.0%.',
    summary:
      'Walmart’s quarter from its own filings: online sales up 23% in the US, why net income fell, the forecasts it beat, and what diesel and drug prices cost it.',
    kind: 'commentary',
    deck: [
      'Online sales added about 5.3 points to Walmart’s 2.9% US comparable sales growth. ',
      { strong: 'The shares fell less than the market on a day the S&P 500 dropped 2.0%.' },
    ],
    finding: [
      'Revenue ',
      { figure: '+5.2%' },
      ', US online sales ',
      { figure: '+23%' },
      ', shares ',
      { figure: '−1.0%' },
      ' that day.',
    ],
    facts: [
      { value: '+37%', label: 'Walmart’s US advertising business' },
      { value: '$2.84–2.89', label: 'adjusted earnings per share now forecast for the year' },
      { value: '7,700', label: 'price cuts in its US stores, paid for partly by tariff refunds' },
    ],
    region: 'United States',
    published: '2026-12-12',
    reviewed: '2026-12-12',
    minutes: 7,
  },
  {
    slug: 'home-depot-q3-2026-results',
    title: 'Home Depot’s results for the quarter to 1 November 2026, explained',
    searchTitle: 'Home Depot Q3 2026 earnings: sales +4.9%, and a new CEO',
    question: 'What did Home Depot’s results for the quarter to 1 November 2026 show?',
    answer:
      'Home Depot’s sales rose 4.9% to $43.4 billion in the quarter to 1 November 2026, and sales at its existing stores rose 2.2%, its fastest in four years. The same morning it named its finance chief, Richard McPhail, chief executive. Its shares fell 2.4% that day.',
    summary:
      'Home Depot’s quarter from its own filings: bigger baskets, fewer visits, sales at the top of its forecast, margins at the bottom, and a new boss.',
    kind: 'commentary',
    deck: [
      'Sales growth for the year was raised to the top of Home Depot’s range, while its margin forecast went to the bottom. ',
      { strong: 'Its finance chief, Richard McPhail, took over as chief executive on 23 November.' },
    ],
    finding: [
      'Sales ',
      { figure: '+4.9%' },
      ', comparable sales ',
      { figure: '+2.2%' },
      ', shares ',
      { figure: '−2.4%' },
      ' that day.',
    ],
    facts: [
      { value: '$93.09', label: 'average spent per purchase, up 3.0%' },
      { value: '−31.7%', label: 'deepest fall from its December 2024 record so far' },
      { value: '1.6%', label: 'typical move in the shares on results day since 2016' },
    ],
    region: 'United States',
    published: '2026-12-14',
    reviewed: '2026-12-14',
    minutes: 9,
  },
  {
    slug: 'target-q3-2026-results',
    title: 'Target’s results for the quarter to 31 October 2026, explained',
    searchTitle: 'Target Q3 2026 earnings: sales +7.1%, outlook raised',
    question: 'What did Target’s results for the quarter to 31 October 2026 show?',
    answer:
      'Target’s sales rose 7.1% to $27.1 billion in the quarter to 31 October 2026, and comparable sales rose 5.6% because more people shopped there. Earnings of $2.65 a share included $0.50 of tariff refunds. Its shares rose 4.0% that day.',
    summary:
      'Target’s quarter from its own filings: more shoppers, its profit without tariff refunds, the categories that grew and lagged, and its new forecast.',
    kind: 'commentary',
    deck: [
      'Transactions rose 5.0%, after falling a year earlier. ',
      { strong: 'Without tariff refunds, earnings were $2.15 a share, still above the $2.07 analysts expected.' },
    ],
    finding: [
      'Sales ',
      { figure: '+7.1%' },
      ', transactions ',
      { figure: '+5.0%' },
      ', shares ',
      { figure: '+4.0%' },
      ' that day.',
    ],
    facts: [
      { value: '$0.50', label: 'of the quarter’s $2.65 earnings per share came from tariff refunds' },
      { value: '+26.8%', label: 'sales of hardlines, which Target calls Fun 101, helped by trading cards' },
      { value: '−33.6%', label: 'below its November 2021 record close, at the close on 4 December' },
    ],
    region: 'United States',
    published: '2026-12-13',
    reviewed: '2026-12-13',
    minutes: 8,
  },
  {
    slug: 'anz-fy26-results',
    title: 'ANZ’s full-year 2026 results, explained',
    searchTitle: 'ANZ 2026 results: cash profit +31%, or +10% underlying',
    question: 'Why did ANZ’s profit rise 31% while its shares fell 3.2%?',
    answer:
      'ANZ’s cash profit rose 31% to $7.59 billion in the year to 30 September 2026, but most of that rise came from costs it booked a year earlier. Leaving those out, profit rose 10%. Its shares fell 3.2% on the day.',
    summary:
      'ANZ’s 2026 results from its own reports: why profit rose 31%, what cutting 3,500 roles saved, home-loan arrears rising, and how its shares reacted.',
    kind: 'commentary',
    deck: [
      'Without last year’s $1,109 million of one-off charges, cash profit rose 10%, mostly from lower costs. ',
      { strong: 'Its shares fell 3.2% on results day, one of their larger moves.' },
    ],
    finding: [
      'Cash profit ',
      { figure: '+31%' },
      ', or ',
      { figure: '+10%' },
      ' underlying; shares ',
      { figure: '−3.2%' },
      ' on the day.',
    ],
    facts: [
      { value: '$902M', label: 'cost savings ANZ says it made in the year' },
      { value: '0.95%', label: 'of Australian home-loan balances more than 90 days behind, up from 0.83%' },
      { value: '166c', label: 'dividend for the year, unchanged' },
    ],
    region: 'Australia',
    published: '2026-12-15',
    reviewed: '2026-12-15',
    minutes: 8,
  },
  {
    slug: 'macquarie-1h27-results',
    title: 'Macquarie’s results for the half year to 30 September 2026, explained',
    searchTitle: 'Macquarie 1H27 results: profit up 50%, but down 22% on 2H26',
    question: 'Why did Macquarie’s profit rise 50% while its shares fell 3.7%?',
    answer:
      'Macquarie’s profit rose 50% to $2,478 million in the six months to 30 September 2026, but fell 22% from the six months before. A large part came from selling its aircraft leasing business. Its shares fell 3.7% that day.',
    summary:
      'Macquarie’s 1H27 results from its own reports: three halves side by side, where the profit came from, a CEO’s last result, and how its shares reacted.',
    kind: 'commentary',
    deck: [
      'Against a weak half a year earlier profit rose 50%; against a strong half just before, it fell 22%. ',
      { strong: 'Its shares fell 3.7% on results day, one of their larger falls.' },
    ],
    finding: [
      'Profit ',
      { figure: '+50%' },
      ' on a year earlier, ',
      { figure: '−22%' },
      ' on the half before; shares ',
      { figure: '−3.7%' },
      ' on the day.',
    ],
    facts: [
      { value: '+83%', label: 'rise in the contribution from commodities and global markets' },
      { value: '−61%', label: 'fall in the contribution from Macquarie Capital' },
      { value: '$3.25', label: 'dividend per share, against $2.80 a year earlier' },
    ],
    region: 'Australia',
    published: '2026-12-16',
    reviewed: '2026-12-16',
    minutes: 8,
  },
  {
    slug: 'broadcom-q4-fy26-results',
    title: 'Broadcom’s results for the quarter to October 2026, explained',
    searchTitle: 'Broadcom Q4 FY26 earnings: AI chips +245%, $38.7B forecast',
    question: 'Why did Broadcom’s revenue almost double, and what comes next?',
    answer:
      'Broadcom’s revenue almost doubled to a record $35.4 billion in the quarter to October 2026, as sales of its AI chips rose 245%, and it forecast $38.7 billion for the next quarter, above analysts’ estimates. Its shares rose 2.0% the next day, while the S&P 500 fell 2.9%.',
    summary:
      'Broadcom’s Q4 FY26 results from its own filings: AI chip sales, the $38.7B forecast, its guarantees on AI leases, and how its shares react to results.',
    kind: 'commentary',
    deck: [
      'Sales of AI chips rose 245% and are now 63% of everything it sells. ',
      { strong: 'Its shares rose 2.0% on a day the S&P 500 fell 2.9%.' },
    ],
    finding: [
      'Revenue ',
      { figure: '+97%' },
      ', AI chips ',
      { figure: '+245%' },
      '; shares ',
      { figure: '+2.0%' },
      ' the next day.',
    ],
    facts: [
      { value: '+245%', label: 'rise in AI chip sales on a year earlier' },
      { value: '$38.7B', label: 'its forecast for the next quarter' },
      { value: '−17.0%', label: 'share price against its June record' },
    ],
    region: 'United States',
    published: '2026-12-09',
    reviewed: '2026-12-23',
    minutes: 7,
  },
  {
    slug: 'oracle-q2-fy27-results',
    title: 'Oracle’s results for the quarter to November 2026, explained',
    searchTitle: 'Oracle Q2 FY27 earnings: cloud +80%, $24.4B cash outflow',
    question: 'Where is Oracle’s cash going while its cloud revenue grows 80%?',
    answer:
      'Oracle’s revenue rose 38% to $22.1 billion in the quarter to November 2026, as cloud revenue rose 80%, and it forecast more growth than analysts expected. It also spent $24.4 billion more cash than its business brought in. Its shares rose 9.9% the next day, after falling by more than two thirds in 15 months.',
    summary:
      'Oracle’s Q2 FY27 results from its own filings: cloud growth, $30.8B spent on data centres, the smaller order book, and how its shares react to results.',
    kind: 'commentary',
    deck: [
      'Cloud revenue rose 80%, but data centres cost almost five times the cash its business brought in. ',
      { strong: 'Its shares rose 9.9% the next day.' },
    ],
    finding: [
      'Cloud revenue ',
      { figure: '+80%' },
      '; cash left after investment ',
      { figure: '−$24.4B' },
      '; shares ',
      { figure: '+9.9%' },
      ' the next day.',
    ],
    facts: [
      { value: '$30.8B', label: 'spent on data centres and equipment in the quarter' },
      { value: '$638B', label: 'signed contracts not yet delivered' },
      { value: '−63.2%', label: 'share price against its September 2025 record' },
    ],
    region: 'United States',
    published: '2026-12-14',
    reviewed: '2026-12-23',
    minutes: 7,
  },
  {
    slug: 'micron-q1-fy27-results',
    title: 'Micron’s results for the quarter to early December 2026, explained',
    searchTitle: 'Micron Q1 FY27 earnings: revenue +366%, shares fall 6%',
    question: 'Why did Micron’s shares fall 6% after revenue rose 366%?',
    answer:
      'Micron’s revenue rose 366% to a record $63.6 billion in the quarter to early December 2026, mostly because memory chips cost far more than a year ago, and it forecast $68.0 billion for the next quarter. Both beat analysts’ estimates. Its shares fell 6.2% the next day.',
    summary:
      'Micron’s Q1 FY27 results from its own filings: why memory prices drove the growth, what it forecasts next, and how its shares usually react to results.',
    kind: 'commentary',
    deck: [
      'Memory prices, not volume, did most of the work: its main chips cost about 250% more than a year ago. ',
      { strong: 'Its shares fell 6.2% the next day.' },
    ],
    finding: [
      'Revenue ',
      { figure: '+366%' },
      ', forecast ',
      { figure: '$68.0B' },
      ' next quarter; shares ',
      { figure: '−6.2%' },
      ' the next day.',
    ],
    facts: [
      { value: '86.7%', label: 'gross margin, against 56.0% a year earlier' },
      { value: '$68.0B', label: 'its forecast for the next quarter' },
      { value: '+180.3%', label: 'share price this year' },
    ],
    region: 'United States',
    published: '2026-12-17',
    reviewed: '2026-12-23',
    minutes: 7,
  },
  {
    slug: 'adobe-q4-fy26-results',
    title: 'Adobe’s results for the quarter to November 2026, explained',
    searchTitle: 'Adobe Q4 FY26 earnings: revenue +11%, slower 2027 ahead',
    question: 'Why does Adobe expect slower growth in 2027?',
    answer:
      'Adobe’s revenue rose 11% to a record $6.87 billion in the quarter to November 2026, a little above analysts’ estimates. But it forecast slower growth for its next financial year, with no growth in the business that includes Photoshop. Its shares fell 2.0% the next day, on a day the S&P 500 fell 2.9%.',
    summary:
      'Adobe’s Q4 FY26 results from its own filings: the growth target it missed, flat creative sales ahead, AI revenue, and how its shares react to results.',
    kind: 'commentary',
    deck: [
      'A record quarter came with a forecast of slower growth, and none in its creative software. ',
      { strong: 'Its shares are 70.6% below their 2021 record.' },
    ],
    finding: [
      'Revenue ',
      { figure: '+11%' },
      ', next year’s forecast ',
      { figure: '+4.7% to +5.5%' },
      '; shares ',
      { figure: '−2.0%' },
      ' the next day.',
    ],
    facts: [
      { value: '9.5%', label: 'growth in recurring revenue, against a 10.2% target' },
      { value: '$450M+', label: 'AI-first revenue for the year' },
      { value: '−70.6%', label: 'share price against its November 2021 record' },
    ],
    region: 'United States',
    published: '2026-12-09',
    reviewed: '2026-12-23',
    minutes: 8,
  },
  {
    slug: 'costco-q1-fy27-results',
    title: 'Costco’s results for the quarter to November 2026, explained',
    searchTitle: 'Costco Q1 FY27 earnings: sales +12.7%, profit +26%',
    question: 'How much of Costco’s 26% profit rise came from one-off gains?',
    answer:
      'Costco’s sales rose 12.7% to $74.4 billion in the quarter to November 2026, and its profit rose 26%, though about half of that rise came from one-off gains. Its shares fell 1.6% the next day.',
    summary:
      'Costco’s Q1 FY27 results from its own filings: like-for-like sales, tariff refunds, the $30 special dividend, and how its shares react to results.',
    kind: 'commentary',
    deck: [
      'About half of the rise in profit came from one-off gains; without them it was 13.5%. ',
      { strong: 'Its shares fell 1.6% the next day.' },
    ],
    finding: [
      'Sales ',
      { figure: '+12.7%' },
      ', profit ',
      { figure: '+26%' },
      ' (',
      { figure: '+13.5%' },
      ' without one-off gains); shares ',
      { figure: '−1.6%' },
      '.',
    ],
    facts: [
      { value: '+7.7%', label: 'like-for-like sales without petrol prices and currency' },
      { value: '$30', label: 'special dividend per share, paid on 4 December' },
      { value: '92.4%', label: 'of US and Canadian members renewed' },
    ],
    region: 'United States',
    published: '2026-12-10',
    reviewed: '2026-12-23',
    minutes: 8,
  },
  {
    slug: 'fedex-september-2026-quarter-results',
    title: 'FedEx’s results for the quarter to September 2026, explained',
    searchTitle: 'FedEx earnings: revenue +12%, 2026 profit outlook raised',
    question: 'Why did FedEx’s net income halve while its forecast went up?',
    answer:
      'FedEx’s revenue rose 12% to $22.9 billion in the quarter to September 2026, and it raised its forecasts for the year. Net income fell by more than half, because the shares it kept in its former trucking business lost value. FedEx no longer reports in December: its financial year now matches the calendar.',
    summary:
      'FedEx’s latest results from its own filings: why it no longer reports in December, the FedEx Freight loss, the raised forecast, and how its shares react.',
    kind: 'commentary',
    deck: [
      'Its delivery business grew, but the shares it kept in FedEx Freight lost $1.2 billion of value. ',
      { strong: 'It raised its profit forecast for 2026.' },
    ],
    finding: [
      'Revenue ',
      { figure: '+12%' },
      ', adjusted profit per share ',
      { figure: '+28%' },
      ', net income ',
      { figure: '−55%' },
      '; shares ',
      { figure: '+1.1%' },
      '.',
    ],
    facts: [
      { value: '$1.2B', label: 'loss on the shares it kept in FedEx Freight' },
      { value: '5.9%', label: 'average rise in its list prices from 4 January 2027' },
      { value: '−10.7%', label: 'share price against its August record' },
    ],
    region: 'United States',
    published: '2026-10-28',
    reviewed: '2026-12-23',
    minutes: 7,
  },
  {
    slug: 'nike-q2-fy27-results',
    title: 'Nike’s results for the quarter to November 2026, explained',
    searchTitle: 'Nike Q2 FY27 earnings: revenue −11%, China −29%',
    question: 'Where are Nike’s sales falling, and why?',
    answer:
      'Nike’s revenue fell 11% to $11.0 billion in the quarter to November 2026, with sales down in every region and down 29% in China. Its profit fell 31%. Nike kept its forecast for the year, but its shares fell 6.6% the next day, to their lowest close of 2026.',
    summary:
      'Nike’s Q2 FY27 results from its own filings: sales by region and product, the reset in China, its unchanged forecast, and how its shares react to results.',
    kind: 'commentary',
    deck: [
      'Sales fell in every region, and most of the drop came from everyday shoes and clothes. ',
      { strong: 'Its shares fell 6.6% to their lowest close of 2026.' },
    ],
    finding: [
      'Revenue ',
      { figure: '−11%' },
      ', China ',
      { figure: '−29%' },
      ', profit ',
      { figure: '−31%' },
      '; shares ',
      { figure: '−6.6%' },
      ' the next day.',
    ],
    facts: [
      { value: '−29%', label: 'fall in sales in Greater China' },
      { value: '−16%', label: 'fall in Nike Sportswear sales' },
      { value: '−81.8%', label: 'share price against its November 2021 record' },
    ],
    region: 'United States',
    published: '2026-12-17',
    reviewed: '2026-12-23',
    minutes: 8,
  },
  {
    slug: 'accenture-q1-fy27-results',
    title: 'Accenture’s results for the quarter to November 2026, explained',
    searchTitle: 'Accenture Q1 FY27 earnings: revenue +4%, dollar trims EPS',
    question: 'Why did Accenture’s shares fall after it beat estimates?',
    answer:
      'Accenture’s revenue rose 4% to $19.4 billion in the quarter to November 2026, and both sales and profit beat analysts’ estimates. But it cut its profit forecast because of exchange rates, and its forecast for the next quarter came in below estimates. Its shares fell 3.1% that day.',
    summary:
      'Accenture’s Q1 FY27 results from its own filings: growth by region, new orders, the lower profit forecast, and how its shares usually react to results.',
    kind: 'commentary',
    deck: [
      'Sales and profit beat estimates, but exchange rates cut its profit forecast. ',
      { strong: 'Its shares fell 3.1% on a day the S&P 500 rose 3.2%.' },
    ],
    finding: [
      'Revenue ',
      { figure: '+4%' },
      ', earnings per share ',
      { figure: '+3%' },
      ' without last year’s one-off costs; shares ',
      { figure: '−3.1%' },
      ' that day.',
    ],
    facts: [
      { value: '$21.5B', label: 'new orders, 1.1 times revenue' },
      { value: '$4.6B', label: 'spent on buying companies in the quarter' },
      { value: '−47.4%', label: 'share price against its December 2021 record' },
    ],
    region: 'United States',
    published: '2026-12-17',
    reviewed: '2026-12-23',
    minutes: 8,
  },
  {
    slug: 'lululemon-q3-2026-results',
    title: 'Lululemon’s results for the quarter to October 2026, explained',
    searchTitle: 'Lululemon Q3 2026 earnings: revenue −9%, ends footwear',
    question: 'Why is Lululemon’s revenue falling, and why is it leaving shoes?',
    answer:
      'Lululemon’s revenue fell 9% to $2.34 billion in the quarter to October 2026, with sales in the Americas down 16%. It cut its forecast for the year and said it will stop selling shoes. Its shares rose 3.7% the next day, but have since fallen to their lowest close of the year.',
    summary:
      'Lululemon’s Q3 2026 results from its own filings: Americas sales, tariff refunds, the end of its shoes, its lower forecast, and how its shares react.',
    kind: 'commentary',
    deck: [
      'Tariff refunds hid how far profit fell: without them, operating income was down 59%. ',
      { strong: 'Its shares have since fallen to their lowest close of the year.' },
    ],
    finding: [
      'Revenue ',
      { figure: '−9%' },
      ', Americas ',
      { figure: '−16%' },
      '; shares ',
      { figure: '+3.7%' },
      ' the next day, then ',
      { figure: '−56.7%' },
      ' for the year by 21 December.',
    ],
    facts: [
      { value: '−19%', label: 'like-for-like sales in the Americas' },
      { value: '+12%', label: 'revenue growth in China' },
      { value: '$85.5M', label: 'tariff refunds in the quarter' },
    ],
    region: 'United States',
    published: '2026-12-08',
    reviewed: '2026-12-23',
    minutes: 7,
  },
] as const satisfies readonly Article[];

export type ArticleSlug = (typeof ARTICLES)[number]['slug'];

export const ARTICLES_INDEX_PATH = '/articles';

export function articlePath(slug: string): string {
  return `${ARTICLES_INDEX_PATH}/${slug}`;
}

export function findArticle(slug: string): Article | undefined {
  return ARTICLES.find((a) => a.slug === slug);
}

/**
 * Newest first. The index leads with the most recent piece, so the order is part
 * of the page rather than a detail of how the array happens to be written.
 */
export function articlesNewestFirst(): readonly Article[] {
  return [...ARTICLES].sort((a, b) => b.published.localeCompare(a.published));
}

/** How many related articles an article page lists. */
export const RELATED_LIMIT = 4;

/** A company's quarterly results piece, by its slug ("…-q3-2026-results", "…-q1-fy27-results"). */
const isResults = (a: Article): boolean => a.slug.endsWith('-results');

/**
 * The few articles worth offering at the foot of `article` (owner, 1 Nov 2026: "if we have 500 articles, you
 * can't list all of them in every article — just list the ones that are related and most likely people will
 * click"). Every listing used to be the whole catalogue, newest first, which reads as a site map and grows
 * without bound.
 *
 * Ranked by what makes a reader of THIS piece likely to want the next one: the same series first (a results
 * piece leads to other results pieces; a study to other studies), then the same market, then the same kind,
 * and the newest within a tie. Pure data, so the order is decided here once and `articles.spec.ts` can drive it.
 */
export function relatedArticles(article: Article, limit = RELATED_LIMIT): readonly Article[] {
  const score = (a: Article): number =>
    (isResults(a) === isResults(article) ? 4 : 0) + (a.region === article.region ? 2 : 0) + (a.kind === article.kind ? 1 : 0);
  return articlesNewestFirst()
    .filter((a) => a.slug !== article.slug)
    .map((a, i) => ({ a, s: score(a), i }))
    .sort((x, y) => y.s - x.s || x.i - y.i)
    .slice(0, limit)
    .map((x) => x.a);
}

/**
 * The lead article — an EDITORIAL choice, not "whichever went up last".
 *
 * ⚠️ It used to be `articlesNewestFirst()[0]`, which was the same thing while
 * there was one piece. Publishing four more on 2026-08-30 would have moved the
 * lead by arithmetic, and the owner's instruction was to keep the front page
 * where it is. Two reasons that is the right shape rather than a workaround:
 * the lead card is the one place a FIGURE is drawn, and only this piece has one
 * (`FIGURES` is `Partial` on purpose), so a dateless rotation would silently
 * empty it; and a front page choosing its own lead is what a front page is.
 *
 * ⚠️ Falls back to the newest rather than to nothing, because the failure it
 * guards is a slug renamed here and not there — which would otherwise render an
 * index with no lead at all, and look entirely deliberate (CLAUDE.md 11j).
 * `articles.spec.ts` asserts the slug still resolves, so the fallback can never
 * be silently doing the work.
 */
export const FEATURED_SLUG = 'how-far-do-asx-shares-fall';

/** The lead article. `undefined` only if the registry is empty. */
export function featuredArticle(): Article | undefined {
  return findArticle(FEATURED_SLUG) ?? articlesNewestFirst()[0];
}

/**
 * The plain text of a rich run — for the meta description, a row's accessible
 * name, and the reading-time guard. Kept beside the type so a second caller
 * cannot invent its own flattening and disagree (CLAUDE.md 11c iii).
 */
export function richText(parts: readonly RichPart[]): string {
  return parts
    .map((p) => (typeof p === 'string' ? p : 'strong' in p ? p.strong : p.figure))
    .join('');
}

/**
 * `26 August 2026` — the same rendering `lib/learn.ts` uses, and it must stay
 * that way. Two date formats on one site is the kind of difference a reader
 * notices without being able to say why.
 *
 * ⚠️ `timeZone: 'UTC'` is not decoration. An ISO date with no time is parsed as
 * UTC midnight, so formatting it in Australian local time renders the day
 * BEFORE — every published date on the site would have been off by one.
 */
export function articleDate(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-AU', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

/** `26 Aug 2026` — the compact form the index rows use. */
export function articleDateShort(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-AU', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}
