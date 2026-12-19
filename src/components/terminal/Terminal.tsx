"use client";

import { useEffect } from "react";
import { instrumentOrDefault } from "@/lib/market/instruments";
import { market } from "@/lib/market/engine";
import { useAuth, useAuthHydrated } from "@/lib/auth";
import { useOpenTrades, useStore } from "@/lib/store";
import { useMounted } from "@/lib/hooks";
import { usePrefs } from "@/lib/prefs";
import { Panel } from "@/components/ui/primitives";
import { SignInGate } from "@/components/auth/SignInGate";
import { LinkNumberScreen } from "@/components/auth/LinkNumberScreen";
import { MfaScreen } from "@/components/auth/MfaScreen";
import { Spinner } from "@/components/ui/Spinner";
import { TopBar } from "./TopBar";
import { MarketHeader } from "./MarketHeader";
import { PriceChart } from "./PriceChart";
import { Watchlist } from "./Watchlist";
import { Positions } from "./Positions";
import { TradeTicket } from "./TradeTicket";
import { MobileBar } from "./MobileBar";
import { BottomTabs } from "./BottomTabs";
import { Overlays } from "./Overlays";
import { SettlementDriver } from "./SettlementDriver";
import { TradeCountdown } from "./TradeCountdown";
import { SentimentBar } from "./SentimentBar";
import { currentSkin } from "@/lib/sites";

/**
 * The terminal.
 *
 * Three columns: markets on the left to choose from, price in the middle to
 * read, ticket on the right to act on. Nothing scrolls except the lists —
 * hunting for the Buy button is not an acceptable cost of having scrolled.
 *
 * Small screens rearrange the *same* mounted components rather than swapping in
 * a parallel mobile tree, so the chart is mounted exactly once and rotating a
 * phone does not tear down and rebuild the canvas.
 */
export function Terminal() {
  const mounted = useMounted();
  const authHydrated = useAuthHydrated();
  const currentPhone = useAuth((s) => s.currentPhone);
  const linkPending = useAuth((s) => s.linkPending);
  const mfaPending = useAuth((s) => s.mfaPending);

  const symbol = useStore((s) => s.symbol);
  const setSymbol = useStore((s) => s.setSymbol);
  const accountKind = useStore((s) => s.accountKind);
  const setAccountKind = useStore((s) => s.setAccountKind);
  const resolution = useStore((s) => s.resolution);
  const setResolution = useStore((s) => s.setResolution);
  const chartStyle = useStore((s) => s.chartStyle);
  const setChartStyle = useStore((s) => s.setChartStyle);
  const openTrades = useOpenTrades();
  const theme = usePrefs((s) => s.theme);

  // Start the market as soon as the terminal mounts, so history is accumulating
  // before the chart asks for it.
  useEffect(() => {
    if (mounted) market();
  }, [mounted]);

  // The Live account belongs to a session. A visitor can arrive signed out
  // with LIVE persisted — a session that expired, or a sign-out in another
  // tab — and must land on Demo, not on a live ticket that would refuse every
  // contract.
  useEffect(() => {
    if (authHydrated && !currentPhone && accountKind === "LIVE") {
      setAccountKind("DEMO");
    }
  }, [authHydrated, currentPhone, accountKind, setAccountKind]);

  // Hold the first paint until localStorage has been read, so a signed-in
  // user's balance never flashes through its signed-out state on reload.
  //
  // There is no sign-in wall here, deliberately: an anonymous visitor lands
  // straight on the funded demo terminal. The SignInGate below appears only
  // when they reach for something that needs an account — the Live switch,
  // Deposit, the account button — or when they visit the account pages, which
  // gate themselves.
  if (!mounted || !authHydrated) return <Boot />;

  // Password accepted, 2-step code outstanding.
  if (mfaPending) return <MfaScreen />;
  // Back from Google with no number on the account yet: finish that first.
  if (linkPending) return <LinkNumberScreen />;

  const spec = instrumentOrDefault(symbol);
  // Safe to read here: the early returns above hold everything until mounted.
  const promax = currentSkin() === "promax";

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-base">
      <TopBar />
      <Overlays />
      <SignInGate />
      <SettlementDriver />
      <TradeCountdown />

      {/* The chart takes whatever the header, the trading bar and the tab bar
          leave — on every phone height the controls stay pinned to the bottom
          and the candles get the rest. On `lg` the ticket and the lists sit
          beside it instead of under it. */}
      <div
        className={
          promax
            ? "grid min-h-0 flex-1 grid-cols-1 gap-2 bg-base p-2 lg:grid-cols-[272px_minmax(0,1fr)_300px]"
            : "grid min-h-0 flex-1 grid-cols-1 gap-px bg-line lg:grid-cols-[272px_minmax(0,1fr)_300px]"
        }
      >
        {/* --- Markets ------------------------------------------------------ */}
        <Panel
          flat
          className="hidden min-h-0 overflow-hidden border-0 lg:flex lg:flex-col"
        >
          <Watchlist active={symbol} onSelect={setSymbol} />
        </Panel>

        {/* --- Chart + positions -------------------------------------------- */}
        <div
          className={
            promax
              ? "grid min-h-0 grid-rows-[minmax(0,1fr)] gap-2 lg:grid-rows-[minmax(0,1fr)_220px]"
              : "grid min-h-0 grid-rows-[minmax(0,1fr)] gap-px bg-line lg:grid-rows-[minmax(0,1fr)_220px]"
          }
        >
          <Panel flat className="flex min-h-0 flex-col overflow-hidden border-0">
            <MarketHeader
              spec={spec}
              onSelectSymbol={setSymbol}
              resolution={resolution}
              onResolutionChange={setResolution}
              chartStyle={chartStyle}
              onChartStyleChange={setChartStyle}
            />
            <div className="flex min-h-0 flex-1">
            <div className={`relative min-h-0 min-w-0 flex-1 ${chartStyle === "area" ? "chart-as-line" : ""}`}>
              {/* The skyline, behind the transparent canvas: clear of the time
                  axis below and the price axis on the right, ink on light and
                  paper on dark. The same artwork and placement as orbis. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/img/skyline-ink.svg" alt="" aria-hidden className="chart-skyline sky-on-light" />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/img/skyline.svg" alt="" aria-hidden className="chart-skyline sky-on-dark" />
              <PriceChart
                symbol={symbol}
                resolution={resolution}
                style={chartStyle}
                precision={spec.precision}
                openTrades={openTrades}
                theme={theme}
              />
            </div>
            {promax ? <SentimentBar symbol={symbol} /> : null}
            </div>
          </Panel>

          <Panel
            flat
            className="hidden min-h-0 flex-col overflow-hidden border-0 lg:flex"
          >
            <Positions />
          </Panel>
        </div>

        {/* --- Ticket ------------------------------------------------------- */}
        <Panel
          flat
          className="hidden min-h-0 overflow-y-auto border-0 lg:block"
        >
          <TradeTicket />
        </Panel>
      </div>

      {/* --- Phones --------------------------------------------------------- */}
      <MobileBar />
      <BottomTabs />
    </div>
  );
}

/** Held for the frame before localStorage is readable. */
function Boot() {
  return (
    <div className="grid min-h-dvh place-items-center bg-base">
      <Spinner size={44} label="Loading" />
    </div>
  );
}
