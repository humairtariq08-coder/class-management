"use client";

import Link from "next/link";
import { AlertTriangle, CheckCircle2, CloudUpload, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { StorageUsageBar } from "@/components/storage/storage-usage-bar";
import { UploadProgress } from "@/components/storage/upload-progress";
import {
  putDirectlyToStorage,
  sha256Hex,
} from "@/features/storage/browser-upload";
import {
  validateSubmissionFiles,
  type SubmissionFileDeclaration,
} from "@/features/submissions/policy";
import {
  contentTypeForUpload,
  type QuotaState,
} from "@/features/storage/policy";

type SubmissionAssignment = {
  id: string;
  allowedFormats: string[];
  maxFileSizeBytes: number;
  multipleFilesAllowed: boolean;
};

type PresignResponse = {
  assignmentId: string;
  submissionId: string;
  version: number;
  uploads: Array<{
    documentId: string;
    uploadUrl: string;
    requiredHeaders: Record<string, string>;
  }>;
  quota: {
    usedBytes: number;
    reservedBytes: number;
    limitBytes: number;
    state: QuotaState;
  };
};

async function jsonRequest<T>(url: string, body: unknown): Promise<T> {
  const response = await fetch(url, {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const payload = (await response.json().catch(() => null)) as {
    error?: string;
  } | null;
  if (!response.ok) {
    throw new Error(payload?.error ?? "The submission request failed.");
  }
  return payload as T;
}

export function SubmissionUploader({
  assignment,
}: {
  assignment: SubmissionAssignment;
}) {
  const router = useRouter();
  const requestsRef = useRef<XMLHttpRequest[]>([]);
  const [phase, setPhase] = useState<
    "IDLE" | "PREPARING" | "UPLOADING" | "VERIFYING" | "SUCCESS" | "ERROR"
  >("IDLE");
  const [progress, setProgress] = useState(0);
  const [message, setMessage] = useState("");
  const [quota, setQuota] = useState<PresignResponse["quota"] | null>(null);
  const [receiptHref, setReceiptHref] = useState<string | null>(null);

  async function abandon(upload: PresignResponse | null) {
    if (!upload) return;
    await fetch("/api/submissions/uploads/abandon", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        assignmentId: upload.assignmentId,
        submissionId: upload.submissionId,
        version: upload.version,
        documentIds: upload.uploads.map(({ documentId }) => documentId),
      }),
    }).catch(() => undefined);
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const selected = formData
      .getAll("files")
      .filter(
        (value): value is File => value instanceof File && value.size > 0,
      );
    if (selected.length === 0) {
      setPhase("ERROR");
      setMessage("Choose at least one file.");
      return;
    }
    let pending: PresignResponse | null = null;
    try {
      const declarations: SubmissionFileDeclaration[] = selected.map(
        (file) => ({
          name: file.name,
          contentType: contentTypeForUpload(file.name, file.type),
          sizeBytes: file.size,
        }),
      );
      validateSubmissionFiles(declarations, assignment);
      setPhase("PREPARING");
      setProgress(0);
      setReceiptHref(null);
      setMessage("Checking files and preparing a private upload…");
      const checksums: Array<string | undefined> = [];
      for (const file of selected) {
        checksums.push(await sha256Hex(file));
      }
      const files = declarations.map((file, index) => ({
        ...file,
        ...(checksums[index] ? { checksumSha256: checksums[index] } : {}),
      }));
      pending = await jsonRequest<PresignResponse>(
        "/api/submissions/uploads/presign",
        {
          assignmentId: assignment.id,
          note: String(formData.get("note") ?? ""),
          files,
        },
      );
      if (pending.uploads.length !== selected.length) {
        throw new Error("The server returned an incomplete upload plan.");
      }
      setQuota(pending.quota);
      setPhase("UPLOADING");
      setMessage("Uploading directly to private storage…");
      const fileProgress = selected.map(() => 0);
      for (const [index, file] of selected.entries()) {
        const target = pending.uploads[index]!;
        await putDirectlyToStorage(
          file,
          target.uploadUrl,
          target.requiredHeaders,
          (value) => {
            fileProgress[index] = value;
            setProgress(
              Math.round(
                fileProgress.reduce((total, item) => total + item, 0) /
                  fileProgress.length,
              ),
            );
          },
          (request) => requestsRef.current.push(request),
        );
        fileProgress[index] = 100;
      }
      setProgress(100);
      setPhase("VERIFYING");
      setMessage("Applying the server deadline and verifying every file…");
      const completion = {
        assignmentId: pending.assignmentId,
        submissionId: pending.submissionId,
        version: pending.version,
        note: String(formData.get("note") ?? ""),
        documentIds: pending.uploads.map(({ documentId }) => documentId),
      };
      let result: { receipt: { submissionId: string; version: number } };
      try {
        result = await jsonRequest(
          "/api/submissions/uploads/complete",
          completion,
        );
      } catch {
        result = await jsonRequest(
          "/api/submissions/uploads/complete",
          completion,
        );
      }
      setReceiptHref(
        `/submissions/${result.receipt.submissionId}/receipt?version=${result.receipt.version}`,
      );
      setPhase("SUCCESS");
      setMessage("Submission confirmed. Your receipt is ready.");
      form.reset();
      router.refresh();
    } catch (error) {
      requestsRef.current.forEach((request) => request.abort());
      await abandon(pending);
      setPhase("ERROR");
      setMessage(error instanceof Error ? error.message : "Submission failed.");
    } finally {
      requestsRef.current = [];
    }
  }

  const busy = ["PREPARING", "UPLOADING", "VERIFYING"].includes(phase);

  return (
    <form className="submission-upload" onSubmit={submit}>
      <label className="grid gap-1.5 text-sm font-medium">
        {assignment.multipleFilesAllowed ? "Files" : "File"}
        <Input
          name="files"
          type="file"
          accept=".pdf,.docx,.pptx,.xlsx,.csv,.txt,.zip,.jpg,.jpeg,.png,.webp"
          multiple={assignment.multipleFilesAllowed}
          required
        />
      </label>
      <label className="grid gap-1.5 text-sm font-medium">
        Submission note <span className="muted-copy">(optional)</span>
        <textarea name="note" maxLength={2000} rows={2} />
      </label>
      {phase === "UPLOADING" || phase === "VERIFYING" ? (
        <UploadProgress
          value={progress}
          label={
            phase === "VERIFYING" ? "Server verification" : "Direct upload"
          }
        />
      ) : null}
      {quota ? (
        <StorageUsageBar
          usedBytes={quota.usedBytes + quota.reservedBytes}
          limitBytes={quota.limitBytes}
          state={quota.state}
        />
      ) : null}
      {message ? (
        <p
          className={`form-feedback ${phase === "ERROR" ? "error" : phase === "SUCCESS" ? "success" : "warning"}`}
          role="status"
        >
          {phase === "ERROR" ? (
            <AlertTriangle aria-hidden="true" size={17} />
          ) : null}
          {phase === "SUCCESS" ? (
            <CheckCircle2 aria-hidden="true" size={17} />
          ) : null}
          {message}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={busy}>
          <CloudUpload aria-hidden="true" size={16} />
          {busy ? "Submitting…" : phase === "ERROR" ? "Retry" : "Submit work"}
        </Button>
        {phase === "UPLOADING" ? (
          <Button
            type="button"
            variant="outline"
            onClick={() =>
              requestsRef.current.forEach((request) => request.abort())
            }
          >
            <X aria-hidden="true" size={16} /> Cancel
          </Button>
        ) : null}
        {receiptHref ? (
          <Button asChild variant="outline">
            <Link href={receiptHref}>Open receipt</Link>
          </Button>
        ) : null}
      </div>
    </form>
  );
}
