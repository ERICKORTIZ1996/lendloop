import {
  isAutomationEventType,
  isLoanStatus,
  isToolCategory,
  type AutomationEventType,
  type LoanStatus,
  type N8nWebhookPayload,
  type OverdueLoanRecord,
  type PublicToolListing,
  type ToolCategory,
} from "./types";

export interface ToolRecordLike {
  id?: string;
  _id?: string;
  name: string;
  category: string;
  description?: string;
  ownerId?: string;
  ownerName?: string;
  ownerEmail?: string;
  condition?: string;
  trustedLender?: boolean;
}

export interface LoanNotificationSource {
  eventType: string;
  loanId: string;
  toolName: string;
  startDate: string;
  endDate: string;
  status: string;
  borrowerEmail?: string;
  borrowerName?: string;
  ownerEmail?: string;
  ownerName?: string;
  notes?: string;
}

export interface OverdueLoanSource {
  loanId: string;
  toolName: string;
  dueDate: string;
  daysOverdue: number;
  borrowerHandle: string;
  reminderCount: number;
  borrowerEmail?: string;
  borrowerName?: string;
  ownerEmail?: string;
}

function requireNonEmpty(value: string, field: string): string {
  const trimmed = value.trim();
  if (!trimmed) {
    throw new Error(`${field} is required.`);
  }
  return trimmed;
}

export function toPublicToolListing(tool: ToolRecordLike): PublicToolListing {
  const id = requireNonEmpty(tool.id ?? tool._id ?? "", "id");
  const name = requireNonEmpty(tool.name, "name");
  if (!isToolCategory(tool.category)) {
    throw new Error("category is invalid.");
  }

  return {
    id,
    name,
    category: tool.category,
  };
}

export function toN8nWebhookPayload(
  source: LoanNotificationSource,
): N8nWebhookPayload {
  if (!isAutomationEventType(source.eventType)) {
    throw new Error("eventType is invalid.");
  }
  if (!isLoanStatus(source.status)) {
    throw new Error("status is invalid.");
  }

  return {
    eventType: source.eventType,
    loanId: requireNonEmpty(source.loanId, "loanId"),
    toolName: requireNonEmpty(source.toolName, "toolName"),
    startDate: requireNonEmpty(source.startDate, "startDate"),
    endDate: requireNonEmpty(source.endDate, "endDate"),
    status: source.status,
  };
}

export function toOverdueLoanRecord(
  source: OverdueLoanSource,
): OverdueLoanRecord {
  if (!Number.isInteger(source.daysOverdue) || source.daysOverdue < 1) {
    throw new Error("daysOverdue must be a positive integer.");
  }
  if (!Number.isInteger(source.reminderCount) || source.reminderCount < 0) {
    throw new Error("reminderCount must be a non-negative integer.");
  }

  return {
    loanId: requireNonEmpty(source.loanId, "loanId"),
    toolName: requireNonEmpty(source.toolName, "toolName"),
    dueDate: requireNonEmpty(source.dueDate, "dueDate"),
    daysOverdue: source.daysOverdue,
    borrowerHandle: requireNonEmpty(source.borrowerHandle, "borrowerHandle"),
    reminderCount: source.reminderCount,
  };
}

export function publicListingKeys(): ReadonlyArray<keyof PublicToolListing> {
  return ["id", "name", "category"];
}

export function n8nPayloadKeys(): ReadonlyArray<keyof N8nWebhookPayload> {
  return ["eventType", "loanId", "toolName", "startDate", "endDate", "status"];
}

export type { AutomationEventType, LoanStatus, ToolCategory };
