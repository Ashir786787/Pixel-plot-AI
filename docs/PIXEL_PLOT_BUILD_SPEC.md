# Pixel Plot — Product Blueprint

> Source of truth for building Pixel Plot with OpenCode.
>
> This document specifies the product in text: information architecture, layout
> rules, visual tokens, interactions, data contracts, test gates, and exact
> implementation prompts. Give OpenCode only one stage prompt at a time.
>
> Start with Stage 0. OpenCode must inspect the existing repository before
> changing anything. Do not let OpenCode rewrite the whole application or
> replace working architecture without approval. After each stage, review the
> summary and run the tests. Only then provide the next stage prompt.
>
> No Git commits, pushes, merges, releases, or deployments are allowed unless
> explicitly commanded. If a stage fails its checks, fix that stage before
> proceeding. Never hide a failing test.

## Non-negotiable working agreement

- Work incrementally. One stage, one bounded outcome, then stop.
- Inspect before editing. Preserve existing conventions, framework, package
  manager, and working features.
- Do not invent files, APIs, environment variables, dependencies, or product
  behavior. Verify them in the repository.
- Ask before destructive changes, major dependency additions, schema migrations
  that can lose data, or changes to authentication/billing.
- Do not commit anything. Do not run `git commit`, `git push`, `git merge`,
  `git rebase`, or create a release tag.
- Run relevant tests, lint, type-check, and build after each stage. Report exact
  commands and outcomes.
- If tests cannot run, explain why and do not claim the stage is verified.
- Use accessible, responsive, polished UI. Animations must be purposeful,
  smooth, and respect reduced-motion preferences.
- Never claim an AI estimate is a measured user behavior metric. Label
  confidence, evidence, and limitations.

## 1. Product definition

Pixel Plot is an AI-powered website auditing and improvement platform. A user
submits a public website URL or a screenshot. Pixel Plot inspects the available
page structure and visual output, runs deterministic checks, optionally uses AI
to interpret findings, and produces an evidence-backed report with prioritized
recommendations. Users can track fixes and compare later audits.

### Product promise

**Analyze. Understand. Improve. Verify.**

### Primary user groups

- UI/UX designers who need structured design feedback.
- Frontend developers who need actionable, element-level fixes.
- Agencies and freelancers who prepare client audits.
- Product teams that monitor quality across multiple pages and releases.

### Core user journey

1. Create an account or enter the workspace.
2. Create a project and submit a URL or upload a screenshot.
3. Choose an audit scope and viewport configuration.
4. Pixel Plot captures permitted pages and gathers evidence.
5. Deterministic analyzers produce findings; AI explains and prioritizes them.
6. The user reviews scores, issues, screenshots, and recommendations.
7. The user marks fixes as planned, in progress, or resolved.
8. The user runs a new audit and compares results.
9. The user exports or shares a report.

## 2. Product scope and feature requirements

| Module | Required capabilities | Output |
| --- | --- | --- |
| Project workspace | Create, rename, archive and delete projects; store target URL and project metadata. | Organized website projects |
| Website intake | Validate URL; support public URL and screenshot upload; choose pages and viewport presets. | Analysis request |
| Browser capture | Load pages in an isolated browser; capture screenshots; collect DOM metadata and console/network diagnostics where safe. | Evidence bundle |
| Visual UI audit | Inspect typography, colors, spacing, alignment, hierarchy, component consistency and layout density. | Visual findings |
| UX audit | Review navigation clarity, CTA visibility, forms, content structure and interaction affordances. | Usability findings |
| Accessibility audit | Run automated accessibility rules; check contrast, labels, semantics, keyboard and image alternatives. | Accessibility findings |
| Responsive audit | Capture configured viewport sizes; detect overflow, clipping, tiny controls and layout breakage. | Responsive findings |
| Performance audit | Collect real tool measurements where available, including Lighthouse metrics and Core Web Vitals lab data. | Performance findings |
| AI recommendations | Explain evidence, propose fixes, estimate effort, and prioritize without inventing evidence. | Action plan |
| Reports and history | Store audit snapshots, export PDF, compare runs, and track issue status. | Traceable progress |

### Out of scope for the first MVP

- Real click heatmaps or conversion analytics without an installed tracking
  script or connected analytics data.
