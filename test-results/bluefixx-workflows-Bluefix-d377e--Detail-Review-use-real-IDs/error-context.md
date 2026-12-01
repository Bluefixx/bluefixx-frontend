# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: bluefixx-workflows.spec.ts >> Bluefixx E2E: OAuth, OTP Channel, Role Switching, Customer <-> Artisan >> 4. Artisan workflow: Jobs List, Quote Sent & Withdraw, Active Job Detail & Review use real IDs
- Location: e2e/bluefixx-workflows.spec.ts:373:3

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator: getByText('Fix Kitchen Pipe Leak')
Expected: visible
Timeout: 10000ms
Error: element(s) not found

Call log:
  - Expect "toBeVisible" getByText('Fix Kitchen Pipe Leak') with timeout 10000ms
  - waiting for getByText('Fix Kitchen Pipe Leak')

```

```yaml
- text: Loading...
```

# Test source

```ts
  471 |         return jsonResponse(route, [
  472 |           {
  473 |             id: "bkg-done-888",
  474 |             quoteId: "qt-done-888",
  475 |             offerId: "off-done-888",
  476 |             customerId: "cust-2",
  477 |             artisanId: "usr-art-1",
  478 |             customer: { id: "cust-2", fullName: "Ngozi Eze" },
  479 |             base: "3500000",
  480 |             fee: "245000",
  481 |             status: "COMPLETED",
  482 |             funded: true,
  483 |             released: true,
  484 |             disputed: false,
  485 |             visitStart: new Date().toISOString(),
  486 |             visitEnd: new Date().toISOString(),
  487 |             completedAt: new Date().toISOString(),
  488 |             jobTitle: "Bathroom Tap Replacement",
  489 |           },
  490 |         ]);
  491 |       }
  492 | 
  493 |       if (url.includes("/artisan/customer-reviews")) {
  494 |         return jsonResponse(route, [{ bookingId: "bkg-done-888" }]);
  495 |       }
  496 | 
  497 |       if (url.includes("/jobs/job-real-901/conversation") && method === "POST") {
  498 |         return jsonResponse(route, { quoteId: "qt-real-901", status: "OPEN", isNew: true });
  499 |       }
  500 | 
  501 |       if (url.includes("/quotes/qt-real-901/offers") && method === "POST") {
  502 |         return jsonResponse(route, {
  503 |           id: "off-real-901",
  504 |           quoteId: "qt-real-901",
  505 |           authorId: "usr-art-1",
  506 |           version: 1,
  507 |           labour: "3000000",
  508 |           materials: [],
  509 |           base: "4500000",
  510 |           fee: "315000",
  511 |           status: "OPEN",
  512 |         });
  513 |       }
  514 | 
  515 |       if (url.includes("/offers/") && url.includes("/withdraw") && method === "POST") {
  516 |         const match = url.match(/\/offers\/([^/]+)\/withdraw/);
  517 |         if (match) withdrawnOfferIds.push(match[1]);
  518 |         return jsonResponse(route, { ok: true });
  519 |       }
  520 | 
  521 |       if (url.includes("/bookings/bkg-real-777/updates") && method === "GET") {
  522 |         return jsonResponse(route, { items: [], nextCursor: null });
  523 |       }
  524 | 
  525 |       if (url.includes("/bookings/bkg-real-777/updates") && method === "POST") {
  526 |         postedUpdateBookingIds.push("bkg-real-777");
  527 |         return jsonResponse(route, {
  528 |           id: "upd-1",
  529 |           bookingId: "bkg-real-777",
  530 |           authorId: "usr-art-1",
  531 |           clientId: "cid-1",
  532 |           text: "Replaced capacitor",
  533 |           createdAt: new Date().toISOString(),
  534 |         });
  535 |       }
  536 | 
  537 |       if (url.includes("/bookings/bkg-real-777") && method === "GET") {
  538 |         return jsonResponse(route, {
  539 |           id: "bkg-real-777",
  540 |           quoteId: "qt-real-777",
  541 |           offerId: "off-real-777",
  542 |           customerId: "cust-1",
  543 |           artisanId: "usr-art-1",
  544 |           customer: { id: "cust-1", fullName: "Tunde Bakare" },
  545 |           base: "6000000",
  546 |           fee: "420000",
  547 |           status: "IN_PROGRESS",
  548 |           funded: true,
  549 |           released: false,
  550 |           disputed: false,
  551 |           visitStart: new Date().toISOString(),
  552 |           visitEnd: new Date().toISOString(),
  553 |           jobTitle: "AC Compressor Repair",
  554 |           jobDescription: "Inspect and replace faulty capacitor.",
  555 |           address: { street: "12 Admiralty Way", city: "Lekki" },
  556 |         });
  557 |       }
  558 | 
  559 |       if (url.includes("/bookings/") && url.includes("/customer-review") && method === "POST") {
  560 |         const match = url.match(/\/bookings\/([^/]+)\/customer-review/);
  561 |         if (match) reviewedBookingIds.push(match[1]);
  562 |         return jsonResponse(route, { ok: true });
  563 |       }
  564 | 
  565 |       return jsonResponse(route, {});
  566 |     });
  567 | 
  568 |     await page.goto("/artisan?view=requests");
  569 | 
  570 |     // Verify real request renders (and mock BFX-51029 does NOT exist)
