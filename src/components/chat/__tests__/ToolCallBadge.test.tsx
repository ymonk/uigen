import { test, expect, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import { getToolLabel, ToolCallBadge } from "../ToolCallBadge";
import type { ToolInvocation } from "ai";

afterEach(() => {
  cleanup();
});

// --- getToolLabel ---

test("getToolLabel: str_replace_editor create", () => {
  expect(getToolLabel("str_replace_editor", { command: "create", path: "src/components/Button.tsx" }))
    .toBe("Creating Button.tsx");
});

test("getToolLabel: str_replace_editor str_replace", () => {
  expect(getToolLabel("str_replace_editor", { command: "str_replace", path: "src/App.tsx" }))
    .toBe("Editing App.tsx");
});

test("getToolLabel: str_replace_editor insert", () => {
  expect(getToolLabel("str_replace_editor", { command: "insert", path: "src/App.tsx" }))
    .toBe("Editing App.tsx");
});

test("getToolLabel: str_replace_editor view", () => {
  expect(getToolLabel("str_replace_editor", { command: "view", path: "src/utils/helpers.ts" }))
    .toBe("Reading helpers.ts");
});

test("getToolLabel: str_replace_editor undo_edit", () => {
  expect(getToolLabel("str_replace_editor", { command: "undo_edit", path: "src/App.tsx" }))
    .toBe("Undoing edit to App.tsx");
});

test("getToolLabel: file_manager rename", () => {
  expect(getToolLabel("file_manager", { command: "rename", path: "src/Old.tsx", new_path: "src/New.tsx" }))
    .toBe("Renaming Old.tsx → New.tsx");
});

test("getToolLabel: file_manager delete", () => {
  expect(getToolLabel("file_manager", { command: "delete", path: "src/Unused.tsx" }))
    .toBe("Deleting Unused.tsx");
});

test("getToolLabel: unknown tool falls back to tool name", () => {
  expect(getToolLabel("some_other_tool", {})).toBe("some_other_tool");
});

test("getToolLabel: uses only filename from nested path", () => {
  expect(getToolLabel("str_replace_editor", { command: "create", path: "a/b/c/Deep.tsx" }))
    .toBe("Creating Deep.tsx");
});

// --- ToolCallBadge rendering ---

function makeInvocation(overrides: Partial<ToolInvocation> = {}): ToolInvocation {
  return {
    toolCallId: "test-id",
    toolName: "str_replace_editor",
    args: { command: "create", path: "src/Button.tsx" },
    state: "call",
    ...overrides,
  } as ToolInvocation;
}

test("ToolCallBadge shows friendly label while loading", () => {
  render(<ToolCallBadge toolInvocation={makeInvocation({ state: "call" })} />);
  expect(screen.getByText("Creating Button.tsx")).toBeDefined();
});

test("ToolCallBadge shows friendly label after completion", () => {
  const invocation = makeInvocation({ state: "result", result: "ok" } as Partial<ToolInvocation>);
  render(<ToolCallBadge toolInvocation={invocation} />);
  expect(screen.getByText("Creating Button.tsx")).toBeDefined();
});

test("ToolCallBadge shows spinner when in-progress", () => {
  const { container } = render(<ToolCallBadge toolInvocation={makeInvocation({ state: "call" })} />);
  expect(container.querySelector(".animate-spin")).toBeTruthy();
});

test("ToolCallBadge shows green dot when done", () => {
  const invocation = makeInvocation({ state: "result", result: "ok" } as Partial<ToolInvocation>);
  const { container } = render(<ToolCallBadge toolInvocation={invocation} />);
  expect(container.querySelector(".bg-emerald-500")).toBeTruthy();
  expect(container.querySelector(".animate-spin")).toBeFalsy();
});

test("ToolCallBadge shows file_manager rename label", () => {
  render(
    <ToolCallBadge
      toolInvocation={makeInvocation({
        toolName: "file_manager",
        args: { command: "rename", path: "src/Old.tsx", new_path: "src/New.tsx" },
      })}
    />
  );
  expect(screen.getByText("Renaming Old.tsx → New.tsx")).toBeDefined();
});
