# AI Writer — Gap Analysis and Completion Plan

Prepared for the client brief: *AI Writer — Professional Expansion & Development Requirements*.

This document compares the brief with the current application. It lists what exists, what is missing, and how to complete the work. No code has been changed.

---

## 1. What was reviewed

- Frontend: `server/` (React 18 + Vite + TypeScript + CodeMirror 6 + Tailwind)
- Backend: `client/` (Express + WebSocket + Anthropic SDK, Node.js)
- Build output: `dist/`
- Current version string: **1.8.1** in package files, shown as **0.5 Alpha** in the UI
- No test files and no git history are present in the project folder

Note on naming: the `client/` folder is the Express server and the `server/` folder is the React frontend. The names are reversed, but the app works as built.

---

## 2. Important finding: the stated baseline does not match the code

The brief says the current app has **grammar correction, emoji enhancement, rewriting and tone adjustments**.

The code does **not** have these as features. It has one free-form AI chat panel (`✦` button). The user can type "fix the grammar" or "add emojis" into the chat and read the answer, but the answer cannot be applied to the document with one click. There are no grammar, rewrite, tone, emoji, expand, summarize or translate tools in the interface, and no AI endpoints for them.

So these items are not "existing tools to enhance". They must be built as new features. This is the largest difference between the brief and the product.

---

## 3. What the application has today

| Area | What exists |
|---|---|
| Editing | CodeMirror 6 markdown editor with WYSIWYG-style markup hiding. Headings H1–H6, paragraph, blockquote, bold, italic, underline, strikethrough, bullet / numbered / checkbox lists, horizontal rule, link dialog. GFM syntax is enabled (tables, task lists, sub/superscript). |
| Files | Opens and saves local `.md` files with YAML frontmatter (title, author, status, project, tags, dates). File browser modal, create new file, search filter, recent files. |
| Tabs | Multi-file tabs, drag to reorder, `⌘W` close, `⌘T` open. |
| Saving | Autosave after ~1 second, `⌘S` / `Ctrl+S` force save, "Saving… / Saved" indicator, save on unmount. |
| Live sync | File watcher (chokidar) + WebSocket. External edits reload the file or show a "Reload" toast when there are unsaved changes. |
| Document info | Side panel for metadata and tags, copy path, "View in Finder" (macOS only). |
| AI | One chat widget. Sends full document + selected text as context to Claude (default `claude-haiku-4-5`, max 1024 tokens, streaming). Hidden if `ANTHROPIC_API_KEY` is not set. |
| Backend | `GET/PUT /api/document`, `POST /api/document/new`, `GET /api/browse`, `GET/POST /api/chat`, `GET /api/health`, `POST /api/reveal`, `POST /api/feedback`. |
| Look and feel | Tailwind design tokens (colors, type scale), warm stone editor theme, Inter font. Landing page with recent files. |

---

## 4. Requirement-by-requirement comparison

Legend: **Done** = works today in the code. **Partial** = a base exists but key parts are missing. **Missing** = no code found.

### 02 Advanced AI writing features

| Requirement | Status | Notes |
|---|---|---|
| Advanced grammar, spelling, punctuation correction | Missing (as a tool) | Only browser spellcheck and free chat |
| Professional rewriting / paraphrasing | Missing (as a tool) | Only free chat |
| Expansion, condensation, summarization, readability | Missing | — |
| Tone and style presets (formal, casual, academic, technical, persuasive) | Missing | — |
| Emoji insertion and removal | Missing | — |
| Translation and localization | Missing | — |
| Vocabulary, paragraph organization, auto-formatting | Missing | — |
| Consistency checks (terminology, voice) | Missing | — |
| Remove repetition, notes to polished text | Missing | — |
| Custom instructions and context-aware suggestions | Partial | Chat accepts free text, but has no custom instruction settings per action |
| Selected-text AI operation without touching other content | Missing | Chat sees the selection but cannot write back |
| Inspect and reverse AI changes | Missing | No diff view, no revert |

