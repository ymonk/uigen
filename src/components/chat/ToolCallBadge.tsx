"use client";

import { Loader2 } from "lucide-react";
import type { ToolInvocation } from "ai";

type StrReplaceArgs = { command: string; path: string; new_path?: string };
type FileManagerArgs = { command: string; path: string; new_path?: string };

export function getToolLabel(toolName: string, args: Record<string, unknown>): string {
  const filename = (path: unknown) =>
    typeof path === "string" ? path.split("/").pop() ?? path : "";

  if (toolName === "str_replace_editor") {
    const { command, path } = args as StrReplaceArgs;
    const name = filename(path);
    switch (command) {
      case "create":     return `Creating ${name}`;
      case "str_replace":
      case "insert":     return `Editing ${name}`;
      case "view":       return `Reading ${name}`;
      case "undo_edit":  return `Undoing edit to ${name}`;
    }
  }

  if (toolName === "file_manager") {
    const { command, path, new_path } = args as FileManagerArgs;
    const name = filename(path);
    if (command === "rename" && new_path) {
      return `Renaming ${name} → ${filename(new_path)}`;
    }
    if (command === "delete") return `Deleting ${name}`;
  }

  return toolName;
}

interface ToolCallBadgeProps {
  toolInvocation: ToolInvocation;
}

export function ToolCallBadge({ toolInvocation }: ToolCallBadgeProps) {
  const { toolName, args, state } = toolInvocation;
  const label = getToolLabel(toolName, args as Record<string, unknown>);
  const done = state === "result" && "result" in toolInvocation && toolInvocation.result;

  return (
    <div className="inline-flex items-center gap-2 mt-2 px-3 py-1.5 bg-neutral-50 rounded-lg text-xs font-mono border border-neutral-200">
      {done ? (
        <div className="w-2 h-2 rounded-full bg-emerald-500" />
      ) : (
        <Loader2 className="w-3 h-3 animate-spin text-blue-600" />
      )}
      <span className="text-neutral-700">{label}</span>
    </div>
  );
}
