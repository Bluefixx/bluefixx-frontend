# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: live-tracking.spec.ts >> Live Customer & Artisan GPS Tracking (Real Backend) >> customer shares live GPS, artisan tracks & navigates, and arrival cleans up
- Location: e2e/live-tracking.spec.ts:4:3

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator: getByRole('link', { name: /Start Navigation/i })
Expected: visible
Timeout: 10000ms
Error: element(s) not found

Call log:
  - Expect "toBeVisible" getByRole('link', { name: /Start Navigation/i }) with timeout 10000ms
  - waiting for getByRole('link', { name: /Start Navigation/i })

```

```yaml
- complementary:
  - link "BlueFixx BlueFixx":
    - /url: /dashboard
    - img "BlueFixx"
    - text: BlueFixx
  - navigation:
    - link "Home":
      - /url: /dashboard
      - img
      - text: Home
    - button "Jobs":
      - img
      - text: Jobs
      - img
    - link "Find jobs":
      - /url: /artisan?view=find-jobs
    - link "Requests":
      - /url: /artisan?view=requests
    - link "Quotes":
      - /url: /artisan?view=quotes
    - link "Active jobs":
      - /url: /artisan?view=active-jobs
    - link "Completed jobs":
      - /url: /artisan?view=completed-jobs
    - button "Talent":
      - img
      - text: Talent
      - img
    - link "Messages":
      - /url: /artisan?view=messages
      - img
      - text: Messages
    - button "Profile":
      - img
      - text: Profile
      - img
    - link "My profile":
      - /url: /artisan?view=profile
    - link "Verification":
      - /url: /artisan?view=verification
    - link "Earnings":
      - /url: /artisan?view=earnings
  - button "Settings":
    - img
    - text: Settings
    - img
  - button "Help & support":
    - img
    - text: Help & support
  - text: S
  - paragraph: Samson Amos
  - paragraph: Artisan
  - button "Switch profile view":
    - img
- banner:
  - button "Your location Lekki Phase I, Lagos State":
    - img
    - text: Your location Lekki Phase I, Lagos State
    - img
  - button "Switch account view (Customer / Artisan / Talent)":
    - img
  - button "3 unread notification(s)":
    - img
  - button "Wallet ₦0"
  - button "S"
- main:
  - button "Jobs":
    - img
    - text: Jobs
  - heading "Active Job" [level=1]
  - paragraph: BF-C26873 · V2dent Customer
  - text: Work in Progress
  - button "🛡️ Safety"
  - img
  - paragraph: The customer's payment of ₦7,500 is secured in escrow. You receive ₦7,500 after platform fees, once they confirm completion.
  - heading "Live Location Tracker" [level=3]
  - text: Customer Live GPS
  - paragraph: Jos, Jos North, Plateau, 930253, Nigeria · Call on arrival
  - text: 268.29 km away · ~326 min (live traffic)
  - button "Satellite View"
  - button "Sharing GPS (±12m)"
  - button "Start Navigation"
  - link "Google Maps ↗":
    - /url: https://www.google.com/maps/dir/?api=1&origin=9.05785,7.49508&destination=9.8902115,8.8850416&travelmode=driving&dir_action=navigate
  - button "Mark as Arrived"
  - button "Keyboard shortcuts"
  - region "Map"
  - img "Customer Destination"
  - img "Artisan Live Location"
  - button "Toggle fullscreen view"
  - button "Map camera controls"
  - button "Zoom in"
  - button "Zoom out"
  - link "Open this area in Google Maps (opens a new window)":
    - /url: https://maps.google.com/maps?ll=9.363154,8.18867&z=8&t=m&hl=en-US&gl=US&mapclient=apiv3
    - img "Google"
  - button "Keyboard shortcuts"
  - text: Map data ©2026 Google
  - link "Terms (opens in new tab)":
    - /url: https://www.google.com/intl/en-US_US/help/terms_maps.html
    - text: Terms
  - link "Report a map error (opens in new tab)":
    - /url: https://www.google.com/maps/@9.363154,8.18867,8z/data=!10m1!1e1!12b1?source=apiv3&rapsrc=apiv3
    - text: Report a map error
  - button "⌖"
  - button "+"
  - button "−"
  - heading "Job details" [level=2]
  - paragraph: kmdjdkdjkdjk
  - text: Service Service Date Wed, 2 Dec 2026 Time 11:42 PM – 02:42 AM Agreed Amount ₦7,500 Urgency EMERGENCY
  - heading "Work updates" [level=2]
  - textbox "Post an update for the customer..."
  - button "+ Add photo":
    - img
    - text: + Add photo
  - button "Post update" [disabled]
  - text: VC
  - heading "V2dent Customer" [level=3]
  - paragraph: Confirmed location
  - text: Scheduled
  - img
  - text: Home
  - paragraph: Jos, Jos North, Plateau, 930253, Nigeria
  - paragraph: Call on arrival
  - heading "Approved quote" [level=3]
  - text: Job total ₦7,500 You receive ₦7,500
  - button "Mark Completed"
  - button "Messages"
  - button "Extra Cost"
