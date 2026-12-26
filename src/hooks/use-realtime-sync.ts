"use client";

import { useCallback, useEffect, useRef } from "react";
import {
  LOCAL_BROADCAST_CHANNEL,
  REALTIME_CHANNEL,
  STORAGE_KEYS,
} from "@/lib/constants/design-tokens";
import {
  getSupabaseBrowserClient,
  isSupabasePublicConfigured,
} from "@/lib/supabase/client";
import { useFamilyStore } from "@/store/use-family-store";
import type { BroadcastPayload } from "@/types/family";

function getSessionId(): string {
  if (typeof window === "undefined") return "ssr";
  try {
    let sid = window.sessionStorage.getItem(STORAGE_KEYS.SESSION_ID);
    if (!sid) {
      sid = `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
      window.sessionStorage.setItem(STORAGE_KEYS.SESSION_ID, sid);
    }
    return sid;
  } catch {
    return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
  }
}

export function useRealtimeSync() {
  const applyDelta = useFamilyStore((s) => s.applyDelta);
  const replaceGraph = useFamilyStore((s) => s.replaceGraph);
  const setOnlineCount = useFamilyStore((s) => s.setOnlineCount);
  const setSyncStatus = useFamilyStore((s) => s.setSyncStatus);
  const storageMode = useFamilyStore((s) => s.storageMode);
  const localChannelRef = useRef<BroadcastChannel | null>(null);
  const lastRefetchAtRef = useRef<number>(0);

  const silentRefetch = useCallback(async () => {
    lastRefetchAtRef.current = Date.now();
    try {
      const res = await fetch("/api/graph", { cache: "no-store" });
      if (!res.ok) return;
      const json = (await res.json()) as {
        graph?: {
          persons: Parameters<typeof replaceGraph>[0]["persons"];
          unions: Parameters<typeof replaceGraph>[0]["unions"];
          parentChild: Parameters<typeof replaceGraph>[0]["parentChild"];
        };
      };
      if (json.graph) replaceGraph(json.graph);
    } catch {
      // Non-fatal
    }
  }, [replaceGraph]);

  const throttledRefetch = useCallback(() => {
    if (Date.now() - lastRefetchAtRef.current < 4000) return;
    void silentRefetch();
  }, [silentRefetch]);

  const emitLocalDelta = useCallback((delta: BroadcastPayload) => {
    try {
      localChannelRef.current?.postMessage(delta);
    } catch {
      // Ignore BroadcastChannel errors
    }
  }, []);

  useEffect(() => {
    const handleOnline = () => {
      setSyncStatus(isSupabasePublicConfigured() ? "connected" : "local");
      void silentRefetch();
    };
    const handleOffline = () => {
      setSyncStatus("reconnecting");
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        throttledRefetch();
      }
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    window.addEventListener("focus", throttledRefetch);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    // 1. Supabase Realtime (Presence + Broadcast) when configured
    const supabase = getSupabaseBrowserClient();
    if (supabase && storageMode === "supabase") {
      const sessionId = getSessionId();
      const channel = supabase.channel(REALTIME_CHANNEL, {
        config: {
          presence: { key: sessionId },
          broadcast: { self: false },
        },
      });

      channel
        .on("broadcast", { event: "graph_delta" }, (msg) => {
          const payload = msg.payload as BroadcastPayload | undefined;
          if (payload?.type === "GRAPH_DELTA") {
            applyDelta(payload, false);
          }
        })
        .on("presence", { event: "sync" }, () => {
          const state = channel.presenceState();
          const count = Math.max(1, Object.keys(state).length);
          setOnlineCount(count);
        })
        .subscribe(async (status) => {
          if (status === "SUBSCRIBED") {
            setSyncStatus("connected");
            await channel.track({ joinedAt: Date.now() });
          } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
            setSyncStatus("reconnecting");
          }
        });

      return () => {
        window.removeEventListener("online", handleOnline);
        window.removeEventListener("offline", handleOffline);
        window.removeEventListener("focus", throttledRefetch);
        document.removeEventListener("visibilitychange", handleVisibilityChange);
        void supabase.removeChannel(channel);
      };
    }

    // 2. Local Dev Fallback: BroadcastChannel cross-tab sync + simple tab presence ping
    if (typeof BroadcastChannel !== "undefined") {
      const bc = new BroadcastChannel(LOCAL_BROADCAST_CHANNEL);
      localChannelRef.current = bc;
      const myTabId = getSessionId();
      const activeTabs = new Map<string, number>([[myTabId, Date.now()]]);

      const pruneAndUpdate = () => {
        const cutoff = Date.now() - 8000;
        for (const [id, ts] of activeTabs.entries()) {
          if (id !== myTabId && ts < cutoff) activeTabs.delete(id);
        }
        setOnlineCount(Math.max(1, activeTabs.size));
      };

      const ping = () => {
        try {
          bc.postMessage({ type: "PRESENCE_PING", tabId: myTabId });
        } catch {
          // Ignore
        }
        pruneAndUpdate();
      };

      bc.onmessage = (event: MessageEvent) => {
        const data = event.data as
          | BroadcastPayload
          | { type: "PRESENCE_PING"; tabId: string }
          | { type: "PRESENCE_BYE"; tabId: string };
        if (!data) return;
        if (data.type === "GRAPH_DELTA") {
          applyDelta(data, false);
        } else if (data.type === "PRESENCE_PING") {
          activeTabs.set(data.tabId, Date.now());
          pruneAndUpdate();
        } else if (data.type === "PRESENCE_BYE") {
          activeTabs.delete(data.tabId);
          pruneAndUpdate();
        }
      };

      ping();
      const interval = window.setInterval(ping, 3500);
      const onUnload = () => {
        try {
          bc.postMessage({ type: "PRESENCE_BYE", tabId: myTabId });
        } catch {
          // Ignore
        }
      };
      window.addEventListener("beforeunload", onUnload);

      return () => {
        window.removeEventListener("online", handleOnline);
        window.removeEventListener("offline", handleOffline);
        window.removeEventListener("focus", throttledRefetch);
        document.removeEventListener("visibilitychange", handleVisibilityChange);
        window.removeEventListener("beforeunload", onUnload);
        window.clearInterval(interval);
        onUnload();
        bc.close();
        localChannelRef.current = null;
      };
    }

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("focus", throttledRefetch);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [applyDelta, setOnlineCount, setSyncStatus, silentRefetch, throttledRefetch, storageMode]);

  return { emitLocalDelta, silentRefetch };
}
