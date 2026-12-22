"use client";

import { useCallback, useEffect, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Loader2, X } from "lucide-react";
import { adminFetch } from "@/lib/admin/client";
import type { AdminDeposit, AdminUser } from "@/lib/admin/types";
import { formatPhone } from "@/lib/auth";
import { formatMoney, wholeToMinor } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Badge, Button, avatarTint, useNotify } from "./ui";

/**
 * The panel that opens when an admin presses a user.
 *
 * Everything an admin does to one account lives here: the controls passed in as
 * `children` (tier, handset, password reset — owned by the Users table), the
 * account's recent deposits, and the credit-by-receipt form for money a
 * customer paid directly that never reached the account.
 */
export function UserPanel({
  user,
  onClose,
  onChanged,
  children,
}: {
  user: AdminUser | null;
  onClose: () => void;
  /** Called after a credit, so balances elsewhere refresh. */
  onChanged: () => void;
  children: React.ReactNode;
}) {
  const avatar = user ? avatarTint(user.id, user.username || user.phone || "?") : null;

  return (
    <Dialog.Root open={Boolean(user)} onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-[#101426]/35 backdrop-blur-[1px]" />
        <Dialog.Content
          aria-describedby={undefined}
          className={cn(
            "adm-root fixed inset-y-0 right-0 z-50 flex w-[440px] max-w-full flex-col",
            "border-l border-adm-line-strong bg-adm-canvas shadow-[0_0_48px_-12px_rgba(16,20,38,.35)]",
            "focus:outline-none",
          )}
        >
          {user && avatar ? (
            <>
              <div className="flex shrink-0 items-center gap-3 border-b border-adm-line bg-adm-surface px-5 py-4">
                <span
                  aria-hidden
                  className="grid h-10 w-10 shrink-0 place-items-center rounded-none text-[13px] font-semibold"
                  style={{ background: avatar.background, color: avatar.color }}
                >
                  {avatar.initials}
                </span>
                <div className="min-w-0 flex-1">
                  <Dialog.Title className="flex items-center gap-2 truncate text-[15px] font-semibold text-adm-ink">
                    {user.username || "—"}
                    {user.liveTier === "VIP" ? <Badge tone="accent">VIP</Badge> : null}
                  </Dialog.Title>
                  <div className="tnum truncate font-mono text-[12px] text-adm-ink-3">
                    {user.phone ? formatPhone(user.phone) : "No number yet"}
                  </div>
                </div>
                <Dialog.Close
                  aria-label="Close"
                  className="rounded-none p-1.5 text-adm-ink-3 hover:bg-adm-subtle hover:text-adm-ink"
                >
                  <X size={16} />
                </Dialog.Close>
              </div>

              <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5">
                <div className="grid grid-cols-2 gap-3">
                  <Stat label="Live balance" value={formatMoney(user.liveBalanceMinor, { currency: "KSh" })} />
                  <Stat label="Demo balance" value={formatMoney(user.demoBalanceMinor, { currency: "KSh" })} muted />
                </div>

                <Section title="Account">{children}</Section>

                <CreditDeposit user={user} onChanged={onChanged} />
                <RecentDeposits userId={user.id} />
              </div>
            </>
          ) : null}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function Stat({ label, value, muted }: { label: string; value: string; muted?: boolean }) {
  return (
    <div className="adm-card px-3.5 py-3">
      <div className="adm-eyebrow">{label}</div>
      <div className={cn("tnum mt-1 text-[16px] font-semibold", muted ? "text-adm-ink-3" : "text-adm-ink")}>
        {value}
      </div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h3 className="adm-eyebrow mb-2">{title}</h3>
      <div className="adm-card space-y-3 p-4">{children}</div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Credit a deposit from an M-Pesa receipt
// ---------------------------------------------------------------------------

function CreditDeposit({ user, onChanged }: { user: AdminUser; onChanged: () => void }) {
  const notify = useNotify();
  const [reference, setReference] = useState("");
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const code = reference.trim().toUpperCase();
  const minor = wholeToMinor(amount);
  const ready = /^[A-Z0-9]{8,14}$/.test(code) && minor >= 10_000n;
  const name = user.username || "this account";

  async function credit() {
    setBusy(true);
    setError(null);
    const response = await adminFetch(`/api/admin/users/${user.id}/deposit-credit`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ reference: code, amountMinor: minor.toString() }),
    }).catch(() => null);
    const body = response
      ? ((await response.json().catch(() => ({}))) as { error?: string; bonusMinor?: string })
      : { error: "Could not reach the server" };
    setBusy(false);
    setConfirming(false);

    if (!response?.ok) {
      setError(body.error ?? "Could not credit the deposit");
      return;
    }
    const bonus = BigInt(body.bonusMinor ?? "0");
    notify({
      tone: "success",
      title: `Credited ${formatMoney(minor, { currency: "KSh" })} to ${name}`,
      body: bonus > 0n ? `Includes a first-deposit bonus of ${formatMoney(bonus, { currency: "KSh" })}.` : `Receipt ${code}`,
    });
    setReference("");
    setAmount("");
    onChanged();
  }

  const field =
    "h-10 w-full rounded-none border border-adm-line-strong bg-adm-surface px-3 text-[14px] text-adm-ink outline-none transition-colors placeholder:text-adm-ink-4 focus:border-adm-accent focus:ring-2 focus:ring-adm-accent-tint";

  return (
    <Section title="Credit a deposit">
      <p className="text-[12.5px] leading-relaxed text-adm-ink-3">
        For money the customer paid by M-Pesa that never reached their account. Check the code and amount
        against the M-Pesa statement first. A code can only be credited once.
      </p>
      <div>
        <label htmlFor="credit-ref" className="mb-1.5 block text-[12.5px] font-medium text-adm-ink-2">
          M-Pesa receipt code
        </label>
        <input
          id="credit-ref"
          value={reference}
          onChange={(e) => {
            setReference(e.target.value);
            setConfirming(false);
          }}
          placeholder="QGH7XK2L9P"
          autoComplete="off"
          spellCheck={false}
          className={cn(field, "font-mono uppercase")}
        />
      </div>
      <div>
        <label htmlFor="credit-amount" className="mb-1.5 block text-[12.5px] font-medium text-adm-ink-2">
          Amount (KSh)
        </label>
        <input
          id="credit-amount"
          inputMode="numeric"
          value={amount}
          onChange={(e) => {
            setAmount(e.target.value.replace(/\D/g, ""));
            setConfirming(false);
          }}
          placeholder="500"
          autoComplete="off"
          className={field}
        />
      </div>

      {error ? (
        <p role="alert" className="text-[12.5px] text-adm-neg">
          {error}
        </p>
      ) : null}

      {confirming ? (
        <div className="flex items-center gap-2">
          <Button variant="primary" disabled={busy} onClick={() => void credit()}>
            {busy ? <Loader2 size={14} className="animate-spin" /> : null}
            Confirm: credit {formatMoney(minor, { currency: "KSh" })} to {name}
          </Button>
          <Button variant="ghost" disabled={busy} onClick={() => setConfirming(false)}>
            Cancel
          </Button>
        </div>
      ) : (
        <Button variant="primary" disabled={!ready} onClick={() => setConfirming(true)}>
          Credit account
        </Button>
      )}
    </Section>
  );
}

// ---------------------------------------------------------------------------
// This account's recent deposits
// ---------------------------------------------------------------------------

function RecentDeposits({ userId }: { userId: string }) {
  const [rows, setRows] = useState<AdminDeposit[] | null>(null);
  const [error, setError] = useState(false);

  const load = useCallback(async () => {
    const response = await adminFetch(`/api/admin/deposits?user=${userId}&demo=all`).catch(() => null);
    if (!response?.ok) {
      setError(true);
      setRows([]);
      return;
    }
    const body = (await response.json().catch(() => ({}))) as { deposits?: AdminDeposit[] };
    setError(false);
    setRows((body.deposits ?? []).slice(0, 8));
  }, [userId]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <Section title="Recent deposits">
      {rows === null ? (
        <p className="text-[12.5px] text-adm-ink-3">Loading…</p>
      ) : error ? (
        <p className="text-[12.5px] text-adm-neg">Could not load deposits.</p>
      ) : rows.length === 0 ? (
        <p className="text-[12.5px] text-adm-ink-3">No deposits yet.</p>
      ) : (
        <ul className="-my-1 divide-y divide-adm-line">
          {rows.map((d) => (
            <li key={d.id} className="flex items-center gap-3 py-2 text-[12.5px]">
              <div className="min-w-0 flex-1">
                <div className="tnum font-medium text-adm-ink">
                  {formatMoney(d.amountMinor, { currency: "KSh" })}
                </div>
                <div className="truncate font-mono text-[11px] text-adm-ink-3">
                  {d.reference ?? d.failureReason ?? "—"} ·{" "}
                  {new Date(d.createdAt).toLocaleString([], {
                    day: "2-digit",
                    month: "short",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </div>
              </div>
              <Badge tone={d.status === "COMPLETED" ? "positive" : "neutral"}>
                {d.status === "PENDING" ? "Pending" : d.status === "FAILED" ? "Failed" : "Completed"}
              </Badge>
            </li>
          ))}
        </ul>
      )}
    </Section>
  );
}
