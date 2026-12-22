"use client";

import { useEffect, useState } from "react";
import { isSuperadminHost } from "@/lib/sites";
import { AdminPanel } from "./AdminPanel";

/** Renders the super console on the candix host only; anywhere else, nothing. */
export function SuperadminGate({ projectRef }: { projectRef: string | null }) {
  const [host, setHost] = useState<"checking" | "ok" | "other">("checking");

  useEffect(() => {
    setHost(isSuperadminHost() ? "ok" : "other");
  }, []);

  if (host === "checking") return <div className="adm-root min-h-dvh" />;
  if (host === "other") {
    return (
      <div className="flex min-h-dvh items-center justify-center text-[14px] text-ink-muted">
        404 — This page could not be found.
      </div>
    );
  }
  return <AdminPanel projectRef={projectRef} variant="super" />;
}
