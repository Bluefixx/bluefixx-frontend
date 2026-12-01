# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: bluefixx-workflows.spec.ts >> Bluefixx E2E: OAuth, OTP Channel, Role Switching, Customer <-> Artisan >> 6. Customer Post a Job wizard (/post-job) & Cancel Job (/bookings?tab=job-posts)
- Location: e2e/bluefixx-workflows.spec.ts:822:3

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator: getByText('Leaking Pipe').first()
Expected: visible
Timeout: 10000ms
Error: element(s) not found

Call log:
  - Expect "toBeVisible" getByText('Leaking Pipe').first() with timeout 10000ms
  - waiting for getByText('Leaking Pipe').first()

```

```yaml
- text: Loading...
```

# Test source

```ts
  834  |       if (url.includes("/auth/refresh")) {
  835  |         return jsonResponse(route, { accessToken: "e2e-access-token", expiresIn: 900 });
  836  |       }
  837  |       if (url.includes("/auth/me")) {
  838  |         return jsonResponse(route, {
  839  |           user: {
  840  |             id: "usr-e2e-001",
  841  |             fullName: "Adaeze Okafor",
  842  |             email: "adaeze@example.com",
  843  |             phone: "+2348000000001",
  844  |             role: "CUSTOMER",
  845  |           },
  846  |           roles: ["CUSTOMER"],
  847  |           activeRole: "CUSTOMER",
  848  |           roleOnboarding: {
  849  |             CUSTOMER: { completed: true, approval: "APPROVED" },
  850  |           },
  851  |         });
  852  |       }
  853  | 
  854  |       if (url.includes("/catalog")) {
  855  |         return jsonResponse(route, [
  856  |           {
  857  |             id: "cat-plumb",
  858  |             name: "Plumbing",
  859  |             slug: "plumbing",
  860  |             services: [
  861  |               {
  862  |                 id: "srv-pipe-leak",
  863  |                 name: "Leaking Pipe",
  864  |                 slug: "leaking-pipe",
  865  |                 startingPrice: "1500000",
  866  |                 tasks: ["Fix kitchen sink leak", "Replace burst pipe"],
  867  |               },
  868  |             ],
  869  |           },
  870  |         ]);
  871  |       }
  872  | 
  873  |       if (url.includes("/addresses")) {
  874  |         return jsonResponse(route, [
  875  |           {
  876  |             id: "addr-cust-1",
  877  |             label: "Home",
  878  |             street: "14 Ogui Road",
  879  |             city: "Enugu",
  880  |             state: "Enugu",
  881  |             latitude: 6.4584,
  882  |             longitude: 7.5464,
  883  |             isDefault: true,
  884  |           },
  885  |         ]);
  886  |       }
  887  | 
  888  |       if (url.endsWith("/jobs") && method === "POST") {
  889  |         createdJobPayload = route.request().postDataJSON() as Record<string, unknown>;
  890  |         return jsonResponse(route, {
  891  |           id: "job-created-101",
  892  |           title: createdJobPayload["title"] || "Leaking Pipe - Fix kitchen sink leak",
  893  |           status: "OPEN",
  894  |         });
  895  |       }
  896  | 
  897  |       if (url.includes("/jobs/job-created-101/cancel") && method === "POST") {
  898  |         const body = route.request().postDataJSON() as { reason?: string };
  899  |         cancelledJobReason = body.reason || "cancelled";
  900  |         return jsonResponse(route, { message: "Job cancelled" });
  901  |       }
  902  | 
  903  |       if (url.includes("/jobs") && method === "GET") {
  904  |         return jsonResponse(route, [
  905  |           {
  906  |             id: "job-created-101",
  907  |             title: "Leaking Pipe - Fix kitchen sink leak",
  908  |             description: "Water dripping under kitchen sink.",
  909  |             status: "OPEN",
  910  |             urgency: "URGENT",
  911  |             budgetMinimum: "1500000",
  912  |             budgetMaximum: "2250000",
  913  |             createdAt: new Date().toISOString(),
  914  |             updatedAt: new Date().toISOString(),
  915  |             matchedProfessionals: 3,
  916  |             quotes: [],
  917  |           },
  918  |         ]);
  919  |       }
  920  | 
  921  |       if (url.includes("/wallet")) {
  922  |         return jsonResponse(route, {
  923  |           currency: "NGN",
  924  |           available: "15000000",
  925  |           withdrawalReserved: "0",
  926  |           bookingHeld: "0",
  927  |         });
  928  |       }
  929  | 
  930  |       return jsonResponse(route, {});
  931  |     });
  932  | 
  933  |     await page.goto("/post-job");
