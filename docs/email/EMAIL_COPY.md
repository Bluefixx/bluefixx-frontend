# BlueFixx Production Email Copy

**Status:** Production copy deck  
**Owner:** Product / Brand  
**Audience:** Backend engineering (email templates + notification copy)  
**Last updated:** 2026-12-12

This document is the approved copy source for every email BlueFixx sends. It covers the two HTML OTP templates and the six plain-text transactional/admin flows in the backend email catalog.

The goal is simple: every email should feel calm, clear, trustworthy and unmistakably BlueFixx — especially where money, identity or account access is involved.

---

## 0. How to use this document

- Copy blocks marked **Subject**, **Preheader**, **Body** and **CTA** are production copy.
- `{{variables}}` are placeholders. Keep the same names where the backend already has them; the variable dictionary in §5.5 lists recommended fields.
- English (`en`) is the fallback locale. Nigerian Pidgin (`pcm`) is provided where the catalog already supports it and for all activity notifications.
- If a variable is unavailable, use the generic fallback shown in §5.2 rather than sending a broken sentence.
- For the 42 activity notifications, use the generic body in §5.2 plus the per-kind subject, first line and CTA in §5.4.
- The backend catalog says “43 kinds” in the header but lists 42 rows. **Confirm the missing kind before release** (see §5.7).
- Conditional blocks written as `{{#if value}}...{{/if}}` are implementation guidance — render them only when the value exists. They are not literal output.

---

## 1. Global standards

### 1.1 Brand voice

BlueFixx is the trusted person in the room. The copy should be:

- **Clear** — one idea per sentence, one action per email.
- **Calm** — no panic language, no blame, no exclamation marks.
- **Human** — write like a competent friend, not a bank notice.
- **Specific** — say what happened, what it means, and what happens next.
- **Reassuring about money** — always state where funds are and what the user should do.
- **Local** — use Naira (₦), WAT, Nigerian names and natural Nigerian English. Pidgin should be warm and readable, never caricatured.

Avoid:

- “Dear valued customer”
- ALL CAPS sentences
- “Please be informed that…”
- “Kindly”
- Multiple CTAs
- Vague lines like “Something went wrong”

### 1.2 Brand name

The brand name is **BlueFixx** — capital B, capital F, double x. Apply this spelling everywhere: templates, subject lines, body copy, alt text, button labels and footers.

- Use `BlueFixx` in sentences.
- Use `bluefixxllp.com` for domains and email addresses (all lowercase).
- Never use `Bluefixx`, `Blue Fixx`, `BLUE FIXX` or `Bluefix`.
- The legal entity is `BlueFixx LLP`.

This deck is already normalised to **BlueFixx**. No find-and-replace is needed before publishing.

### 1.3 Sender identity

| Field | Value |
| --- | --- |
| From name | `BlueFixx` |
| From address | `no-reply@bluefixxllp.com` |
| Reply-To | `support@bluefixxllp.com` |
| Security emails | `security@bluefixxllp.com` (optional) |
| Admin/report emails | `ops@bluefixxllp.com` |
| Public site | `https://bluefixxllp.com` |

Use a friendly display name (`BlueFixx`) rather than only the address. Set a real Reply-To so users can get help without replying into a black hole.

The live product and support channels use `bluefixxllp.com`. If `bluefixx.com` is also owned, forward it to the canonical domain and never mix the two inside one email.

### 1.4 Subject and preheader rules

- Subject: **38–62 characters**, sentence case, no emoji.
- Preheader: **40–110 characters**, adds information — never repeats the subject.
- Put the most important word first: “Your booking is funded”, not “Notification regarding booking”.
- Never put an OTP in the subject line.
- Never use “Urgent” unless the user genuinely must act within hours.
- Transactional subjects must match the body. No clickbait.

### 1.5 Personalisation and fallbacks

- Greeting: `Hi {{firstName}},`
- Fallback: `Hi there,`
- Amounts: `{{amount}}` should arrive pre-formatted, e.g. `₦25,000`.
- Dates: `{{dateTime}}` should arrive pre-formatted in WAT, e.g. `Mon, 15 Dec 2026, 10:00 AM WAT`.
- Reference IDs: keep them copyable and monospace in HTML.
- Never render `{{firstName}}` literally. The backend must always substitute a fallback.

### 1.6 Security and compliance

- Never ask for a password, PIN, card number or full bank details by email.
- OTPs: single-use, 5–10 minute expiry, rate-limited, never included in subject lines.
- Password reset: do not reveal whether an email address has an account.
- Email change: send the verification code to the **new** address; optionally notify the old address that a change was requested.
- Transactional emails do not need marketing unsubscribe, but should link to notification preferences.
- Admin broadcasts and marketing messages must include an unsubscribe/preferences link.
- Include the registered business address in the footer.
- Use SPF, DKIM and DMARC. Monitor bounce and complaint rates.

### 1.7 Accessibility and deliverability

- Send multipart email: HTML **and** a plain-text alternative.
- Body text at least 16px; line height 1.5–1.6.
- Buttons at least 44px tall with descriptive labels (“View booking”, not “Click here”).
- Contrast ratio at least 4.5:1.
- Meaningful alt text for images; avoid text baked into images.
- Keep the primary message visible with images blocked.
- Test in Gmail, Outlook, Apple Mail, mobile and dark mode.
- Do not use a no-reply address as the only support path.

