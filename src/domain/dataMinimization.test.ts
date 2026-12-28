import { describe, expect, it } from "vitest";
import {
  n8nPayloadKeys,
  publicListingKeys,
  toN8nWebhookPayload,
  toOverdueLoanRecord,
  toPublicToolListing,
} from "./dataMinimization";

describe("data minimization mappers", () => {
  it("projects public tool listings to id, name, and category only", () => {
    const listing = toPublicToolListing({
      _id: "tool_1",
      name: "Circular saw",
      category: "power-tools",
      description: "Owner lives at 12 Secret Lane",
      ownerId: "user_owner",
      ownerName: "Ada Lovelace",
      ownerEmail: "ada@example.com",
      condition: "good",
      trustedLender: true,
    });

    expect(listing).toEqual({
      id: "tool_1",
      name: "Circular saw",
      category: "power-tools",
    });
    expect(Object.keys(listing).sort()).toEqual([...publicListingKeys()].sort());
    expect(JSON.stringify(listing)).not.toMatch(/Ada|example.com|Secret|user_owner/);
  });

  it("rejects public listings with invalid categories", () => {
    expect(() =>
      toPublicToolListing({
        id: "tool_1",
        name: "Mystery item",
        category: "weapons",
      }),
    ).toThrow(/category/);
  });

  it("strips PII from n8n webhook payloads", () => {
    const payload = toN8nWebhookPayload({
      eventType: "request-notification",
      loanId: "loan_1",
      toolName: "Tent",
      startDate: "2026-05-01",
      endDate: "2026-05-03",
      status: "pending",
      borrowerEmail: "borrower@example.com",
      borrowerName: "Grace Hopper",
      ownerEmail: "owner@example.com",
      ownerName: "Owner Name",
      notes: "Please leave at the side door",
    });

    expect(payload).toEqual({
      eventType: "request-notification",
      loanId: "loan_1",
      toolName: "Tent",
      startDate: "2026-05-01",
      endDate: "2026-05-03",
      status: "pending",
    });
    expect(Object.keys(payload).sort()).toEqual([...n8nPayloadKeys()].sort());
    expect(JSON.stringify(payload)).not.toMatch(
      /example.com|Grace|Owner Name|side door/,
    );
  });

  it("returns only the overdue reminder fields required by n8n", () => {
    const record = toOverdueLoanRecord({
      loanId: "loan_9",
      toolName: "Ladder",
      dueDate: "2026-04-01",
      daysOverdue: 4,
      borrowerHandle: "sam",
      reminderCount: 2,
      borrowerEmail: "sam@example.com",
      borrowerName: "Sam Borrower",
      ownerEmail: "owner@example.com",
    });

    expect(record).toEqual({
      loanId: "loan_9",
      toolName: "Ladder",
      dueDate: "2026-04-01",
      daysOverdue: 4,
      borrowerHandle: "sam",
      reminderCount: 2,
    });
    expect(JSON.stringify(record)).not.toMatch(/example.com|Sam Borrower/);
  });
});
