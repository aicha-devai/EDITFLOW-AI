# Provider readiness and connection plan

This document separates verified provider capabilities from capabilities that still require implementation or vendor confirmation. The application must never display a provider as connected until a real credential check succeeds.

## Canva

- Connection model: Canva REST APIs use OAuth 2.0. Public/private integrations use Authorization Code with PKCE.
- Setup: create an integration in the Canva Developer Portal, register the exact redirect URI, and request only the scopes needed by the selected workflows.
- Supported workflows to implement after app credentials are configured: user authorization, design/asset discovery where scopes permit, design export jobs, and asset handoff.
- Required application configuration: Canva client ID, client secret (server-side only), public callback URL, and an encryption key for stored tokens.
- Official references:
  - https://www.canva.dev/docs/apps/rest-apis/authentication/
  - https://www.canva.dev/docs/apps/rest-apis/reference/

## Metricool

- Connection model: account API token.
- Plan requirement: API access is available on Advanced and Custom plans.
- Authentication: send the token in the X-Mc-Auth header. Calls also require the account userId and brand blogId.
- Supported workflows described by Metricool: analytics/data export, scheduled-post creation and management, and publication-status checks.
- Required application configuration: server-side encrypted token storage. The connected user must supply/choose the relevant user and brand IDs. Never put the token in browser storage, logs, or source control.
- Publishing policy: prepare and validate content first; require a separate explicit user confirmation before any create/update/delete scheduling action.
- Official references:
  - https://help.metricool.com/basic-guide-for-api-integration-r97af
  - https://help.metricool.com/plans-add-ons-and-api-access-explained-xux1u

## vidIQ

- Current state: no supported public developer API route has been verified for this project.
- Do not collect a vidIQ password, session cookie, browser storage, or undocumented token.
- Keep research as a manual/approved-app handoff until vidIQ confirms an official developer API or partner integration suitable for this use case.

## Security and release gates

1. Credentials and refresh tokens must be encrypted at rest with an application-managed key supplied through deployment secrets.
2. Provider credentials must be scoped to the authenticated EDITFLOW user and never returned by API responses.
3. OAuth state must be single-use, short-lived, and bound to the initiating user; PKCE verifier material must remain server-side.
4. Provider callbacks must validate issuer/state and exact redirect configuration before storing tokens.
5. Health checks must make a safe read-only request and distinguish disconnected, expired, unavailable, and connected states.
6. No provider is marked connected merely because configuration values exist.
7. Scheduling and publishing remain disabled until the user explicitly approves the exact content, destination, and time.

## Current implementation boundary

The integrations panel is a management/readiness UI. The provider-neutral adapter contract exists, but provider OAuth/API adapters and encrypted per-user credential storage are not yet implemented. ChatGPT-connected app access does not transfer credentials to a separately deployed EDITFLOW AI instance.