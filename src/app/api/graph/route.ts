import { NextResponse } from "next/server";
import { getFullActiveGraph, getStorageMode } from "@/db/repository";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const graph = await getFullActiveGraph();
    return NextResponse.json({ graph, mode: getStorageMode() });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gagal memuat data silsilah." },
      { status: 500 }
    );
  }
}
