# Backlog → Jira

Push a structured backlog (Epics + Stories) into Jira from a CSV — with a clean review-and-confirm flow.

This is the **first vertical slice**: CSV import → review/edit → connect to Jira → confirm → push. Confluence publishing, AI enhancement, and `.xlsx` upload are next.

## Getting started

```bash
npm install
npm run dev
```

Open <http://localhost:3000>.

## How it works

1. **Import** — paste CSV or drop a `.csv` file. Click **Load example data** to try it instantly.
2. **Review** — every field is editable inline. Bad rows are flagged. Remove what you don't want to push.
3. **Connect** — provide your Jira base URL, email, and API token. Click **Test connection & load projects**, then pick a project.
4. **Confirm** — preview every issue grouped by epic, then confirm in a modal.
5. **Results** — per-issue success/failure with deep links into Jira.

## CSV format

Two formats are auto-detected. Headers are case-insensitive, and most columns are optional.

### Jira-export style (recommended for real backlogs)

The parser looks for an `Issue Type` column. Each row is either an `Epic` or a `Story`; stories are grouped under their parent via `Epic Key`.

| Column | Required | Notes |
| --- | --- | --- |
| Issue Type | yes | `Epic` or `Story`. Unknown values are skipped with a warning. |
| Epic Key | yes* | Used to link Stories to Epics. Falls back to Epic Name if missing. |
| Epic Name | optional | Epic's title in Jira. For Epic rows. |
| Story Key | optional | Source-side identifier; not sent to Jira (Jira assigns its own). |
| Summary | yes | Title for the row. For Epic rows it's also used as the description. |
| User Story | optional | Story description (As a… I want… so that…). |
| Acceptance Criteria | optional | Bullet lines (`- ` or `* `) become a real ADF bullet list in Jira. |
| Priority | optional | Highest \| High \| Medium \| Low \| Lowest (default: Medium). |
| Labels | optional | Comma- or semicolon-separated; pushed as Jira labels. |

### Flat style

If `Issue Type` isn't present, the parser expects one row per story.

| Column | Required | Notes |
| --- | --- | --- |
| Epic Name | yes | Rows sharing an Epic Name are grouped. |
| Epic Goal | optional | Becomes the epic's description. |
| Story Summary | yes | Story title in Jira. (Or `Summary`.) |
| User Story | optional | |
| Acceptance Criteria | optional | |
| Priority | optional | Default Medium. |
| Labels | optional | Comma-separated. |

See [`example.csv`](./example.csv) — it uses the Jira-export style.

## Jira credentials

You need:

- **Base URL** — e.g. `https://yourcompany.atlassian.net`
- **Email** — the Atlassian account email
- **API Token** — create one at <https://id.atlassian.com/manage-profile/security/api-tokens>

The destination project must allow `Epic` and `Story` issue types (default in most Jira projects).

### Where credentials go

- They live in browser memory (Zustand store) — **never** persisted to localStorage.
- They are sent to `/api/jira/*` routes on this server, which forward them to your Jira instance over HTTPS using HTTP Basic auth.
- Closing the tab forgets them.

## Architecture

```
src/
  app/
    api/jira/projects/route.ts   # POST: list projects
    api/jira/push/route.ts       # POST: create epics, then stories linked via parent
    page.tsx                     # step-based shell
  components/
    Stepper.tsx
    ImportStep.tsx               # paste/upload CSV
    ReviewStep.tsx               # editable epic/story grid
    ConnectStep.tsx              # creds + project picker
    ConfirmStep.tsx              # preview + modal
    ResultsView.tsx              # per-issue status + Jira links
    ui/                          # Button, Card, Field, Badge
  lib/
    types.ts                     # Epic, Story, JiraCredentials, ...
    parse.ts                     # CSV → { epics, issues } via papaparse
    jira.ts                      # server-only Jira REST client (v3 + ADF)
  store/
    useAppStore.ts               # Zustand state (in-memory only)
```

Stories use Jira's modern `parent` field to link to their epic. Descriptions are converted to Atlassian Document Format (ADF) for the v3 API.

## Roadmap (deliberately not yet built)

- `.xlsx` upload (parse via `xlsx` package)
- AI enhancement (OpenAI key in connect step → rewrite user stories + AC, with before/after preview)
- Confluence publishing (space picker → generate structured page)
- Field mapping UI for non-standard Jira schemas
- Bulk retry for failed tickets
- Activity log + processed-data CSV download

## Scripts

```bash
npm run dev    # next dev with Turbopack
npm run build  # production build
npm run start  # serve production build
npm run lint   # eslint
```
