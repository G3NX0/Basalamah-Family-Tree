import { NextResponse } from "next/server";
import { getHistoryAndDeletedRepo } from "@/db/repository";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const data = await getHistoryAndDeletedRepo(30);
    return NextResponse.json(data);
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Gagal memuat riwayat perubahan.",
      },
      { status: 500 }
    );
  }
}
