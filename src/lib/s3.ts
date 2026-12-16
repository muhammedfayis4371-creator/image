import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
  CreateMultipartUploadCommand,
  UploadPartCommand,
  CompleteMultipartUploadCommand,
  AbortMultipartUploadCommand,
  type CompletedPart,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { getS3ConfigStatus } from "./env";

let cachedClient: S3Client | null = null;

export function getS3Client(): S3Client {
  if (cachedClient) return cachedClient;

  const cfg = getS3ConfigStatus();
  if (!cfg.configured) {
    throw new Error(
      "Object storage (S3/R2) is not configured. Check S3_BUCKET, S3_ACCESS_KEY_ID, and S3_SECRET_ACCESS_KEY."
    );
  }

  cachedClient = new S3Client({
    region: cfg.region,
    endpoint: cfg.endpoint || undefined,
    forcePathStyle: Boolean(cfg.endpoint),
    credentials: {
      accessKeyId: cfg.accessKeyId,
      secretAccessKey: cfg.secretAccessKey,
    },
  });

  return cachedClient;
}

export function getS3Bucket(): string {
  const { bucket } = getS3ConfigStatus();
  if (!bucket) {
    throw new Error("S3_BUCKET environment variable is not set.");
  }
  return bucket;
}

/**
 * Generates a presigned PUT URL so the browser can stream the exact untouched
 * file directly to Cloudflare R2 / AWS S3 without touching Next.js servers.
 */
export async function createPresignedUploadUrl(params: {
  key: string;
  contentType: string;
  expiresInSeconds?: number;
}): Promise<string> {
  const client = getS3Client();
  const command = new PutObjectCommand({
    Bucket: getS3Bucket(),
    Key: params.key,
    ContentType: params.contentType || "application/octet-stream",
  });
  return getSignedUrl(client, command, {
    expiresIn: params.expiresInSeconds ?? 3600,
  });
}

/**
 * Generates a presigned GET URL.
 * When `downloadFilename` is provided, S3/R2 returns Content-Disposition: attachment
 * with the exact original filename so the browser downloads the untouched bytes.
 */
export async function createPresignedDownloadUrl(params: {
  key: string;
  downloadFilename?: string;
  contentType?: string;
  expiresInSeconds?: number;
}): Promise<string> {
  const client = getS3Client();
  const safeAscii = params.downloadFilename
    ? params.downloadFilename.replace(/["\\\r\n]/g, "_")
    : undefined;
  const encodedUtf8 = params.downloadFilename
    ? encodeURIComponent(params.downloadFilename)
    : undefined;

  const command = new GetObjectCommand({
    Bucket: getS3Bucket(),
    Key: params.key,
    ResponseContentType: params.contentType || undefined,
    ResponseContentDisposition:
      safeAscii && encodedUtf8
        ? `attachment; filename="${safeAscii}"; filename*=UTF-8''${encodedUtf8}`
        : undefined,
  });

  return getSignedUrl(client, command, {
    expiresIn: params.expiresInSeconds ?? 3600,
  });
}

export async function getObjectStream(key: string) {
  const client = getS3Client();
  const command = new GetObjectCommand({
    Bucket: getS3Bucket(),
    Key: key,
  });
  return client.send(command);
}

export async function deleteStorageObject(key: string): Promise<void> {
  const client = getS3Client();
  await client.send(
    new DeleteObjectCommand({
      Bucket: getS3Bucket(),
      Key: key,
    })
  );
}

// Multipart upload helpers for very large lossless video / RAW batches (>100 MB)
export async function createMultipartUpload(params: {
  key: string;
  contentType: string;
}): Promise<string> {
  const client = getS3Client();
  const res = await client.send(
    new CreateMultipartUploadCommand({
      Bucket: getS3Bucket(),
      Key: params.key,
      ContentType: params.contentType || "application/octet-stream",
    })
  );
  if (!res.UploadId) {
    throw new Error("Failed to initialize multipart upload");
  }
  return res.UploadId;
}

export async function createPresignedPartUrl(params: {
  key: string;
  uploadId: string;
  partNumber: number;
}): Promise<string> {
  const client = getS3Client();
  const command = new UploadPartCommand({
    Bucket: getS3Bucket(),
    Key: params.key,
    UploadId: params.uploadId,
    PartNumber: params.partNumber,
  });
  return getSignedUrl(client, command, { expiresIn: 3600 });
}

export async function completeMultipartUpload(params: {
  key: string;
  uploadId: string;
  parts: CompletedPart[];
}) {
  const client = getS3Client();
  return client.send(
    new CompleteMultipartUploadCommand({
      Bucket: getS3Bucket(),
      Key: params.key,
      UploadId: params.uploadId,
      MultipartUpload: {
        Parts: params.parts.sort(
          (a, b) => (a.PartNumber ?? 0) - (b.PartNumber ?? 0)
        ),
      },
    })
  );
}

export async function abortMultipartUpload(params: {
  key: string;
  uploadId: string;
}) {
  const client = getS3Client();
  return client.send(
    new AbortMultipartUploadCommand({
      Bucket: getS3Bucket(),
      Key: params.key,
      UploadId: params.uploadId,
    })
  );
}
