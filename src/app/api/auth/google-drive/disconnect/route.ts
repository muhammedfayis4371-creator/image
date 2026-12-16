import { NextResponse } from "next/server";
import { clearDriveOAuthToken } from "@/lib/google-drive";

export async function POST() {
  await clearDriveOAuthToken();
  return NextResponse.json({ ok: true });
}
