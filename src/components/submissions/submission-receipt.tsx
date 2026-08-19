import Link from "next/link";
import { CheckCircle2, Clock3, Download } from "lucide-react";
import { PrintReceiptButton } from "@/components/submissions/print-receipt-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { formatBytes } from "@/features/storage/policy";
import type { SubmissionReceiptView } from "@/features/submissions/types";

const receiptDateTimeFormatter = new Intl.DateTimeFormat("en-PK", {
  dateStyle: "full",
  timeStyle: "long",
  timeZone: "Asia/Karachi",
});

export function SubmissionReceipt({
  receipt,
}: {
  receipt: SubmissionReceiptView;
}) {
  return (
    <Card className="submission-receipt">
      <header>
        <div className="receipt-mark">
          <CheckCircle2 aria-hidden="true" size={28} />
        </div>
        <div>
          <span className="eyebrow">Server-confirmed receipt</span>
          <h1>Submission received</h1>
          <p>
            {receipt.assignment.courseCode} · {receipt.assignment.title}
          </p>
        </div>
        <Badge variant={receipt.timing === "LATE" ? "warning" : "success"}>
          <Clock3 aria-hidden="true" size={13} />
          {receipt.timing === "LATE" ? "Late" : "On time"}
        </Badge>
      </header>
      <dl className="receipt-details">
        <div>
          <dt>Receipt ID</dt>
          <dd>{receipt.receiptId}</dd>
        </div>
        <div>
          <dt>Student</dt>
          <dd>{receipt.student.name}</dd>
        </div>
        <div>
          <dt>Registration</dt>
          <dd>{receipt.student.registrationNumber ?? "Not provided"}</dd>
        </div>
        <div>
          <dt>Version</dt>
          <dd>{receipt.version}</dd>
        </div>
        <div>
          <dt>Submitted</dt>
          <dd>
            <time dateTime={receipt.submittedAt}>
              {receiptDateTimeFormatter.format(new Date(receipt.submittedAt))}
            </time>
          </dd>
        </div>
      </dl>
      <section aria-labelledby="receipt-files-title">
        <h2 id="receipt-files-title">Verified files</h2>
        <div className="receipt-files">
          {receipt.files.map((file) => (
            <div className="receipt-file" key={file.documentId}>
              <div>
                <strong>{file.originalName}</strong>
                <span>
                  {formatBytes(file.sizeBytes)} · {file.contentType}
                </span>
                <small>
                  SHA-256:{" "}
                  {file.checksumSha256 ?? "Not supplied by this browser"}
                </small>
              </div>
              <Button asChild variant="outline" size="sm">
                <Link
                  href={`/api/storage/documents/${file.documentId}/download`}
                >
                  <Download aria-hidden="true" size={15} /> Download
                </Link>
              </Button>
            </div>
          ))}
        </div>
      </section>
      <footer className="receipt-actions">
        <PrintReceiptButton />
        <Button asChild variant="ghost">
          <Link href="/assignments">Back to assignments</Link>
        </Button>
      </footer>
    </Card>
  );
}
