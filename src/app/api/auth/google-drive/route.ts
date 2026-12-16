import { NextResponse } from "next/server";
import { nanoid } from "nanoid";
import { buildGoogleOAuthUrl } from "@/lib/google-drive";

export async function GET(request: Request) {
  try {
    const origin = new URL(request.url).origin;
    const redirectUri = `${origin}/api/auth/google-drive/callback`;
    const state = nanoid(24);
    const authUrl = buildGoogleOAuthUrl({ redirectUri, state });

    const response = NextResponse.redirect(authUrl);
    response.cookies.set("gdrive_oauth_state", state, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 600,
    });
    return response;
  } catch (error) {
    const url = new URL("/", request.url);
    url.searchParams.set(
      "driveError",
      error instanceof Error ? error.message : "OAuth setup incomplete"
    );
    return NextResponse.redirect(url);
  }
}