- alert: Good evening, Samson
```

# Test source

```ts
  1  | import { test, expect } from "@playwright/test";
  2  | 
  3  | test.describe("Live Customer & Artisan GPS Tracking (Real Backend)", () => {
  4  |   test("customer shares live GPS, artisan tracks & navigates, and arrival cleans up", async ({
  5  |     browser,
  6  |   }) => {
  7  |     test.setTimeout(300_000);
  8  |     const customerContext = await browser.newContext({
  9  |       permissions: ["geolocation"],
  10 |       geolocation: { latitude: 6.4495, longitude: 3.4745, accuracy: 10 },
  11 |     });
  12 |     const artisanContext = await browser.newContext({
  13 |       permissions: ["geolocation"],
  14 |       geolocation: { latitude: 6.435, longitude: 3.455, accuracy: 12 },
  15 |     });
  16 | 
  17 |     const customerPage = await customerContext.newPage();
  18 |     const artisanPage = await artisanContext.newPage();
  19 | 
  20 |     try {
  21 |       // 1. Artisan logs in first
  22 |       await artisanPage.goto("http://localhost:3000/login");
  23 |       await artisanPage.getByPlaceholder("Enter your email address").fill("samsonamosv2@gmail.com");
  24 |       await artisanPage.getByPlaceholder("Enter your password").fill("Chelsea24462!");
  25 |       await artisanPage.getByRole("button", { name: "Log In" }).click();
  26 |       await expect(artisanPage).not.toHaveURL(/\/login/, { timeout: 20_000 });
  27 | 
  28 |       // Open Active Jobs list -> click "Manage job"
  29 |       await artisanPage.waitForTimeout(1500);
  30 |       await artisanPage.getByRole("link", { name: "Active jobs" }).click();
  31 |       const manageJobBtn = artisanPage.getByRole("button", { name: /Manage job/i }).first();
  32 |       await expect(manageJobBtn).toBeVisible({ timeout: 90_000 });
  33 |       await manageJobBtn.click();
  34 | 
  35 |       await expect(artisanPage.getByText("Live Location Tracker")).toBeVisible({ timeout: 120_000 });
  36 |       const navLink = artisanPage.getByRole("link", { name: /Start Navigation/i });
> 37 |       await expect(navLink).toBeVisible({ timeout: 10_000 });
     |                             ^ Error: expect(locator).toBeVisible() failed
  38 | 
  39 |       // Artisan clicks "I'm On The Way" (starts GPS stream)
  40 |       await artisanPage.getByRole("button", { name: /I'm On The Way/i }).click();
  41 |       await expect(artisanPage.getByRole("button", { name: /Mark as Arrived/i })).toBeVisible({
  42 |         timeout: 30_000,
  43 |       });
  44 |       await expect(artisanPage.getByText(/km away · ~\d+ min \(live traffic\)/i)).toBeVisible({
  45 |         timeout: 60_000,
  46 |       });
  47 | 
  48 |       // 2. Customer logs in & opens Active bookings
  49 |       await customerPage.goto("http://localhost:3000/login");
  50 |       await customerPage.getByPlaceholder("Enter your email address").fill("v2dent@gmail.com");
  51 |       await customerPage.getByPlaceholder("Enter your password").fill("Chelsea24462!");
  52 |       await customerPage.getByRole("button", { name: "Log In" }).click();
  53 |       await expect(customerPage).not.toHaveURL(/\/login/, { timeout: 20_000 });
  54 | 
  55 |       if (customerPage.url().includes("/artisan")) {
  56 |         await customerPage.getByRole("button", { name: /Switch account view/i }).click();
  57 |         await customerPage.getByText("Customer", { exact: true }).first().click();
  58 |         await expect(customerPage).toHaveURL(/\/dashboard/, { timeout: 20_000 });
  59 |       }
  60 |       await customerPage.getByRole("button", { name: "Bookings" }).click();
  61 |       await customerPage.getByRole("link", { name: "Active bookings" }).click();
  62 |       const trackBtn = customerPage.getByRole("button", { name: /Track Progress/i }).first();
  63 |       await expect(trackBtn).toBeVisible({ timeout: 120_000 });
  64 |       await trackBtn.click();
  65 | 
  66 |       await expect(customerPage.getByText("Live Location Tracker")).toBeVisible({ timeout: 60_000 });
  67 |       await expect(customerPage.getByText(/km away · ~\d+ min/i)).toBeVisible({ timeout: 30_000 });
  68 |       // Customer GPS auto-starts on mount
  69 |       await expect(customerPage.getByText("Customer Live GPS")).toBeVisible({ timeout: 45_000 });
  70 | 
  71 |       // 3. Verify Artisan receives Customer Live GPS & updated Google Maps link
  72 |       await expect(artisanPage.getByText("Customer Live GPS")).toBeVisible({ timeout: 30_000 });
  73 |       await expect(navLink).toHaveAttribute(
  74 |         "href",
  75 |         /https:\/\/www\.google\.com\/maps\/dir\/\?api=1.*&destination=6\.4495,3\.4745&travelmode=driving&dir_action=navigate/
  76 |       );
  77 | 
  78 |       // 4. Artisan marks as arrived -> tracking ends on both screens
  79 |       await artisanPage.getByRole("button", { name: /Mark as Arrived/i }).click();
  80 |       await expect(artisanPage.getByText("Live Location Tracker")).toBeHidden({ timeout: 45_000 });
  81 |       await expect(customerPage.getByText("Live Location Tracker")).toBeHidden({ timeout: 45_000 });
  82 |     } finally {
  83 |       await customerContext.close();
  84 |       await artisanContext.close();
  85 |     }
  86 |   });
  87 | });
  88 | 
```