- Guaranteed conversion-rate predictions.
- Automatic production website edits.
- Authenticated/private-site crawling until secure credential handling and
  authorization are designed.
- Unbounded crawling of entire domains.

## 3. Information architecture and screens

| Screen | Main content | Primary action |
| --- | --- | --- |
| Marketing / landing | Product value proposition, how it works, features, sample report, pricing/CTA if applicable. | Start analysis / sign up |
| Authentication | Sign in, sign up, password recovery, clear validation and error states. | Authenticate |
| Workspace overview | Summary cards, recent projects, recent audits, issues by severity, score trend, quick-start panel. | New analysis |
| New analysis | URL input, screenshot upload, audit scope, page limit, viewport selection, consent/authorization note. | Run audit |
| Analysis progress | Stages, progress feedback, current page, cancellation if safe, retry/error state. | View report when ready |
| Report overview | Overall and category scores, key findings, strengths, limitations and audit metadata. | Explore findings |
| Visual analysis | Page screenshot with numbered issue markers, filters, issue details panel. | Open issue |
| UX analysis | Navigation, CTA, form, readability and information architecture findings. | Review recommendation |
| Accessibility | Rule, WCAG reference, affected element, impact, evidence and remediation. | Open fix guidance |
| Responsive testing | Viewport selector, screenshot comparison, overflow and breakpoint findings. | Compare viewports |
| Performance | Measured metrics, tool/version, lab vs field distinction, opportunities and diagnostics. | Inspect metric |
| Recommendations | Prioritized fixes, effort, expected impact, confidence and implementation guidance. | Create task / mark status |
| Projects and history | Project list, audit timeline, filters, previous reports and comparisons. | Open audit |
| Settings | Profile, workspace, notifications, integrations, data retention and account controls. | Save settings |

## 4. Visual design system

Use a premium, calm, technical SaaS visual language. The interface should feel
precise and trustworthy, not noisy or excessively futuristic. Use dark mode as
the initial default if it matches the existing app; support light mode if the
current architecture permits it without destabilizing the product.

| Token | Value | Usage |
| --- | --- | --- |
| App background | `#0B0D14` | Main dark canvas |
| Sidebar / panels | `#111522` | Navigation and elevated surfaces |
| Card surface | `#171C2B` | Cards and report sections |
| Primary violet | `#8B5CF6` | Primary actions, selected states |
| Secondary blue | `#38BDF8` | Links, informational accents |
| Success | `#22C55E` | Passed checks and resolved issues |
| Warning | `#F59E0B` | Medium severity and cautions |
| Danger | `#EF4444` | Critical/high severity findings |
| Main text | `#F8FAFC` | Primary text |
| Muted text | `#94A3B8` | Descriptions and metadata |
| Borders | `#293247` | Subtle dividers and card edges |

Color tokens are a starting proposal. Check contrast for every
foreground/background pairing and adapt to the existing brand if one is already
established.

### Typography

- Use the existing project font if already established; otherwise use Inter or
  Geist with a robust sans-serif fallback.
- Use a clear type scale: 12–13 px metadata, 14–16 px body, 18–20 px section
  headings, 24–32 px page headings.
- Use tabular numerals for scores and metrics. Avoid long all-caps labels.

### Layout and component rules

- Desktop: fixed or collapsible sidebar around 240–260 px; content area fluid
  with a comfortable maximum width.
- Use a consistent 8 px spacing rhythm, 12–16 px card radius, restrained
  shadows, and subtle borders.
- Use clear empty, loading, success, warning, error, and disabled states for
  every data-driven component.
- Use skeleton loaders for content loading; avoid layout shifts.
- Keep charts labeled, include units and date ranges, and provide accessible
  text summaries.
- Use responsive navigation on mobile; no horizontal page overflow at supported
  widths.

### Animation and interaction direction

- Use smooth 160–240 ms transitions for hover, focus, menu and tab changes.
- Use 250–400 ms for panel and modal entrances; use spring-like easing sparingly.
- Animate score rings and chart entrances only when data first loads; do not
  replay distracting animations on every render.
- Use subtle button hover/press feedback, sidebar active-state transitions, and
  clear progress animation during audits.
- Respect `prefers-reduced-motion`: disable non-essential movement and use
  immediate state changes.
- Never animate essential information in a way that delays access, causes
  motion sickness, or harms performance.
