# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: bluefixx-workflows.spec.ts >> Bluefixx E2E: OAuth, OTP Channel, Role Switching, Customer <-> Artisan >> 1. Signup opens OTP channel selection modal and sends selected channel
- Location: e2e/bluefixx-workflows.spec.ts:50:3

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator: getByRole('dialog')
Expected: visible
Timeout: 10000ms
Error: element(s) not found

Call log:
  - Expect "toBeVisible" getByRole('dialog') with timeout 10000ms
  - waiting for getByRole('dialog')

```

```yaml
- img "Master craftsman teaching apprentice"
- img "BlueFixx Logo"
- text: VERIFIED SERVICE MARKETPLACE
- heading "Start with a profile you can trust." [level=2]
- paragraph: A verified account protects customers, artisans and apprentices — before anyone accepts a job.
- text: Identity checked • Terms protected
- button
- text: GET STARTED Step 1 of 6
- heading "Create Account" [level=3]
- paragraph: Set up your BlueFixx account. You can choose how you use the marketplace after verification.
- button "Back"
- text: Full name
- img
- textbox "Your full name"
- text: Phone number
- button "Select country code": "+234"
- textbox "803 245 0182"
- text: Email
- img
- textbox "Enter your email address"
- text: Password
- img
- textbox "Create password"
- button "Show"
- text: Confirm password
- img
- textbox "Repeat password"
- button "Show"
- checkbox "I agree to the Terms of Use and Privacy Policy."
- text: I agree to the
- link "Terms of Use":
  - /url: "#"
- text: and
- link "Privacy Policy":
  - /url: "#"
