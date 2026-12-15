import { test, expect } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const projectId = "11111111-1111-4111-8111-111111111111";
const jobId = "22222222-2222-4222-8222-222222222222";
let mediaDirectory;
let mediaFixture;

const graphResponse = {
  media_available: true,
  media_url: "/mock-render.mp4",
  graph: {
    status: "completed",
    entity_extraction_status: "completed",
    integrity: { automatic_timeline_changes: 0 },
    limitations: [],
    nodes: [
      {
        id: "character-untimed",
        type: "character",
        label: "Untimed character",
        description: "A character node without timestamp evidence.",
        evidence_refs: [],
      },
      {
        id: "shot-12",
        type: "shot",
        label: "Hallway shot",
        description: "A timestamped shot.",
        start_seconds: 12.5,
        end_seconds: 16,
        evidence_refs: [],
      },
      {
        id: "narration-untimed",
        type: "narration",
        label: "Unaligned narration",
        description: "Transcript text with no aligned timestamp.",
        start_seconds: null,
        end_seconds: null,
        evidence_refs: [],
      },
    ],
    edges: [
      {
        id: "character-shot",
        source: "character-untimed",
        target: "shot-12",
        type: "appears_in",
        verification_status: "requires_review",
        evidence_refs: ["narration-untimed"],
        requires_human_review: true,
      },
    ],
  },
};

test.beforeAll(() => {
  mediaDirectory = mkdtempSync(join(tmpdir(), "editflow-playwright-media-"));
  mediaFixture = join(mediaDirectory, "mock-render.mp4");
  execFileSync("ffmpeg", [
    "-hide_banner", "-loglevel", "error",
    "-f", "lavfi", "-i", "color=c=black:s=160x90:r=10:d=20",
    "-an", "-c:v", "libx264", "-pix_fmt", "yuv420p",
    "-movflags", "+faststart", "-y", mediaFixture,
  ]);
});

test.afterAll(() => {
  if (mediaDirectory) rmSync(mediaDirectory, { recursive: true, force: true });
});

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    // Keep mocked API requests same-origin so browser CORS preflights do not bypass route fixtures.
    localStorage.setItem("editflow-api-base", location.origin);
    if (localStorage.getItem("editflow-playwright-cookie-only") !== "1" && !sessionStorage.getItem("editflow-access-token")) {
      sessionStorage.setItem("editflow-access-token", "test-access-token");
      sessionStorage.setItem("editflow-refresh-token", "test-refresh-token");
      sessionStorage.setItem("editflow-user-email", "owner@example.com");
    }
  });
  await page.route("**/v1/projects/**/renders/**/story-continuity", route =>
    route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(graphResponse),
    }),
  );
  await page.route("**/mock-render.mp4", route =>
    route.fulfill({
      status: 200,
      contentType: "video/mp4",
      headers: { "accept-ranges": "bytes", "cache-control": "no-store" },
      body: readFileSync(mediaFixture),
    }),
  );
});

async function loadExplorer(page) {
  await page.goto("/");
  await page.locator("#project-input").fill(projectId);
  await page.locator("#job-input").fill(jobId);
  await page.getByRole("button", { name: /load graph/i }).click();
  const video = page.locator("#story-video");
  await expect(video).toBeVisible();
  await expect.poll(() => video.evaluate(el => el.readyState)).toBeGreaterThanOrEqual(1);
  await expect.poll(() => video.evaluate(el => el.duration)).toBeGreaterThan(16);
}

test("clicking timestamped evidence seeks to its exact timestamp and starts playback", async ({ page }) => {
  await loadExplorer(page);

  const video = page.locator("#story-video");
  await video.evaluate(el => {
    el.playbackRate = 0.1;
    el.dataset.lastSeekedTime = "";
    el.addEventListener("seeked", () => {
      el.dataset.lastSeekedTime = String(el.currentTime);
    }, { once: true });
  });

  await page.locator('[data-evidence-node="shot-12"]').click();

  await expect.poll(() => video.evaluate(el => Number(el.dataset.lastSeekedTime))).toBeCloseTo(12.5, 2);
  await expect(page.locator("#player-time")).toHaveText("00:12.5");
  await expect(page.locator("#active-evidence-label")).toContainText("Hallway shot");
  await expect.poll(() => video.evaluate(el => el.paused)).toBe(false);
});

test("untimed graph nodes remain inspectable and never seek the video to zero", async ({ page }) => {
  await loadExplorer(page);

  const video = page.locator("#story-video");
  await video.evaluate(el => { el.currentTime = 7.25; });
  await expect.poll(() => video.evaluate(el => el.currentTime)).toBe(7.25);
  await expect(page.locator("#player-time")).toHaveText("00:07.3");

  await page.locator('[data-node="character-untimed"]').click();

  await expect(page.getByRole("heading", { name: "Untimed character" })).toBeVisible();
  await expect.poll(() => video.evaluate(el => el.currentTime)).toBe(7.25);
  await expect(page.locator('[data-evidence-node="character-untimed"]')).toHaveCount(0);
});

