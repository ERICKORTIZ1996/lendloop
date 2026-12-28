import type { LoanStatus } from "@/domain/types";
import { statusLabel } from "@/lib/format";

const styles: Record<LoanStatus, string> = {
  pending: "bg-amber-50 text-amber-800 ring-amber-200",
  approved: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  rejected: "bg-rose-50 text-rose-800 ring-rose-200",
  returned: "bg-stone-100 text-stone-700 ring-stone-200",
};

export function StatusPill({
  status,
  overdue = false,
}: {
  status: LoanStatus;
  overdue?: boolean;
}) {
  if (overdue && status === "approved") {
    return (
      <span className="inline-flex items-center rounded-full bg-orange-50 px-2.5 py-1 text-xs font-medium text-orange-800 ring-1 ring-inset ring-orange-200">
        Overdue
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset ${styles[status]}`}
    >
      {statusLabel(status)}
    </span>
  );
}