- text: .
- button "Create Account"
- text: Already have an account?
- button "Log In"
```

# Test source

```ts
  1   | import { test, expect, Page, Route } from "@playwright/test";
  2   | 
  3   | const API_BASE = "**/api/v1/**";
  4   | 
  5   | function jsonResponse(route: Route, data: unknown, status = 200) {
  6   |   return route.fulfill({
  7   |     status,
  8   |     contentType: "application/json",
  9   |     body: JSON.stringify(data),
  10  |   });
  11  | }
  12  | 
  13  | async function seedAuthenticatedSession(
  14  |   page: Page,
  15  |   role: "customer" | "artisan" | "apprentice" = "customer",
  16  |   userOverrides: Record<string, unknown> = {}
  17  | ) {
  18  |   const user = {
  19  |     id: "usr-e2e-001",
  20  |     fullName: "Adaeze Okafor",
  21  |     email: "adaeze@example.com",
  22  |     phone: "+2348030001111",
  23  |     role,
  24  |     isVerified: true,
  25  |     ...userOverrides,
  26  |   };
  27  | 
  28  |   await page.addInitScript(
  29  |     ({ seededUser, seededRole }) => {
  30  |       localStorage.setItem("bluefixx_access_token", "e2e-jwt-access-token");
  31  |       sessionStorage.setItem("bluefixx_access_token", "e2e-jwt-access-token");
  32  |       localStorage.setItem("bluefixx_user", JSON.stringify(seededUser));
  33  |       localStorage.setItem("bluefixx_active_role", seededRole);
  34  |       document.cookie = `bluefixx_active_role=${seededRole}; path=/; max-age=604800; SameSite=Lax`;
  35  |     },
  36  |     { seededUser: user, seededRole: role }
  37  |   );
  38  | 
  39  |   await page.context().addCookies([
  40  |     {
  41  |       name: "bluefixx_active_role",
  42  |       value: role,
  43  |       domain: "127.0.0.1",
  44  |       path: "/",
  45  |     },
  46  |   ]);
  47  | }
  48  | 
  49  | test.describe("Bluefixx E2E: OAuth, OTP Channel, Role Switching, Customer <-> Artisan", () => {
  50  |   test("1. Signup opens OTP channel selection modal and sends selected channel", async ({
  51  |     page,
  52  |   }) => {
  53  |     let registerPayload: Record<string, unknown> | null = null;
  54  | 
  55  |     await page.route(API_BASE, async (route) => {
  56  |       const url = route.request().url();
  57  |       if (url.includes("/auth/register") && route.request().method() === "POST") {
  58  |         registerPayload = route.request().postDataJSON() as Record<string, unknown>;
  59  |         return jsonResponse(route, {
  60  |           challengeId: "chl-e2e-email-1",
  61  |           channel: registerPayload?.otpChannel || "EMAIL",
  62  |           maskedTarget: "a***@example.com",
  63  |         });
  64  |       }
  65  |       return jsonResponse(route, {});
  66  |     });
  67  | 
  68  |     await page.goto("/signup");
  69  | 
  70  |     await page.getByPlaceholder("Your full name").fill("Adaeze Okafor");
  71  |     await page.getByPlaceholder("803 245 0182").fill("8032450182");
  72  |     await page.getByPlaceholder("Enter your email address").fill("adaeze@example.com");
  73  |     await page.getByPlaceholder("Create password").fill("StrongPass123!");
  74  |     await page.getByPlaceholder("Repeat password").fill("StrongPass123!");
  75  |     await page.locator("#termsCheckbox").check();
  76  | 
  77  |     await page.getByRole("button", { name: /create account|register/i }).click();
  78  | 
  79  |     // Verify OtpChannelModal opens
  80  |     const modal = page.getByRole("dialog");
> 81  |     await expect(modal).toBeVisible();
      |                         ^ Error: expect(locator).toBeVisible() failed
  82  |     await expect(modal.getByText("Where should we send your code?")).toBeVisible();
  83  | 
  84  |     // Select Email option inside modal & confirm
  85  |     await modal.getByText("Email address").click();
  86  |     await modal.getByRole("button", { name: "Send code via Email" }).click();
  87  | 
  88  |     await expect.poll(() => registerPayload).not.toBeNull();
  89  |     expect(registerPayload?.["channel"]).toBe("EMAIL");
  90  |   });
  91  | 
  92  |   test("2. Google OAuth button connects and authenticates on /onboarding", async ({
  93  |     page,
  94  |   }) => {
  95  |     await page.addInitScript(() => {
  96  |       // Simulate Google GSI returning an ID token when prompt/button triggers
  97  |       (window as unknown as Record<string, unknown>).google = {
  98  |         accounts: {
  99  |           id: {
  100 |             initialize: (cfg: { callback: (res: { credential: string }) => void }) => {
  101 |               (window as unknown as Record<string, unknown>).__gsiCallback = cfg.callback;
  102 |             },
  103 |             prompt: () => {
  104 |               const cb = (window as unknown as Record<string, unknown>).__gsiCallback as
  105 |                 | ((res: { credential: string }) => void)
  106 |                 | undefined;
  107 |               cb?.({ credential: "e2e-google-id-token" });
  108 |             },
  109 |             renderButton: () => {},
  110 |           },
  111 |           oauth2: {
  112 |             initTokenClient: (cfg: { callback: (res: { access_token: string }) => void }) => ({
  113 |               requestAccessToken: () => cfg.callback({ access_token: "e2e-google-access-token" }),
  114 |             }),
  115 |           },
  116 |         },
  117 |       };
  118 |     });
  119 | 
  120 |     let googleAuthCalled = false;
  121 | 
  122 |     await page.route(API_BASE, async (route) => {
  123 |       const url = route.request().url();
  124 |       if (url.includes("/auth/options")) {
  125 |         return jsonResponse(route, {
  126 |           google: { enabled: true, clientId: "e2e-google-client-id" },
  127 |           apple: { enabled: false },
  128 |         });
  129 |       }
  130 |       if (url.includes("/auth/google") && route.request().method() === "POST") {
  131 |         googleAuthCalled = true;
  132 |         return jsonResponse(route, {
  133 |           accessToken: "e2e-google-jwt",
  134 |           user: {
  135 |             id: "usr-google-1",
  136 |             fullName: "Google Tester",
  137 |             email: "google@example.com",
  138 |             phone: "+2348091112222",
  139 |             role: "CUSTOMER",
  140 |             isVerified: true,
  141 |           },
  142 |         });
  143 |       }
  144 |       if (url.includes("/auth/refresh")) {
  145 |         return jsonResponse(route, { accessToken: "e2e-access-token", expiresIn: 900 });
  146 |       }
  147 |       if (url.includes("/accounts/me")) {
  148 |         return jsonResponse(route, {
  149 |           user: {
  150 |             id: "usr-google-1",
  151 |             fullName: "Google Tester",
  152 |             email: "google@example.com",
  153 |             phone: "+2348091112222",
  154 |             role: "CUSTOMER",
  155 |           },
  156 |           roles: ["CUSTOMER"],
  157 |           activeRole: "CUSTOMER",
  158 |         });
  159 |       }
  160 |       return jsonResponse(route, {});
  161 |     });
  162 | 
  163 |     await page.goto("/onboarding");
  164 |     await page.getByRole("button", { name: "Skip introduction" }).click();
  165 |     await page.getByRole("button", { name: "Save changes" }).click();
  166 |     const googleBtn = page.getByRole("button", { name: /continue with google/i });
  167 |     await expect(googleBtn).toBeVisible();
  168 |     await googleBtn.click();
  169 | 
  170 |     await expect.poll(() => googleAuthCalled, { timeout: 8000 }).toBeTruthy();
  171 |   });
  172 | 
  173 |   test("3. Role switching triggers first-time Artisan & Talent onboarding and real identity upload", async ({
  174 |     page,
  175 |   }) => {
  176 |     const switchRequests: Array<{ targetRole: string }> = [];
  177 |     let identitySubmitPayload: Record<string, unknown> | null = null;
  178 | 
  179 |     await seedAuthenticatedSession(page, "customer");
  180 | 
  181 |     await page.route(API_BASE, async (route) => {
```