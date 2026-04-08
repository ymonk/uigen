# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm run dev          # Start dev server (Turbopack) with node-compat shim
npm run build        # Production build
npm run lint         # ESLint
npm test             # Run Vitest tests
npm test -- path/to/file.test.ts  # Run a single test file
npm run setup        # Install deps + generate Prisma client + run migrations
npm run db:reset     # Reset and reseed the SQLite database
npx prisma studio    # Open Prisma GUI
```

The `NODE_OPTIONS='--require ./node-compat.cjs'` prefix in dev/build/start scripts is required to polyfill Node.js compatibility for the build.

## Environment

Copy `.env.example` to `.env`. Key variables:
- `ANTHROPIC_API_KEY` — if absent, the app falls back to a mock model (`src/lib/provider.ts`)
- `JWT_SECRET` — defaults to `dev-key` if unset
- `DATABASE_URL` — defaults to `file:./dev.db` (SQLite)

## Architecture

UIGen is an AI-powered React component generator. The user chats with Claude, which uses tools to create/edit files in a virtual filesystem that is rendered live in an iframe.

### Core Data Flow

```
User message → /api/chat (streaming) → Claude + tools → VirtualFileSystem
                                                              ↓
                                            PreviewFrame (Babel JSX → iframe)
                                                              ↑
                                            File changes broadcast via context
```

### Key Layers

**`src/app/api/chat/route.ts`** — Streaming chat endpoint. Receives messages + serialized filesystem state, injects system prompt, calls Claude with tools, streams back tool calls and text.

**`src/lib/tools/`** — AI tools exposed to Claude:
- `str_replace_editor` — creates/edits files with string replacement (like sed)
- `file_manager` — creates, moves, deletes files/directories

**`src/lib/file-system.ts`** — `VirtualFileSystem` class. In-memory file tree, serialized to JSON in the `Project.data` DB column on each save.

**`src/lib/transform/`** — Babel-based JSX transformer that runs in the browser to transpile the virtual filesystem's `.tsx` files for the preview iframe.

**`src/lib/contexts/`** — Two React contexts:
- `ChatContext` — message history, project ID, persistence to DB
- `FileSystemContext` — virtual filesystem state, synced with AI tool output

**`src/lib/prompts/`** — System prompts sent to Claude. Edit here to change AI behavior.

**`src/actions/`** — Next.js server actions for auth (sign-in, sign-up, sign-out) and project management (create, load, save).

### Authentication

JWT stored in an httpOnly cookie. `src/middleware.ts` validates sessions. `src/lib/auth.ts` handles JWT sign/verify and session extraction.

### Project Persistence

`Project` model stores the entire workspace as two JSON blobs:
- `messages` — full chat history
- `data` — serialized `VirtualFileSystem` state

Projects belong to an optional `User` (anonymous use is supported).

### Preview Rendering

`src/components/preview/PreviewFrame.tsx` watches `FileSystemContext` for changes, transpiles all `.tsx`/`.jsx` files with Babel in the browser, and injects them into a sandboxed iframe. The entry point is always `App.tsx`.

### Testing

Tests live alongside source in `__tests__/` subdirectories. Vitest + React Testing Library with jsdom. Path aliases (`@/*`) are resolved via `vite-tsconfig-paths`.