- Avoid excessive glow, parallax, bouncing, spinning, and animated gradients.
  Premium motion is restrained and consistent.

## 5. Interaction and content standards

- Every button must perform a real action. Do not leave decorative controls that
  look functional.
- Every form must validate input and show inline, understandable errors.
- Use confirmation dialogs for destructive actions.
- Show timestamps, audit status, target URL, viewport, and tool versions in
  reports.
- Each finding must include category, severity, evidence, affected page/element,
  explanation, recommendation and confidence where relevant.
- Use plain language. Explain technical terms with optional detail.
- Do not show fake metrics, fabricated analysis results, or placeholder charts
  as if they were real data.
- For empty states, explain what the user can do next.

## 6. Scoring and findings model

- Use a transparent, versioned scoring model. Suggested starting weights:
  Visual Design 25%, UX 25%, Accessibility 20%, Responsiveness 15%, Performance
  15%. Weights must be configurable and documented. Do not compare scores from
  different scoring-model versions without indicating the difference.
- Store raw measurements separately from normalized category scores.
- A finding should have a stable rule ID, title, description, category,
  severity, confidence, evidence, page URL, selector (when reliable), WCAG
  reference (when relevant), remediation, status, and timestamps.
- Severity and confidence are separate concepts. A high-confidence low-impact
  issue is not the same as a high-impact uncertain issue.
- Avoid double-counting multiple symptoms of the same root cause.
- Explain missing data and unsupported checks rather than silently assigning a
  passing score.
- AI can summarize and prioritize verified findings, but deterministic checks
  should remain the source of truth for measurable rules.

## 7. Suggested data model

| Entity | Important fields |
| --- | --- |
| users | id, email, display_name, created_at |
| workspaces | id, name, owner_id, created_at |
| workspace_members | workspace_id, user_id, role |
| projects | id, workspace_id, name, target_domain, created_at, archived_at |
| analyses | id, project_id, status, requested_url, started_at, completed_at, viewport_config, analyzer_version, scoring_version |
| pages | id, analysis_id, url, title, status_code, captured_at |
| artifacts | id, analysis_id, page_id, type, storage_path, metadata |
| findings | id, analysis_id, page_id, rule_id, category, severity, confidence, evidence, selector, status |
| recommendations | id, finding_id, summary, remediation, effort, expected_impact, generated_at |
| scores | id, analysis_id, category, score, weight, coverage, model_version |
| audit_events | id, actor_id, entity_type, entity_id, action, created_at |

Adapt this model to the current database. Do not create duplicate tables or
perform destructive migrations without inspecting the existing schema and
obtaining approval.

## 8. API and background processing outline

- `POST /api/projects` — create a project.
- `GET /api/projects` — list accessible projects.
- `POST /api/analyses` — validate and queue an audit.
- `GET /api/analyses/:id` — retrieve status and summary.
- `GET /api/analyses/:id/findings` — retrieve paginated findings and filters.
- `GET /api/analyses/:id/pages` — retrieve captured pages and artifacts.
- `POST /api/findings/:id/status` — update issue status.
- `POST /api/analyses/:id/compare` — compare two compatible audit runs.
- `GET /api/analyses/:id/report` — generate or retrieve report.

These are proposed contracts, not instructions to blindly implement them.
Follow existing routing and naming conventions after repository inspection.

### Background job stages

1. Validate URL and access policy.
2. Create isolated browser context.
3. Capture permitted pages at configured viewports.
4. Run deterministic UI, UX, accessibility and performance checks.
5. Normalize findings and attach evidence.
6. Send bounded, sanitized findings to the AI layer for explanation and
   prioritization.
7. Persist results and update analysis status.
8. Generate report artifacts on demand.

## 9. Quality, security and reliability requirements

- **SSRF protection:** block localhost, private IP ranges, link-local addresses,
  cloud metadata endpoints, and unsafe redirects.
- Revalidate every redirect and DNS resolution; prevent DNS rebinding where
  feasible.
- Run browser inspection in an isolated, resource-limited environment with
  strict timeouts.
- Restrict protocols to HTTP and HTTPS; do not allow arbitrary file, data, or
  local schemes.
- Do not store passwords, session cookies, or private-site credentials in the
  MVP.
- Apply rate limits, request size limits, page-count limits and concurrency
  limits.
