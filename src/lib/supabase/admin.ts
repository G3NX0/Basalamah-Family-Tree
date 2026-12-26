import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { REALTIME_CHANNEL } from "@/lib/constants/design-tokens";
import type { BroadcastPayload } from "@/types/family";

let adminClient: SupabaseClient | null = null;

const getAdminKey = (): string | undefined =>
  process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;

export function isSupabaseAdminConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && getAdminKey());
}

export function getSupabaseAdminClient(): SupabaseClient | null {
  const adminKey = getAdminKey();
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !adminKey) return null;
  if (!adminClient) {
    adminClient = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL,
      adminKey,
      {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
        },
      }
    );
  }
  return adminClient;
}

/**
 * Push delta event via Supabase Realtime REST Broadcast API.
 * Fails softly if Supabase is not configured or temporarily unreachable.
 */
export async function broadcastGraphDeltaServer(
  payload: BroadcastPayload
): Promise<void> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = getAdminKey();
  if (!url || !serviceKey) return;

  try {
    const endpoint = `${url.replace(/\/$/, "")}/realtime/v1/api/broadcast`;
    await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
      },
      body: JSON.stringify({
        messages: [
          {
            topic: REALTIME_CHANNEL,
            event: "graph_delta",
            payload,
          },
        ],
      }),
    });
  } catch {
    // Non-fatal: clients also receive sender-side optimistic broadcast or refetch on reconnect.
  }
}
