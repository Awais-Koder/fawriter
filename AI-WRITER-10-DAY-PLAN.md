# AI Writer — 10-Day Delivery Plan

**Reference:** Client brief — *AI Writer — Professional Expansion & Development Requirements*
**Duration:** 10 working days, divided into 5 milestones of 2 days each.
**Team:** 1 developer.
**Scope:** Writing, Documents, Research, File Tools, Local Workspace. Out of scope: spreadsheets, finance, billing, subscriptions, team management.

---

## 1. Already completed (before Day 1)

These items from the brief are already working and need no days:

- **Workspace — My Documents:** system-wide document finder. Opens MD, TXT, DOCX and PDF files.
- **Documents — Export:** save as Markdown, Plain text, Word (DOCX) or PDF.

They cover part of brief Phase 2 (export) and part of Phase 3 (file open). Milestones below build on top of them.

---

## 2. Module hierarchy and build order

Each milestone adds one layer. A later layer only uses modules from earlier layers, so nothing is built twice and every new feature is usable at the end of its milestone.

```
Layer 0  Existing app: editor, file open/save, file finder, export, live sync
   │
   ▼
Milestone 1  AI Writing Engine
   ├── AI action service (one backend entry point for all AI text tasks)
   ├── Selection actions: Fix grammar, Rewrite, Expand, Shorten
   ├── Review panel: before/after diff, Accept, Reject, Regenerate
   └── Works inside the current editor on selected text only
   │
   ▼
Milestone 2  Document Generation
   ├── Documents module: describe → outline → draft
   ├── Templates module: letter, resume, cover letter, proposal, report, article
   ├── Layout module: headings, lists, tables, table of contents, header, footer, page numbers
   ├── Uses Milestone 1 AI service for text and section regeneration
   └── Uses Layer 0 export for DOCX / PDF output
   │
   ▼
Milestone 3  File Workspace and Editing Tools
   ├── File tools module: upload / import, summarize, rewrite, translate, compare, merge, convert
   ├── Progress and error layer for long jobs
   ├── Editor tools: find and replace, word and character count, outline navigation, version history
   ├── Uses Milestone 1 AI service for document operations
   └── Uses Layer 0 export and file finder
   │
   ▼
Milestone 4  Research, Citations and Long-Form Writing
   ├── Research module: web search, source list with links, notes, source-grounded answers
   ├── Citations module: APA, MLA, Harvard; marks sourced facts vs AI text
   ├── Projects module: folders / projects, outline manager, chapter and section tools
   ├── Uses Milestone 1 AI service with the web search tool
   └── Uses Milestone 2 generation and templates; feeds research into long documents
   │
   ▼
Milestone 5  Unified Interface and Quality
   ├── Sidebar navigation: Writing, Documents, Research, File Tools, Workspace
   ├── UI states: loading, success, error, recovery
   ├── Cross-module QA and export validation
   └── Connects every earlier module into one workspace
```

**Dependency rule:** no milestone starts a module that a later milestone cannot reuse. Milestone 1 is the base for AI text work in Milestones 2, 3 and 4. Milestone 2 and 3 reuse the existing export and file tools. Milestone 4 reuses document generation and templates. Milestone 5 only connects and polishes existing modules; it adds no new core feature.

---

## 3. Milestones (2 days each)

### Milestone 1 — Advanced AI Writing Tools (Days 1–2)

**Brief phase:** Phase 1 — Advanced Writing Tools.

**Day 1**
- Build the **AI action service** (`POST /api/ai/action`) as one shared backend entry point for all AI text tasks.
- Add selection toolbar: **Fix grammar**, **Rewrite**, **Expand**, **Shorten**.
- Edit only the selected text. Other content stays unchanged.

**Day 2**
- Add **before/after view** with **Accept**, **Reject**, **Regenerate**.
- Add **Tone** (formal, casual, academic, technical, persuasive), **Translate**, **Emoji add/remove**, and a **Custom instruction** field.
- Add **document check** for repeated words, terminology and voice issues.

