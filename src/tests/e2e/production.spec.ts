import { expect, test } from "@playwright/test";

test("protected academic routes redirect anonymous users", async ({ page }) => {
  await page.goto("/assignments");
  await expect(page).toHaveURL(/\/login(?:\?|$)/);
  await expect(
    page.getByRole("heading", { name: "Sign in to ClassSync" }),
  ).toBeVisible();
});

test("the sign-in surface is keyboard accessible and does not overflow", async ({
  page,
}) => {
  await page.goto("/login");
  await expect(page.getByLabel("Email address")).toBeVisible();
  await expect(page.getByLabel("Password")).toBeVisible();
  await page.getByLabel("Email address").focus();
  await expect(page.getByLabel("Email address")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("link", { name: "Forgot password?" }),
  ).toBeFocused();
  const hasHorizontalOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );
  expect(hasHorizontalOverflow).toBe(false);
});

test("offline fallback communicates submission safety", async ({ page }) => {
  await page.goto("/offline");
  await expect(
    page.getByRole("heading", {
      name: "ClassSync cannot reach the network.",
    }),
  ).toBeVisible();
  await expect(page.getByText(/never marked complete/i)).toBeVisible();
});

test("production-facing security and health responses are present", async ({
  request,
}) => {
  const login = await request.get("/login");
  expect(login.headers()["x-content-type-options"]).toBe("nosniff");
  expect(login.headers()["x-frame-options"]).toBe("DENY");
  expect(login.headers()["content-security-policy"]).toContain(
    "frame-ancestors 'none'",
  );
  const health = await request.get("/api/health");
  expect(health.status()).toBe(200);
  expect(await health.json()).toMatchObject({ status: "ok" });
});

test("credentialed student flow reaches protected coursework", async ({
  page,
}) => {
  test.skip(
    !process.env.E2E_USER_EMAIL || !process.env.E2E_USER_PASSWORD,
    "Set E2E_USER_EMAIL and E2E_USER_PASSWORD for the deployed protected-flow check.",
  );
  await page.goto("/login");
  await page.getByLabel("Email address").fill(process.env.E2E_USER_EMAIL!);
  await page.getByLabel("Password").fill(process.env.E2E_USER_PASSWORD!);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/$/);
  await page.goto("/assignments");
  await expect(
    page.getByRole("heading", { name: "Assignments" }),
  ).toBeVisible();
});