### 1.8 Design tokens (email-safe)

Use the same brand palette as the product:

| Token | Hex | Use |
| --- | --- | --- |
| Primary | `#001B40` | Headings, primary button |
| Secondary | `#074292` | Links, secondary accents |
| Text | `#0F1115` | Body copy |
| Muted | `#4C535F` | Supporting copy |
| Border | `#EAECEE` | Dividers, card borders |
| Background | `#F5F6F7` | Email background |
| Surface | `#FFFFFF` | Content card |
| Success | `#10B981` | Success states |
| Warning | `#F59E0B` | Pending / attention |
| Error | `#EF4444` | Failed / rejected |

Typography: Montserrat for body, Poppins or Montserrat Semibold for headings. Fallback: `Arial, Helvetica, sans-serif`.

Email width: 600px. Corner radius: 12–16px. Code block: 32px monospace, 8px letter spacing.

### 1.9 Logo and email header

Every HTML email opens with the BlueFixx logo. Plain-text emails cannot display images, so the logo is an HTML-only enhancement — never make the message depend on it.

**Approved files**

| File | Use | Background |
| --- | --- | --- |
| `bluefixx-website/public/images/email/bluefixx-logo.png` | Light headers and white cards | White, baked in |
| `bluefixx-website/public/images/email/bluefixx-logo-dark.png` | Dark headers (`#001B40`) | Transparent |

Both files are 240 × 284 px, exactly 2× a 120 px display width, cropped from the master lockups in `public/icons/logoMain.png` and `public/icons/BFLogoW.png`. Do not stretch, recolour or rebuild the lockup.

They are committed in the marketing site repository (`bluefixx-website`), which serves `https://bluefixxllp.com`.

**Hosted URL**

```text
https://bluefixxllp.com/images/email/bluefixx-logo.png
https://bluefixxllp.com/images/email/bluefixx-logo-dark.png
```

Requirements:

- Use absolute HTTPS URLs. Relative paths and CID attachments are unreliable in Gmail and Outlook.
- The files must be publicly reachable without a login, cookie or hotlink protection.
- Allow caching. If the artwork changes, append `?v=2` to bypass image proxies.
- Open both URLs in an incognito browser after the next website deployment. They are served by the marketing site (`bluefixx-website`), not the app frontend.

**Markup rules**

- Use PNG, not SVG. Gmail, Outlook and many corporate filters strip SVG.
- Use an `<img>` tag, not a CSS `background-image`. Outlook desktop ignores background images.
- Set `width` and `height` attributes and keep `height:auto` in the inline style.
- Always include `alt="BlueFixx"` so blocked images still identify the sender.
- Wrap the logo in a link to `https://bluefixxllp.com`.
- Put the logo in its own table row. Never place it inside a heading or paragraph.
- Display at 120px wide on mobile and desktop. Do not upscale.
- Keep the total email under 100KB. The two PNGs are 24KB and 13KB.

**Header snippet — light card**

```html
<tr>
  <td align="center" style="padding:32px 24px 8px 24px;background-color:#FFFFFF;">
    <a href="https://bluefixxllp.com" target="_blank" style="text-decoration:none;">
      <img
        src="https://bluefixxllp.com/images/email/bluefixx-logo.png"
        width="120" height="142" alt="BlueFixx"
        style="display:block;width:120px;height:auto;border:0;outline:none;text-decoration:none;-ms-interpolation-mode:bicubic;"
      />
    </a>
  </td>
</tr>
```

**Header snippet — dark band**

```html
<tr>
  <td align="center" bgcolor="#001B40" style="padding:24px;background-color:#001B40;">
    <a href="https://bluefixxllp.com" target="_blank" style="text-decoration:none;">
      <img
        src="https://bluefixxllp.com/images/email/bluefixx-logo-dark.png"
        width="120" height="142" alt="BlueFixx"
        style="display:block;width:120px;height:auto;border:0;outline:none;text-decoration:none;"
      />
    </a>
  </td>
</tr>
```

**Dark mode**

Gmail and Outlook can invert light emails. Add this to `<head>`:

```html
<meta name="color-scheme" content="light only">
<meta name="supported-color-schemes" content="light only">
```

Keep the logo on a known background. Do not rely on `prefers-color-scheme` to swap the logo — support across email clients is inconsistent, and the white-background file will look wrong if the card inverts. Declaring light-only is the safer choice.

**Copy-paste shell**

`docs/email/email-logo-header.html` contains the hidden preheader, logo header, 600px card and footer, ready to drop into both OTP templates.

---

## 2. Email 1 — Registration / Email OTP

**Trigger:** New account registration  
**Format:** HTML template  
**Source:** `sendOtpEmail(..., "verify")`

### English

**Subject**  
`Your BlueFixx verification code`

**Preheader**  
`Use this code to finish creating your account. It expires in 5 minutes.`

**Eyebrow**  
`EMAIL VERIFICATION`

**Headline**  
`One quick step to finish signing up`

**Body**  
Hi {{firstName}},

Welcome to BlueFixx. Enter the code below in the app to verify your email address and finish creating your account.

**Code label**  
`YOUR VERIFICATION CODE`

**Code**  
`{{code}}`

**Expiry / security note**  
This code expires in 5 minutes. BlueFixx will never ask you to share it with anyone.

**Not you?**  
If you didn’t try to create a BlueFixx account, you can safely ignore this email.