**Deliverable to test:** select a paragraph, run any writing action, compare the result, accept or reject it.

---

### Milestone 2 — Document Generation, Templates and Export (Days 3–4)

**Brief phase:** Phase 2 — Professional Document Creation.

**Day 3**
- Build **Describe → Outline → Draft** flow. Inputs: document type, purpose, audience, tone, length.
- Generate a full draft with headings, lists, tables and page breaks where useful.
- Add **section regeneration** (uses Milestone 1 service).

**Day 4**
- Add **templates**: letter, resume, cover letter, business proposal, report, article.
- Add **table of contents**, **header**, **footer** and **page numbers**.
- Validate **DOCX and PDF export** with sample documents (reuses existing export module).

**Deliverable to test:** describe a document, get a complete draft, change one section, export it as DOCX and PDF, open both files.

---

### Milestone 3 — File Workspace and Intelligent Editing (Days 5–6)

**Brief phase:** Phase 3 — File Processing and Intelligent Editing (plus editor tools from Phase 4).

**Day 5**
- Build the **file workspace**: upload / import PDF, DOCX, TXT and MD files (RTF if reliable).
- Add operations on imported files: **Summarize**, **Rewrite**, **Translate**.
- Keep originals unchanged; save results as new files.
- Add progress display and clear error messages for long jobs.

**Day 6**
- Add **Compare documents** (show real content differences) and **Merge documents**.
- Add **Convert files** between supported formats.
- Editor tools: **find and replace**, visible **word and character count**, **outline navigation**, **version history** with restore (last 20 saves).

**Deliverable to test:** import a PDF and a DOCX, summarize one, translate one, compare two versions, merge two files, use find and replace and restore an older version.

---

### Milestone 4 — Research, Citations and Long-Form Writing (Days 7–8)

**Brief phase:** Phase 4 — AI Research and Long-Form Content Organization.

**Day 7**
- Build the **research module** using Claude's built-in web search tool with the existing API key.
- Show a **source list** with real links and notes.
- Add **citations** (APA, MLA, Harvard) and mark sourced facts vs AI text.
- Rule: citations come only from real search results. No invented sources.

**Day 8**
- Build **Projects / folders** for organizing documents and drafts.
- Add **outline manager**: add, move, expand and regenerate chapters and sections.
- Add **introduction and conclusion** generation from existing content.
- Add saved **writing preferences** and reusable **prompts / templates**.

**Deliverable to test:** research a topic, see sources and citations, insert them into a draft, build a multi-section long document, generate a conclusion from its content.

---

### Milestone 5 — Unified Interface, QA and Handover (Days 9–10)

**Brief phase:** Phase 5 — UI/UX Refinement and Quality Assurance.

**Day 9**
- Add **left sidebar** with the brief's sections: Writing, Documents, Research, File Tools, Workspace.
- Make each module reachable from the sidebar and from the editor.
- Unify look: buttons, panels, empty states, loading, success, error and recovery messages.

**Day 10**
- Full test on one real document: generate, edit with AI, research, export DOCX/PDF, reopen and compare.
- Fix bugs found. Check speed on a long document.
- Demo call and short handover notes.

**Deliverable to test:** one complete workflow from empty page to finished exported document, using the sidebar only.

---

## 4. Conditions to keep this plan

1. **API key:** AI writing and research use the same Anthropic API key (`ANTHROPIC_API_KEY`). Research uses Claude's built-in web search tool (`web_search`), which costs $10 per 1,000 searches plus normal token costs. The client should confirm by Day 1 that: (a) the key is a direct Anthropic key (not a proxy), (b) web search is enabled on the Anthropic account, and (c) the chosen model supports web search. No second search provider is needed.
2. **Feedback:** client feedback is needed within 1 working day after Milestones 1, 2 and 3, so the next milestone does not wait.
3. **Scope:** work stays inside the brief. Extra requests are added after Day 10 as new items.
4. **Working days:** weekends and public holidays are counted.
5. **Import formats:** RTF support will be added only if reliable conversion is available; PDF, DOCX, TXT and MD are guaranteed.
