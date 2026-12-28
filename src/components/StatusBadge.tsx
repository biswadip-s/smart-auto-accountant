export function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    approved:
      "bg-emerald-50 text-emerald-700 border-emerald-200",
    needs_review:
      "bg-amber-50 text-amber-700 border-amber-200",
    processing:
      "bg-sky-50 text-sky-700 border-sky-200",
    failed:
      "bg-rose-50 text-rose-700 border-rose-200",
    uploaded:
      "bg-slate-100 text-slate-700 border-slate-200",
  };

  const labels: Record<string, string> = {
    approved: "Verified",
    needs_review: "Needs Review",
    processing: "Processing",
    failed: "Failed",
    uploaded: "Uploaded",
  };

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${
        styles[status] ?? styles.uploaded
      }`}
    >
      {labels[status] ?? status}
    </span>
  );
}