**Help**  
Need help? Contact support@bluefixxllp.com.

**Footer**  
This is an automated security message from BlueFixx. Please do not reply to this email.  
© BlueFixx

### Pidgin (pcm)

**Subject**  
`Your BlueFixx verification code`

**Preheader**  
`Use this code finish your account. E go expire in 5 minutes.`

**Eyebrow**  
`EMAIL VERIFICATION`

**Headline**  
`One small step remain to finish your account`

**Body**  
Hi {{firstName}},

Welcome to BlueFixx. Enter this code for the app to verify your email and finish creating your account.

**Code label**  
`YOUR VERIFICATION CODE`

**Code**  
`{{code}}`

**Expiry / security note**  
This code go expire in 5 minutes. BlueFixx no go ever ask you to share am with anybody.

**Not you?**  
If you no try to create BlueFixx account, you can ignore this email.

**Help**  
You need help? Contact support@bluefixxllp.com.

---

## 3. Email 2 — Password Reset OTP

**Trigger:** Password reset request  
**Format:** HTML template  
**Source:** `sendOtpEmail(..., "reset")`

### English

**Subject**  
`Reset your BlueFixx password`

**Preheader**  
`Use this code to choose a new password. It expires in 5 minutes.`

**Eyebrow**  
`ACCOUNT SECURITY`

**Headline**  
`Reset your password`

**Body**  
Hi {{firstName}},

We received a request to reset the password for your BlueFixx account. Enter the code below in the app to choose a new password.

**Code label**  
`YOUR PASSWORD RESET CODE`

**Code**  
`{{code}}`

**Expiry / security note**  
This code expires in 5 minutes. BlueFixx will never ask you to share this code.

**Not you?**  
If you didn’t request a password reset, you can ignore this email. Your password will remain unchanged. If you’re concerned about your account, contact support@bluefixxllp.com.

**Footer**  
This is an automated security message from BlueFixx. Please do not reply to this email.  
© BlueFixx

### Pidgin (pcm)

**Subject**  
`Reset your BlueFixx password`

**Preheader**  
`Use this code choose new password. E go expire in 5 minutes.`

**Eyebrow**  
`ACCOUNT SECURITY`

**Headline**  
`Reset your password`

**Body**  
Hi {{firstName}},

We receive request to reset the password for your BlueFixx account. Enter this code for the app to choose a new password.

**Code label**  
`YOUR PASSWORD RESET CODE`

**Code**  
`{{code}}`

**Expiry / security note**  
This code go expire in 5 minutes. BlueFixx no go ever ask you to share this code.

**Not you?**  
If you no request password reset, you can ignore this email. Your password no go change. If you dey worried about your account, contact support@bluefixxllp.com.

---

## 4. Email 3 — Account Email-Change Verification Code

**Trigger:** User changes their account email address  
**Format:** Plain text (current) — upgrade to multipart HTML later  
**Source:** `emailChallenge()`

### 4.1 English

**Subject**  
`Confirm your new BlueFixx email address`

**Body**

```text
Hi {{firstName}},

Use the code below to confirm this email address for your BlueFixx account:

{{code}}

This code expires in 5 minutes. For your security, don't share it with anyone.

If you didn't ask to change your email address, ignore this email and contact support@bluefixxllp.com.

— The BlueFixx team
```

### 4.2 Pidgin (pcm)

**Subject**  
`Confirm your new BlueFixx email address`

**Body**

```text
Hi {{firstName}},

Use this code confirm say this email address na yours for your BlueFixx account:

{{code}}

This code go expire in 5 minutes. Abeg no share am with anybody.

If you no ask to change your email, ignore this message and contact support@bluefixxllp.com.

— The BlueFixx team
```

### 4.3 Why this is better

- The subject names the actual action (“confirm your new email address”) instead of the generic “verification code”.
- The body says which email address and which account, so the user knows why they received it.
- It gives a clear next step if the request was not theirs.

### 4.4 Security recommendation

Send this code to the **new** email address only. Also send a short notice to the old address:

```text
Hi {{firstName}},

We received a request to change the email address on your BlueFixx account.

If this was you, no action is needed. The change only completes after the new address is verified.

If this wasn't you, contact support@bluefixxllp.com immediately.

— The BlueFixx team
```

---

## 5. Email 4 — Platform Activity & Escrow Notifications

**Trigger:** 42 notification kinds across bookings, payments, withdrawals, disputes, reviews, artisans and apprenticeships  
**Format:** Plain text (current) — upgrade to multipart HTML later  
**Source:** `emailNotification()`

### 5.1 What changes

The current email sends `{{notificationText}}` as both subject and first line, followed by a reference and “Open BlueFixx for details.” That works, but it reads like a system log.

Production version:

- Subject: a short, specific headline.
- First line: one sentence that explains what happened.
- Body: reference (when available) + one clear next step.
- CTA: a verb that matches the event, not always “Open BlueFixx”.

### 5.2 Generic activity template (English)

**Subject**  
`{{subject}}`

**Body**

```text
Hi {{firstName}},

{{firstLine}}

{{#if reference}}Reference: {{reference}}
{{/if}}
{{#if actionUrl}}{{ctaLabel}}: {{actionUrl}}
{{else}}Open the BlueFixx app to view the details and next steps.
{{/if}}

— The BlueFixx team
```

### 5.3 Generic activity template (Pidgin)

**Subject**  
`{{subjectPcm}}`

