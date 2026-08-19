"use client";

import {
  AlertTriangle,
  CheckCircle2,
  CloudUpload,
  RotateCcw,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { StorageUsageBar } from "@/components/storage/storage-usage-bar";
import { UploadProgress } from "@/components/storage/upload-progress";
import {
  putDirectlyToStorage,
  sha256Hex,
} from "@/features/storage/browser-upload";
import {
  resourceCategories,
  contentTypeForUpload,
  validateResourceFileDeclaration,
  type QuotaState,
} from "@/features/storage/policy";
import type { ResourceCourseOption } from "@/features/resources/types";
import { readableCategory } from "@/features/academic/presentation";

type PendingUpload = {
  documentId: string;
  resourceId: string;
  courseId: string;
};

type PresignResponse = PendingUpload & {
  uploadUrl: string;
  requiredHeaders: Record<string, string>;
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
    throw new Error(payload?.error ?? "The storage request failed.");
  }
  return payload as T;
}

export function FileUploader({ courses }: { courses: ResourceCourseOption[] }) {
  const router = useRouter();
  const requestRef = useRef<XMLHttpRequest | null>(null);
  const [progress, setProgress] = useState(0);
  const [phase, setPhase] = useState<
    "IDLE" | "PREPARING" | "UPLOADING" | "VERIFYING" | "SUCCESS" | "ERROR"
  >("IDLE");
  const [message, setMessage] = useState("");
  const [quota, setQuota] = useState<PresignResponse["quota"] | null>(null);

  async function abandon(upload: PendingUpload | null) {
    if (!upload) return;
    await fetch("/api/storage/uploads/abandon", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(upload),
    }).catch(() => undefined);
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const file = formData.get("file");
    if (!(file instanceof File) || file.size === 0) {
      setPhase("ERROR");
      setMessage("Choose a file to upload.");
      return;
    }
    let pending: PendingUpload | null = null;
    try {
      const contentType = contentTypeForUpload(file.name, file.type);
      validateResourceFileDeclaration({
        name: file.name,
        contentType,
        sizeBytes: file.size,
      });
      setPhase("PREPARING");
      setProgress(0);
      setMessage("Checking the file and preparing a private upload…");
      const checksumSha256 = await sha256Hex(file);
      const requestBody = {
        courseId: String(formData.get("courseId")),
        title: String(formData.get("title")),
        description: String(formData.get("description") ?? ""),
        category: String(formData.get("category")),
        file: {
          name: file.name,
          contentType,
          sizeBytes: file.size,
          ...(checksumSha256 ? { checksumSha256 } : {}),
        },
      };
      const signed = await jsonRequest<PresignResponse>(
        "/api/storage/uploads/presign",
        requestBody,
      );
      pending = {
        documentId: signed.documentId,
        resourceId: signed.resourceId,
        courseId: signed.courseId,
      };
      setQuota(signed.quota);
      setPhase("UPLOADING");
      setMessage("Uploading directly to private R2 storage…");
      await putDirectlyToStorage(
        file,
        signed.uploadUrl,
        signed.requiredHeaders,
        setProgress,
        (request) => {
          requestRef.current = request;
        },
      );
      setProgress(100);
      setPhase("VERIFYING");
      setMessage("Verifying size, type, checksum, and file signature…");
      await jsonRequest("/api/storage/uploads/complete", {
        ...pending,
        title: requestBody.title,
        description: requestBody.description,
        category: requestBody.category,
      });
      setPhase("SUCCESS");
      setMessage("Upload verified and published.");
      form.reset();
      router.refresh();
    } catch (error) {
      await abandon(pending);
      setPhase("ERROR");
      setMessage(error instanceof Error ? error.message : "Upload failed.");
    } finally {
      requestRef.current = null;
    }
  }

  const busy = ["PREPARING", "UPLOADING", "VERIFYING"].includes(phase);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Upload course resource</CardTitle>
        <CardDescription>
          Files upload directly to the private bucket and appear only after
          server verification.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="grid gap-4 md:grid-cols-2">
          <label className="grid gap-1.5 text-sm font-medium">
            Course
            <select name="courseId" required>
              <option value="">Select course</option>
              {courses.map((course) => (
                <option key={course.id} value={course.id}>
                  {course.code} — {course.title}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1.5 text-sm font-medium">
            Category
            <select name="category" defaultValue="NOTES" required>
              {resourceCategories.map((category) => (
                <option key={category} value={category}>
                  {readableCategory(category)}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1.5 text-sm font-medium md:col-span-2">
            Title
            <Input name="title" maxLength={220} required />
          </label>
          <label className="grid gap-1.5 text-sm font-medium md:col-span-2">
            Description
            <textarea name="description" maxLength={2000} rows={3} />
          </label>
          <label className="grid gap-1.5 text-sm font-medium md:col-span-2">
            File
            <Input
              name="file"
              type="file"
              accept=".pdf,.docx,.pptx,.xlsx,.csv,.txt,.zip,.jpg,.jpeg,.png,.webp"
              required
            />
            <small>
              PDF, Office documents, CSV, TXT, ZIP, or images · maximum 50 MB
            </small>
          </label>
          {phase === "UPLOADING" || phase === "VERIFYING" ? (
            <div className="md:col-span-2">
              <UploadProgress
                value={progress}
                label={
                  phase === "VERIFYING"
                    ? "Server verification"
                    : "Direct upload"
                }
              />
            </div>
          ) : null}
          {quota ? (
            <div className="md:col-span-2">
              <StorageUsageBar
                usedBytes={quota.usedBytes + quota.reservedBytes}
                limitBytes={quota.limitBytes}
                state={quota.state}
              />
            </div>
          ) : null}
          {message ? (
            <p
              className={`form-feedback ${phase === "ERROR" ? "error" : phase === "SUCCESS" ? "success" : "warning"} md:col-span-2`}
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
          <div className="flex flex-wrap gap-3 md:col-span-2">
            <Button type="submit" disabled={busy}>
              {phase === "ERROR" ? (
                <RotateCcw aria-hidden="true" size={16} />
              ) : (
                <CloudUpload aria-hidden="true" size={16} />
              )}
              {busy
                ? "Uploading…"
                : phase === "ERROR"
                  ? "Retry upload"
                  : "Upload resource"}
            </Button>
            {phase === "UPLOADING" ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => requestRef.current?.abort()}
              >
                Cancel
              </Button>
            ) : null}
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
