/**
 * The products this codebase serves, and which one the browser is looking at.
 *
 * One build answers on more than one domain, so "which product am I" cannot be
 * a build-time constant — two customers running the same JavaScript are using
 * two different products, and the only thing that distinguishes them is the
 * address they typed. So it is read from `window.location.origin` at the moment
 * it is needed.
 *
 * This list must stay in step with the `sites` table seeded by
 * `supabase/sites.sql` and with `FALLBACK_SITES` in the payments service's
 * `sites.js`. Three copies is two too many, but the alternatives are worse: the
 * browser cannot query the table (it is service-role only, deliberately), and
 * fetching the list before a customer can sign in would put a network round
 * trip in front of the login form. The ids are the stable part and they change
 * approximately never.
 */

/**
 * Which look a site wears. Same app, same data, same trading engine — the skin
 * only decides the palette, the corner radius and a few layout pieces (see the
 * `data-skin` blocks in `globals.css`). Add a new skin here, then style it in
 * CSS; nothing in the trading logic knows skins exist.
 */
export type Skin = "classic" | "promax";

export interface Site {
  id: string;
  origin: string;
  name: string;
  primary: boolean;
  /** Defaults to "classic" when omitted. */
  skin?: Skin;
  /**
   * Which `/admin` console covers this site. Two consoles for now: group "a"
   * (Venti + Candix) and group "b" (Bars + Zbar). `/superadmin` sees both.
   */
  adminGroup: AdminGroup;
}

export type AdminGroup = "a" | "b";

export const SITES: readonly Site[] = [
  {
    id: "venti",
    origin: "https://ventitradingfx.com",
    name: "Venti",
    primary: true,
    skin: "promax",
    adminGroup: "a",
  },
  {
    id: "candix",
    origin: "https://candixfx.com",
    name: "Candix FX",
    primary: false,
    skin: "promax",
    adminGroup: "a",
  },
  {
    id: "barsfx",
    origin: "https://barsfx.com",
    name: "Bars FX",
    primary: false,
    skin: "promax",
    adminGroup: "b",
  },
  {
    id: "zbarfx",
    origin: "https://zbarfx.com",
    name: "Zbar FX",
    primary: false,
    skin: "promax",
    adminGroup: "b",
  },
];

// The non-null assertion is load-bearing rather than lazy: `SITES` is a literal
// in this file with a primary entry, so the lookup cannot miss. Widening the
// type to `Site | undefined` would push a null check into every caller for a
// case that cannot occur.
export const PRIMARY_SITE: Site = SITES.find((site) => site.primary) ?? SITES[0]!;

function canonical(value: string): string {
  try {
    const url = new URL(value);
    return `${url.protocol}//${url.host}`.toLowerCase();
  } catch {
    return "";
  }
}

/**
 * The site this browser is on.
 *
 * Falls back to the primary site during server rendering and on any origin not
 * in the list — a preview deploy, `localhost`, a domain added to Vercel before
 * this file was updated. That is the same rule the service applies to an
 * unrecognised `Origin` header, and the two must agree: a customer whose
 * browser decided one thing while the backend decided another would be signing
 * in as an account that does not exist.
 *
 * Development therefore behaves as the primary site, which is what makes an
 * existing account testable on `localhost` at all.
 */
export function currentSite(): Site {
  if (typeof window === "undefined") return PRIMARY_SITE;

  const here = canonical(window.location.origin);
  return SITES.find((site) => canonical(site.origin) === here) ?? PRIMARY_SITE;
}

/** Shorthand — the id is what everything downstream actually wants. */
export function currentSiteId(): string {
  return currentSite().id;
}