**Body**

```text
Hi {{firstName}},

{{firstLinePcm}}

{{#if reference}}Reference: {{reference}}
{{/if}}
{{#if actionUrl}}{{ctaLabelPcm}}: {{actionUrl}}
{{else}}Open the BlueFixx app to see the details and next step.
{{/if}}

— The BlueFixx team
```

### 5.4 Per-kind copy

Use these subjects, first lines and CTA labels. Variables in `{{...}}` are recommended; if a variable is missing, fall back to the generic first line in §5.2.

| Kind | English subject | English first line | CTA | Pidgin subject | Pidgin first line |
| --- | --- | --- | --- | --- | --- |
| `OFFER_WITHDRAWN` | Your quote was withdrawn | {{artisanName}} has withdrawn their quote for {{jobTitle}}. You can review other quotes. | View other quotes | Dem withdraw your quote | {{artisanName}} don withdraw their quote for {{jobTitle}}. You fit check other quotes. |
| `ARTISAN_SUBMITTED` | We’ve received your artisan profile | Your profile is with our team for review. We’ll update you once it’s approved. | View profile status | We don receive your artisan profile | Your profile dey with our team for review. We go let you know once dem approve am. |
| `ARTISAN_ARRIVED` | Your artisan has arrived | {{artisanName}} has arrived at the job location for {{jobTitle}}. | View booking | Your artisan don arrive | {{artisanName}} don reach the job place for {{jobTitle}}. |
| `MESSAGE_RECEIVED` | New message from {{senderName}} | {{senderName}} sent you a message about {{jobTitle}}. | Read message | New message from {{senderName}} | {{senderName}} send you message about {{jobTitle}}. |
| `QUOTE_CLOSED` | Your quote request has closed | The request for {{jobTitle}} is now closed. You can review the quotes you received. | Review quotes | Your quote request don close | The request for {{jobTitle}} don close. You fit check the quotes wey you receive. |
| `SCHEDULE_PROPOSED` | A new visit time needs your approval | {{artisanName}} proposed a new time for {{jobTitle}}. Please confirm or suggest another time. | Review new time | New visit time need your approval | {{artisanName}} propose new time for {{jobTitle}}. Abeg confirm or suggest another time. |
| `SCHEDULE_CONFIRMED` | Your visit is confirmed | Your visit for {{jobTitle}} is confirmed for {{dateTime}}. | View booking | Your visit don confirm | Your visit for {{jobTitle}} don confirm for {{dateTime}}. |
| `SCHEDULE_DECLINED` | The proposed visit time was declined | The new time for {{jobTitle}} was declined. Please propose another time. | Propose new time | Dem decline the new visit time | Dem no accept the new time for {{jobTitle}}. Abeg propose another time. |
| `QUOTE_REQUESTED` | New quote request: {{jobTitle}} | A customer needs help with {{jobTitle}} in {{location}}. | View request | New quote request: {{jobTitle}} | One customer need help with {{jobTitle}} for {{location}}. |
| `OFFER_RECEIVED` | New offer for {{jobTitle}} | You received a new offer or counter-offer for {{jobTitle}}. | Review offer | New offer for {{jobTitle}} | New offer or counter-offer land for {{jobTitle}}. |
| `OFFER_ACCEPTED` | Your offer was accepted | Your offer for {{jobTitle}} was accepted. Review the booking details to continue. | View booking | Dem accept your offer | Dem accept your offer for {{jobTitle}}. Check the booking details to continue. |
| `BOOKING_FUNDED` | Your booking is funded | Payment for {{jobTitle}} is now in escrow. {{artisanName}} can start work. | View booking | Dem fund your booking | Payment for {{jobTitle}} dey escrow now. {{artisanName}} fit start work. |
| `BOOKING_UPDATED` | Update on your booking | There’s a new update on {{jobTitle}}. | View booking | Update on your booking | New update dey for {{jobTitle}}. |
| `BOOKING_COMPLETED` | Your booking is complete | {{artisanName}} marked {{jobTitle}} as complete. Please review the work before funds are released. | Review completed work | Your booking don complete | {{artisanName}} mark {{jobTitle}} as complete. Abeg check the work before we release the money. |
| `BOOKING_CANCELLED` | Your booking was cancelled | The booking for {{jobTitle}} has been cancelled. Any eligible refund will be processed automatically. | View cancellation details | Dem cancel your booking | Dem cancel the booking for {{jobTitle}}. If refund dey, we go process am automatically. |
| `PAYMENT_SUCCEEDED` | Payment confirmed | We’ve confirmed your payment of {{amount}} for {{jobTitle}}. | View receipt | We don confirm your payment | We don confirm your payment of {{amount}} for {{jobTitle}}. |
| `REFUND_UPDATED` | Update on your refund | There’s a new update on your refund for {{jobTitle}}. | View refund status | Update on your refund | New update dey for your refund on {{jobTitle}}. |
| `WITHDRAWAL_REQUESTED` | Withdrawal request received | We’ve received your withdrawal request for {{amount}}. We’ll let you know once it’s approved. | View withdrawal | We don receive your withdrawal request | We don receive your withdrawal request for {{amount}}. We go let you know once dem approve am. |
| `WITHDRAWAL_APPROVED` | Withdrawal approved | Your withdrawal of {{amount}} has been approved and is being processed. | View withdrawal | Dem approve your withdrawal | Dem approve your withdrawal of {{amount}} and e dey process. |
| `WITHDRAWAL_REJECTED` | Withdrawal not approved — funds returned | Your withdrawal of {{amount}} was not approved. The funds have been returned to your BlueFixx wallet. | View details | Dem no approve your withdrawal — money don return | Dem no approve your withdrawal of {{amount}}. The money don return to your BlueFixx wallet. |
| `WITHDRAWAL_CANCELLED` | Withdrawal cancelled — funds returned | Your withdrawal of {{amount}} was cancelled. The funds are back in your BlueFixx wallet. | View wallet | Withdrawal cancel — money don return | Dem cancel your withdrawal of {{amount}}. The money don return to your BlueFixx wallet. |
| `TRANSFER_SUCCESS` | Your transfer was successful | {{amount}} has been sent to your bank account ending in {{last4}}. | View receipt | Your bank transfer don succeed | We don send {{amount}} to your bank account wey end with {{last4}}. |
| `TRANSFER_FAILED` | Your transfer could not be completed | We couldn’t complete your transfer of {{amount}}. The funds remain in your BlueFixx wallet. | View wallet | Your transfer no go through | We no fit complete your transfer of {{amount}}. The money still dey your BlueFixx wallet. |
| `TRANSFER_REVERSED` | Your transfer was reversed | Your transfer of {{amount}} was reversed. The funds have been returned to your BlueFixx wallet. | View wallet | Dem reverse your bank transfer | Dem reverse your transfer of {{amount}}. The money don return to your BlueFixx wallet. |
| `CASE_UPDATED` | Update on your support case | There’s a new update on support case {{caseId}}. | View case | Update on your support case | New update dey for support case {{caseId}}. |
| `DISPUTE_OPENED` | Action needed: booking dispute | A dispute has been opened for {{jobTitle}}. Please share your response so we can review it. | Respond to dispute | Action needed: booking dispute | Dem open dispute for {{jobTitle}}. Abeg share your side so we fit review am. |
| `ARTISAN_REVIEWED` | Update on your artisan profile review | Our team has reviewed your artisan profile. Open the app to see the outcome and next steps. | View review outcome | Update on your artisan profile review | Our team don review your artisan profile. Open the app to see the result and next step. |
| `ASSESSMENT_REVIEWED` | Your assessment result is ready | Your live assessment has been reviewed. Open the app to see your result. | View result | Your assessment result don ready | Dem don review your live assessment. Open the app to see your result. |
| `ASSESSMENT_SCHEDULED` | Your live assessment is scheduled | Your live assessment is scheduled for {{dateTime}}. Please be ready a few minutes early. | View assessment details | Dem schedule your live assessment | Your live assessment dey for {{dateTime}}. Abeg ready small time before. |
| `ADDITION_PROPOSED` | Approval needed for additional work | {{artisanName}} proposed additional work for {{jobTitle}}. Review the details and approve or decline. | Review additional work | We need your approval for extra work | {{artisanName}} propose extra work for {{jobTitle}}. Check the details and approve or decline. |
| `ACCOUNT_UPDATED` | Your account settings were updated | A change was made to your BlueFixx account settings. If this was you, no action is needed. | Review account activity | Dem update your account settings | Dem change something for your BlueFixx account settings. If na you, no need to do anything. |
| `COMPLETION_REMINDER` | Reminder: review the completed work | {{artisanName}} has submitted {{jobTitle}} for your review. Please confirm the work so funds can be released. | Review work | Reminder: check the work wey dem submit | {{artisanName}} don submit {{jobTitle}} for your review. Abeg confirm the work so we fit release the money. |
| `CUSTOMER_REVIEW_RECEIVED` | You received a new review | {{artisanName}} left you a review after {{jobTitle}}. | Read review | You get new review | {{artisanName}} leave review for you after {{jobTitle}}. |
| `TALENT_APPLICATION_RECEIVED` | New apprenticeship application | A new application has been submitted for {{programmeName}}. | Review application | New apprenticeship application | New application land for {{programmeName}}. |
| `TALENT_APPLICATION_ACCEPTED` | Your apprenticeship application was accepted | Congratulations — your application for {{programmeName}} has been accepted. Open the app for next steps. | View next steps | Dem accept your apprenticeship application | Congratulations — dem accept your application for {{programmeName}}. Open the app to see next step. |
| `TALENT_APPLICATION_DECLINED` | Update on your apprenticeship application | Your application for {{programmeName}} was not successful this time. You can explore other programmes in the app. | Explore programmes | Update on your apprenticeship application | Your application for {{programmeName}} no work out this time. You fit check other programmes inside the app. |
| `TALENT_TRAINING_COMPLETED` | Apprentice confirmed programme completion | {{talentName}} confirmed completion of {{programmeName}}. | Review completion | Apprentice don confirm programme completion | {{talentName}} don confirm say e finish {{programmeName}}. |
| `TALENT_TRAINING_FUNDED` | Apprenticeship programme fee received | {{talentName}} has paid the fee for {{programmeName}}. | View payment | We don receive apprenticeship programme fee | {{talentName}} don pay the fee for {{programmeName}}. |
| `TALENT_MILESTONE_RELEASED` | Apprenticeship payment released | A milestone payment of {{amount}} has been released for {{programmeName}}. | View payment | Dem release apprenticeship payment | Dem release milestone payment of {{amount}} for {{programmeName}}. |
| `TALENT_REFUND_UPDATED` | Update on your apprenticeship refund | There’s a new update on your refund for {{programmeName}}. | View refund status | Update on your apprenticeship refund | New update dey for your refund on {{programmeName}}. |
| `TALENT_PROGRAM_MATCH` | New apprenticeship matches your alert | A new programme, {{programmeName}}, matches the apprenticeship alert you set. | View programme | New apprenticeship match your alert | New programme, {{programmeName}}, match the apprenticeship alert wey you set. |
| `ADMIN_MESSAGE` | A message from BlueFixx | BlueFixx has an important update for you. | Read announcement | Message from BlueFixx | BlueFixx get important update for you. |

