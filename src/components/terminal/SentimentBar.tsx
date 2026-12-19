"use client";

import { useEffect, useState } from "react";
import { market } from "@/lib/market/engine";

/**
 * The vertical buy/sell bar beside the chart on the promax skin.
 *
 * The split is read from the chart itself: the share of the last forty 5-second
 * candles that closed up is "buy", the rest "sell". It moves because the market
 * moves, rather than being a number we made up. Clamped to 15–85 so neither side
 * ever vanishes into a hairline.
 */
export function SentimentBar({ symbol }: { symbol: string }) {
  const [up, setUp] = useState(50);

  useEffect(() => {
    const read = () => {
      const candles = market().candles(symbol, 5, 40);
      if (candles.length < 5) return;
      const ups = candles.filter((c) => c.close >= c.open).length;
      const share = Math.round((ups / candles.length) * 100);
      setUp(Math.min(85, Math.max(15, share)));
    };
    read();
    const id = setInterval(read, 1500);
    return () => clearInterval(id);
  }, [symbol]);

  const down = 100 - up;

  return (
    <div
      className="sentiment-rail border-l border-line"
      role="img"
      aria-label={`${up}% buying, ${down}% selling`}
    >
      <span className="text-up">{up}%</span>
      <div className="sentiment-track">
        <i style={{ flexBasis: `${up}%`, background: "var(--color-up)" }} />
        <i style={{ flexBasis: `${down}%`, background: "var(--color-down)" }} />
      </div>
      <span className="text-down">{down}%</span>
    </div>
  );
}
