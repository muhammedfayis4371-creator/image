export function getSupabaseConfigStatus() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return {
    configured: Boolean(
      url &&
        anonKey &&
        !url.includes("your-project-ref") &&
        !anonKey.includes("your-supabase-anon-key")
    ),
    url: url ?? "",
    anonKey: anonKey ?? "",
    serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY ?? "",
  };
}

export function getS3ConfigStatus() {
  const bucket = process.env.S3_BUCKET;
  const accessKeyId = process.env.S3_ACCESS_KEY_ID;
  const secretAccessKey = process.env.S3_SECRET_ACCESS_KEY;
  return {
    configured: Boolean(
      bucket &&
        accessKeyId &&
        secretAccessKey &&
        !accessKeyId.includes("your-access-key") &&
        !secretAccessKey.includes("your-secret-access-key")
    ),
    endpoint: process.env.S3_ENDPOINT ?? "",
    region: process.env.S3_REGION || "auto",
    bucket: bucket ?? "",
    accessKeyId: accessKeyId ?? "",
    secretAccessKey: secretAccessKey ?? "",
  };
}

export function getGoogleDriveEnvConfig() {
  const clientId = process.env.GOOGLE_DRIVE_CLIENT_ID ?? "";
  const clientSecret = process.env.GOOGLE_DRIVE_CLIENT_SECRET ?? "";
  const refreshToken = process.env.GOOGLE_DRIVE_REFRESH_TOKEN ?? "";
  const folderId = process.env.GOOGLE_DRIVE_FOLDER_ID ?? "";
  const serviceAccountJson = process.env.GOOGLE_DRIVE_SERVICE_ACCOUNT_JSON ?? "";
  const clientEmail = process.env.GOOGLE_DRIVE_CLIENT_EMAIL ?? "";
  const privateKey = (process.env.GOOGLE_DRIVE_PRIVATE_KEY ?? "").replace(
    /\\n/g,
    "\n"
  );

  const hasOAuthClient = Boolean(
    clientId &&
      clientSecret &&
      !clientId.includes("your-google-client-id") &&
      !clientSecret.includes("your-google-client-secret")
  );

  const hasEnvRefreshToken = Boolean(
    refreshToken && !refreshToken.includes("your-google-refresh-token")
  );

  const hasServiceAccount = Boolean(
    serviceAccountJson || (clientEmail && privateKey)
  );

  return {
    clientId,
    clientSecret,
    refreshToken: hasEnvRefreshToken ? refreshToken : "",
    folderId,
    serviceAccountJson,
    clientEmail,
    privateKey,
    hasOAuthClient,
    hasEnvRefreshToken,
    hasServiceAccount,
  };
}