### 5.5 Recommended variables

| Variable | Meaning | Required? |
| --- | --- | --- |
| `{{firstName}}` | Recipient’s first name | Yes (fallback “there”) |
| `{{subject}}` | Localised subject | Yes |
| `{{firstLine}}` | Localised one-sentence summary | Yes |
| `{{reference}}` | Booking, payment, case or withdrawal reference | When available |
| `{{actionUrl}}` | Deep link to the relevant screen | Recommended |
| `{{ctaLabel}}` | Localised button/link label | Recommended |
| `{{jobTitle}}` | Job or service name | When relevant |
| `{{artisanName}}` | Artisan display name | When relevant |
| `{{senderName}}` | Message sender | `MESSAGE_RECEIVED` |
| `{{amount}}` | Pre-formatted Naira amount | Payment kinds |
| `{{last4}}` | Last four digits of the bank account | Transfer kinds |
| `{{dateTime}}` | Pre-formatted WAT date/time | Schedule kinds |
| `{{caseId}}` | Support case reference | `CASE_UPDATED` |
| `{{programmeName}}` | Apprenticeship programme | Talent kinds |
| `{{talentName}}` | Apprentice/worker name | Talent kinds |

### 5.6 High-impact notification bodies

For these events, use a fuller body instead of the generic template. They carry money, identity or dispute consequences, so the user deserves more context.

