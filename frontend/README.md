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

## Structure

```
src/
├── components/
│   ├── layout/   AppShell, Sidebar, Topbar, Logo
│   ├── upload/   Dropzone, ImagePreview, UrlForm
│   ├── audit/    ScoreCard, CategoryBreakdown, FindingCard, FindingList, AuditRow
│   ├── report/   ReportHeader, LimitationsPanel, ExportActions
│   └── ui/       Button, Card, Badge, EmptyState, ProgressBar, Spinner, icons
├── pages/        Dashboard, NewAudit, AuditReport, History, Settings
├── services/     api.ts (mock service layer), mockData.ts
├── types/        audit.ts
├── utils/        cn.ts, formatters.ts, validation.ts
└── styles/       globals.css (design tokens)
```

The `@/*` path alias maps to `src/*`. The UI currently runs on sample data
from `src/services/mockData.ts`; `src/services/api.ts` mirrors the planned API
contract so it can be swapped for real `fetch` calls later.
