import { test, expect } from "@playwright/test";

const PROTECTED_ROUTES = [
  "/dashboard",
  "/bookings",
  "/wallet",
  "/artisan",
  "/talent/home",
  "/ops",
  "/ops/users",
  "/admin/finance",
];

const PUBLIC_ROUTES = ["/", "/onboarding", "/login", "/signup", "/forgot-password"];

const CUSTOMER_ROUTES = [
  "/dashboard",
  "/explore",
  "/post-job",
  "/bookings",
  "/wallet",
  "/messages",
  "/notifications",
  "/reviews",
  "/profile",
  "/settings",
];

const ARTISAN_ROUTES = [
  "/artisan",
  "/artisan?view=find-jobs",
  "/artisan?view=requests",
  "/artisan?view=active-jobs",
  "/artisan?view=earnings",
  "/artisan?view=messages",
  "/artisan?view=apprenticeships",
  "/artisan?view=profile",
  "/artisan?view=settings",
];

const TALENT_ROUTES = [
  "/talent/home",
  "/talent/discover",
  "/talent/applications",
  "/talent/enrollments",
  "/talent/progress",
  "/talent/certificates",
  "/talent/reviews",
  "/talent/messages",
  "/talent/settings",
  "/talent/settings/edit-profile",
  "/talent/settings/notifications",
  "/talent/settings/referrals",
  "/talent/settings/safety-support",
  "/talent/settings/transaction-pin",
];

const ADMIN_ROUTES = [
  "/ops",
  "/ops/dashboard",
  "/ops/users",
  "/ops/verification",
  "/ops/jobs",
  "/ops/disputes",
  "/ops/finance",
  "/ops/talents",
  "/ops/categories",
  "/ops/content",
  "/ops/notifications",
  "/ops/referrals",
  "/ops/reports",
  "/ops/reviews",
  "/ops/safety",
  "/ops/settings",
  "/ops/support",
  "/ops/admins",
  "/ops/activity-logs",
];

test.describe("Full-App Screen, Auth Guard & API Audit", () => {
  test("1. Unauthenticated access to protected routes redirects to /login", async ({ page }) => {
    for (const route of PROTECTED_ROUTES) {
      await page.goto(route);
      await expect(page).toHaveURL(/\/login/);
    }
  });

  test("2. Public & Auth routes render cleanly with zero runtime errors", async ({ page }) => {
    const pageErrors: string[] = [];
    const serverErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));
    page.on("response", (res) => {
      if (res.status() >= 500) serverErrors.push(`${res.status()} ${res.url()}`);
    });

    for (const route of PUBLIC_ROUTES) {
      await page.goto(route);
      await expect(page.locator("body")).not.toBeEmpty();
    }

    expect(pageErrors).toEqual([]);
    expect(serverErrors).toEqual([]);
  });

  test("3. Customer, Artisan, Talent, and Admin/Ops screens render with API calls & zero crashes", async ({
    page,
    context,
  }) => {
    test.setTimeout(180_000);
    const pageErrors: string[] = [];
    const apiHits = new Set<string>();

    page.on("pageerror", (err) => pageErrors.push(`${page.url()}: ${err.message}`));

    await page.route("**/api/v1/**", async (route) => {
      const url = new URL(route.request().url());
      apiHits.add(url.pathname);

      if (url.pathname.endsWith("/auth/refresh")) {
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ accessToken: "e2e-audit-token", expiresIn: 900 }),
        });
      }
      if (url.pathname.endsWith("/auth/me") || url.pathname.endsWith("/account")) {
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({
            id: "e2e-user-1",
            fullName: "Audit Tester",
            email: "audit@bluefixx.test",
            phone: "+2348012345678",
            role: "ADMIN",
            roles: ["CUSTOMER", "ARTISAN", "TALENT", "ADMIN"],
            staffPermissions: ["ADMIN"],
            settings: {},
            contacts: {},
          }),
        });
      }
      if (url.pathname.endsWith("/account/roles")) {
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify([
            { role: "CUSTOMER", onboarding: { required: false } },
            { role: "ARTISAN", onboarding: { required: false } },
            { role: "LEARNER", onboarding: { required: false } },
          ]),
        });
      }
      if (url.pathname.endsWith("/account/roles/active")) {
        return route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ activeRole: "CUSTOMER", roles: ["CUSTOMER", "ARTISAN", "LEARNER"] }),
        });
      }
      // Return empty valid envelopes for list/detail endpoints so every screen renders cleanly
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          items: [],
          trades: [],
          services: [],
          categories: [],
          programs: [],
          enrollments: [],
          applications: [],
          bookings: [],
          quotes: [],
          conversations: [],
          notifications: [],
          reviews: [],
          transactions: [],
          available: "0",
          reserved: "0",
          totalCount: 0,
        }),
      });
    });

    const visitGroup = async (roleCookie: string, routes: string[]) => {
      await context.addCookies([
        {
          name: "bluefixx_active_role",
          value: roleCookie,
          domain: "127.0.0.1",
          path: "/",
        },
      ]);
      for (const r of routes) {
        await page.goto(r);
        await expect(page.locator("body")).not.toBeEmpty();
        await expect(page.getByText("Demo Admin PIN")).toHaveCount(0);
        await expect(page.getByText("Simulate Completion")).toHaveCount(0);
        await expect(page.getByText("Double Referral Week")).toHaveCount(0);
      }
    };

    await visitGroup("customer", CUSTOMER_ROUTES);
    await visitGroup("artisan", ARTISAN_ROUTES);
    await visitGroup("apprentice", TALENT_ROUTES);
    await visitGroup("customer", ADMIN_ROUTES);

    expect(pageErrors).toEqual([]);
    expect(apiHits.size).toBeGreaterThan(20);
  });
});