/** `candixfx.com` from `https://candixfx.com`. */
export function siteHost(site: Site): string {
  return site.origin.replace(/^https?:\/\//, "").replace(/\/$/, "");
}

export function siteById(id: string | null | undefined): Site | null {
  return SITES.find((site) => site.id === id) ?? null;
}

/**
 * The site ids a `/admin` console on this browser's domain may show: the sites
 * sharing the current site's admin group. Frontend scoping only — the backend
 * still returns every domain, so this narrows what the console asks for and
 * renders, it is not an access control.
 */
export function adminScopeIds(): string[] {
  const group = currentSite().adminGroup;
  return SITES.filter((site) => site.adminGroup === group).map((site) => site.id);
}

/** Whether this browser is on the host that serves `/superadmin`. */
export function isSuperadminHost(): boolean {
  if (typeof window === "undefined") return false;
  const host = window.location.hostname.replace(/^www\./i, "");
  return host === "localhost" || host === "candixfx.com";
}

/** The product's name for display, falling back to the raw id. */
export function siteName(id: string | null | undefined): string {
  return siteById(id)?.name ?? id ?? "—";
}

// ---------------------------------------------------------------------------
// What the customer is told this place is called
// ---------------------------------------------------------------------------

/**
 * The address the visitor typed, as the product's name.
 *
 * One build answers on every domain, so there is no name that is correct for
 * all of them and no build-time constant that could be. The domain itself is
 * the one label that is always true: a visitor on candixfx.com sees
 * `candixfx.com`, and nobody is ever shown another product's name.
 *
 * **Returns null on the server and on the first client render**, and that is
 * deliberate rather than a limitation. The alternatives are worse: a build-time
 * name is wrong on every domain but one; rendering a guess and correcting it
 * after hydration flashes the wrong product's name at the customer, which is
 * the exact thing this exists to prevent; and reading the `Host` header in the
 * layout would make every page dynamic, costing the static rendering that `/`
 * and `/help` are indexed as.
 *
 * Callers render the mark, the layout, and the space — everything except the
 * word — until it arrives one frame later. Nothing moves; a label fades in.
 */
export function currentDomainLabel(): string | null {
  if (typeof window === "undefined") return null;

  const host = window.location.hostname.replace(/^www\./i, "");
  // `localhost` and preview hosts are shown as they are. A developer seeing the
  // literal host they are on is more useful than a fabricated product name.
  return host || null;
}

/** Header names that are not simply the host's first label. */
const BRAND_LABEL: Record<string, string> = { venti: "ventitrading" };

/**
 * The short brand for the header: "ventitrading" on the primary domain, else
 * the host's first label without its TLD ("candixfx" from candixfx.com).
 */
export function currentBrandLabel(): string | null {
  if (typeof window === "undefined") return null;
  const here = canonical(window.location.origin);
  const known = SITES.find((site) => canonical(site.origin) === here);
  if (known && BRAND_LABEL[known.id]) return BRAND_LABEL[known.id]!;
  const host = window.location.hostname.replace(/^www\./i, "");
  return host.split(".")[0] || null;
}

// ---------------------------------------------------------------------------
// Skins
// ---------------------------------------------------------------------------

/** The skin for this browser's domain. "classic" on the server and on unknown hosts. */
export function currentSkin(): Skin {
  if (typeof window === "undefined") return "classic";
  // Local preview only: http://localhost:3000/?skin=promax
  if (window.location.hostname === "localhost") {
    return new URLSearchParams(window.location.search).get("skin") === "promax"
      ? "promax"
      : "classic";
  }
  const here = canonical(window.location.origin);
  return SITES.find((site) => canonical(site.origin) === here)?.skin ?? "classic";
}

/**
 * Runs in `<head>` before first paint and stamps `data-skin` on `<html>`, so the
 * promax domains never flash the classic palette. Generated from `SITES`, so the
 * list of hosts cannot drift from the list of sites.
 */
export const SKIN_BOOT_SCRIPT = `try{var h=location.hostname.replace(/^www\\./,"");var m=${JSON.stringify(
  Object.fromEntries(
    SITES.filter((site) => site.skin && site.skin !== "classic").map((site) => [
      new URL(site.origin).hostname,
      site.skin,
    ]),
  ),
)};if(h==="localhost"&&/[?&]skin=promax/.test(location.search))m[h]="promax";if(m[h])document.documentElement.dataset.skin=m[h]}catch(e){}`;
