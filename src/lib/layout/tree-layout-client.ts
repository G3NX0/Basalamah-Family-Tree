import { computeTreeLayout, type ComputedTreeLayout } from "./tree-layout";
import type { FamilyGraph } from "@/types/family";

interface PendingRequest {
  resolve: (layout: ComputedTreeLayout) => void;
  reject: (err: Error) => void;
}

type WorkerResponse =
  | { requestId: number; ok: true; layout: ComputedTreeLayout }
  | { requestId: number; ok: false; error: string };

let workerInstance: Worker | null = null;
let workerFailed = false;
let nextRequestId = 1;
const pending = new Map<number, PendingRequest>();

function getWorker(): Worker | null {
  if (typeof window === "undefined" || typeof Worker === "undefined" || workerFailed) {
    return null;
  }
  if (!workerInstance) {
    try {
      const worker = new Worker(
        new URL("./tree-layout.worker.ts", import.meta.url),
        { type: "module" }
      );
      worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
        const data = event.data;
        const entry = pending.get(data.requestId);
        if (!entry) return;
        pending.delete(data.requestId);
        if (data.ok) entry.resolve(data.layout);
        else entry.reject(new Error(data.error));
      };
      worker.onerror = () => {
        workerFailed = true;
        const err = new Error("Worker tata letak tidak tersedia.");
        for (const [, entry] of pending) {
          entry.reject(err);
        }
        pending.clear();
        worker.terminate();
        workerInstance = null;
      };
      workerInstance = worker;
    } catch {
      workerFailed = true;
      return null;
    }
  }
  return workerInstance;
}

/**
 * Runs ELK.js layout computation inside a dedicated Web Worker to keep the UI thread smooth.
 * Falls back cleanly to main-thread execution if Web Workers are unsupported or fail.
 */
export async function computeTreeLayoutOffThread(
  graph: FamilyGraph
): Promise<ComputedTreeLayout> {
  const worker = getWorker();
  if (!worker) {
    return computeTreeLayout(graph);
  }

  const requestId = nextRequestId++;
  try {
    return await new Promise<ComputedTreeLayout>((resolve, reject) => {
      pending.set(requestId, { resolve, reject });
      worker.postMessage({ requestId, graph });
    });
  } catch {
    return computeTreeLayout(graph);
  }
}
