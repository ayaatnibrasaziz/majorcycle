import { InfoTip } from '@/components/ui/InfoTip';

/** Every ⓘ on the Watchlist, so the list and the detail explain a figure the same way. */
export function DistanceTip({ falls }: { falls: boolean }) {
  return falls ? (
    <InfoTip title="Below high" className="wl-tip">
      How far the last closing price is under the highest price the stock has ever reached.
    </InfoTip>
  ) : (
    <InfoTip title="Up from low" className="wl-tip">
      How far the last closing price is above the lowest close of its latest fall of 10% or more.
    </InfoTip>
  );
}

export function OftenTip({ falls }: { falls: boolean }) {
  return (
    <InfoTip title="How often" className="wl-tip">
      How much of its past the stock has spent this far {falls ? 'below its high' : 'above its latest low'}, or further. For
      example, 8% means 8 out of every 100 days the market was open. A low number means it is rare.
    </InfoTip>
  );
}

export function SizeTip({ falls }: { falls: boolean }) {
  return falls ? (
    <InfoTip title="Fall size" className="wl-tip">
      Only past falls this big or bigger are counted below. It starts at today’s fall. Press − or + to try another size.
    </InfoTip>
  ) : (
    <InfoTip title="Rise size" className="wl-tip">
      Only past rises this big or bigger are counted below. It starts at today’s rise. Press − or + to try another size.
    </InfoTip>
  );
}

export function PastTip({ falls }: { falls: boolean }) {
  return falls ? (
    <InfoTip title="How far those falls went" className="wl-tip">
      From the high to the lowest close before the price touched that high again. Getting back counts the days from one to the
      other. “Middle” means half of them were bigger and half smaller.
    </InfoTip>
  ) : (
    <InfoTip title="How far those rises went" className="wl-tip">
      From the lowest close of a fall to the highest price before the next fall of 10% or more. “Middle” means half of them were
      bigger and half smaller.
    </InfoTip>
  );
}
