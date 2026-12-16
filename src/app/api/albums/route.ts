import { NextResponse } from "next/server";
import { nanoid } from "nanoid";
import { createAlbumRecord, listAlbums } from "@/lib/vault-store";

export async function GET() {
  try {
    const albums = await listAlbums();
    return NextResponse.json({ albums });
  } catch (error) {
    console.error("GET /api/albums error:", error);
    return NextResponse.json(
      { error: "Failed to load albums" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const { name, description } = await request.json();
    if (!name || typeof name !== "string" || !name.trim()) {
      return NextResponse.json(
        { error: "Album name is required" },
        { status: 400 }
      );
    }

    const album = await createAlbumRecord({
      name: name.trim(),
      description:
        typeof description === "string" && description.trim()
          ? description.trim()
          : null,
      shareId: nanoid(12),
    });

    return NextResponse.json({ album }, { status: 201 });
  } catch (error) {
    console.error("POST /api/albums error:", error);
    return NextResponse.json(
      { error: "Failed to create album" },
      { status: 500 }
    );
  }
}
