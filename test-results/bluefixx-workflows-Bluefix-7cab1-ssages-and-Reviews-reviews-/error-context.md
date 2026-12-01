# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: bluefixx-workflows.spec.ts >> Bluefixx E2E: OAuth, OTP Channel, Role Switching, Customer <-> Artisan >> 7. Customer Explore (/explore), Messaging (/messages), and Reviews (/reviews)
- Location: e2e/bluefixx-workflows.spec.ts:970:3

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator: getByRole('heading', { name: 'Browse services' })
Expected: visible
Timeout: 10000ms
Error: element(s) not found

Call log:
  - Expect "toBeVisible" getByRole('heading', { name: 'Browse services' }) with timeout 10000ms
  - waiting for getByRole('heading', { name: 'Browse services' })

```

```yaml
- text: Loading...
```

# Test source

```ts
  1028 |             reviewCount: 24,
  1029 |             distanceKm: 1.8,
  1030 |             verified: true,
  1031 |           },
  1032 |         ]);
  1033 |       }
  1034 | 
  1035 |       if (url.includes("/conversations")) {
  1036 |         return jsonResponse(route, [
  1037 |           {
  1038 |             id: "conv-1",
  1039 |             quoteId: "qt-cust-501",
  1040 |             participant: { id: "art-501", fullName: "Chidi Artisan" },
  1041 |             jobTitle: "Bathroom Pipe Replacement",
  1042 |             lastMessage: {
  1043 |               id: "msg-0",
  1044 |               text: "I can arrive at 9 AM tomorrow.",
  1045 |               senderId: "art-501",
  1046 |               createdAt: new Date().toISOString(),
  1047 |             },
  1048 |             unreadCount: 1,
  1049 |           },
  1050 |         ]);
  1051 |       }
  1052 | 
  1053 |       if (url.includes("/quotes/qt-cust-501/messages") && method === "GET") {
  1054 |         return jsonResponse(route, [
  1055 |           {
  1056 |             id: "msg-0",
  1057 |             quoteId: "qt-cust-501",
  1058 |             senderId: "art-501",
  1059 |             text: "I can arrive at 9 AM tomorrow.",
  1060 |             createdAt: new Date().toISOString(),
  1061 |           },
  1062 |         ]);
  1063 |       }
  1064 | 
  1065 |       if (url.includes("/quotes/qt-cust-501/messages") && method === "POST") {
  1066 |         const body = route.request().postDataJSON() as { text?: string };
  1067 |         if (body.text) sentMessages.push(body.text);
  1068 |         return jsonResponse(route, {
  1069 |           id: "msg-1",
  1070 |           quoteId: "qt-cust-501",
  1071 |           senderId: "usr-e2e-001",
  1072 |           text: body.text || "",
  1073 |           createdAt: new Date().toISOString(),
  1074 |         });
  1075 |       }
  1076 | 
  1077 |       if (url.includes("/quotes/qt-cust-501/read") && method === "POST") {
  1078 |         readQuoteIds.push("qt-cust-501");
  1079 |         return jsonResponse(route, { id: "qt-cust-501", readAt: new Date().toISOString() });
  1080 |       }
  1081 | 
  1082 |       if (url.includes("/bookings?") && method === "GET") {
  1083 |         return jsonResponse(route, [
  1084 |           {
  1085 |             id: "bkg-cust-501",
  1086 |             quoteId: "qt-cust-501",
  1087 |             offerId: "off-cust-501",
  1088 |             customerId: "usr-e2e-001",
  1089 |             artisanId: "art-501",
  1090 |             artisan: { id: "art-501", fullName: "Chidi Artisan" },
  1091 |             base: "7000000",
  1092 |             fee: "490000",
  1093 |             status: "COMPLETED",
  1094 |             funded: true,
  1095 |             released: true,
  1096 |             disputed: false,
  1097 |             visitStart: new Date().toISOString(),
  1098 |             visitEnd: new Date().toISOString(),
  1099 |             completedAt: new Date().toISOString(),
  1100 |             jobTitle: "Bathroom Pipe Replacement",
  1101 |           },
  1102 |         ]);
  1103 |       }
  1104 | 
  1105 |       if (url.includes("/reviews") && method === "GET") {
  1106 |         return jsonResponse(route, []);
  1107 |       }
  1108 | 
  1109 |       if (url.includes("/bookings/bkg-cust-501/review") && method === "POST") {
  1110 |         reviewedBookings.push("bkg-cust-501");
  1111 |         return jsonResponse(route, { ok: true });
  1112 |       }
  1113 | 
  1114 |       if (url.includes("/wallet")) {
  1115 |         return jsonResponse(route, {
  1116 |           currency: "NGN",
  1117 |           available: "15000000",
  1118 |           withdrawalReserved: "0",
  1119 |           bookingHeld: "0",
  1120 |         });
  1121 |       }
  1122 | 
  1123 |       return jsonResponse(route, {});
  1124 |     });
  1125 | 
  1126 |     // 1. Explore page
  1127 |     await page.goto("/explore");
> 1128 |     await expect(page.getByRole("heading", { name: "Browse services" })).toBeVisible();
       |                                                                          ^ Error: expect(locator).toBeVisible() failed
  1129 |     await expect(page.getByRole("button", { name: /Plumbing/ })).toBeVisible();
  1130 | 
  1131 |     // 2. Messages page
  1132 |     await page.goto("/messages");
  1133 |     await expect(page.getByText("I can arrive at 9 AM tomorrow.").first()).toBeVisible();
  1134 |     await page.getByPlaceholder("Write a message...").fill("Please bring a spare 1-inch elbow joint.");
  1135 |     await page.getByRole("button", { name: "Send message" }).click();
  1136 |     await expect.poll(() => sentMessages).toContain("Please bring a spare 1-inch elbow joint.");
  1137 |     await expect.poll(() => readQuoteIds).toContain("qt-cust-501");
  1138 | 
  1139 |     // 3. Reviews page
  1140 |     await page.goto("/reviews");
  1141 |     await expect(page.getByText("Bathroom Pipe Replacement").first()).toBeVisible();
  1142 |     const rateBtn = page.getByRole("button", { name: /leave a review/i }).first();
  1143 |     await rateBtn.click();
  1144 |     await page
  1145 |       .getByPlaceholder("He found the leak quickly and cleaned up after.")
  1146 |       .fill("Chidi arrived on time and fixed the leak cleanly.");
  1147 |     await page.getByRole("button", { name: "Submit review" }).click();
  1148 |     await expect.poll(() => reviewedBookings).toEqual(["bkg-cust-501"]);
  1149 |   });
  1150 | });
  1151 | 
```