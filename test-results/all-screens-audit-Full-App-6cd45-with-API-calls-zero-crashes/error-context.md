# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: all-screens-audit.spec.ts >> Full-App Screen, Auth Guard & API Audit >> 3. Customer, Artisan, Talent, and Admin/Ops screens render with API calls & zero crashes
- Location: e2e/all-screens-audit.spec.ts:105:3

# Error details

```
Error: expect(received).toBeGreaterThan(expected)

Expected: > 20
Received:   0
```

# Page snapshot

```yaml
- generic [active] [ref=f51e1]: Verifying admin session...
```

# Test source

```ts
  110 |     const pageErrors: string[] = [];
  111 |     const apiHits = new Set<string>();
  112 | 
  113 |     page.on("pageerror", (err) => pageErrors.push(`${page.url()}: ${err.message}`));
  114 | 
  115 |     await page.route("**/api/v1/**", async (route) => {
  116 |       const url = new URL(route.request().url());
  117 |       apiHits.add(url.pathname);
  118 | 
  119 |       if (url.pathname.endsWith("/auth/refresh")) {
  120 |         return route.fulfill({
  121 |           status: 200,
  122 |           contentType: "application/json",
  123 |           body: JSON.stringify({ accessToken: "e2e-audit-token", expiresIn: 900 }),
  124 |         });
  125 |       }
  126 |       if (url.pathname.endsWith("/auth/me") || url.pathname.endsWith("/account")) {
  127 |         return route.fulfill({
  128 |           status: 200,
  129 |           contentType: "application/json",
  130 |           body: JSON.stringify({
  131 |             id: "e2e-user-1",
  132 |             fullName: "Audit Tester",
  133 |             email: "audit@bluefixx.test",
  134 |             phone: "+2348012345678",
  135 |             role: "ADMIN",
  136 |             roles: ["CUSTOMER", "ARTISAN", "TALENT", "ADMIN"],
  137 |             staffPermissions: ["ADMIN"],
  138 |             settings: {},
  139 |             contacts: {},
  140 |           }),
  141 |         });
  142 |       }
  143 |       if (url.pathname.endsWith("/account/roles")) {
  144 |         return route.fulfill({
  145 |           status: 200,
  146 |           contentType: "application/json",
  147 |           body: JSON.stringify([
  148 |             { role: "CUSTOMER", onboarding: { required: false } },
  149 |             { role: "ARTISAN", onboarding: { required: false } },
  150 |             { role: "LEARNER", onboarding: { required: false } },
  151 |           ]),
  152 |         });
  153 |       }
  154 |       if (url.pathname.endsWith("/account/roles/active")) {
  155 |         return route.fulfill({
  156 |           status: 200,
  157 |           contentType: "application/json",
  158 |           body: JSON.stringify({ activeRole: "CUSTOMER", roles: ["CUSTOMER", "ARTISAN", "LEARNER"] }),
  159 |         });
  160 |       }
  161 |       // Return empty valid envelopes for list/detail endpoints so every screen renders cleanly
  162 |       return route.fulfill({
  163 |         status: 200,
  164 |         contentType: "application/json",
  165 |         body: JSON.stringify({
  166 |           items: [],
  167 |           trades: [],
  168 |           services: [],
  169 |           categories: [],
  170 |           programs: [],
  171 |           enrollments: [],
  172 |           applications: [],
  173 |           bookings: [],
  174 |           quotes: [],
  175 |           conversations: [],
  176 |           notifications: [],
  177 |           reviews: [],
  178 |           transactions: [],
  179 |           available: "0",
  180 |           reserved: "0",
  181 |           totalCount: 0,
  182 |         }),
  183 |       });
  184 |     });
  185 | 
  186 |     const visitGroup = async (roleCookie: string, routes: string[]) => {
  187 |       await context.addCookies([
  188 |         {
  189 |           name: "bluefixx_active_role",
  190 |           value: roleCookie,
  191 |           domain: "127.0.0.1",
  192 |           path: "/",
  193 |         },
  194 |       ]);
  195 |       for (const r of routes) {
  196 |         await page.goto(r);
  197 |         await expect(page.locator("body")).not.toBeEmpty();
  198 |         await expect(page.getByText("Demo Admin PIN")).toHaveCount(0);
  199 |         await expect(page.getByText("Simulate Completion")).toHaveCount(0);
  200 |         await expect(page.getByText("Double Referral Week")).toHaveCount(0);
  201 |       }
  202 |     };
  203 | 
  204 |     await visitGroup("customer", CUSTOMER_ROUTES);
  205 |     await visitGroup("artisan", ARTISAN_ROUTES);
  206 |     await visitGroup("apprentice", TALENT_ROUTES);
  207 |     await visitGroup("customer", ADMIN_ROUTES);
  208 | 
  209 |     expect(pageErrors).toEqual([]);
> 210 |     expect(apiHits.size).toBeGreaterThan(20);
      |                          ^ Error: expect(received).toBeGreaterThan(expected)
  211 |   });
  212 | });
  213 | 
```