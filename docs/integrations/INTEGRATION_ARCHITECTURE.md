# External Integrations — Architecture and Delivery Plan

## Purpose

Connect EDITFLOW AI to creator-workflow services without coupling the editing engine to any single vendor. The core editing, timeline versioning, render queue, quality control, and project ownership rules must continue to work when an external provider is unavailable or disconnected.

The first creator integrations in scope are:

1. **vidIQ** — YouTube topic research, channel/video insights, keyword and packaging support where an officially supported integration/API is available.
2. **Canva** — creation or handoff of thumbnails, covers, and supporting visual assets through supported Canva Connect capabilities.
3. **Metricool** — platform planning, scheduling, and performance reporting through its supported API capabilities.

## Important authentication boundary

A user's connection to vidIQ, Canva, or Metricool inside ChatGPT does **not** automatically give the standalone EDITFLOW AI deployment access to those accounts. EDITFLOW AI must have its own approved integration credentials, OAuth authorization, API token, or a documented manual handoff. Never copy ChatGPT connector credentials or browser session cookies into this application.

Before implementing a provider, verify its current official API availability, required plan, scopes, rate limits, and app-review requirements. If a supported API is unavailable, expose a manual handoff/import workflow rather than scraping private pages or automating browser sessions.

## User-approved workflow

1. Research topics and packaging opportunities with vidIQ (or record a manual research note).
2. Create or import a story/video project in EDITFLOW AI.
3. Edit the immutable timeline and render a preview.
4. Review render integrity and perceptual-QC findings.
5. Create or refine the thumbnail/cover in Canva, then attach the approved export to the project.
6. Prepare platform-specific title, description, tags, and caption metadata.
7. Send the approved media and metadata to Metricool for scheduling, if the account and API permissions support it.
8. Require an explicit user confirmation immediately before any external scheduling or publishing action.

**Default policy: no autonomous publishing.** Research, draft creation, rendering, and metadata preparation may be automated. Scheduling and publishing are gated actions and must show the destination account, platform, media, caption/metadata, and intended time before confirmation.

## Proposed code boundaries

Keep provider-specific code outside the timeline and render engine:

```text
apps/api/app/
  integrations/
    __init__.py
    base.py                 # provider-neutral contracts and result types
    registry.py             # configured provider discovery
    vid iq.py               # placeholder name only; use vidiq.py in implementation
    canva.py
    metricool.py
    handoff.py              # manual export/import fallback
  services/
    integration_jobs.py     # asynchronous job orchestration
    publishing_approval.py  # explicit approval gate for schedule/publish
```

The actual implementation should use `vidiq.py` (without a space). Provider adapters must not be imported by core timeline/versioning or FFmpeg modules.

### Provider-neutral contracts

Each adapter should expose only the capabilities it genuinely supports:

- `health_check()`
- `get_capabilities()`
- `start_research(request)` / `get_research_result(job_id)` where supported
- `create_design(request)` / `get_design_result(job_id)` where supported
- `prepare_publish(request)` / `schedule_publish(request)` only after approval and only where officially supported
- `get_analytics(request)` where supported
- `disconnect()`

Unsupported capabilities must return an explicit `not_supported` result; do not simulate success.

## Data and security requirements

- Store provider connections per user or workspace, never as global shared account state.
- Store secrets encrypted at rest; never return access or refresh tokens from API responses.
- Keep provider scopes least-privilege and request only the capabilities needed.
- Record connection owner, provider, granted scopes, expiry, last successful check, and revocation state.
- Use OAuth state validation and PKCE where supported by the provider.
- Redact tokens, authorization headers, and sensitive provider responses from logs.
- Add request timeouts, bounded retries, rate-limit handling, idempotency keys, and provider error normalization.
- Separate provider connection failures from render-job failures.
- Audit all scheduling/publishing attempts and the user approval that authorized them.
- Never log or commit real API keys, OAuth secrets, or access tokens.

## Capability matrix — initial planning status

| Provider | Intended use in EDITFLOW AI | Implementation status |
|---|---|---|
| vidIQ | YouTube research, topic/keyword/packaging insights | Not implemented; verify official API/access first |
| Canva | Thumbnail/cover design and approved asset handoff | Not implemented; verify Canva Connect scopes and app requirements |
| Metricool | Calendar handoff, scheduling, and analytics | Not implemented; verify API access and account plan |
| Manual handoff | Download/export assets and metadata for user-controlled upload | Fallback to implement first |

A connected app in ChatGPT is not evidence that the standalone application has an API connection.

## Delivery sequence

### Phase 1 — safe foundation
- Add provider-neutral result and error contracts.
- Add a capability registry that reports configured, disconnected, unsupported, or unavailable states.
- Add a manual export bundle for approved video, thumbnail, title, description, tags, and captions.
- Add tests proving that missing providers do not break core editing or rendering.

### Phase 2 — connection management
- Add per-user provider connection records and encrypted secret storage.
- Implement OAuth/token lifecycle only after official provider requirements are verified.
- Add connection status and disconnect controls to the web interface.

### Phase 3 — provider adapters
- Implement vidIQ only if supported access is available.
- Implement Canva Connect asset creation/import where the required scopes are approved.
- Implement Metricool planning/scheduling/analytics where the account has API access.
- Add mocked contract tests plus provider sandbox tests where available.

### Phase 4 — approval-gated publishing
- Add a review screen showing account, platform, media, metadata, and schedule.
- Require an explicit confirmation for each scheduling/publishing action.
- Persist an audit record with the approval and provider response.
- Add cancellation/status reconciliation where the provider supports it.

## Non-goals for the first integration release

- No browser scraping or use of private session cookies.
- No autonomous posting or silent scheduling.
- No automatic changes to immutable timelines based on external analytics.
- No dependency on vidIQ, Canva, or Metricool for local rendering.
- No claim of a live connection until credentials are configured and a real provider health check succeeds.
