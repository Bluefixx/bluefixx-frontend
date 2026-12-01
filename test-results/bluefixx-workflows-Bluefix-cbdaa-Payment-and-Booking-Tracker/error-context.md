# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: bluefixx-workflows.spec.ts >> Bluefixx E2E: OAuth, OTP Channel, Role Switching, Customer <-> Artisan >> 5. Customer workflow: Compare Quotes, Accept Offer, Escrow Payment, and Booking Tracker
- Location: e2e/bluefixx-workflows.spec.ts:610:3

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator: getByText('Bathroom Pipe Replacement').first()
Expected: visible
Timeout: 10000ms
Error: element(s) not found

Call log:
  - Expect "toBeVisible" getByText('Bathroom Pipe Replacement').first() with timeout 10000ms
  - waiting for getByText('Bathroom Pipe Replacement').first()

```

```yaml
- text: Loading...
```

# Test source

```ts
  683 |               {
  684 |                 id: "off-cust-501",
  685 |                 quoteId: "qt-cust-501",
  686 |                 authorId: "art-501",
  687 |                 version: 1,
  688 |                 labour: "5000000",
  689 |                 materials: [{ name: "PPR Pipe", amount: "2000000", supplier: "ARTISAN" }],
  690 |                 base: "7000000",
  691 |                 fee: "490000",
  692 |                 warrantyMonths: 1,
  693 |                 warrantyDays: 30,
  694 |                 durationDays: 2,
  695 |                 visitStart: new Date().toISOString(),
  696 |                 visitEnd: new Date().toISOString(),
  697 |                 status: "OPEN",
  698 |                 expiresAt: new Date(Date.now() + 86400000).toISOString(),
  699 |               },
  700 |             ],
  701 |           },
  702 |         ]);
  703 |       }
  704 | 
  705 |       if (url.includes("/offers/") && url.includes("/accept") && method === "POST") {
  706 |         const match = url.match(/\/offers\/([^/]+)\/accept/);
  707 |         if (match) acceptedOfferIds.push(match[1]);
  708 |         return jsonResponse(route, { id: "bkg-cust-501" });
  709 |       }
  710 | 
  711 |       if (url.includes("/payments") && method === "POST") {
  712 |         paymentPayloads.push(route.request().postDataJSON() as Record<string, unknown>);
  713 |         return jsonResponse(route, {
  714 |           id: "pay-cust-501",
  715 |           reference: "TXN-E2E-501",
  716 |         });
  717 |       }
  718 | 
  719 |       if (url.includes("/bookings?") && method === "GET") {
  720 |         return jsonResponse(route, [
  721 |           {
  722 |             id: "bkg-cust-501",
  723 |             quoteId: "qt-cust-501",
  724 |             offerId: "off-cust-501",
  725 |             customerId: "usr-e2e-001",
  726 |             artisanId: "art-501",
  727 |             base: "7000000",
  728 |             fee: "490000",
  729 |             status: "WORK_SUBMITTED",
  730 |             funded: true,
  731 |             released: false,
  732 |             disputed: false,
  733 |             visitStart: new Date().toISOString(),
  734 |             visitEnd: new Date().toISOString(),
  735 |             completedAt: null,
  736 |           },
  737 |         ]);
  738 |       }
  739 | 
  740 |       if (url.includes("/bookings/") && url.includes("/schedule/confirm") && method === "POST") {
  741 |         paymentPayloads.push({ scheduleConfirmed: "bkg-cust-501" });
  742 |         return jsonResponse(route, { ok: true });
  743 |       }
  744 | 
  745 |       if (url.includes("/bookings/bkg-cust-501/confirm") && method === "POST") {
  746 |         confirmedBookingIds.push("bkg-cust-501");
  747 |         return jsonResponse(route, { ok: true });
  748 |       }
  749 | 
  750 |       if (url.includes("/bookings/bkg-cust-501") && method === "GET") {
  751 |         return jsonResponse(route, {
  752 |           id: "bkg-cust-501",
  753 |           quoteId: "qt-cust-501",
  754 |           offerId: "off-cust-501",
  755 |           customerId: "usr-e2e-001",
  756 |           artisanId: "art-501",
  757 |           artisan: { id: "art-501", fullName: "Chidi Artisan" },
  758 |           base: "7000000",
  759 |           fee: "490000",
  760 |           status: "WORK_SUBMITTED",
  761 |           funded: true,
  762 |           released: false,
  763 |           disputed: false,
  764 |           visitStart: new Date().toISOString(),
  765 |           visitEnd: new Date().toISOString(),
  766 |           completedAt: null,
  767 |         });
  768 |       }
  769 | 
  770 |       if (url.includes("/wallet")) {
  771 |         return jsonResponse(route, {
  772 |           currency: "NGN",
  773 |           available: "15000000",
  774 |           withdrawalReserved: "0",
  775 |           bookingHeld: "0",
  776 |         });
  777 |       }
  778 | 
  779 |       return jsonResponse(route, {});
  780 |     });
  781 | 
  782 |     await page.goto("/bookings?tab=job-posts");