#### BOOKING_FUNDED

```text
Hi {{firstName}},

Payment for {{jobTitle}} is now held safely in BlueFixx escrow. {{artisanName}} can start work.

The funds will only be released when you confirm the work is complete.

Reference: {{reference}}

View booking: {{actionUrl}}

— The BlueFixx team
```

#### BOOKING_COMPLETED

```text
Hi {{firstName}},

{{artisanName}} has marked {{jobTitle}} as complete.

Please review the work in the app. Once you confirm it, the escrowed funds will be released to the artisan. If something isn’t right, raise a dispute before confirming.

Reference: {{reference}}

Review completed work: {{actionUrl}}

— The BlueFixx team
```

#### COMPLETION_REMINDER

```text
Hi {{firstName}},

This is a reminder that {{artisanName}} has submitted {{jobTitle}} for your review.

Please confirm the work so the escrowed funds can be released — or raise a dispute if something isn’t right.

Reference: {{reference}}

Review work: {{actionUrl}}

— The BlueFixx team
```

#### DISPUTE_OPENED

```text
Hi {{firstName}},

A dispute has been opened for {{jobTitle}}.

Please share your side of the story and any supporting evidence in the app. Our team will review the details and keep you updated on the next steps.

Reference: {{reference}}

Respond to dispute: {{actionUrl}}

— The BlueFixx team
```

#### WITHDRAWAL_REJECTED

```text
Hi {{firstName}},

Your withdrawal request of {{amount}} was not approved.

The funds have been returned to your BlueFixx wallet and are available for your next request. If you need to know why, contact support@bluefixxllp.com and quote reference {{reference}}.

View wallet: {{actionUrl}}

— The BlueFixx team
```

#### TRANSFER_FAILED

```text
Hi {{firstName}},

We couldn’t complete your transfer of {{amount}}.

The funds remain in your BlueFixx wallet and have not left BlueFixx. Please check your bank details and try again, or contact support@bluefixxllp.com if the problem continues.

Reference: {{reference}}

View wallet: {{actionUrl}}

— The BlueFixx team
```

#### ADDITION_PROPOSED

```text
Hi {{firstName}},

{{artisanName}} has proposed additional work for {{jobTitle}}.

Review the scope and price in the app, then approve or decline. No extra work should be paid outside BlueFixx — keeping it in the app protects your escrow.

Reference: {{reference}}

Review additional work: {{actionUrl}}

— The BlueFixx team
```

#### ACCOUNT_UPDATED (security)

```text
Hi {{firstName}},

A change was made to your BlueFixx account settings.

If this was you, no action is needed. If you don’t recognise the change, contact support@bluefixxllp.com immediately and secure your account.

Reference: {{reference}}

Review account activity: {{actionUrl}}

— The BlueFixx team
```

#### TALENT_APPLICATION_DECLINED

```text
Hi {{firstName}},

Thank you for applying to {{programmeName}}.

Your application was not successful this time. This doesn’t close the door — you can explore other apprenticeship programmes and apply again when a match opens.

Explore programmes: {{actionUrl}}

— The BlueFixx team
```

### 5.7 Missing kind

The catalog header says **43 kinds**, but the table lists **42**. Please confirm which kind is missing and add it to the same table before release. Do not ship with an untranslated or unaccounted-for notification kind.

---

## 6. Email 5 — Administrator Invitation

