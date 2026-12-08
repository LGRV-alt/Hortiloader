import { test, expect } from "@playwright/test";
import { login } from "./helpers/auth";
import { protectedURLRoutes, unprotectedRoutes } from "./fixtures/site-data";
import type { Page } from "@playwright/test";

test.describe("Unauthenticated route protection", () => {
  protectedURLRoutes.forEach((route) => {
    test(`Redirects unauthenticated user from /${route}`, async ({ page }) => {
      await page.goto(`http://localhost:5173/#/${route}`);
      const signInButton = page.getByRole("link", { name: "Log In" });
      await expect(signInButton).toBeVisible({ timeout: 10000 });
      await page.waitForTimeout(3000); // 5s Pause
    });
  });
});

test.describe("Unauthenticated route allowed cases", () => {
  unprotectedRoutes.forEach((route) => {
    test(`allow unauthenticated access to /${route}`, async ({ page }) => {
      await page.goto(`http://localhost:5173/#/${route}`);
      const signInButton = page.getByRole("link", { name: "Log In" });
      await expect(signInButton).not.toBeVisible();
    });
  });
});

test.describe("Authenticated Routes", () => {
  protectedURLRoutes.forEach((route) => {
    test(`Authenticated route for /${route}`, async ({ page }) => {
      await login(page, "Testing", "Testing", "Password1");
      await page.waitForTimeout(3000); // 5s Pause

      // Confirm login worked
      await expect(
        page.getByRole("button", { name: "Create Delivery Group" }),
      ).toBeVisible({ timeout: 10000 });

      // Navigate to the route
      // Not "networkidle": the realtime (SSE) connection stays open for the
      // whole session, so the network never goes idle. The URL assertion
      // below retries until the route settles.
      await page.goto(`http://localhost:5173/#/${route}`);

      // Assert user stays on correct route
      await expect(page).toHaveURL(new RegExp(`#/${route}`));

      // confirm login screen is NOT visible
      await expect(
        page.getByRole("button", { name: "Sign in" }),
      ).not.toBeVisible();
    });
  });
});