### 03 Professional document creation

| Requirement | Status | Notes |
|---|---|---|
| Generate structured documents from a prompt | Missing | — |
| Document types (letters, resumes, articles, proposals, guides, etc.) | Missing | — |
| Purpose, audience, tone, length interpretation | Missing | — |
| Outline, headings, sections | Missing | — |
| Lists, tables, images, page breaks in output | Missing | No table tool or image support in the editor |
| Consistent typography, margins, styles, page layout | Missing | Editor has no page model |
| Reusable templates, auto table of contents, headers, footers, page numbers | Missing | — |
| Preview, manual editing, section regeneration, document-wide refinement | Missing | — |
| Genuine DOCX and PDF export | Missing | No export of any kind |
| TXT and Markdown export | Missing | Files are already `.md` on disk, but there is no export/download action |
| Editable DOCX, layout preserved on export | Missing | — |

### 04 Intelligent document editor

| Requirement | Status | Notes |
|---|---|---|
| Rich-text editing, headings, lists | Done | Markdown-based, not HTML-rich |
| Tables | Partial | Parsed as Markdown, no insert/edit table UI |
| Search and replace | Missing | — |
| Inline grammar and style suggestions | Missing | Browser spellcheck only |
| Selected-text rewriting | Missing | — |
| Original vs revised comparison with accept / reject / regenerate | Missing | — |
| Undo / redo | Done | CodeMirror history |
| Autosave | Done | 1-second debounce |
| Version history and recovery | Missing | No snapshots, no backups |
| Word and character counts | Missing (not shown) | Data is computed for the chat context but not displayed |
| Outline navigation | Missing | — |
| Distraction-free mode | Partial | Toolbar can be collapsed; nothing else |
| Context-aware AI assistant that edits the document | Partial | Chat understands the document; it cannot change it |
| Scoped edits to selection or section | Missing | — |

### 05 AI research and writing assistance

| Requirement | Status | Notes |
|---|---|---|
| Research user topics using online sources | Missing | No search or web tool |
| Research-informed outlines | Missing | — |
| Collect, summarize and organize sources and notes | Missing | — |
| Extract key information with source references | Missing | — |
| Citations and common citation styles | Missing | — |
| Flag claims needing verification; separate sourced facts from AI text | Missing | — |
| Structured research reports | Missing | — |
| Never fabricate citations; inspectable sources | Missing | Must be designed into the new research module |

### 06 File upload, analysis and modification

| Requirement | Status | Notes |
|---|---|---|
| Upload PDF, DOCX, TXT, MD (RTF optional) | Missing | No upload route, no multipart parsing, no size or type validation |
| Extract and analyze content | Missing | — |
| Summarize long documents or sections | Missing | — |
| Rewrite, correct, restructure existing writing | Missing | — |
| Translate whole documents with structure kept | Missing | — |
| Compare document versions | Missing | — |
| Merge several documents | Missing | — |
| Use uploaded files as reference for new writing | Missing | — |
| Convert between formats | Missing | — |
| Preserve originals; save results as new files | Missing | — |
| Validate uploads, show clear errors | Missing | — |
| Progress feedback for long jobs, clean temp files | Missing | No job system, no temp folder |
| Safe handling, no unnecessary retention | Missing | Must be part of the upload module design |

### 07 Long-form writing and content organization

| Requirement | Status | Notes |
|---|---|---|
| AI outlines that can be reordered and expanded | Missing | — |
| Chapter / section / subsection management | Partial | Headings exist in text, but there is no structure tree |
| Outline-to-document generation, section regeneration | Missing | — |
| Consistent terminology, voice, narrative flow | Missing | — |
| Restructure and reorganize long documents | Missing | — |
| Introduction and conclusion generation | Missing | — |
| Folders or projects for documents and drafts | Partial | Frontmatter has a `project` text field; no project view or folders |
| Saved writing preferences, reusable prompts, templates | Missing | — |
| Long-document context handling, reviewable edits | Missing | Chat sends the entire document every time; this will hit model limits on long files |

