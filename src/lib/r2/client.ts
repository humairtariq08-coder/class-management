import "server-only";

import { S3Client } from "@aws-sdk/client-s3";
import { getR2Environment } from "./environment";

let client: S3Client | undefined;

export function getR2Client(): S3Client {
  if (client) return client;
  const environment = getR2Environment();
  client = new S3Client({
    region: "auto",
    endpoint: environment.R2_ENDPOINT,
    credentials: {
      accessKeyId: environment.R2_ACCESS_KEY_ID,
      secretAccessKey: environment.R2_SECRET_ACCESS_KEY,
    },
  });
  return client;
}
