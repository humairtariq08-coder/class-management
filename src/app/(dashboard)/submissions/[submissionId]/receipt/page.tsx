import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { SubmissionReceipt } from "@/components/submissions/submission-receipt";
import { requireActiveProfile } from "@/lib/auth/session";
import { getDatabase, isDatabaseConfigured } from "@/lib/database/client";
import { StorageServiceError } from "@/server/services/storage";
import { getSubmissionReceipt } from "@/server/services/submissions";

export const metadata = { title: "Submission receipt" };
export const dynamic = "force-dynamic";

export default async function SubmissionReceiptPage({
  params,
  searchParams,
}: {
  params: Promise<{ submissionId: string }>;
  searchParams: Promise<{ version?: string }>;
}) {
  const profile = await requireActiveProfile();
  if (!isDatabaseConfigured()) notFound();
  const submissionId = z.uuid().safeParse((await params).submissionId);
  const versionValue = (await searchParams).version;
  const version = versionValue
    ? z.coerce.number().int().positive().safeParse(versionValue)
    : null;
  if (!submissionId.success || (version && !version.success)) notFound();
  let receipt;
  try {
    receipt = await getSubmissionReceipt(
      getDatabase(),
      profile.id,
      submissionId.data,
      version?.data,
    );
  } catch (error) {
    if (error instanceof StorageServiceError) {
      if (error.status === 404) notFound();
      if (error.status === 403) redirect("/unauthorized");
    }
    throw error;
  }
  return <SubmissionReceipt receipt={receipt} />;
}