> 783 |     await expect(page.getByText("Bathroom Pipe Replacement").first()).toBeVisible();
      |                                                                       ^ Error: expect(locator).toBeVisible() failed
  784 | 
  785 |     // 1. Compare Quotes & Accept Offer
  786 |     await page.getByRole("button", { name: "Compare all" }).click();
  787 |     await expect(page.getByText(/Artisan #ART-50|Chidi Artisan/).first()).toBeVisible();
  788 |     await page.getByRole("button", { name: "Accept", exact: true }).first().click();
  789 |     await page.getByRole("button", { name: "Continue" }).click();
  790 |     await expect.poll(() => acceptedOfferIds).toEqual(["off-cust-501"]);
  791 | 
  792 |     // 2. Proceed to Escrow Payment & Enter Transaction PIN
  793 |     await page.getByRole("button", { name: "Continue to Payment" }).click();
  794 |     await page.getByRole("button", { name: "Continue" }).click();
  795 |     const pinInputs = page.locator('input[inputmode="numeric"]');
  796 |     for (let i = 0; i < 4; i++) {
  797 |       await pinInputs.nth(i).fill(String(i + 1));
  798 |     }
  799 |     await page.getByRole("button", { name: "Continue to payment" }).click();
  800 |     await expect.poll(() => paymentPayloads.length).toBeGreaterThanOrEqual(1);
  801 | 
  802 |     // 3. Confirm Visit Schedule
  803 |     await page.getByRole("button", { name: "Continue to Schedule" }).click();
  804 |     await page.getByRole("button", { name: "Confirm Schedule" }).click();
  805 |     await expect
  806 |       .poll(() => paymentPayloads.some((p) => p["scheduleConfirmed"] === "bkg-cust-501"))
  807 |       .toBe(true);
  808 | 
  809 |     // 4. Active Booking Tracker -> Confirm Completion & Release Escrow
  810 |     await page.goto("/bookings");
  811 |     await page.getByRole("button", { name: /Active bookings/i }).click();
  812 |     await expect(page.getByRole("button", { name: /Track Progress/i }).first()).toBeVisible();
  813 |     await page.getByRole("button", { name: /Track Progress/i }).first().click();
  814 |     await page.getByRole("button", { name: "Confirm completion" }).click();
  815 |     if (await page.getByRole("heading", { name: "Is your job complete?" }).isVisible()) {
  816 |       await page.getByRole("button", { name: "Confirm completion" }).click();
  817 |     }
  818 |     await page.getByRole("button", { name: /confirm & release/i }).click();
  819 |     await expect.poll(() => confirmedBookingIds).toEqual(["bkg-cust-501"]);
  820 |   });
  821 | 
  822 |   test("6. Customer Post a Job wizard (/post-job) & Cancel Job (/bookings?tab=job-posts)", async ({
  823 |     page,
  824 |   }) => {
  825 |     let createdJobPayload: Record<string, unknown> | null = null;
  826 |     let cancelledJobReason: string | null = null;
  827 | 
  828 |     await seedAuthenticatedSession(page, "customer");
  829 | 
  830 |     await page.route("**/api/v1/**", async (route) => {
  831 |       const url = route.request().url();
  832 |       const method = route.request().method();
  833 | 
  834 |       if (url.includes("/auth/refresh")) {
  835 |         return jsonResponse(route, { accessToken: "e2e-access-token", expiresIn: 900 });
  836 |       }
  837 |       if (url.includes("/auth/me")) {
  838 |         return jsonResponse(route, {
  839 |           user: {
  840 |             id: "usr-e2e-001",
  841 |             fullName: "Adaeze Okafor",
  842 |             email: "adaeze@example.com",
  843 |             phone: "+2348000000001",
  844 |             role: "CUSTOMER",
  845 |           },
  846 |           roles: ["CUSTOMER"],
  847 |           activeRole: "CUSTOMER",
  848 |           roleOnboarding: {
  849 |             CUSTOMER: { completed: true, approval: "APPROVED" },
  850 |           },
  851 |         });
  852 |       }
  853 | 
  854 |       if (url.includes("/catalog")) {
  855 |         return jsonResponse(route, [
  856 |           {
  857 |             id: "cat-plumb",
  858 |             name: "Plumbing",
  859 |             slug: "plumbing",
  860 |             services: [
  861 |               {
  862 |                 id: "srv-pipe-leak",
  863 |                 name: "Leaking Pipe",
  864 |                 slug: "leaking-pipe",
  865 |                 startingPrice: "1500000",
  866 |                 tasks: ["Fix kitchen sink leak", "Replace burst pipe"],
  867 |               },
  868 |             ],
  869 |           },
  870 |         ]);
  871 |       }
  872 | 
  873 |       if (url.includes("/addresses")) {
  874 |         return jsonResponse(route, [
  875 |           {
  876 |             id: "addr-cust-1",
  877 |             label: "Home",
  878 |             street: "14 Ogui Road",
  879 |             city: "Enugu",
  880 |             state: "Enugu",
  881 |             latitude: 6.4584,
  882 |             longitude: 7.5464,
  883 |             isDefault: true,
```