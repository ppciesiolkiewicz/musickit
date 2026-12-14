"use client";

import { useEffect } from "react";
import { hasBrowserAgentApi, registerAgentTools } from "@/lib/webmcp";
import { aiPrompt } from "../model/view";
import { currentView } from "./currentView";

/**
 * On every page (mounted in PageShell), where the browser has WebMCP: `get_current_view` tells the browser's AI what the
 * page shows now (the same words as the "Chat with AI" prompt), and `set_view` changes it, on the page itself.
 */
export default function CurrentViewTools() {
  useEffect(() => {
    if (!hasBrowserAgentApi()) return;
    return registerAgentTools([
      {
        name: "get_current_view",
        description: "What the attunr page shows now: the page, its view and the facts on the screen (chords, notes, frets), and the parameters set_view takes.",
        inputSchema: { type: "object", properties: {} },
        annotations: { readOnlyHint: true },
        execute: () => {
          const now = currentView();
          return now ? aiPrompt(now.view, window.location.origin) : "This page has no view to describe. Its exercise tools are in list_exercise_tools.";
        },
      },
      {
        name: "set_view",
        description: "Change what the attunr page shows, with the parameters get_current_view lists (strings, e.g. { \"root\": \"g\", \"quality\": \"min\" }). Parameters left out keep their value. The answer says what the page shows now.",
        inputSchema: { type: "object", properties: { query: { type: "object", description: "Parameter names and values, as in the page's links.", additionalProperties: { type: "string" } } }, required: ["query"] },
        execute: (input) => {
          const now = currentView();
          if (!now) return "This page has no view to change.";
          const raw = input.query && typeof input.query === "object" ? (input.query as Record<string, unknown>) : {};
          const query = Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, Array.isArray(v) ? v.join(",") : String(v)]));
          return now.apply?.(query) ?? "This page can't be changed from here.";
        },
      },
    ]);
  }, []);
  return null;
}
