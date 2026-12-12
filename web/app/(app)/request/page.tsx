import { redirect } from 'next/navigation';

/**
 * Request a Ticker now lives inside the Stocks search (simplify plan, Stage 6): a search
 * that finds nothing we cover offers the request there. This address stays so old links,
 * bookmarks and emails still land somewhere useful; a `?q=` is carried across.
 */
export default async function RequestTickerPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const q = (await searchParams).q;
  const query = typeof q === 'string' ? q.trim().slice(0, 40) : '';
  redirect(query ? `/stocks?q=${encodeURIComponent(query)}` : '/stocks');
}