> 934  |     await expect(page.getByText("Leaking Pipe").first()).toBeVisible();
       |                                                          ^ Error: expect(locator).toBeVisible() failed
  935  |     await page.getByText("Leaking Pipe").first().click();
  936  |     await page.getByRole("button", { name: /continue/i }).first().click();
  937  | 
  938  |     // Step 2: Description
  939  |     await page
  940  |       .getByPlaceholder(/Water is dripping under the kitchen sink/i)
  941  |       .fill("Kitchen sink trap is leaking steadily.");
  942  |     await page.getByRole("button", { name: /continue/i }).first().click();
  943  | 
  944  |     // Step 3: Photos (skip)
  945  |     await page.getByRole("button", { name: /continue/i }).first().click();
  946  | 
  947  |     // Step 4: Budget
  948  |     await page.getByRole("button", { name: /continue/i }).first().click();
  949  | 
  950  |     // Step 5: Address
  951  |     await page.getByRole("button", { name: /continue/i }).first().click();
  952  | 
  953  |     // Step 6: Timing
  954  |     await page.getByRole("button", { name: /continue/i }).first().click();
  955  | 
  956  |     // Step 7: Review & Publish
  957  |     await page.getByRole("button", { name: /publish job|post job|confirm/i }).first().click();
  958  |     await expect.poll(() => createdJobPayload).not.toBeNull();
  959  |     expect(createdJobPayload?.["submit"]).toBe(true);
  960  |     expect(createdJobPayload?.["serviceId"]).toBe("srv-pipe-leak");
  961  | 
  962  |     // Cancel the posted job from /bookings?tab=job-posts
  963  |     await page.goto("/bookings?tab=job-posts");
  964  |     await expect(page.getByText("Leaking Pipe - Fix kitchen sink leak").first()).toBeVisible();
  965  |     await page.getByRole("button", { name: "Cancel Job" }).click();
  966  |     await page.getByRole("button", { name: "Cancel job", exact: true }).click();
  967  |     await expect.poll(() => cancelledJobReason).not.toBeNull();
  968  |   });
  969  | 
  970  |   test("7. Customer Explore (/explore), Messaging (/messages), and Reviews (/reviews)", async ({
  971  |     page,
  972  |   }) => {
  973  |     const sentMessages: string[] = [];
  974  |     const readQuoteIds: string[] = [];
  975  |     const reviewedBookings: string[] = [];
  976  | 
  977  |     await seedAuthenticatedSession(page, "customer");
  978  | 
  979  |     await page.route("**/api/v1/**", async (route) => {
  980  |       const url = route.request().url();
  981  |       const method = route.request().method();
  982  | 
  983  |       if (url.includes("/auth/refresh")) {
  984  |         return jsonResponse(route, { accessToken: "e2e-access-token", expiresIn: 900 });
  985  |       }
  986  |       if (url.includes("/auth/me")) {
  987  |         return jsonResponse(route, {
  988  |           user: {
  989  |             id: "usr-e2e-001",
  990  |             fullName: "Adaeze Okafor",
  991  |             email: "adaeze@example.com",
  992  |             phone: "+2348000000001",
  993  |             role: "CUSTOMER",
  994  |           },
  995  |           roles: ["CUSTOMER"],
  996  |           activeRole: "CUSTOMER",
  997  |           roleOnboarding: {
  998  |             CUSTOMER: { completed: true, approval: "APPROVED" },
  999  |           },
  1000 |         });
  1001 |       }
  1002 | 
  1003 |       if (url.includes("/catalog")) {
  1004 |         return jsonResponse(route, [
  1005 |           {
  1006 |             id: "cat-plumb",
  1007 |             categoryName: "Plumbing",
  1008 |             name: "Plumbing",
  1009 |             slug: "plumbing",
  1010 |             trades: [
  1011 |               { id: "srv-pipe-leak", name: "Leaking Pipe", slug: "leaking-pipe", startingPrice: "1500000" },
  1012 |             ],
  1013 |           },
  1014 |         ]);
  1015 |       }
  1016 | 
  1017 |       if (url.includes("/services")) {
  1018 |         return jsonResponse(route, [{ id: "srv-1", name: "Plumbing", slug: "plumbing" }]);
  1019 |       }
  1020 | 
  1021 |       if (url.includes("/artisans")) {
  1022 |         return jsonResponse(route, [
  1023 |           {
  1024 |             id: "art-501",
  1025 |             fullName: "Chidi Artisan",
  1026 |             businessName: "Chidi Plumbing Works",
  1027 |             rating: 4.9,
  1028 |             reviewCount: 24,
  1029 |             distanceKm: 1.8,
  1030 |             verified: true,
  1031 |           },
  1032 |         ]);
  1033 |       }
  1034 | 
```