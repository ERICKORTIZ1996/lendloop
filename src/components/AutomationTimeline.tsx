import { automationActivityLabel } from "@/lib/format";

export interface AutomationEventView {
  _id: string;
  eventType: string;
  status: string;
  message: string;
  createdAt: number;
}

export function AutomationTimeline({
  events,
}: {
  events: AutomationEventView[];
}) {
  if (events.length === 0) {
    return (
      <p className="text-sm text-stone-500">No automation activity yet.</p>
    );
  }

  return (
    <ol className="space-y-2">
      {events.map((event) => (
        <li key={event._id} className="flex items-start gap-2 text-sm">
          <span
            className={`mt-1 h-2 w-2 rounded-full ${
              event.status === "success" ? "bg-emerald-600" : "bg-rose-500"
            }`}
          />
          <span className="text-stone-600">
            {automationActivityLabel(event.eventType, event.status, event.createdAt)}
          </span>
        </li>
      ))}
    </ol>
  );
}
