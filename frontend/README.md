# PixelPilot AI - Frontend

React 19 + Vite + TypeScript + Tailwind CSS interface for PixelPilot AI.

## Scripts

```bash
npm install      # install dependencies
npm run dev      # start dev server on http://localhost:5173
npm run build    # type-check and build for production
npm run preview  # preview the production build
npm run lint     # run oxlint
```

The API base URL defaults to `http://localhost:8000` and can be overridden with
`VITE_API_BASE_URL` in `.env.local` (see `.env.example`).

## Structure

```
src/
├── components/
│   ├── layout/   AppShell, Sidebar, Topbar, Logo
│   ├── upload/   Dropzone, ImagePreview, UrlForm
│   ├── audit/    ScoreCard, CategoryBreakdown, FindingCard, FindingList, AuditRow
│   ├── report/   ReportHeader, LimitationsPanel, ExportActions,
│   │             AccessibilityPanel, RedesignPanel
│   └── ui/       Button, Card, Badge, EmptyState, ProgressBar, Spinner,
│                 MockScreenshot, icons
├── pages/        Dashboard, NewAudit, AuditReport, History, Settings
├── services/     api.ts (typed fetch client for the FastAPI backend)
├── types/        audit.ts (camelCase contract, kept in sync with Pydantic)
├── utils/        cn.ts, formatters.ts, validation.ts
└── styles/       globals.css (design tokens)
```

The `@/*` path alias maps to `src/*`. The UI talks to the live API only:
`services/api.ts` wraps every endpoint, including redesign generation, per-finding
code suggestions, and PDF download. There is no mock data layer, and no API key
is ever sent to the browser.
