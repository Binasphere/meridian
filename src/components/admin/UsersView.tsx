"use client";

import { useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ChevronRight,
  Loader2,
  Search,
  SlidersHorizontal,
  Smartphone,
  UserX,
} from "lucide-react";
import { formatMoney, wholeToMinor } from "@/lib/format";
import { formatPhone, normalisePhone } from "@/lib/auth";
import type { AdminUser } from "@/lib/admin/types";
import type { LiveTier } from "@/lib/trading";
import { cn } from "@/lib/utils";
import { Badge, Button, Skeleton, useNotify } from "./ui";
import type { UsersState } from "./useUsers";
import { ResetPasswordControl } from "./ResetPasswordControl";
import { UserPanel } from "./UserPanel";

/**
 * The user table — the console's working surface.
 *
 * One row per account, one privileged control per row. Everything else on the
 * row exists to let an admin be sure they are about to change the *right*
 * account: the name, the full number, and the balance at stake are all visible
 * at the moment of the click, so the decision is never made from a name alone.
 */

type SortKey = "created" | "name" | "live";
type TierFilter = "all" | LiveTier;

/** How many accounts the list shows before you ask for the rest. */
const RECENT_LIMIT = 10;

export function UsersView({ state }: { state: UsersState }) {
  const { users, loading, error, pending, setTier, setWallet, reload } = state;
  const notify = useNotify();

  const [query, setQuery] = useState("");
  /** The account whose side panel is open. */
  const [openId, setOpenId] = useState<string | null>(null);
  const openUser = users?.find((u) => u.id === openId) ?? null;
  const [showAll, setShowAll] = useState(false);
  /**
   * VIP first, because that is the working set.
   *
   * VIP is the tier an admin *does* something to — it is what gates the demo
   * handset and the payout terms, and it is a few dozen accounts against a
   * population in the thousands. Opening on everybody meant the rows that need
   * attention were buried among rows that never do. "All" is one click away and
   * lifts the recent-ten cap with it.
   */
  const [tierFilter, setTierFilter] = useState<TierFilter>("VIP");
  const [sort, setSort] = useState<{ key: SortKey; desc: boolean }>({
    key: "created",
    desc: true,
  });

  const rows = useMemo(() => {
    if (!users) return null;

    const needle = query.trim().toLowerCase();
    // A number typed as "0712…" should match a stored "254712…", so the query
    // is normalised the same way sign-up normalises it before comparing.
    const asPhone = needle ? normalisePhone(needle) : null;

    const filtered = users.filter((user) => {
      if (tierFilter !== "all" && user.liveTier !== tierFilter) return false;
      if (!needle) return true;
      return (
        user.username.toLowerCase().includes(needle) ||
        (user.phone ?? "").includes(needle) ||
        (asPhone !== null && user.phone === asPhone)
      );
    });

    const direction = sort.desc ? -1 : 1;
    return [...filtered].sort((a, b) => {
      switch (sort.key) {
        case "name":
          return direction * a.username.localeCompare(b.username);
        case "live": {
          const left = BigInt(a.liveBalanceMinor);
          const right = BigInt(b.liveBalanceMinor);
          return left === right ? 0 : direction * (left < right ? -1 : 1);
        }
        default:
          return (
            direction *
            (new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
          );
      }
    });
  }, [users, query, tierFilter, sort]);

  /**
   * Ten by default; everything on request.
   *
   * Opening on the whole population made the page a wall — the accounts anybody
   * actually needs on landing are the ones that just signed up, and those are
   * the top ten of the default sort. The cap is lifted automatically the moment
   * a search or a tier filter is on: having narrowed the list yourself, being
   * shown only the first ten *of the matches* would hide the very row you were
   * looking for and give no hint that it existed.
   */
  const narrowed = query.trim().length > 0 || tierFilter !== "all";
  const capped = !showAll && !narrowed;
  const visible = rows === null ? null : capped ? rows.slice(0, RECENT_LIMIT) : rows;
  const hidden = rows === null ? 0 : rows.length - (visible?.length ?? 0);

  async function changeTier(user: AdminUser, tier: LiveTier) {
    const result = await setTier(user, tier);
    const name = user.username || (user.phone ? formatPhone(user.phone) : "this account");

    if (result.ok) {
      notify({
        tone: "success",
        title: `${name} moved to ${tier === "VIP" ? "VIP" : "Standard"}`,
        body:
          tier === "VIP"
            ? "New live contracts book at VIP payout terms."
            : "New live contracts book at standard payout terms.",
      });
    } else {
      notify({ tone: "error", title: "Could not change tier", body: result.reason });
    }
  }

  function toggleSort(key: SortKey) {
    setSort((current) =>
      current.key === key
        ? { key, desc: !current.desc }
        : { key, desc: key !== "name" },
    );
  }

  return (
    <div>
      {/* --- Filter bar: every control in one row above the data ----------- */}
      <div className="flex flex-wrap items-center gap-3 border-b border-adm-line px-1 py-3 sm:px-2">
        <div className="relative min-w-0 flex-1 sm:max-w-[320px]">
          <Search
            size={15}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-adm-ink-4"
          />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search name or number"
            aria-label="Search users"
            className={cn(
              "h-9 w-full rounded-none border border-adm-line-strong bg-adm-surface pl-9 pr-3",
              "text-[13px] text-adm-ink outline-none transition-colors",
              "placeholder:text-adm-ink-3",
              "focus:border-adm-accent focus:ring-2 focus:ring-adm-accent-tint",
            )}
          />
        </div>

        <TierFilterControl value={tierFilter} onChange={setTierFilter} />

        <span className="ml-auto flex items-center gap-1.5 text-[12.5px] text-adm-ink-3">
          {loading ? (
            <Loader2 size={13} className="animate-spin" />
          ) : (
            <SlidersHorizontal size={13} className="text-adm-ink-4" />
          )}
          {rows === null
            ? "Loading"
            : hidden > 0
              ? // Both numbers, because "10 shown" over a population of
                // hundreds is the kind of half-truth that has somebody
                // reporting the wrong figure in a meeting.
                `${visible?.length ?? 0} of ${rows.length} shown`
              : `${rows.length} shown`}
        </span>
      </div>

      {/* --- Column headings ----------------------------------------------
          Hidden below `lg`, where each record renders as a stacked card and
          labelled columns would be describing a layout that isn't there. */}
      <div className="hidden items-center gap-4 border-b border-adm-line bg-adm-raise px-5 py-2.5 lg:flex">
        <SortHeader
          className="flex-1"
          label="User"
          active={sort.key === "name"}
          desc={sort.desc}
          onClick={() => toggleSort("name")}
        />
        <SortHeader
          className="w-[130px] justify-end"
          label="Live balance"
          active={sort.key === "live"}
          desc={sort.desc}
          onClick={() => toggleSort("live")}
        />
        <span className="adm-eyebrow w-[130px] text-right">Demo balance</span>
        <SortHeader
          className="w-[100px]"
          label="Joined"
          active={sort.key === "created"}
          desc={sort.desc}
          onClick={() => toggleSort("created")}
        />
        <span className="adm-eyebrow w-[164px] text-right">Live tier</span>
      </div>

      {error ? (
        <EmptyState
          title="Could not load users"
          hint={error}
          tone="error"
        />
      ) : rows === null ? (
        <RowSkeletons />
      ) : rows.length === 0 ? (
        <EmptyState
          title={
            users && users.length === 0
              ? "No accounts yet"
              : tierFilter === "VIP" && !query.trim()
                ? "No VIP accounts"
                : "No matching users"
          }
          hint={
            users && users.length === 0
              ? "Accounts appear here as soon as people sign up."
              : tierFilter === "VIP" && !query.trim()
                ? // Named explicitly, because the list opens filtered and an
                  // empty page with no explanation reads as "no customers".
                  `Nobody is on VIP terms. Choose All to see the other ${
                    users?.length.toLocaleString() ?? ""
                  } accounts.`
                : "Try a different name or number, or clear the tier filter."
          }
        />
      ) : (
        <>
          <ul className="divide-y divide-adm-line">
            {(visible ?? []).map((user) => (
              <UserRow
                key={user.id}
                user={user}
                busy={Boolean(pending[user.id])}
                onSetTier={(tier) => void changeTier(user, tier)}
                onSetWallet={(input) => setWallet(user, input)}
                onOpen={() => setOpenId(user.id)}
              />
            ))}
          </ul>

          {/* The count is on the button, not beside it: "Show all 1,284" tells
              you both that there is more and how much more, which is the
              difference between a control you can weigh and one you have to
              press to find out. */}
          {hidden > 0 ? (
            <div className="border-t border-adm-line px-5 py-3.5">
              <Button onClick={() => setShowAll(true)}>
                Show all {rows.length.toLocaleString()} accounts
              </Button>
              <span className="ml-3 text-[12.5px] text-adm-ink-3">
                {hidden.toLocaleString()} older {hidden === 1 ? "account" : "accounts"}{" "}
                hidden
              </span>
            </div>
          ) : showAll && rows.length > RECENT_LIMIT ? (
            <div className="border-t border-adm-line px-5 py-3.5">
              <Button onClick={() => setShowAll(false)}>Show recent only</Button>
            </div>
          ) : null}
        </>
      )}

      <UserPanel user={openUser} onClose={() => setOpenId(null)} onChanged={() => void reload()}>
        {openUser ? (
          <>
            <div className="flex items-center justify-between gap-3">
              <span className="text-[12.5px] font-medium text-adm-ink-2">Live tier</span>
              <TierToggle
                value={openUser.liveTier}
                disabled={Boolean(pending[openUser.id])}
                onChange={(tier) => void changeTier(openUser, tier)}
              />
            </div>
            {openUser.liveTier === "VIP" ? (
              <MpesaWalletControl
                user={openUser}
                busy={Boolean(pending[openUser.id])}
                onSubmit={(input) => setWallet(openUser, input)}
              />
            ) : null}
            <ResetPasswordControl userId={openUser.id} name={openUser.username || "this customer"} />
          </>
        ) : null}
      </UserPanel>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Row
// ---------------------------------------------------------------------------

function UserRow({
  user,
  busy,
  onSetTier,
  onSetWallet,
  onOpen,
}: {
  user: AdminUser;
  busy: boolean;
  onOpen: () => void;
  onSetTier: (tier: LiveTier) => void;
  onSetWallet: (input: {
    pin: string | null;
    balanceMinor?: string;
  }) => Promise<{ ok: true } | { ok: false; reason: string }>;
}) {
  return (
    <li
      onClick={onOpen}
      className="group flex cursor-pointer flex-col gap-3 px-1 py-3.5 transition-colors hover:bg-adm-accent-tint/70 sm:px-2 lg:flex-row lg:items-center lg:gap-4">
      <button
        type="button"
        onClick={onOpen}
        title="Open account"
        className="flex min-w-0 flex-1 items-center gap-3 text-left"
      >
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="tnum truncate font-mono text-[14px] font-medium text-adm-ink">
              {user.phone ? formatPhone(user.phone) : "No number yet"}
            </span>
            {user.liveTier === "VIP" ? <Badge tone="accent">VIP</Badge> : null}
          </div>
          <div className="truncate text-[12px] text-adm-ink-3">
            {user.username || "—"}
            {user.depositPhone ? (
              <span className="text-adm-ink-4"> · deposits {formatPhone(user.depositPhone)}</span>
            ) : null}
          </div>
        </div>
      </button>

      <Cell label="Live balance" className="lg:w-[130px]">
        {formatMoney(user.liveBalanceMinor, { currency: "KSh" })}
      </Cell>
      <Cell label="Demo balance" className="lg:w-[130px]" muted>
        {formatMoney(user.demoBalanceMinor, { currency: "KSh" })}
      </Cell>
      <Cell label="Joined" className="lg:w-[100px] lg:text-left" muted>
        {new Date(user.createdAt).toLocaleDateString([], {
          day: "2-digit",
          month: "short",
          year: "2-digit",
        })}
      </Cell>

      <div
        // The controls act on their own; pressing one must not also open the panel.
        onClick={(event) => event.stopPropagation()}
        className="flex cursor-default flex-col gap-2 lg:w-[164px] lg:items-end"
      >
        <div className="flex items-center justify-between gap-2 lg:justify-end">
          <span className="adm-eyebrow lg:hidden">Live tier</span>
          <div className="flex items-center gap-2">
            {busy ? (
              <Loader2 size={13} className="animate-spin text-adm-ink-4" />
            ) : null}
            <TierToggle value={user.liveTier} disabled={busy} onChange={onSetTier} />
          </div>
        </div>

        {/* The demo handset is a VIP-only arrangement, so the control appears
            only where it can do anything. Demoting someone leaves their wallet
            in place — the rail refuses them on tier, and the PIN is still there
            if they are promoted back mid-rehearsal. */}
        {user.liveTier === "VIP" ? (
          <MpesaWalletControl user={user} busy={busy} onSubmit={onSetWallet} />
        ) : null}
        <ResetPasswordControl userId={user.id} name={user.username || "this customer"} />
      </div>

      <span
        aria-hidden
        className="hidden items-center gap-0.5 text-[12px] font-medium text-adm-ink-4 transition-colors group-hover:text-adm-accent lg:flex"
      >
        Open
        <ChevronRight size={15} />
      </span>
    </li>
  );
}

/**
 * The M-Pesa clone handset for one VIP.
 *
 * Two fields and nothing else: the PIN the customer types into the phone, and
 * the balance that phone opens with. Both are read back from the server after
 * every write, because a PIN can be refused for already being in use and an
 * admin reading a stale PIN out to a customer is a demo that stalls on stage.
 *
 * The PIN is shown in the clear on purpose. An admin has to be able to tell
 * someone what to type, and this PIN is admin-assigned and guards a prop
 * balance — it is never the customer's real M-Pesa PIN.
 */
function MpesaWalletControl({
  user,
  busy,
  onSubmit,
}: {
  user: AdminUser;
  busy: boolean;
  onSubmit: (input: {
    pin: string | null;
    balanceMinor?: string;
  }) => Promise<{ ok: true } | { ok: false; reason: string }>;
}) {
  const notify = useNotify();
  const [open, setOpen] = useState(false);
  const [pin, setPin] = useState(user.mpesaPin ?? "");
  // Whole shillings, the way an admin reading a balance out to a customer says
  // it. The field used to be typed in cents, which meant the number an admin
  // entered and the number the handset showed differed by a factor of a hundred
  // in a place where nothing on screen said so.
  const [amount, setAmount] = useState(
    user.mpesaBalanceMinor
      ? formatMoney(user.mpesaBalanceMinor, { whole: true })
      : "",
  );
  const [saving, setSaving] = useState(false);

  const linked = user.mpesaPin !== null;
  const name = user.username || (user.phone ? formatPhone(user.phone) : "this account");

  async function save() {
    if (!/^\d{4}$/.test(pin)) {
      notify({
        tone: "error",
        title: "PIN must be four digits",
        body: "The customer types these four digits into the M-PESA app.",
      });
      return;
    }

    setSaving(true);
    const typed = amount.replace(/\D/g, "");
    const result = await onSubmit({
      pin,
      // Blank means "leave the balance as it is" rather than "set it to zero" —
      // an admin changing only a PIN must not silently empty the handset.
      ...(typed === "" ? {} : { balanceMinor: wholeToMinor(typed).toString() }),
    });
    setSaving(false);

    if (result.ok) {
      setOpen(false);
      notify({
        tone: "success",
        title: `Handset ready for ${name}`,
        body: `PIN ${pin}. They type it into the M-PESA app once and it stays linked.`,
      });
    } else {
      notify({ tone: "error", title: "Could not save the handset", body: result.reason });
    }
  }

  async function unlink() {
    setSaving(true);
    const result = await onSubmit({ pin: null });
    setSaving(false);

    if (result.ok) {
      setOpen(false);
      setPin("");
      setAmount("");
      notify({
        tone: "success",
        title: `Handset unlinked from ${name}`,
        body: "The phone will ask for a PIN again.",
      });
    } else {
      notify({ tone: "error", title: "Could not unlink", body: result.reason });
    }
  }

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        disabled={busy}
        className={cn(
          "flex items-center gap-1.5 rounded-none border border-adm-line-strong px-2 py-1",
          "text-[11.5px] text-adm-ink-2 transition-colors",
          "hover:border-adm-accent hover:text-adm-ink disabled:opacity-40",
        )}
      >
        <Smartphone size={12} className="text-adm-ink-4" />
        {linked ? (
          <>
            M-PESA PIN <span className="tnum font-mono">{user.mpesaPin}</span>
            <span className="tnum font-mono text-adm-ink-3">
              · {formatMoney(user.mpesaBalanceMinor ?? "0", { currency: "KSh" })}
            </span>
          </>
        ) : (
          "Set up M-PESA handset"
        )}
      </button>
    );
  }

  return (
    <div className="w-full rounded-none border border-adm-line-strong bg-adm-surface p-2.5 lg:w-[260px]">
      <div className="adm-eyebrow mb-2">M-PESA demo handset</div>

      <div className="flex gap-2">
        <label className="min-w-0 flex-1">
          <span className="sr-only">PIN</span>
          <input
            value={pin}
            onChange={(event) => setPin(event.target.value.replace(/\D/g, "").slice(0, 4))}
            inputMode="numeric"
            placeholder="PIN"
            autoFocus
            className={cn(
              "tnum h-8 w-full rounded-none border border-adm-line-strong bg-adm-raise px-2",
              "font-mono text-[13px] text-adm-ink outline-none",
              "placeholder:font-sans placeholder:text-adm-ink-4",
              "focus:border-adm-accent focus:ring-2 focus:ring-adm-accent-tint",
            )}
          />
        </label>

        <label className="min-w-0 flex-[1.4]">
          <span className="sr-only">Opening balance</span>
          <input
            value={amount}
            onChange={(event) => {
              const digits = event.target.value.replace(/\D/g, "");
              setAmount(
                digits ? formatMoney(wholeToMinor(digits), { whole: true }) : "",
              );
            }}
            inputMode="numeric"
            placeholder="Balance (KSh)"
            className={cn(
              "tnum h-8 w-full rounded-none border border-adm-line-strong bg-adm-raise px-2",
              "font-mono text-[13px] text-adm-ink outline-none",
              "placeholder:font-sans placeholder:text-adm-ink-4",
              "focus:border-adm-accent focus:ring-2 focus:ring-adm-accent-tint",
            )}
          />
        </label>
      </div>

      <p className="mt-1.5 text-[10.5px] leading-relaxed text-adm-ink-3">
        {amount
          ? `Opens at ${formatMoney(wholeToMinor(amount), { currency: "KSh" })}.`
          : "Leave the balance blank to keep the current one."}
      </p>

      <div className="mt-2 flex items-center gap-1.5">
        <button
          onClick={() => void save()}
          disabled={saving}
          className={cn(
            "h-7 flex-1 rounded-none bg-adm-accent px-2 text-[12px] font-medium text-white",
            "transition-opacity hover:opacity-90 disabled:opacity-40",
          )}
        >
          {saving ? "Saving…" : "Save"}
        </button>
        <button
          onClick={() => setOpen(false)}
          disabled={saving}
          className="h-7 rounded-none border border-adm-line-strong px-2 text-[12px] text-adm-ink-2 hover:text-adm-ink disabled:opacity-40"
        >
          Cancel
        </button>
        {linked ? (
          <button
            onClick={() => void unlink()}
            disabled={saving}
            className="h-7 rounded-none border border-adm-line-strong px-2 text-[12px] text-adm-neg hover:border-adm-neg disabled:opacity-40"
          >
            Unlink
          </button>
        ) : null}
      </div>
    </div>
  );
}

/** A value that carries its own label until the table's headings exist. */
function Cell({
  label,
  children,
  className,
  muted = false,
}: {
  label: string;
  children: React.ReactNode;
  className?: string;
  muted?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex items-baseline justify-between gap-3 lg:block lg:text-right",
        className,
      )}
    >
      <span className="adm-eyebrow lg:hidden">{label}</span>
      <span
        className={cn(
          "tnum font-mono text-[12.5px]",
          muted ? "text-adm-ink-3" : "text-adm-ink",
        )}
      >
        {children}
      </span>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Controls
// ---------------------------------------------------------------------------

/**
 * The one privileged control.
 *
 * A two-state switch rather than a "Promote" button, because the action is
 * symmetric: putting someone back on Standard has to be exactly as easy as
 * moving them to VIP. A one-way button quietly makes mistakes expensive.
 */
function TierToggle({
  value,
  disabled,
  onChange,
}: {
  value: LiveTier;
  disabled: boolean;
  onChange: (tier: LiveTier) => void;
}) {
  const options: ReadonlyArray<{ value: LiveTier; label: string }> = [
    { value: "STANDARD", label: "Standard" },
    { value: "VIP", label: "VIP" },
  ];

  return (
    <div
      role="group"
      aria-label="Live tier"
      className="inline-flex items-center gap-0.5 rounded-none border border-adm-line-strong bg-adm-subtle p-0.5"
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            disabled={disabled}
            onClick={() => onChange(option.value)}
            className={cn(
              "rounded-none px-2.5 py-1 text-[12px] font-medium transition-colors duration-150",
              "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-adm-accent",
              "disabled:pointer-events-none disabled:opacity-50",
              active
                ? "bg-adm-surface text-adm-ink"
                : "text-adm-ink-3 hover:text-adm-ink",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

function TierFilterControl({
  value,
  onChange,
}: {
  value: TierFilter;
  onChange: (value: TierFilter) => void;
}) {
  const options: ReadonlyArray<{ value: TierFilter; label: string }> = [
    { value: "all", label: "All" },
    { value: "STANDARD", label: "Standard" },
    { value: "VIP", label: "VIP" },
  ];

  return (
    <div
      role="group"
      aria-label="Filter by tier"
      className="inline-flex items-center gap-0.5 rounded-none border border-adm-line-strong bg-adm-subtle p-0.5"
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.value)}
            className={cn(
              "rounded-none px-2.5 py-1 text-[12px] font-medium transition-colors duration-150",
              active
                ? "bg-adm-surface text-adm-ink"
                : "text-adm-ink-3 hover:text-adm-ink",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

function SortHeader({
  label,
  active,
  desc,
  onClick,
  className,
}: {
  label: string;
  active: boolean;
  desc: boolean;
  onClick: () => void;
  className?: string;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "adm-eyebrow flex items-center gap-1 transition-colors hover:text-adm-ink-2",
        active && "text-adm-ink-2",
        className,
      )}
    >
      {label}
      {active ? (
        desc ? (
          <ArrowDown size={11} />
        ) : (
          <ArrowUp size={11} />
        )
      ) : null}
    </button>
  );
}

// ---------------------------------------------------------------------------
// States
// ---------------------------------------------------------------------------

function EmptyState({
  title,
  hint,
  tone = "neutral",
}: {
  title: string;
  hint: string;
  tone?: "neutral" | "error";
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-6 py-16 text-center">
      <span
        className={cn(
          "grid h-10 w-10 place-items-center rounded-none",
          tone === "error" ? "bg-[#fdeceb] text-adm-neg" : "bg-adm-subtle text-adm-ink-4",
        )}
      >
        <UserX size={18} />
      </span>
      <p className="mt-1 text-[13.5px] font-medium text-adm-ink">{title}</p>
      <p className="max-w-[380px] text-[12.5px] leading-relaxed text-adm-ink-3">{hint}</p>
    </div>
  );
}

function RowSkeletons() {
  return (
    <ul className="divide-y divide-adm-line">
      {[0, 1, 2, 3, 4].map((index) => (
        <li key={index} className="flex items-center gap-4 px-5 py-3.5">
          <Skeleton className="h-9 w-9 rounded-none" />
          <div className="flex-1 space-y-1.5">
            <Skeleton className="h-3 w-32" />
            <Skeleton className="h-2.5 w-40" />
          </div>
          <Skeleton className="hidden h-3 w-24 lg:block" />
          <Skeleton className="hidden h-3 w-24 lg:block" />
          <Skeleton className="h-7 w-[148px] rounded-none" />
        </li>
      ))}
    </ul>
  );
}