### 08 User interface and experience

| Requirement | Status | Notes |
|---|---|---|
| Recommended navigation (Writing, Documents, Research, File Tools, Workspace) | Missing | Current app has a single editor view + chat bubble. There is no sidebar, no sections, no tool menu |
| Consistent design system, typography, spacing | Done | Tailwind tokens + shared components |
| Responsive layouts | Partial | Works in browser; desktop-first, not tested for small screens |
| Prompt interface for document creation | Missing | — |
| Inline AI actions, uploads, previews, exports | Missing | — |
| Loading, success, error and recovery states | Partial | Loading and save states exist; no job progress, no recovery flow |
| Branding | Mismatch | UI says "My Editor"; the brief/product name is "AI Writer" |

---

## 5. Summary of gaps

**Reusable foundation (keep it):**
- Express server structure with route modules (`client/routes/*`) and WebSocket live sync
- Atomic markdown file read/write with frontmatter (`client/lib/documents.js`)
- CodeMirror editor plus a clean command layer (`EditorHandle`) that toolbar and AI actions can call
- React app shell, header/tabs, file browser, doc info, toasts, design tokens
- Anthropic SDK integration with streaming SSE and configurable model / base URL

**Biggest missing blocks:**
1. **AI action layer** — one tool system (grammar, rewrite, tone, expand, summarize, translate, emoji, custom instructions) with apply / undo and diff review.
2. **Document generation and export service** — structured document model, templates, preview, and real DOCX/PDF output.
3. **App shell navigation** — sidebar with Writing / Documents / Research / File Tools / Workspace sections.
4. **File processing pipeline** — upload, parsing (PDF, DOCX, MD, TXT), background jobs with progress, temp cleanup.
5. **Research module** — web search, source store, citations, fact-verification flags.
6. **Long-form workspace** — projects/folders, outline tree, version history, saved prompts/templates.
7. **Quality layer** — tests, export checks, error handling, logging.

The current app covers perhaps 15–20% of the brief. Most of that is the editor and file handling groundwork, which is good news: the architecture is small and clean, and new modules can be added without a rewrite.

---

## 6. How to complete it

The brief already defines five phases. This plan keeps them and maps work to the current code.

### Phase 1 — Advanced writing tools
**Goal:** Selected-text AI actions that edit the document directly and can be undone.

