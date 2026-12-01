# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: bluefixx-workflows.spec.ts >> Bluefixx E2E: OAuth, OTP Channel, Role Switching, Customer <-> Artisan >> 3. Role switching triggers first-time Artisan & Talent onboarding and real identity upload
- Location: e2e/bluefixx-workflows.spec.ts:173:3

# Error details

```
Test timeout of 45000ms exceeded.
```

```
Error: locator.click: Test timeout of 45000ms exceeded.
Call log:
  - waiting for getByTitle('Switch account view (Customer / Artisan / Talent)')

```

# Page snapshot

```yaml
- generic [active] [ref=f1e1]: Loading...
```

# Test source

```ts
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
  265 |           fields: {},
  266 |         });
  267 |       }
  268 | 
  269 |       if (url.includes("/media/") && url.endsWith("/complete") && method === "POST") {
  270 |         return jsonResponse(route, { ok: true });
  271 |       }
  272 | 
  273 |       if (url.includes("/media/") && url.endsWith("/url") && method === "GET") {
  274 |         return jsonResponse(route, { url: "/images/workers.png" });
  275 |       }
  276 | 
  277 |       if (url.includes("/services")) {
  278 |         return jsonResponse(route, [
  279 |           { id: "srv-1", name: "Plumbing", slug: "plumbing" },
  280 |           { id: "srv-2", name: "Electrical", slug: "electrical" },
  281 |         ]);
  282 |       }
  283 | 
  284 |       if (url.includes("/artisan/dashboard")) {
  285 |         return jsonResponse(route, {
  286 |           profile: {
  287 |             businessName: "Adaeze Fixes",
  288 |             available: true,
  289 |             approval: "DRAFT",
  290 |             ratingCount: 0,
  291 |             ratingTotal: 0,
  292 |           },
  293 |           capabilities: {
  294 |             canBrowse: false,
  295 |             canQuote: false,
  296 |             canToggleAvailability: false,
  297 |           },
  298 |         });
  299 |       }
  300 | 
  301 |       if (url.includes("/customer/dashboard") || url.includes("/marketplace/dashboard")) {
  302 |         return jsonResponse(route, { categories: [], trustedArtisans: [], recentJobs: [] });
  303 |       }
  304 | 
  305 |       if (url.includes("/wallet")) {
  306 |         return jsonResponse(route, {
  307 |           currency: "NGN",
  308 |           available: "0",
  309 |           withdrawalReserved: "0",
  310 |           bookingHeld: "0",
  311 |         });
  312 |       }
  313 | 
  314 |       return jsonResponse(route, {});
  315 |     });
  316 | 
  317 |     await page.route("**/mock-s3-upload**", (route) =>
  318 |       route.fulfill({ status: 200, body: "" })
  319 |     );
  320 | 
  321 |     await page.goto("/dashboard");
  322 |     await page
  323 |       .getByTitle("Switch account view (Customer / Artisan / Talent)")
> 324 |       .click();
      |        ^ Error: locator.click: Test timeout of 45000ms exceeded.
  325 |     await page.getByRole("button", { name: "Switch to Artisan" }).click();
  326 | 
  327 |     await page.waitForURL("**/artisan?view=verification");
  328 |     expect(switchRequests.some((r) => r.targetRole === "ARTISAN")).toBeTruthy();
  329 | 
  330 |     // Artisan Onboarding Step 1 -> Step 2 (Identity)
  331 |     await expect(page.getByText(/Basic details|Identity check|Become an Artisan/i).first()).toBeVisible();
  332 |     const continueBtn = page.getByRole("button", { name: /continue|next/i }).first();
  333 |     if (await page.getByPlaceholder(/full name/i).isVisible().catch(() => false)) {
  334 |       await page.getByPlaceholder(/full name/i).fill("Adaeze Okafor");
  335 |     }
  336 |     if (await page.getByPlaceholder(/phone/i).isVisible().catch(() => false)) {
  337 |       await page.getByPlaceholder(/phone/i).fill("08030001111");
  338 |     }
  339 |     if (await page.locator("textarea").first().isVisible().catch(() => false)) {
  340 |       await page.locator("textarea").first().fill("Experienced residential plumber.");
  341 |     }
  342 |     await continueBtn.click();
  343 | 
  344 |     // Verify Step 2 identity upload uses real uploaded media IDs (no mock-gov-id-uuid)
  345 |     const ninInput = page.locator('input[placeholder*="11"], input[maxlength="11"]').first();
  346 |     if (await ninInput.isVisible().catch(() => false)) {
  347 |       await ninInput.fill("12345678901");
  348 |       const fileInputs = page.locator('input[type="file"]');
  349 |       const count = await fileInputs.count();
  350 |       if (count >= 2) {
  351 |         await fileInputs.nth(0).setInputFiles({
  352 |           name: "gov-id.png",
  353 |           mimeType: "image/png",
  354 |           buffer: Buffer.from("fake-png-bytes"),
  355 |         });
  356 |         await fileInputs.nth(1).setInputFiles({
  357 |           name: "selfie.png",
  358 |           mimeType: "image/png",
  359 |           buffer: Buffer.from("fake-png-bytes"),
  360 |         });
  361 |         await page.getByRole("button", { name: /continue|next/i }).first().click();
  362 |         await expect.poll(() => identitySubmitPayload).not.toBeNull();
  363 |         const payload = identitySubmitPayload as Record<string, unknown> | null;
  364 |         const sentMediaIds = Array.isArray(payload?.mediaIds)
  365 |           ? (payload.mediaIds as string[])
  366 |           : [];
  367 |         expect(sentMediaIds.length).toBe(2);
  368 |         expect(sentMediaIds.join(",")).not.toContain("mock-");
  369 |       }
  370 |     }
  371 |   });
  372 | 
  373 |   test("4. Artisan workflow: Jobs List, Quote Sent & Withdraw, Active Job Detail & Review use real IDs", async ({
  374 |     page,
  375 |   }) => {
  376 |     const withdrawnOfferIds: string[] = [];
  377 |     const postedUpdateBookingIds: string[] = [];
  378 |     const reviewedBookingIds: string[] = [];
  379 | 
  380 |     await seedAuthenticatedSession(page, "artisan");
  381 | 
  382 |     await page.route(API_BASE, async (route) => {
  383 |       const url = route.request().url();
  384 |       const method = route.request().method();
  385 | 
  386 |       if (url.includes("/auth/refresh")) {
  387 |         return jsonResponse(route, { accessToken: "e2e-access-token", expiresIn: 900 });
  388 |       }
  389 |       if (url.includes("/accounts/me")) {
  390 |         return jsonResponse(route, {
  391 |           user: {
  392 |             id: "usr-art-1",
  393 |             fullName: "Chidi Artisan",
  394 |             email: "chidi@example.com",
  395 |             phone: "+2348021112222",
  396 |             role: "ARTISAN",
  397 |           },
  398 |           roles: ["CUSTOMER", "ARTISAN"],
  399 |           activeRole: "ARTISAN",
  400 |           roleOnboarding: {
  401 |             ARTISAN: { completed: true, approval: "APPROVED" },
  402 |           },
  403 |         });
  404 |       }
  405 | 
  406 |       if (url.includes("/artisan/dashboard")) {
  407 |         return jsonResponse(route, {
  408 |           profile: {
  409 |             businessName: "Chidi Plumbing",
  410 |             available: true,
  411 |             approval: "APPROVED",
  412 |             ratingCount: 12,
  413 |             ratingTotal: 58,
  414 |           },
  415 |           capabilities: {
  416 |             canBrowse: true,
  417 |             canQuote: true,
  418 |             canToggleAvailability: true,
  419 |           },
  420 |         });
  421 |       }
  422 | 
  423 |       if (url.includes("/artisan/requests") && url.includes("tab=incoming")) {
  424 |         return jsonResponse(route, {
```