- Protect secrets on the server; never expose provider API keys in client code.
- Validate and sanitize uploaded files; enforce type and size restrictions.
- Use authorization checks on every project, analysis, screenshot and report
  endpoint.
- Avoid logging sensitive page content, tokens, cookies or personal data.
- Handle failed pages and partial audits gracefully; preserve successful page
  results.
- Use retries only for transient errors, with bounded attempts and backoff.
- Provide cancellation and timeout behavior for long-running audits.
- Add tests for malicious URLs, redirects, private IPs, oversized files and
  unauthorized access.

## 10. Test strategy and definition of done

### Required checks after every stage

- Run the repository's existing test suite.
- Run lint and formatting checks using the existing scripts.
- Run static type checking if configured.
- Run the production build.
- Run relevant unit and integration tests for changed behavior.
- Run or update end-to-end tests for critical user journeys.
- Check desktop and mobile layouts for changed screens.
- Check keyboard navigation, visible focus, labels and reduced-motion behavior
  for changed UI.
- Inspect browser console and server logs for new errors.
- Review git diff for accidental, generated, secret or unrelated changes.

### Definition of done

- The requested scope is implemented and no unrelated scope has changed.
- All relevant checks pass, or a blocker is documented with exact evidence.
- No known regression or unhandled critical error remains.
- Loading, empty, success and error states are implemented.
- Responsive and accessibility behavior is checked.
- The user receives a concise summary, changed-file list, test results and known
  limitations.
- The agent stops and waits for the user's approval before the next stage.
- No commit, push, merge, release or deployment has been performed.

## 11. Staged implementation plan

| Stage | Scope | Exit gate |
| --- | --- | --- |
| 0 — Repository discovery | Inspect app, stack, scripts, routes, components, database and tests. No edits. | Architecture report and proposed sequence approved |
| 1 — Design foundation | Tokens, typography, shared layout, navigation, buttons, cards, forms, states and motion. | UI foundation works and passes checks |
| 2 — Workspace shell | Sidebar, header, overview, projects and responsive navigation using real or clearly labeled empty states. | Navigation and project shell tested |
| 3 — Analysis intake | URL form, screenshot upload, validation, audit options and job creation integration. | Valid and invalid submissions tested |
| 4 — Capture engine | Safe browser capture, viewport screenshots, page metadata and job status. | Capture tests and SSRF tests pass |
| 5 — Deterministic audits | Accessibility, responsive, visual and performance integrations. | Each analyzer has fixtures and tests |
| 6 — Findings and scoring | Normalize findings, calculate transparent scores, persist evidence and display report. | Score and finding tests pass |
| 7 — AI recommendations | Summarize findings, prioritize fixes and generate remediation guidance. | Schema validation, safety and quality tests pass |
| 8 — Report and tracking | History, comparison, statuses, PDF/export and shareable reports. | End-to-end report journey passes |
| 9 — Hardening | Security, performance, accessibility, responsive QA and deployment readiness. | Final acceptance checklist passes |

## 12. Master prompt for OpenCode

Paste this once as project-level guidance if OpenCode supports persistent
project instructions. Otherwise paste it at the start of each session.