- Add a backend `ai` service module that wraps the Anthropic client (shared by chat, actions and later modules). Move model/prompt config into one place.
- Add `POST /api/ai/action` with a typed action list: `grammar`, `rewrite`, `paraphrase`, `expand`, `condense`, `summarize`, `tone`, `translate`, `emoji`, `format`, `vocabulary`, `dedupe`, `notes-to-prose`, `consistency`, `custom`. Each returns structured JSON (revised text + change notes), not free prose. Raise `max_tokens` for long selections.
- Add a floating selection toolbar / command menu in the editor (use CodeMirror's selection and `EditorHandle`, no editor replacement).
- Add a review panel: original vs revised diff (use `diff-match-patch` or CodeMirror's merge view), with **Accept**, **Reject**, **Regenerate**, and **Undo last AI edit**.
- Add a scoped apply step that replaces only the selected range (CodeMirror transaction), keeps unrelated text untouched, and saves through the existing autosave path.
- Add "Custom instructions" field stored in user preferences.
- Update the chat widget so it *proposes* an edit the user can apply, instead of only answering in chat.

**Depends on:** existing `chat.js`, `Editor.tsx`, `editor-types.ts`, `useDocument.ts`.

### Phase 2 — Professional document creation
**Goal:** Generate complete documents and export usable DOCX/PDF.

- Add a `document-model` module: a JSON structure (title, metadata, blocks: heading, paragraph, list, table, image, page break, quote) with validation. AI returns JSON that must match this schema (use `zod`).
- Generation pipeline: prompt → outline JSON → user edits outline → section-by-section content JSON → assembled markdown in a new `.md` file.
- Templates: store in `templates/` as JSON/Markdown files plus built-in presets (letter, resume, cover letter, proposal, report, article, guide, essay, research paper). Template picker screen.
- Preview: render markdown + blocks into a paged preview (HTML/CSS page view) before export.
- Export service (server side, new `client/services/export/`):
  - DOCX: `docx` library — styles, headings, numbering, tables, page breaks, headers, footers, page numbers. Editable output.
  - PDF: `pdfkit` or Playwright (Chromium) from the print HTML. Playwright gives the closest match to preview; `pdfkit` is lighter but needs manual layout.
  - TXT and Markdown: direct from the document model/markdown.
- Add `POST /api/export` (returns file or temp download), saved beside the original or to an exports folder.
- Add export dialog in the UI (format, options: TOC, header/footer, page numbers) with progress and error states.

**Depends on:** Phase 1 AI service; tab/file infrastructure; plus new libraries `docx`, `pdfkit` or `playwright`, `marked` or `markdown-it`, `zod`.

### Phase 3 — File processing and intelligent editing
**Goal:** Import, analyze and transform files safely.

- Add upload route using `multer` (disk storage in a dedicated temp folder, type allowlist, size limit e.g. 20 MB, filename sanitizing, cleanup on completion or timeout).
- Parsers: `pdf-parse` (PDF text), `mammoth` (DOCX to HTML/Markdown), plain read for TXT/MD, `rtf-parser` if RTF is kept.
- Imported file becomes a new `.md` document; the original file stays untouched in its own folder.
- Background jobs: small in-process queue (or `bullmq` + Redis if persistence is wanted) with job IDs, progress, SSE/polling status endpoint. UI shows progress bar and cancel.
- Operations built on the Phase 1 action service: summarize, rewrite, translate, restructure, merge, convert, compare (diff via `diff-match-patch`), generate new writing from references.
- Merge/compare UI under the new File Tools section.

**Depends on:** Phase 1 service; new libraries `multer`, `pdf-parse`, `mammoth`, diff library.

### Phase 4 — Research and long-form writing
**Goal:** Source-grounded research and multi-chapter projects.

- Research module: a provider setting for web search (e.g. a search API or Anthropic's web search tool), a `sources` store on disk per project (URL, title, excerpt, fetched date), and a notes store.
- Every research output keeps source IDs. Citations render from the source store only — never from model text — with clear "unverified" labels for AI-only claims. Clicking a citation opens the source excerpt.
- Citation formatting for common styles (APA, MLA, Chicago, IEEE) from structured source metadata.
- Research UI: topic → search → select sources → summaries → outline → insert citations into editor.
- Outline tree: parse headings from Markdown into a reorderable outline panel; regenerate a single section by writing it back to its heading range.
- Long-document context: chunk by section, send only relevant sections + a project style sheet (terminology, voice, audience). Avoid sending whole documents.
- Workspace: projects as folders on disk with metadata; saved prompts and templates in `localStorage` or a workspace config file.
- Version history: save a snapshot of each document in a hidden `.versions/` folder on save (time or count limit) and add a restore dialog. This also gives recovery.

**Depends on:** Phase 1–3; new libraries for Markdown AST (`remark`/`unified` or reuse Lezer tree), citation formatting.

### Phase 5 — UI refinement and quality
**Goal:** One clear workspace and proven output quality.

- Add left sidebar navigation matching the brief: Writing, Documents, Research, File Tools, Workspace. Keep the editor as the center view; tools open as panels/dialogs, not separate pages where possible.
- Rename the product to the brief's name (or agree on a name with the client).
- Add visible word/character count, outline sidebar, search and replace, table tool, distraction-free mode.
- Check responsive behavior and keyboard accessibility.
- Performance pass on large files and long AI responses.
- Automated tests (`vitest` for frontend logic and services, `supertest` for API routes): AI action parsing/validation, scoped replace logic, document model validation, DOCX/PDF export smoke tests (file exists, opens, key text present), upload validation, merge/diff.
- Manual export checklist: generate one representative document per main type, open DOCX in Word/LibreOffice and PDF in a viewer; confirm tables, lists, page breaks, headers/footers, page numbers.

---

## 7. Fit with the current editor

- **Keep CodeMirror.** It should stay the editing surface. AI actions plug in through `EditorHandle` and CodeMirror transactions; no rich-text editor replacement is needed.
- **Add `replaceRange(from, to, text)` and `getRange()`** to `EditorHandle` so AI edits are exact and reversible (CodeMirror history already gives undo).
- **Split the backend folders** into clearer modules (`routes/`, `services/ai`, `services/files`, `services/export`, `services/research`, `jobs/`) while keeping existing endpoints backward compatible.
- **Frontmatter adds fields** for project, template, source list, and AI-edit metadata — existing files keep working.
- **Model config**: keep `ANTHROPIC_API_KEY`, `ANTHROPIC_BASE_URL`, `ANTHROPIC_MODEL`; add per-task model settings if needed. Raise the 1024-token limit for generation tasks.

---

## 8. Technical limitations and risks

| Risk | Impact | Handling |
|---|---|---|
| Brief says grammar/rewrite/tone/emoji tools already exist; they do not | Scope and effort are larger than the brief's "baseline" describes | Agree with the client that Phase 1 builds these tools from scratch |
| DOCX/PDF fidelity | Exports that do not match preview or break in Word | Use a single document model, dedicated libraries, and an export test document set |
| PDF generation weight | Playwright adds a large browser dependency; `pdfkit` needs manual layout | Decide early: exact layout (Playwright) vs light install (pdfkit) |
| Long documents exceed model context and output limits | Omitted content, cut-off generation | Section-by-section chunking, outline-first flow, higher `max_tokens` only where needed |
| AI citations hallucinated | Wrong sources in client research work | Citations generated only from the stored source list, with source IDs and excerpts |
| File parsing edge cases (scanned PDFs, complex DOCX, RTF) | Empty or poor extraction | Clear errors, text-length checks, RTF only if reliable |
| macOS-only "View in Finder" | Fails on Windows/Linux | Make it cross-platform or hide on other systems |
| No auth, arbitrary local paths | Acceptable for a personal local tool; must not be exposed to a network | Bind to localhost only, keep upload validation and temp cleanup |
| Express JSON body limit (100 KB default) | Large document sends fail | Raise limit for the AI/document routes with size checks |
| No tests, no git history | Regressions are easy, changes hard to track | Start version control and add tests in Phase 5 (or earlier for export/AI parsing) |

---

## 9. Suggested order and relative size

| Phase | Scope | Relative size |
|---|---|---|
| 1 | Advanced writing tools + apply/undo/diff | Medium |
| 2 | Document generation + templates + DOCX/PDF/TXT/MD export | Large |
| 3 | Upload, parsing, jobs, file operations | Large |
| 4 | Research, citations, outline tree, projects, version history | Large |
| 5 | Navigation, editor extras, tests, polish | Medium |

Phase 2 can start in parallel with the tail of Phase 1 if the document model is agreed first. Phase 4 needs the job queue and AI service from Phases 1 and 3.

---

## 10. Decisions to confirm with the client before building

1. Confirm that grammar, rewrite, tone, emoji and translate tools are **new work** (not existing features).
2. PDF method: exact layout with a bundled browser engine, or lighter generation with simpler layout.
3. Which search provider or AI web-search option to use for research (cost and key requirements).
4. Whether RTF input is required.
5. Product name and branding: keep "My Editor" or change to "AI Writer" (or another name).
6. Target platforms: macOS only, or Windows/Linux too.
7. Expected document sizes and PDF/DOCX file size limits for upload.
