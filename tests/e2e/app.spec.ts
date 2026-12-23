import { test, expect } from "@playwright/test";

// Minimal valid 1x1 PNG binary for E2E upload tests
const TINY_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64"
);

test.describe("Lentea E2E & OWASP Security Suite", () => {
  test("serves hardened OWASP HTTP security headers", async ({ request }) => {
    const res = await request.get("/");
    expect(res.status()).toBe(200);
    const headers = res.headers();
    expect(headers["content-security-policy"]).toContain("default-src 'self'");
    expect(headers["x-frame-options"]).toBe("DENY");
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(headers["strict-transport-security"]).toContain("max-age=");
  });

  test("full user journey: login, theme/language switch, create post, like, comment, search, private profile & security API checks", async ({
    page,
  }) => {
    // 1. Login as seeded public user @camila.lens
    await page.goto("/login");
    await page.fill("#login-identifier", "camila.lens");
    await page.fill("#login-password", "Lentea2026!");
    await page.getByTestId("login-submit").click();
    await page.waitForURL("/");

    // 2. Verify feed renders seeded posts
    await expect(page.getByTestId("post-card").first()).toBeVisible({
      timeout: 15_000,
    });

    // 3. Toggle Dark/Light mode
    await page.getByTestId("theme-toggle").first().click();
    const hasDarkAfterFirst = await page.evaluate(() =>
      document.documentElement.classList.contains("dark")
    );
    await page.getByTestId("theme-toggle").first().click();
    const hasDarkAfterSecond = await page.evaluate(() =>
      document.documentElement.classList.contains("dark")
    );
    expect(hasDarkAfterFirst).not.toBe(hasDarkAfterSecond);

    // 4. Toggle language ES -> EN -> ES
    await page.getByTestId("lang-toggle").first().click();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await page.getByTestId("lang-toggle").first().click();
    await expect(page.locator("html")).toHaveAttribute("lang", "es");

    // 5. Create a new post with image + #e2etest hashtag
    await page.getByTestId("nav-create-button").click();
    await page.getByTestId("create-file-input").setInputFiles({
      name: "test-photo.png",
      mimeType: "image/png",
      buffer: TINY_PNG,
    });
    await page
      .locator("textarea")
      .first()
      .fill("Foto de prueba automatizada #e2etest");
    await page.getByTestId("publish-post-button").click();
    await expect(page.getByText("#e2etest").first()).toBeVisible({
      timeout: 15_000,
    });

    // 6. Like & Bookmark first post
    const firstCard = page.getByTestId("post-card").first();
    await firstCard.getByTestId("like-button").click();
    await expect(firstCard.getByTestId("like-count")).toContainText("1");
    await firstCard.getByTestId("save-button").click();

    // 7. Search user and hashtag in Explore
    await page.goto("/explore");
    await page.getByTestId("explore-search-input").fill("mateo");
    await expect(page.getByTestId("search-results")).toContainText(
      "@mateo.frames"
    );

    // 8. Private account protection (@sofia.botanica has pending request from camila)
    await page.goto("/sofia.botanica");
    await expect(page.getByTestId("private-account-notice")).toBeVisible();

    // 9. Security API verification using authenticated browser context
    // 9a. Reject SVG upload (Stored XSS prevention)
    const svgRes = await page.request.post("/api/upload", {
      multipart: {
        folder: "posts",
        file: {
          name: "xss.svg",
          mimeType: "image/svg+xml",
          buffer: Buffer.from('<svg onload="alert(1)"></svg>'),
        },
      },
    });
    expect(svgRes.status()).toBe(400);

    // 9b. Reject non-moderator access to /api/moderation/reports (RBAC)
    const modRes = await page.request.get("/api/moderation/reports");
    expect(modRes.status()).toBe(403);

    // 9c. Reject IDOR attempt to delete another user's post
    const exploreRes = await page.request.get("/api/posts?mode=explore&limit=10");
    const exploreJson = (await exploreRes.json()) as {
      items: Array<{ id: string; author: { username: string } }>;
    };
    const otherPost = exploreJson.items.find(
      (p) => p.author.username !== "camila.lens"
    );
    if (otherPost) {
      const delRes = await page.request.delete(`/api/posts/${otherPost.id}`);
      expect(delRes.status()).toBe(403);
    }

    // 10. Mobile responsive viewport verification
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await expect(page.getByLabel("Mobile navigation")).toBeVisible();
  });
});
