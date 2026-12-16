import { NextResponse } from "next/server";
import { writeLocalStorageFile } from "@/lib/vault-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PUT(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const key = searchParams.get("key");
    if (!key) {
      return NextResponse.json({ error: "Missing storage key" }, { status: 400 });
    }

    const arrayBuf = await request.arrayBuffer();
    const buffer = Buffer.from(arrayBuf);
    await writeLocalStorageFile(key, buffer);

    return NextResponse.json({ ok: true, bytes: buffer.length });
  } catch (error) {
    console.error("Local upload PUT error:", error);
    return NextResponse.json(
      { error: "Failed to store uploaded file" },
      { status: 500 }
    );
  }
}
