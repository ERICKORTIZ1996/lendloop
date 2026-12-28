import type { AutomationEventType, LoanStatus, ToolCategory } from "@/domain/types";

export function formatCategory(category: ToolCategory | string): string {
  return category
    .split("-")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function formatRelativeTime(timestamp: number, nowMs = Date.now()): string {
  const deltaSeconds = Math.max(0, Math.round((nowMs - timestamp) / 1000));
  if (deltaSeconds < 60) {
    return "just now";
  }
  const minutes = Math.round(deltaSeconds / 60);
  if (minutes < 60) {
    return `${minutes}m ago`;
  }
  const hours = Math.round(minutes / 60);
  if (hours < 48) {
    return `${hours}h ago`;
  }
  const days = Math.round(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}

export function automationActivityLabel(
  eventType: AutomationEventType | string,
  status: "success" | "error" | string,
  createdAt: number,
): string {
  const when = formatRelativeTime(createdAt);
  if (status === "error") {
    return `Automation failed ${when}`;
  }

  switch (eventType) {
    case "request-notification":
      return `Request notification sent ${when}`;
    case "loan-approved":
      return `Approval notification sent ${when}`;
    case "loan-rejected":
      return `Rejection notification sent ${when}`;
    case "loan-returned":
      return `Return notification sent ${when}`;
    case "overdue-reminder":
      return `Overdue reminder sent ${when}`;
    default:
      return `Automation update ${when}`;
  }
}

export function statusLabel(status: LoanStatus): string {
  switch (status) {
    case "pending":
      return "Pending";
    case "approved":
      return "Approved";
    case "rejected":
      return "Rejected";
    case "returned":
      return "Returned";
  }
}
