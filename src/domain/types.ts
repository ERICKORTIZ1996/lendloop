export const TOOL_CATEGORIES = [
  "power-tools",
  "garden",
  "kitchen",
  "camping",
  "automotive",
  "diy",
  "other",
] as const;

export type ToolCategory = (typeof TOOL_CATEGORIES)[number];

export const TOOL_CONDITIONS = ["new", "like-new", "good", "fair"] as const;

export type ToolCondition = (typeof TOOL_CONDITIONS)[number];

export const LOAN_STATUSES = [
  "pending",
  "approved",
  "rejected",
  "returned",
] as const;

export type LoanStatus = (typeof LOAN_STATUSES)[number];

export const USER_ROLES = ["user", "admin"] as const;

export type UserRole = (typeof USER_ROLES)[number];

export const AUTOMATION_EVENT_TYPES = [
  "request-notification",
  "loan-approved",
  "loan-rejected",
  "loan-returned",
  "overdue-reminder",
] as const;

export type AutomationEventType = (typeof AUTOMATION_EVENT_TYPES)[number];

export const AUTOMATION_EVENT_STATUSES = ["success", "error"] as const;

export type AutomationEventStatus = (typeof AUTOMATION_EVENT_STATUSES)[number];

export type IsoDate = string;

export interface DateRange {
  startDate: IsoDate;
  endDate: IsoDate;
}

export interface PublicToolListing {
  id: string;
  name: string;
  category: ToolCategory;
}

export interface N8nWebhookPayload {
  eventType: AutomationEventType;
  loanId: string;
  toolName: string;
  startDate: IsoDate;
  endDate: IsoDate;
  status: LoanStatus;
}

export interface OverdueLoanRecord {
  loanId: string;
  toolName: string;
  dueDate: IsoDate;
  daysOverdue: number;
  borrowerHandle: string;
  reminderCount: number;
}

export interface ReminderStatusPayload {
  idempotencyKey: string;
  loanId: string;
  reminderDate: IsoDate;
  status: "sent" | "failed";
}

export function isToolCategory(value: string): value is ToolCategory {
  return (TOOL_CATEGORIES as readonly string[]).includes(value);
}

export function isToolCondition(value: string): value is ToolCondition {
  return (TOOL_CONDITIONS as readonly string[]).includes(value);
}

export function isLoanStatus(value: string): value is LoanStatus {
  return (LOAN_STATUSES as readonly string[]).includes(value);
}

export function isUserRole(value: string): value is UserRole {
  return (USER_ROLES as readonly string[]).includes(value);
}

export function isAutomationEventType(
  value: string,
): value is AutomationEventType {
  return (AUTOMATION_EVENT_TYPES as readonly string[]).includes(value);
}
