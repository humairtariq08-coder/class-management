import { formatBytes, type QuotaState } from "@/features/storage/policy";

export function StorageUsageBar({
  usedBytes,
  limitBytes,
  state,
}: {
  usedBytes: number;
  limitBytes: number;
  state: QuotaState;
}) {
  const percentage = Math.min(100, Math.round((usedBytes / limitBytes) * 100));
  return (
    <div className={`storage-usage storage-${state.toLowerCase()}`}>
      <div>
        <span>Course storage</span>
        <strong>
          {formatBytes(usedBytes)} of {formatBytes(limitBytes)}
        </strong>
      </div>
      <div
        className="progress-track"
        role="progressbar"
        aria-label="Course storage usage"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percentage}
      >
        <span style={{ width: `${percentage}%` }} />
      </div>
      {state !== "NORMAL" ? (
        <small>
          {state === "EXHAUSTED"
            ? "Storage is full. Archive files before uploading."
            : state === "CRITICAL"
              ? "Storage is at least 95% full."
              : "Storage is at least 80% full."}
        </small>
      ) : null}
    </div>
  );
}
