import { FamilyWorkspace } from "@/components/workspace/FamilyWorkspace";
import { getFullActiveGraph, getStorageMode } from "@/db/repository";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [graph, mode] = await Promise.all([
    getFullActiveGraph(),
    Promise.resolve(getStorageMode()),
  ]);

  return <FamilyWorkspace initialGraph={graph} storageMode={mode} />;
}