**Trigger:** An existing administrator invites a new operations user  
**Format:** Plain text (current) — upgrade to multipart HTML later  
**Source:** `POST /admin/invitations`

### English

**Subject**  
`You’ve been invited to the BlueFixx Operations Console`

**Body**

```text
Hello {{name}},

{{invitedByName}} has invited you to join the BlueFixx Operations Console as {{roleName}}.

To accept, create or sign in to your BlueFixx account using this email address, then open the link below:

{{inviteUrl}}

This invitation expires in 24 hours. If you weren’t expecting it, you can safely ignore this email.

For your security, don’t forward this link. BlueFixx will never ask for your password by email.

Need help? Contact support@bluefixxllp.com.

— The BlueFixx Operations team
```

If `{{invitedByName}}` or `{{roleName}}` is unavailable:

```text
An administrator has invited you to join the BlueFixx Operations Console.
```

### Pidgin (pcm)

**Subject**  
`Dem invite you to BlueFixx Operations Console`

**Body**

```text
Hello {{name}},

{{invitedByName}} invite you to join the BlueFixx Operations Console as {{roleName}}.

To accept, create or sign in to your BlueFixx account with this email address, then open the link below:

{{inviteUrl}}

This invitation go expire in 24 hours. If you no expect am, you can ignore this email.

For your security, no forward this link. BlueFixx no go ever ask for your password by email.

You need help? Contact support@bluefixxllp.com.

— The BlueFixx Operations team
```

---

## 7. Email 6 — Admin Broadcast Email

**Trigger:** Admin sends a platform-wide or segmented broadcast  
**Format:** Plain text (current) — upgrade to multipart HTML later  
**Source:** `deliverAdminBroadcast()`

The admin writes the content, so the backend should provide a consistent wrapper and an authoring guide.

### 7.1 Wrapper template (English)

**Subject**  
`{{broadcast.title}}`

**Preheader**  
`{{broadcast.summary}}` — fallback to the first sentence of the body.

**Body**

```text
Hi {{firstName}},

{{broadcast.body}}

{{#if ctaLabel}}{{ctaLabel}}: {{ctaUrl}}
{{/if}}
— The BlueFixx team
```

**Footer**

```text
You’re receiving this because you have a BlueFixx account.
Manage notification preferences: {{preferencesUrl}}
{{#if isMarketing}}Unsubscribe: {{unsubscribeUrl}}{{/if}}
```

### 7.2 Wrapper template (Pidgin)

**Subject**  
`{{broadcast.titlePcm}}`

**Body**

```text
Hi {{firstName}},

{{broadcast.bodyPcm}}

{{#if ctaLabelPcm}}{{ctaLabelPcm}}: {{ctaUrl}}
{{/if}}
— The BlueFixx team
```

### 7.3 Admin authoring guide

Ask admins to keep broadcasts:

- **Title:** 38–62 characters, sentence case, specific.
- **Summary:** 40–110 characters, one sentence.
- **Body:** 80–200 words, short paragraphs, no jargon.
- **CTA:** one link, one action.
- **Tone:** calm and useful. No pressure tactics.
- **Data:** never include passwords, OTPs, full bank details or personal data.
- **Timing:** avoid sending between 10 PM and 6 AM WAT unless it is an emergency.
- **Links:** use `https://bluefixxllp.com/...` and test them before sending.
- **Unsubscribe:** required for promotional broadcasts; include preferences for service updates.

### 7.4 Maintenance sample (production-ready)

**Subject**  
`Scheduled maintenance: Sunday, 2–4 AM WAT`

**Preheader**  
`Bookings, payments and payouts may be briefly unavailable.`

**Body**

```text
Hi {{firstName}},

We’ll be carrying out scheduled maintenance this Sunday from 02:00 to 04:00 WAT.

During this window, bookings, payments and escrow payouts may be temporarily unavailable. Your data and funds remain secure, and normal service will resume as soon as the maintenance is complete.

We’re sorry for any inconvenience. If you have an urgent issue, contact support@bluefixxllp.com.

— The BlueFixx team
```

**Footer**

```text
You’re receiving this service update because you have a BlueFixx account.
Manage notification preferences: {{preferencesUrl}}
```

---

## 8. Email 7 — Admin Direct Notification Email

**Trigger:** Admin sends a targeted notification to a specific user or group  
**Format:** Plain text (current) — upgrade to multipart HTML later  
**Source:** `POST /admin/notifications/send`

### 8.1 Wrapper template (English)

**Subject**  
`{{title}}`

**Body**

```text
Hi {{firstName}},

{{message}}

{{#if ctaLabel}}{{ctaLabel}}: {{ctaUrl}}
{{/if}}
If you need help, contact support@bluefixxllp.com.

— The BlueFixx team
```

### 8.2 Wrapper template (Pidgin)

**Subject**  
`{{titlePcm}}`

**Body**

```text
Hi {{firstName}},

{{messagePcm}}

{{#if ctaLabelPcm}}{{ctaLabelPcm}}: {{ctaUrl}}
{{/if}}
You need help? Contact support@bluefixxllp.com.

— The BlueFixx team
```

### 8.3 Bank-details sample (production-ready)

**Subject**  
`Action required: update your payout bank details`

**Body**

```text
Hi {{firstName}},

Please update your payout bank account details in the BlueFixx app before your next withdrawal is processed.

This helps us make sure your next payout reaches the right account. For your security, only the last four digits of your account will ever be shown.

Update bank details: {{ctaUrl}}

If you need help, contact support@bluefixxllp.com.

— The BlueFixx team
```

