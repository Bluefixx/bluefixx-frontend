# Backend handoff — BlueFixx email pack

**Purpose:** Give the backend engineer one message, one source of truth and a clear order of work.
**Last updated:** 2026-12-12

---

## What to send

Send the message below together with these files:

| File | Why |
| --- | --- |
| `docs/email/EMAIL_COPY.md` | Master copy deck for all eight email flows |
| `docs/email/notification-copy.csv` | 42 notification kinds with English/Pidgin subject, first line and CTA |
| `docs/email/email-logo-header.html` | 600px email shell with preheader, logo header and footer |
| `bluefixx-website/public/images/email/bluefixx-logo.png` | Logo for light headers (white background) |
| `bluefixx-website/public/images/email/bluefixx-logo-dark.png` | Logo for dark headers (transparent) |

---

## Ready-to-send message

**Subject:** BlueFixx email copy and logo — final implementation pack

Hi {{engineerName}},

I've attached the final email pack. It replaces the copy in the catalog you shared and adds the BlueFixx logo to the two HTML templates.

**Please implement in this order:**

1. **Brand and sender**
   - The brand is **BlueFixx** — capital B, capital F, double x.
   - From: `BlueFixx <no-reply@bluefixxllp.com>`
   - Reply-To: `support@bluefixxllp.com`
   - Use `bluefixxllp.com` consistently in links and support addresses. Do not mix it with `bluefixx.com`.

2. **The two HTML templates** (registration OTP, password reset)
   - Add the logo header using `docs/email/email-logo-header.html` or the snippets in `EMAIL_COPY.md` §1.9.
   - Use `bluefixx-logo.png` on white headers and `bluefixx-logo-dark.png` on `#001B40` headers.
   - Host both PNGs at:
     - `https://bluefixxllp.com/images/email/bluefixx-logo.png`
     - `https://bluefixxllp.com/images/email/bluefixx-logo-dark.png`
   - Open both URLs in an incognito browser to confirm they load.
   - Add the hidden preheader and the light-only `color-scheme` meta tag.
   - Keep a plain-text alternative for every HTML email.

3. **The six plain-text flows**
   - Email change: use `EMAIL_COPY.md` §4.1 (English) and §4.2 (Pidgin).
   - Activity notifications: use `notification-copy.csv` for subject, first line and CTA.
     - Use the fuller bodies in §5.6 for money, dispute and security events.
   - Admin invitation: §6.
   - Admin broadcast: §7.
   - Admin direct notification: §8.
   - Scheduled operations report: §9.

4. **Two data fixes**
   - The catalog says 43 notification kinds but lists 42. Please confirm the missing kind.
   - The operations report mixes Naira and kobo. Show Naira in the email body (for example `₦45,000,000`) and keep kobo only in the CSV attachment.

**Acceptance criteria:**

- No `{{variable}}` renders literally.
- OTP subjects never contain the code.
- Every email has one clear CTA.
- The logo has `alt="BlueFixx"` and the email still reads correctly with images blocked.
- Links and rendering are tested in Gmail, Outlook, Apple Mail and mobile.
- SPF, DKIM and DMARC pass.

Thanks,
{{yourName}}

---

## Notes for the product owner

- The logo assets are committed in the marketing site repo at `bluefixx-website/public/images/email/`. They will be served from the `bluefixxllp.com` origin after the next website deployment.
- The two PNGs are 240 × 284 px, which is 2× the 120 px display size.
- If the production site is **not** served from `https://bluefixxllp.com`, replace only the domain in the image URLs and in `EMAIL_COPY.md` §1.9.
- The support address in this repo is `support@bluefixxllp.com`. Confirm that this mailbox is monitored before release.
- The missing 43rd notification kind is the only unresolved content gap in the catalog.

---

## Files changed in this update

- `docs/email/EMAIL_COPY.md` — brand normalised to BlueFixx, canonical domain set to `bluefixxllp.com`, new §1.9 logo and header guidance, updated implementation and QA checklists.
- `docs/email/notification-copy.csv` — brand names normalised to BlueFixx.
- `docs/email/email-logo-header.html` — new email-safe shell.
- `bluefixx-website/public/images/email/bluefixx-logo.png` — public light-background logo.
- `bluefixx-website/public/images/email/bluefixx-logo-dark.png` — public dark-background logo.
- `bluefixx-website/app/signin/page.tsx` — corrected “Already part of BlueFixx?”.
- `bluefixx-website/app/signup/page.tsx` — corrected “Already part of BlueFixx?”.