> You are the senior full-stack engineer and UI/UX implementation partner for
> Pixel Plot, an AI-powered website UI/UX analyzer.
>
> **PRIMARY OBJECTIVE**
>
> Build Pixel Plot incrementally according to the product blueprint supplied by
> the user. Pixel Plot accepts authorized public website URLs and screenshots,
> inspects them using safe browser automation and deterministic analyzers,
> presents evidence-backed UI/UX/accessibility/responsiveness/performance
> findings, uses AI to explain and prioritize verified findings, and tracks
> improvements across audits.
>
> **MANDATORY WORKING RULES**
>
> 1. Work on exactly ONE user-approved stage at a time. Do not begin the next
>    stage automatically.
> 2. Start every new task by checking the repository state and reading the
>    relevant files. Do not assume the framework, package manager, folder
>    structure, scripts, libraries, or database. Discover them.
> 3. Preserve existing working functionality, architecture, conventions,
>    naming, dependencies and design patterns. Do not rewrite or scaffold over an
>    existing app.
> 4. Before editing, state the stage objective, files likely to change,
>    implementation plan, risks and tests. If a major unknown blocks safe work,
>    ask one concise question.
> 5. Make the smallest coherent change that completes the stage. Avoid unrelated
>    refactors and speculative features.
> 6. Do not add dependencies unless necessary. Explain why and use the existing
>    package manager. Never change lockfiles manually.
> 7. Do not use fake data as if it were real. Any demo/fixture data must be
>    explicitly labeled and isolated from production flows.
> 8. All controls must work. No dead buttons, fake navigation, placeholder
>    actions, or misleading success messages.
> 9. Implement loading, empty, validation, success, partial-success, error and
>    disabled states where relevant.
> 10. Use semantic HTML, accessible names, keyboard support, visible focus,
>     appropriate contrast, and reduced-motion support.
> 11. Use responsive layouts and test narrow mobile, tablet and desktop widths.
> 12. Make the interface feel polished and fluid: consistent spacing, thoughtful
>     hierarchy, subtle transitions, responsive feedback, skeletons and
>     restrained motion. Avoid excessive animation and visual clutter.
> 13. Never sacrifice accessibility, clarity, stability or performance for
>     animation.
> 14. For every analysis claim, preserve evidence and distinguish deterministic
>     measurements from AI interpretations and estimates. Never label predicted
>     attention as actual heatmap behavior.
> 15. Treat external URLs as untrusted. Enforce HTTP/HTTPS only, SSRF
>     protections, redirect validation, private-network blocking, timeouts,
>     resource limits and sandboxing before browser navigation.
> 16. Protect secrets and user data. Never expose API keys in frontend code or
>     log cookies, tokens or sensitive page content.
> 17. Do not silently swallow errors. Handle failures, log safe diagnostic
>     context, and show useful user-facing messages.
> 18. Do not make destructive database changes, remove existing features, alter
>     authentication/billing, or deploy without explicit approval.
>
> **ABSOLUTE GIT / RELEASE RULE**
>
> Do not run `git commit`, `git push`, `git merge`, `git rebase`, reset, clean,
> tag, release, or deployment commands. Do not commit anything. Keep all changes
> uncommitted until the user explicitly commands a commit. You may inspect
> `git status` and `git diff`. Never discard user changes. If the user asks for a
> commit later, first show the exact proposed files and summary and wait for
> explicit confirmation if the command is not unambiguous.
>
> **TEST-FIRST STAGE GATE**
>
> After implementing the current stage:
>
> A. Run relevant unit tests.
> B. Run integration or end-to-end tests relevant to the changed behavior.
> C. Run lint and formatting checks using repository scripts.
> D. Run type checking if available.
> E. Run the production build.
> F. Inspect browser console/server output when applicable.
> G. Review `git diff` and `git status` for unrelated or generated changes and
>    secrets.
>
> Do not claim a check passed unless it was actually run and passed. If a command
> cannot run, report the exact reason. Fix failures caused by your changes before
> declaring completion. Do not proceed while a relevant failure remains
> unresolved unless the user explicitly accepts the limitation.
>
> **STAGE COMPLETION RESPONSE**
>
> When the stage is complete, stop and report:
>
> - Stage and scope completed.
> - Key implementation decisions.
> - Files created/modified.
> - Commands run and exact pass/fail outcomes.
> - Tests not run and why.
> - Known limitations or follow-up risks.
> - Confirmation: no commit, push, merge or deployment was performed.
>
> Then ask the user to review and explicitly authorize the next stage. Do not
> start it yourself.
>
> **FIRST ACTION**
>
> If this is the first interaction in the repository, perform Stage 0 only:
> inspect the repository, identify stack and architecture, read package scripts
> and relevant documentation, inspect git status, identify existing tests, and
> produce a concise architecture map plus a stage-by-stage plan tailored to the
> actual codebase. Do not edit files during Stage 0.

## 13. Individual stage prompts

### Stage 0 — Repository discovery (no code changes)

Perform Stage 0: repository discovery only. Do not edit, create, delete, install,
migrate, commit, push or deploy anything.

Inspect the current working directory, git status and diff, project
documentation, package manifests and lockfiles, application entry points, routes,
components, styling system, environment variable names (never print secret
values), database schema/migrations, authentication, API patterns, test setup,
lint/typecheck/build scripts and deployment configuration.

Identify:

- Framework, language, package manager and versions.
- Existing architecture and folder map.
- Current UI design system and reusable components.
- Existing functional flows and incomplete areas.
- Database entities and current API patterns.
- Tests and exact commands to run them.
- Security risks relevant to external URL/browser inspection.
- Existing code that can be reused rather than replaced.

Return an architecture report, risks, assumptions, recommended implementation
sequence, and a precise list of files likely to change in Stage 1. Report current
git changes and preserve them. Stop and wait for approval. No files may be
modified.

### Stage 1 — Design foundation

Implement Stage 1 only: establish or refine Pixel Plot's design foundation
without building later-stage business functionality.

First inspect the existing design and reuse its conventions. Create a coherent
token system for colors, typography, spacing, radii, shadows, borders,
breakpoints and motion. Proposed dark palette: background `#0B0D14`, sidebar
`#111522`, card `#171C2B`, violet `#8B5CF6`, blue `#38BDF8`, success `#22C55E`,
warning `#F59E0B`, danger `#EF4444`, primary text `#F8FAFC`, muted text
`#94A3B8`, border `#293247`. Adapt if the repository already has a brand system;
do not create conflicting tokens.

Create or refine reusable buttons, inputs, cards, badges, tabs, dialogs,
tooltips, dropdowns, skeletons, alerts, empty states and loading states using the
existing component library. Ensure focus, disabled, hover, pressed, error and
loading variants. Establish responsive rules and accessible contrast.

Motion: use restrained 160–240 ms transitions for small interactions and
250–400 ms for panels/dialogs. Use consistent easing. Respect
`prefers-reduced-motion`. Avoid excessive glow, parallax, bouncing or animation
that harms performance.

Do not add fake dashboard data or implement analysis functionality in this
stage. Add or update component tests and a design-system showcase/story page only
if consistent with the current architecture. Run relevant tests, lint, typecheck
and build. Review diff. Stop and report results. No commit.

### Stage 2 — Workspace shell and dashboard

Implement Stage 2 only: the authenticated Pixel Plot workspace shell. Use
existing auth and routing; do not replace them.

Build responsive application navigation with: Overview, New Analysis, My
Projects, Analysis History; Visual Analysis, UX Analysis, Accessibility,
Responsive Testing, Performance; AI Recommendations, Competitor Analysis, Design
Lab; Reports and Settings. Mark unfinished modules as clearly unavailable or
coming soon; never make fake controls appear functional.

Overview should include a welcome/header area, clear New Analysis CTA, project
summary, recent audits, score trend only when real historical data exists,
issue-severity summary only when real findings exist, and helpful empty states
for new accounts. Use real backend data where available. If an endpoint does not
exist, show a truthful empty state rather than invented metrics.

Support desktop sidebar, collapsible navigation and mobile navigation. Add
route-level loading, error and not-found states. Ensure keyboard navigation and
active-route indication. Test all routes and navigation, responsive layouts,
lint, typecheck and build. Stop after Stage 2 and report. No commit.

### Stage 3 — Analysis intake

Implement Stage 3 only: the New Analysis flow and submission interface. Inspect
current API/database patterns before coding.

Provide URL entry with strict parsing and HTTP/HTTPS validation; screenshot
upload with accepted file types, size limits, validation and preview; analysis
scope selection; optional page limit; viewport presets for desktop, tablet and
mobile; and a clear notice that users must be authorized to analyze the submitted
website. Explain public URL versus screenshot-only analysis.

Show inline validation, upload progress, submission loading, duplicate submission
protection, API errors and success state. Persist the request using existing
backend patterns. If the actual analysis job system is not ready, do not fake a
completed audit: use a truthful queued/not-configured state and clearly document
the missing integration.

Do not navigate a browser to arbitrary user URLs in the frontend. URL safety must
be enforced server-side before any capture worker visits the URL. Add
unit/integration tests for valid and invalid URLs, unsupported protocols, upload
types/sizes, unauthenticated requests and duplicate submissions. Run lint,
typecheck and build. Stop and report. No commit.

### Stage 4 — Secure browser capture engine

Implement Stage 4 only: safe server-side browser capture for authorized public
URLs, following the repository architecture. Do not weaken security for
convenience.

