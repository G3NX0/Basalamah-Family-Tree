import { computeTreeLayout, type ComputedTreeLayout } from "./tree-layout";
import type { FamilyGraph } from "@/types/family";

interface LayoutWorkerRequest {
  requestId: number;
  graph: FamilyGraph;
}

type LayoutWorkerResponse =
  | { requestId: number; ok: true; layout: ComputedTreeLayout }
  | { requestId: number; ok: false; error: string };

self.onmessage = async (event: MessageEvent<LayoutWorkerRequest>) => {
  const { requestId, graph } = event.data;
  try {
    const layout = await computeTreeLayout(graph);
    const msg: LayoutWorkerResponse = { requestId, ok: true, layout };
    self.postMessage(msg);
  } catch (err) {
    const msg: LayoutWorkerResponse = {
      requestId,
      ok: false,
      error:
        err instanceof Error ? err.message : "Gagal menghitung tata letak pohon.",
    };
    self.postMessage(msg);
  }
};