test("null timestamp evidence is excluded from the evidence track", async ({ page }) => {
  await loadExplorer(page);

  await expect(page.locator('[data-evidence-node="narration-untimed"]')).toHaveCount(0);
  await expect(page.locator('[data-evidence-node="shot-12"]')).toHaveCount(1);
});

test("untimed relationship evidence has no jump control and does not move playback", async ({ page }) => {
  await loadExplorer(page);

  const video = page.locator("#story-video");
  await video.evaluate(el => { el.currentTime = 8.5; });
  await expect.poll(() => video.evaluate(el => el.currentTime)).toBe(8.5);

  await page.locator('[data-edge="character-shot"]').click({ force: true });

  await expect(page.locator(".evidence-card p").filter({ hasText: "Unaligned narration" })).toBeVisible();
  await expect(page.locator(".evidence-card [data-jump-time]")).toHaveCount(0);
  await expect.poll(() => video.evaluate(el => el.currentTime)).toBe(8.5);
  await expect(page.locator(".evidence-card .evidence-time")).toContainText("Time unavailable");
});


test("account panel exposes password recovery and sends a reset request", async ({ page }) => {
  await page.route("**/v1/auth/request-password-reset", async route => {
    expect(route.request().method()).toBe("POST");
    expect(route.request().postDataJSON()).toEqual({ email: "member@example.com" });
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({
      message: "If the account exists and is verified, a reset email will be sent.",
    }) });
  });
  await page.goto("/");
  await page.locator("#account-btn").click();
  await page.locator("#account-email").fill("member@example.com");
  await page.locator("#password-reset-request").click();
  await expect(page.locator("#account-message")).toContainText("reset email will be sent");
});

test("account panel exposes resend verification and owner invitation controls", async ({ page }) => {
  await page.addInitScript(() => {
    sessionStorage.setItem("editflow-access-token", "test-access-token");
    sessionStorage.setItem("editflow-refresh-token", "test-refresh-token");
    sessionStorage.setItem("editflow-user-email", "owner@example.com");
    document.cookie = "editflow_csrf=playwright-csrf-token; path=/";
  });
  await page.route("**/v1/auth/resend-verification", async route => {
    expect(route.request().postDataJSON()).toEqual({ email: "owner@example.com" });
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ message: "Verification email queued." }) });
  });
  await page.route("**/v1/projects/*/invitations", async route => {
    expect(route.request().method()).toBe("POST");
    expect(route.request().headers()["x-editflow-cookie-auth"]).toBe("1");
    expect(route.request().headers()["x-csrf-token"]).toBe("playwright-csrf-token");
    expect(route.request().postDataJSON()).toEqual({ email: "editor@example.com", role: "editor" });
    await route.fulfill({ status: 202, contentType: "application/json", body: JSON.stringify({ message: "Invitation sent", expires_in_seconds: 604800 }) });
  });
  await page.goto("/");
  await page.locator("#account-btn").click();
  await page.locator("#verification-resend").click();
  await expect(page.locator("#account-message")).toContainText("Verification email queued");
  await page.locator("#invite-project-id").fill(projectId);
  await page.locator("#invite-email").fill("editor@example.com");
  await page.locator("#invite-role").selectOption("editor");
  await page.locator("#send-invitation").click();
  await expect(page.locator("#account-message")).toContainText("Invitation email sent");
});

test("invitation acceptance stores the authenticated session and returns to the app", async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem("editflow-playwright-cookie-only", "1");
    sessionStorage.removeItem("editflow-access-token");
    sessionStorage.removeItem("editflow-refresh-token");
  });
  await page.route("**/v1/auth/login", async route => {
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({
      user: { id: "user-1", email: "invited@example.com" },
      access_token: "accepted-access-token",
      refresh_token: "accepted-refresh-token",
      token_type: "bearer",
    }) });
  });
  await page.route("**/v1/invitations/accept", async route => {
    expect(route.request().headers()["x-editflow-cookie-auth"]).toBe("1");
    await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ accepted: true, project_id: projectId, role: "editor" }) });
  });
  await page.goto("/auth-action.html?action=accept-invitation#token=invitation-token-012345678901234567890123456789");
  await page.locator("#email").fill("invited@example.com");
  await page.locator("#login-password").fill("example-test-only-value");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("Invitation accepted. Opening EDITFLOW AI…")).toBeVisible();
  await page.waitForURL(url => url.pathname === "/", { timeout: 10000 });
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem("editflow-access-token"))).toBeNull();
  await expect.poll(() => page.evaluate(() => sessionStorage.getItem("editflow-user-email"))).toBe("invited@example.com");
});