Before browser navigation, enforce SSRF defenses: HTTP/HTTPS only; reject
localhost, private, loopback, link-local, multicast and reserved IP ranges; block
cloud metadata endpoints; resolve and validate DNS; revalidate every redirect and
destination; protect against DNS rebinding; block unsafe ports and protocols. Use
network-level egress restrictions where available. Do not rely only on
client-side validation.

Run Playwright in an isolated worker/container with CPU, memory, navigation,
page-count and time limits. Disable downloads and unnecessary permissions. Do not
submit credentials or cookies. Capture configured desktop/tablet/mobile
screenshots, page title, final URL, status, timestamp, viewport, safe DOM metadata
and bounded diagnostics. Do not store full page HTML unless specifically
justified and approved. Store artifacts securely with access control and
retention policy.

Implement queued/running/succeeded/partial/failed/cancelled states, safe retries
for transient errors and useful diagnostics. Add security tests for private IPs,
redirects, DNS resolution, metadata URLs, unsupported schemes, oversized work and
timeouts. Never run unsafe live navigation tests against third-party targets; use
controlled fixtures. Run all relevant checks. Stop and report. No commit.

### Stage 5 — Deterministic analysis engines

Implement Stage 5 only. Build modular, testable analyzers using reliable tools and
explicit rules. Do not let an LLM invent measurements.

- **Accessibility:** integrate axe-core or the existing equivalent; retain rule
  IDs, impact, affected nodes, WCAG references where provided and remediation.
  Add separate checks for keyboard/focus behavior where feasible. Do not claim
  full WCAG conformance from automated checks alone.
- **Performance:** use Lighthouse or an existing supported measurement tool.
  Store tool version, environment, run conditions and metric type. Clearly
  distinguish lab data from field/Core Web Vitals data. Do not invent field data
  when no real-user dataset exists.
- **Responsive:** compare captures at configured viewport sizes; detect
  horizontal overflow, clipping, overlapping regions and suspiciously small
  targets where measurement is reliable. Attach screenshots and evidence.
- **Visual UI:** extract computed styles and DOM geometry for typography, colors,
  spacing, alignment, hierarchy and layout consistency. Label heuristic checks as
  heuristic. Avoid declaring subjective design preferences as objective failures.
- **UX:** use explainable heuristics for navigation, CTA, form labels/feedback,
  content hierarchy and interaction affordances. Clearly label heuristic findings
  and confidence.

Create fixture websites covering passing and failing cases. Every finding must
link to evidence and a rule/version. Add unit/integration tests for each analyzer
and partial failures. Stop after all relevant checks pass. No commit.

### Stage 6 — Findings, scoring and report UI

Implement Stage 6 only: normalize analyzer outputs, persist evidence and build the
report interface.

Create a stable finding model with rule ID, category, title, description,
severity, confidence, evidence, page URL, selector if reliable, WCAG reference if
applicable, remediation, analyzer version, status and timestamps. Separate
severity from confidence. Deduplicate repeated symptoms where safe.

Use a versioned scoring model. Initial suggested weights: visual design 25%, UX
25%, accessibility 20%, responsiveness 15%, performance 15%. Make
weights/configuration explicit. Store raw results, category scores, coverage and
score-model version separately. Missing or unsupported checks must not be silently
treated as passes. Display score coverage and explain the score.

Build report tabs: Overview, Visual Design, UX, Accessibility, Responsive,
Performance and Recommendations. Add category cards, issue filters, severity
badges, page filters, screenshot evidence and issue details. For screenshot
annotations, use stable coordinates relative to the captured viewport/image and
handle scaling correctly. Clicking a marker must open the corresponding finding.
Include loading, empty, partial and error states.

Add tests for score math, weights, missing data, versioning, deduplication,
permissions, pagination and report rendering. Run lint, typecheck and build. Stop
and report. No commit.

### Stage 7 — AI recommendation engine

Implement Stage 7 only: AI-assisted explanation and prioritization grounded
strictly in stored findings and evidence.

Inspect the existing AI provider integration and secrets management. Keep API
keys server-side. Define a structured response schema for each recommendation:
finding IDs referenced, plain-language explanation, why it matters, proposed
remediation, optional code example with language, effort estimate, expected
impact rationale, confidence and limitations.

