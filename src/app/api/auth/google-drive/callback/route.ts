import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import {
  exchangeGoogleOAuthCode,
  saveDriveOAuthToken,
} from "@/lib/google-drive";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const oauthError = url.searchParams.get("error");

  const homeUrl = new URL("/", url.origin);

  if (oauthError) {
    homeUrl.searchParams.set("driveError", oauthError);
    return NextResponse.redirect(homeUrl);
  }

  const cookieStore = await cookies();
  const expectedState = cookieStore.get("gdrive_oauth_state")?.value;

  if (!code || !state || !expectedState || state !== expectedState) {
    homeUrl.searchParams.set("driveError", "Invalid OAuth state");
    return NextResponse.redirect(homeUrl);
  }

  try {
    const redirectUri = `${url.origin}/api/auth/google-drive/callback`;
    const { refreshToken, email } = await exchangeGoogleOAuthCode({
      code,
      redirectUri,
    });

    await saveDriveOAuthToken({
      refresh_token: refreshToken,
      email,
      connected_at: new Date().toISOString(),
    });

    homeUrl.searchParams.set("drive", "connected");
    const response = NextResponse.redirect(homeUrl);
    response.cookies.delete("gdrive_oauth_state");
    return response;
  } catch (error) {
    homeUrl.searchParams.set(
      "driveError",
      error instanceof Error ? error.message : "Failed to connect Google Drive"
    );
    return NextResponse.redirect(homeUrl);
  }
}
