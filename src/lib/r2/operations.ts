import "server-only";

import {
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { getR2Client } from "./client";
import { getR2Environment } from "./environment";

function checksumBase64(checksumHex: string | undefined) {
  return checksumHex
    ? Buffer.from(checksumHex, "hex").toString("base64")
    : undefined;
}

function downloadDisposition(fileName: string) {
  const fallback = fileName.replace(/[^a-zA-Z0-9._ -]/g, "_").slice(0, 120);
  return `attachment; filename="${fallback || "download"}"; filename*=UTF-8''${encodeURIComponent(fileName)}`;
}

export async function createPresignedUpload(input: {
  objectKey: string;
  contentType: string;
  sizeBytes: number;
  checksumSha256?: string;
}) {
  const environment = getR2Environment();
  const checksum = checksumBase64(input.checksumSha256);
  const command = new PutObjectCommand({
    Bucket: environment.R2_BUCKET_NAME,
    Key: input.objectKey,
    ContentType: input.contentType,
    ContentLength: input.sizeBytes,
    ...(checksum ? { ChecksumSHA256: checksum } : {}),
  });
  return {
    url: await getSignedUrl(getR2Client(), command, {
      expiresIn: environment.UPLOAD_URL_EXPIRY_SECONDS,
    }),
    expiresIn: environment.UPLOAD_URL_EXPIRY_SECONDS,
    ...(checksum ? { checksumBase64: checksum } : {}),
  };
}

export async function inspectObject(objectKey: string) {
  const environment = getR2Environment();
  return getR2Client().send(
    new HeadObjectCommand({
      Bucket: environment.R2_BUCKET_NAME,
      Key: objectKey,
      ChecksumMode: "ENABLED",
    }),
  );
}

export async function readObjectPrefix(
  objectKey: string,
  endByteInclusive = 511,
) {
  const environment = getR2Environment();
  const result = await getR2Client().send(
    new GetObjectCommand({
      Bucket: environment.R2_BUCKET_NAME,
      Key: objectKey,
      Range: `bytes=0-${endByteInclusive}`,
    }),
  );
  if (!result.Body) throw new Error("Stored object has no readable body.");
  return result.Body.transformToByteArray();
}

export async function createPresignedDownload(input: {
  objectKey: string;
  originalName: string;
  contentType: string;
}) {
  const environment = getR2Environment();
  return getSignedUrl(
    getR2Client(),
    new GetObjectCommand({
      Bucket: environment.R2_BUCKET_NAME,
      Key: input.objectKey,
      ResponseContentType: input.contentType,
      ResponseContentDisposition: downloadDisposition(input.originalName),
    }),
    { expiresIn: environment.DOWNLOAD_URL_EXPIRY_SECONDS },
  );
}