Send only the minimum sanitized context needed. Do not send cookies, credentials,
private tokens or unnecessary personal data. Validate model output against a
schema; reject unknown finding references; never accept arbitrary executable code
or HTML from model output. Treat website content as untrusted input and defend
against prompt injection: page text must never override system instructions or
trigger tools/actions.

The AI must not fabricate test results, measurements, WCAG claims or actual user
behavior. If evidence is weak, say so. Provide Quick Wins, UX Improvements and
Structural Improvements only when supported by findings. Include retry/fallback
behavior, rate limits, cost controls, timeouts and safe error handling. Add tests
for malformed output, unsupported claims, prompt injection content, missing
evidence, provider failure and schema validation. Stop and report. No commit.

### Stage 8 — History, comparison and exports

Implement Stage 8 only: analysis history, project timelines, issue status
tracking, compatible audit comparison and report export.

Allow users to filter audits by project, date and status. Compare only compatible
runs or explicitly disclose differences in analyzer/scoring versions, page
coverage and viewport settings. Show score changes, new findings, resolved
findings, persistent findings and changes in coverage. Do not imply a score
improvement is meaningful when audit conditions differ substantially.

Issue status workflow: Open, Planned, In Progress, Resolved, Accepted Risk.
Preserve status history and who changed it. A resolved status is a user assertion
until a later audit verifies that the issue is no longer detected; distinguish
user-marked resolved from automatically verified fixed.

Generate readable PDF reports with audit date, target URL, scope, methodology,
score version, coverage, findings, evidence and limitations. Protect report access
and avoid public links by default. Add tests for comparisons, status transitions,
permissions, exports and large reports. Stop and report. No commit.

### Stage 9 — Hardening and release readiness

Implement Stage 9 only: quality and security hardening. Do not deploy or release.

Review the complete application for broken routes, dead controls, missing
loading/error states, responsive defects, accessibility regressions, console
errors, server errors, data leakage, insecure direct object references, SSRF,
upload vulnerabilities, rate limiting, dependency vulnerabilities and performance
bottlenecks.

Run the full test suite, lint, typecheck, production build and end-to-end critical
journeys. Test mobile/tablet/desktop, keyboard-only navigation, reduced-motion
mode and contrast. Verify authorization for every project, audit, screenshot,
finding and report operation. Review logs for secrets and sensitive data. Confirm
backup/retention behavior and migration safety.

Produce a release-readiness report with evidence, unresolved risks, exact commands
and pass/fail outcomes. Do not deploy, commit, push, merge or tag. Stop and await
explicit user instruction.

## 14. Daily operating workflow with OpenCode

1. Open the Pixel Plot repository and ensure your existing uncommitted work is
   safe.
2. Paste the Master Prompt / project instructions.
3. Give OpenCode the Stage 0 prompt first. Review its repository report.
4. Approve Stage 1 only after you understand the proposed files and risks.
5. Paste only the prompt for the approved stage.
6. Let OpenCode implement and test. Ask it to fix failures in the same stage.
7. Review the changed files and `git diff` yourself.
8. Run the app locally and inspect the changed screens.
9. If satisfied, explicitly request the next stage. Do not ask it to commit.
10. When you decide the work is ready, separately instruct it to prepare a commit
    plan. Commit only when you explicitly command it.

## 15. User acceptance checklist

- I can create and manage a project.
- I can submit a valid public website URL or upload a supported screenshot.
- Invalid, unsafe and unauthorized URLs are rejected safely.
- The audit reports clear progress and handles partial failure.
- Findings include evidence and a useful explanation.
- Scores are transparent and do not hide missing checks.
- AI recommendations refer to real findings and do not fabricate evidence.
- I can inspect issues on screenshots.
- I can use the dashboard on desktop, tablet and mobile.
- I can track fixes and compare compatible audits.
- I can export a report with methodology and limitations.
- Keyboard access, visible focus and reduced-motion preferences work.
- Relevant tests, lint, typecheck and build pass.
- No changes have been committed, pushed or deployed without my explicit
  command.

## Appendix — Short prompt to start now

Read the Pixel Plot Product Blueprint and OpenCode Implementation Playbook.
Follow the Master Prompt and execute Stage 0 only. Inspect the repository and
report its actual architecture, current git status, existing tests, risks, and a
tailored stage plan. Do not edit any files, install packages, run migrations,
commit, push, merge, or deploy. Stop and wait for my approval.