> 571 |     await expect(page.getByText("Fix Kitchen Pipe Leak")).toBeVisible();
      |                                                           ^ Error: expect(locator).toBeVisible() failed
  572 |     await expect(page.getByText("BFX-51029")).toHaveCount(0);
  573 | 
  574 |     // View request -> Send Quote -> Withdraw real offerId
  575 |     await page.getByRole("button", { name: "View request" }).click();
  576 |     await expect(page.getByText("Fix Kitchen Pipe Leak").first()).toBeVisible();
  577 |     await page.getByPlaceholder("30,000").fill("30000");
  578 |     await page.locator("textarea").first().fill("Replace corroded pipe and pressure test.");
  579 |     await page.getByRole("button", { name: /send quote/i }).click();
  580 | 
  581 |     await expect(page.getByRole("heading", { name: "Quote Sent", exact: true })).toBeVisible();
  582 |     await page.getByRole("button", { name: /withdraw quote/i }).click();
  583 |     await page.getByRole("button", { name: "Withdraw Quote" }).last().click();
  584 | 
  585 |     await expect.poll(() => withdrawnOfferIds).toEqual(["off-real-901"]);
  586 |     expect(withdrawnOfferIds).not.toContain("mock-offer-id");
  587 | 
  588 |     // Navigate to Active Jobs -> Manage job -> Post update with real bookingId
  589 |     await page.goto("/artisan?view=active-jobs");
  590 |     await expect(page.getByText("AC Compressor Repair")).toBeVisible();
  591 |     await page.getByRole("button", { name: "Manage job" }).click();
  592 | 
  593 |     await expect(page.getByRole("heading", { name: "Tunde Bakare" })).toBeVisible();
  594 |     await page
  595 |       .getByPlaceholder("Post an update for the customer...")
  596 |       .fill("Replaced capacitor and tested cooling.");
  597 |     await page.getByRole("button", { name: "Post update" }).click();
  598 |     await expect.poll(() => postedUpdateBookingIds).toEqual(["bkg-real-777"]);
  599 | 
  600 |     // Navigate to Completed Jobs -> Rate Customer -> submit real bookingId
  601 |     await page.goto("/artisan?view=completed-jobs");
  602 |     await expect(page.getByText(/Bathroom Tap Replacement/)).toBeVisible();
  603 |     await page.getByRole("button", { name: "Rate Customer" }).click();
  604 |     await page.getByRole("button", { name: /submit review|submit rating/i }).click();
  605 | 
  606 |     await expect.poll(() => reviewedBookingIds).toEqual(["bkg-done-888"]);
  607 |     expect(reviewedBookingIds).not.toContain("mock-booking-uuid");
  608 |   });
  609 | 
  610 |   test("5. Customer workflow: Compare Quotes, Accept Offer, Escrow Payment, and Booking Tracker", async ({
  611 |     page,
  612 |   }) => {
  613 |     const acceptedOfferIds: string[] = [];
  614 |     const paymentPayloads: Array<Record<string, unknown>> = [];
  615 |     const confirmedBookingIds: string[] = [];
  616 | 
  617 |     await seedAuthenticatedSession(page, "customer");
  618 | 
  619 |     await page.route(API_BASE, async (route) => {
  620 |       const url = route.request().url();
  621 |       const method = route.request().method();
  622 | 
  623 |       if (url.includes("/auth/refresh")) {
  624 |         return jsonResponse(route, { accessToken: "e2e-access-token", expiresIn: 900 });
  625 |       }
  626 |       if (url.includes("/accounts/me")) {
  627 |         return jsonResponse(route, {
  628 |           user: {
  629 |             id: "usr-e2e-001",
  630 |             fullName: "Adaeze Okafor",
  631 |             email: "adaeze@example.com",
  632 |             phone: "+2348030001111",
  633 |             role: "CUSTOMER",
  634 |           },
  635 |           roles: ["CUSTOMER"],
  636 |           activeRole: "CUSTOMER",
  637 |         });
  638 |       }
  639 | 
  640 |       if (url.includes("/jobs") && !url.includes("/jobs/") && method === "GET") {
  641 |         return jsonResponse(route, [
  642 |           {
  643 |             id: "job-cust-501",
  644 |             customerId: "usr-e2e-001",
  645 |             serviceId: "srv-1",
  646 |             title: "Bathroom Pipe Replacement",
  647 |             description: "Leaking pipe behind wash basin.",
  648 |             urgency: "WITHIN_TWO_DAYS",
  649 |             status: "OPEN",
  650 |             preferredStart: new Date().toISOString(),
  651 |             preferredEnd: new Date().toISOString(),
  652 |             quotesCount: 1,
  653 |             createdAt: new Date().toISOString(),
  654 |           },
  655 |         ]);
  656 |       }
  657 | 
  658 |       if (url.includes("/jobs/job-cust-501") && method === "GET") {
  659 |         return jsonResponse(route, {
  660 |           id: "job-cust-501",
  661 |           title: "Bathroom Pipe Replacement",
  662 |           description: "Leaking pipe behind wash basin.",
  663 |           status: "OPEN",
  664 |         });
  665 |       }
  666 | 
  667 |       if (url.includes("/quotes") && method === "GET") {
  668 |         return jsonResponse(route, [
  669 |           {
  670 |             id: "qt-cust-501",
  671 |             customerId: "usr-e2e-001",
```