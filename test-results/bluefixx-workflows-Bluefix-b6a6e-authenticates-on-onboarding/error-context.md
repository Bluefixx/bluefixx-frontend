# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: bluefixx-workflows.spec.ts >> Bluefixx E2E: OAuth, OTP Channel, Role Switching, Customer <-> Artisan >> 2. Google OAuth button connects and authenticates on /onboarding
- Location: e2e/bluefixx-workflows.spec.ts:92:3

# Error details

```
Test timeout of 45000ms exceeded.
```

```
Error: locator.click: Test timeout of 45000ms exceeded.
Call log:
  - waiting for getByRole('button', { name: 'Skip introduction' })

```

# Page snapshot

```yaml
- generic [ref=f1e3]:
  - banner [ref=f1e4]: BLUEFIXX MARKETPLACE
  - main [ref=f1e5]:
    - img "BlueFixx Logo" [ref=f1e7]
    - heading "Trusted Hands for Every Job." [level=1] [ref=f1e8]
    - paragraph [ref=f1e9]: Preparing your trusted service marketplace
    - status "Loading marketplace" [ref=f1e11]
    - button "Click to skip →" [ref=f1e12] [cursor=pointer]
  - contentinfo [ref=f1e13]:
    - paragraph [ref=f1e14]: Verified artisans • Protected terms • Clear support
```

# Test source

```ts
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
  81  |     await expect(modal).toBeVisible();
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
> 164 |     await page.getByRole("button", { name: "Skip introduction" }).click();
      |                                                                   ^ Error: locator.click: Test timeout of 45000ms exceeded.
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
  182 |       const url = route.request().url();
  183 |       const method = route.request().method();
  184 | 
  185 |       if (url.includes("/auth/refresh")) {
  186 |         return jsonResponse(route, { accessToken: "e2e-access-token", expiresIn: 900 });
  187 |       }
  188 |       if (url.includes("/accounts/me")) {
  189 |         return jsonResponse(route, {
  190 |           user: {
  191 |             id: "usr-e2e-001",
  192 |             fullName: "Adaeze Okafor",
  193 |             email: "adaeze@example.com",
  194 |             phone: "+2348030001111",
  195 |             role: "CUSTOMER",
  196 |           },
  197 |           roles: ["CUSTOMER"],
  198 |           activeRole: "CUSTOMER",
  199 |           roleOnboarding: {
  200 |             CUSTOMER: { completed: true, approval: "APPROVED" },
  201 |             ARTISAN: { completed: false, approval: "DRAFT" },
  202 |             LEARNER: { completed: false, profileComplete: false },
  203 |           },
  204 |         });
  205 |       }
  206 | 
  207 |       if (url.includes("/account/roles") && method === "GET") {
  208 |         return jsonResponse(route, [
  209 |           { role: "CUSTOMER", active: true, onboarding: { required: false, completed: true } },
  210 |           { role: "ARTISAN", active: false, onboarding: { required: true, completed: false } },
  211 |           { role: "LEARNER", active: false, onboarding: { required: true, completed: false } },
  212 |         ]);
  213 |       }
  214 | 
  215 |       if (url.includes("/account/roles") && method === "POST") {
  216 |         const body = route.request().postDataJSON() as { role: string };
  217 |         return jsonResponse(route, {
  218 |           activeRole: body.role,
  219 |           roles: ["CUSTOMER", body.role],
  220 |           onboarding: { required: true, completed: false },
  221 |         });
  222 |       }
  223 | 
  224 |       if (url.includes("/account/active-role") && method === "PATCH") {
  225 |         const body = route.request().postDataJSON() as { role: string };
  226 |         switchRequests.push({ targetRole: body.role });
  227 |         if (body.role === "ARTISAN") {
  228 |           return jsonResponse(route, {
  229 |             activeRole: "ARTISAN",
  230 |             roles: ["CUSTOMER", "ARTISAN"],
  231 |             onboarding: { required: true, completed: false },
  232 |           });
  233 |         }
  234 |         if (body.role === "LEARNER") {
  235 |           return jsonResponse(route, {
  236 |             activeRole: "LEARNER",
  237 |             roles: ["CUSTOMER", "LEARNER"],
  238 |             onboarding: { required: true, completed: false },
  239 |           });
  240 |         }
  241 |         return jsonResponse(route, {
  242 |           activeRole: "CUSTOMER",
  243 |           roles: ["CUSTOMER"],
  244 |           onboarding: { required: false, completed: true },
  245 |         });
  246 |       }
  247 | 
  248 |       if (url.includes("/artisan/identity") && method === "POST") {
  249 |         identitySubmitPayload = route.request().postDataJSON() as Record<string, unknown>;
  250 |         return jsonResponse(route, { message: "Identity submitted" });
  251 |       }
  252 | 
  253 |       if (url.includes("/artisan/onboarding") && method === "GET") {
  254 |         return jsonResponse(route, { approval: "DRAFT", draft: {} });
  255 |       }
  256 | 
  257 |       if (url.includes("/artisan/onboarding") && method === "PATCH") {
  258 |         return jsonResponse(route, { ok: true });
  259 |       }
  260 | 
  261 |       if (url.endsWith("/media") && method === "POST") {
  262 |         return jsonResponse(route, {
  263 |           id: `media-real-${Date.now()}`,
  264 |           uploadUrl: "http://127.0.0.1:3000/mock-s3-upload",
```