### 8.4 Admin guardrails

- Use “Action required” only when the user genuinely must act.
- Never include full bank account numbers, card numbers or passwords.
- Never ask users to send sensitive documents by email.
- Link to the app, not to a third-party form.
- Keep the message under 150 words.

---

## 9. Email 8 — Admin Scheduled Operations Report

**Trigger:** Scheduled operations report  
**Format:** Plain text (current) — upgrade to multipart HTML later  
**Source:** `runScheduledReport()`

### 9.1 Issues with the current sample

- It says “Gross volume ₦45000000 kobo; fees 4500000 kobo”. Mixing Naira and kobo is confusing and easy to misread.
- Numbers have no thousands separators.
- The report has no period, no generated timestamp and no link to the full report.
- “Marketplace,310 job posts; 185 bookings” is a compact CSV row, not a readable summary.

### 9.2 Production copy

**Subject**  
`{{report.name}} — {{periodLabel}}`  
*Example: `Weekly BlueFixx Operations Report — 2–8 Dec 2026`*

**Body**

```text
BlueFixx Operations Report
Period: {{periodLabel}}
Generated: {{generatedAt}} WAT

Summary
- Users: {{users}}
- Marketplace: {{jobPosts}} job posts; {{bookings}} bookings
- Finance: {{grossVolume}} gross volume; {{fees}} fees
- Workers: {{workers}}
- Apprenticeship: {{apprentices}}
- Support: {{supportCases}} open cases
- Disputes: {{disputes}} open disputes

Open the Operations Console for the full report:
{{reportUrl}}

— BlueFixx Operations
```

### 9.3 Formatting rules

- Convert kobo to Naira in display copy. Example: `₦45,000,000 gross volume; ₦4,500,000 fees`.
- Use thousands separators and the Naira symbol.
- If the backend must expose kobo for accounting, keep kobo in the CSV attachment and Naira in the email body.
- State the reporting period explicitly.
- Add the generated timestamp in WAT.
- Link to the live report. Do not paste sensitive user-level data into email.

---

## 10. Implementation checklist for the backend engineer

- [ ] Apply the **BlueFixx** spelling everywhere (capital B, capital F, double x).
- [ ] Set `From: BlueFixx <no-reply@bluefixxllp.com>` and `Reply-To: support@bluefixxllp.com`.
- [ ] Use `bluefixxllp.com` consistently in links and support addresses.
- [ ] Add the logo header from §1.9 to both HTML templates, using the correct light or dark variant.
- [ ] Host both PNGs at the documented HTTPS URLs and confirm they load in incognito.
- [ ] Add `alt="BlueFixx"` and keep the logo visible with images blocked.
- [ ] Add a hidden preheader to both HTML templates.
- [ ] Add `<meta name="color-scheme" content="light only">` to both HTML templates.
- [ ] Use UTF-8 everywhere (`Content-Type: text/plain; charset=UTF-8` and the HTML equivalent) so Naira signs, curly quotes and em dashes render correctly.
- [ ] Send multipart email (HTML + plain text) for every flow.
- [ ] Add `en` and `pcm` copy for the two OTP templates if locale is supported.
- [ ] Replace the generic email-change body with §4.1 / §4.2.
- [ ] Add `subject`, `firstLine`, `ctaLabel` and `actionUrl` fields to activity notifications (or map them from the existing notification payload).
- [ ] Use the §5.4 table for all 42 kinds and confirm the missing 43rd kind.
- [ ] Use the §5.6 fuller bodies for money/dispute/security events.
- [ ] Update the admin invitation copy in §6.
- [ ] Add the broadcast wrapper and authoring guide in §7.
- [ ] Add the direct-notification wrapper in §8.
- [ ] Reformat the operations report in §9 and convert kobo to Naira in the body.
- [ ] Add footer copy with support link, preferences link and registered business address.
- [ ] Add unsubscribe/preferences links for broadcasts and marketing.
- [ ] Test OTP expiry, resend, rate limits and code reuse.
- [ ] Test all links in Gmail, Outlook, Apple Mail and mobile.
- [ ] Check plain-text rendering with images blocked.
- [ ] Confirm SPF, DKIM and DMARC pass.
- [ ] Add bounce and complaint monitoring.

---

## 11. Final QA checklist

- [ ] No `{{variable}}` renders literally.
- [ ] Brand name is **BlueFixx** everywhere; no `Bluefixx`, `Blue Fixx` or `BLUE FIXX`.
- [ ] Logo loads from the absolute HTTPS URL in Gmail, Outlook, Apple Mail and mobile.
- [ ] Logo alt text reads “BlueFixx” with images blocked.
- [ ] First name falls back to “there”.
- [ ] Amounts show `₦` and thousands separators.
- [ ] Dates show WAT and a readable format.
- [ ] Every email has one clear CTA.
- [ ] Every security email tells the user what to do if it wasn’t them.
- [ ] No email asks for a password, PIN or full bank details.
- [ ] Pidgin reads naturally and matches the English meaning.
- [ ] Subject and preheader do not repeat each other.
- [ ] Footer includes support, preferences and business address.
- [ ] Plain-text version is readable on its own.
- [ ] Dark mode and small screens are checked.
- [ ] The missing 43rd notification kind is identified and translated.
