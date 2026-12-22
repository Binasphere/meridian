import type { Metadata } from "next";
import { SuperadminGate } from "@/components/admin/SuperadminGate";
import { supabaseProjectRef } from "@/lib/supabase/config";
import { NO_INDEX } from "@/lib/site";

export const metadata: Metadata = { title: "Super admin", robots: NO_INDEX };

/**
 * /superadmin — every domain in one console, in its own look.
 *
 * Served on candixfx.com only (and localhost for development); other hosts see
 * a 404-style notice. Not separated into its own deployment yet.
 */
export default function Page() {
  return <SuperadminGate projectRef={supabaseProjectRef()} />;
}
