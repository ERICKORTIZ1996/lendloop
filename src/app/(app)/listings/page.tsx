"use client";

import { useMutation, useQuery } from "convex/react";
import { useState } from "react";
import { api } from "../../../../convex/_generated/api";
import type { Id } from "../../../../convex/_generated/dataModel";
import {
  TOOL_CATEGORIES,
  TOOL_CONDITIONS,
  type ToolCategory,
  type ToolCondition,
} from "@/domain/types";
import { formatCategory } from "@/lib/format";

const emptyForm = {
  name: "",
  category: "diy" as ToolCategory,
  condition: "good" as ToolCondition,
  description: "",
};

export default function ListingsPage() {
  const currentUser = useQuery(api.users.current);
  const tools = useQuery(api.tools.listMine, currentUser ? {} : "skip");
  const createTool = useMutation(api.tools.create);
  const updateTool = useMutation(api.tools.update);
  const removeTool = useMutation(api.tools.remove);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function saveTool() {
    setError(null);
    try {
      if (editingId) {
        const current = tools?.find((tool) => tool._id === editingId);
        await updateTool({
          toolId: editingId as Id<"tools">,
          ...form,
          listed: current?.listed ?? true,
        });
      } else {
        await createTool(form);
      }
      setForm(emptyForm);
      setEditingId(null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to save tool.");
    }
  }

  return (
    <section className="grid gap-8 lg:grid-cols-[320px_1fr]">
      <form
        className="h-fit space-y-3 rounded-2xl border border-stone-200 bg-[#fffcf8] p-5"
        onSubmit={(event) => {
          event.preventDefault();
          void saveTool();
        }}
      >
        <h1 className="text-xl font-semibold text-stone-900">
          {editingId ? "Edit listing" : "New listing"}
        </h1>
        <input
          required
          placeholder="Tool name"
          value={form.name}
          onChange={(event) => setForm({ ...form, name: event.target.value })}
          className="w-full rounded-lg border border-stone-300 px-3 py-2"
        />
        <select
          value={form.category}
          onChange={(event) =>
            setForm({ ...form, category: event.target.value as ToolCategory })
          }
          className="w-full rounded-lg border border-stone-300 px-3 py-2"
        >
          {TOOL_CATEGORIES.map((category) => (
            <option key={category} value={category}>
              {formatCategory(category)}
            </option>
          ))}
        </select>
        <select
          value={form.condition}
          onChange={(event) =>
            setForm({ ...form, condition: event.target.value as ToolCondition })
          }
          className="w-full rounded-lg border border-stone-300 px-3 py-2"
        >
          {TOOL_CONDITIONS.map((condition) => (
            <option key={condition} value={condition}>
              {condition}
            </option>
          ))}
        </select>
        <textarea
          placeholder="Short description"
          value={form.description}
          onChange={(event) =>
            setForm({ ...form, description: event.target.value })
          }
          className="min-h-24 w-full rounded-lg border border-stone-300 px-3 py-2"
        />
        <button
          type="submit"
          className="w-full rounded-full bg-[#1f4d3a] px-4 py-2 text-sm font-medium text-white"
        >
          {editingId ? "Save changes" : "Publish listing"}
        </button>
        {error ? <p className="text-sm text-rose-700">{error}</p> : null}
      </form>

      <div className="space-y-4">
        <h2 className="text-2xl font-semibold text-stone-900">My Listings</h2>
        {tools === undefined ? (
          <p className="text-sm text-stone-500">Loading your tools…</p>
        ) : tools.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-stone-300 bg-white px-6 py-10 text-center text-stone-500">
            You have not listed any tools yet.
          </p>
        ) : (
          <ul className="space-y-3">
            {tools.map((tool) => (
              <li
                key={tool._id}
                className="rounded-2xl border border-stone-200 bg-[#fffcf8] p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-medium text-stone-900">{tool.name}</p>
                    <p className="mt-1 text-sm text-stone-500">
                      {formatCategory(tool.category)} · {tool.condition}
                    </p>
                  </div>
                  <span className="text-xs text-stone-500">
                    {tool.listed ? "Listed" : "Hidden"}
                  </span>
                </div>
                <p className="mt-3 text-sm text-stone-600">
                  {tool.description || "No description provided."}
                </p>
                <div className="mt-4 flex gap-2">
                  <button
                    className="rounded-full border border-stone-300 px-3 py-1.5 text-sm"
                    onClick={() => {
                      setEditingId(tool._id);
                      setForm({
                        name: tool.name,
                        category: tool.category,
                        condition: tool.condition,
                        description: tool.description,
                      });
                    }}
                  >
                    Edit
                  </button>
                  <button
                    className="rounded-full border border-stone-300 px-3 py-1.5 text-sm"
                    onClick={() =>
                      void updateTool({
                        toolId: tool._id,
                        name: tool.name,
                        category: tool.category,
                        condition: tool.condition,
                        description: tool.description,
                        listed: !tool.listed,
                      })
                    }
                  >
                    {tool.listed ? "Hide" : "Show"}
                  </button>
                  <button
                    className="rounded-full border border-rose-200 px-3 py-1.5 text-sm text-rose-700"
                    onClick={() => void removeTool({ toolId: tool._id })}
                  >
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
