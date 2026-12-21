# Swalekhani — Supabase Auth email templates

Problem this fixes: invite / confirm / reset emails arrive as plain
Supabase default mail with no Swalekhani branding, and the invite
link used to drop the user straight into the dashboard without ever
asking them to set a password.

Code side (done): team invites now redirect to
`/dashboard/set-password`, which asks for a new password + confirm,
saves it, then opens the dashboard with a welcome toast. Password
reset already lands on `/dashboard/reset-password`; signup confirm
lands on `/dashboard/auth/confirm`.

Remaining step is in the Supabase dashboard (one time, ~10 minutes):
paste the branded templates below and add the redirect URLs.

---

## 1. Redirect URL allowlist (do this first)

Supabase Dashboard → project **swremote** → **Authentication** →
**URL Configuration**:

- **Site URL:** `https://swalekhani.swinfosystems.tech`
- **Redirect URLs** — add each line:

```
https://swalekhani.swinfosystems.tech/dashboard/set-password
https://swalekhani.swinfosystems.tech/dashboard/reset-password
https://swalekhani.swinfosystems.tech/dashboard/auth/confirm
https://swalekhani-git-dashboard-phase1-sankstudent1-creates-projects.vercel.app/dashboard/set-password
https://swalekhani-git-dashboard-phase1-sankstudent1-creates-projects.vercel.app/dashboard/reset-password
https://swalekhani-git-dashboard-phase1-sankstudent1-creates-projects.vercel.app/dashboard/auth/confirm
```

Without these, Supabase ignores the redirect in the email and sends
users to the Site URL instead (that is how invitees landed in the
dashboard with no password step).

## 2. Email templates

Supabase Dashboard → **Authentication** → **Email Templates**.
For each template: set the Subject, switch the body to the HTML
below (replace everything), Save.

Sender name/address: **Authentication → SMTP Settings** — with
custom SMTP (Zoho, hq@swinfosystems.tech) the mail also stops
coming from a Supabase address. Templates below brand the body
either way.

### 2.1 Confirm signup

Subject: `Confirm your Swalekhani account`

```html
<div style="background:#fffaf3;padding:32px 16px;font-family:Arial,Helvetica,sans-serif;color:#2b2118">
  <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #fed7aa;border-radius:16px;padding:36px 32px">
    <img src="https://swalekhani.swinfosystems.tech/dashboard-logo.png" alt="Swalekhani" width="64" style="display:block;margin:0 auto 8px">
    <h1 style="text-align:center;font-size:24px;margin:0;color:#9a3412">Swalekhani</h1>
    <p style="text-align:center;margin:4px 0 0;color:#78716c;font-size:13px;letter-spacing:1px">LETTERS THAT GET ANSWERS</p>
    <hr style="border:none;border-top:3px solid #f97316;margin:24px 0">
    <h2 style="font-size:19px;margin:0 0 12px">Confirm your account</h2>
    <p style="font-size:15px;line-height:1.6;margin:0 0 24px">Welcome to Swalekhani, {{ .Email }}. Tap the button below to confirm your email and open your Creative Director dashboard — write once, reach everyone with print, PDF and email letters.</p>
    <p style="text-align:center;margin:0 0 24px"><a href="{{ .ConfirmationURL }}" style="display:inline-block;background:#ea580c;color:#ffffff;text-decoration:none;font-weight:bold;font-size:15px;padding:14px 34px;border-radius:12px">Confirm my account</a></p>
    <p style="font-size:13px;line-height:1.6;color:#78716c;margin:0">If the button does not work, copy this link into your browser:<br><a href="{{ .ConfirmationURL }}" style="color:#ea580c;word-break:break-all">{{ .ConfirmationURL }}</a></p>
    <hr style="border:none;border-top:1px solid #fed7aa;margin:24px 0">
    <p style="font-size:12px;color:#a8a29e;text-align:center;margin:0">Swalekhani · Swinfosystems LLP<br>If you did not create this account, ignore this email.</p>
  </div>
</div>
```

### 2.2 Invite user

> Updated 2026-12-22 (owner controls departments/permissions line):
> this template must be **re-pasted in Supabase** (Authentication →
> Email Templates → Invite user) for the new line to appear in
> invite emails. Editing this doc alone does not change live mail.

Subject: `You are invited to Swalekhani — set your password`

```html
<div style="background:#fffaf3;padding:32px 16px;font-family:Arial,Helvetica,sans-serif;color:#2b2118">
  <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #fed7aa;border-radius:16px;padding:36px 32px">
    <img src="https://swalekhani.swinfosystems.tech/dashboard-logo.png" alt="Swalekhani" width="64" style="display:block;margin:0 auto 8px">
    <h1 style="text-align:center;font-size:24px;margin:0;color:#9a3412">Swalekhani</h1>
    <p style="text-align:center;margin:4px 0 0;color:#78716c;font-size:13px;letter-spacing:1px">LETTERS THAT GET ANSWERS</p>
    <hr style="border:none;border-top:3px solid #f97316;margin:24px 0">
    <h2 style="font-size:19px;margin:0 0 12px">You are invited to a Swalekhani workspace</h2>
    <p style="font-size:15px;line-height:1.6;margin:0 0 24px">Hello, you have been added as a team member on Swalekhani. Tap the button below, <strong>set your password</strong>, and your dashboard opens — with only the departments and tools allotted to you.</p>
    <p style="font-size:14px;line-height:1.6;margin:0 0 24px">Your workspace owner controls your departments and permissions. If a database or sender profile is not visible in Campaigns, ask your owner to check your department and permissions in User Management.</p>
    <p style="text-align:center;margin:0 0 24px"><a href="{{ .ConfirmationURL }}" style="display:inline-block;background:#ea580c;color:#ffffff;text-decoration:none;font-weight:bold;font-size:15px;padding:14px 34px;border-radius:12px">Set my password</a></p>
    <p style="font-size:13px;line-height:1.6;color:#78716c;margin:0">This invite link works once and expires. If it stops working, ask the person who invited you to resend it from User Management.<br><br>If the button does not work, copy this link into your browser:<br><a href="{{ .ConfirmationURL }}" style="color:#ea580c;word-break:break-all">{{ .ConfirmationURL }}</a></p>
    <hr style="border:none;border-top:1px solid #fed7aa;margin:24px 0">
    <p style="font-size:12px;color:#a8a29e;text-align:center;margin:0">Swalekhani · Swinfosystems LLP<br>If you were not expecting this invite, ignore this email.</p>
  </div>
</div>
```

### 2.3 Reset password

Subject: `Reset your Swalekhani password`

```html
<div style="background:#fffaf3;padding:32px 16px;font-family:Arial,Helvetica,sans-serif;color:#2b2118">
  <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #fed7aa;border-radius:16px;padding:36px 32px">
    <img src="https://swalekhani.swinfosystems.tech/dashboard-logo.png" alt="Swalekhani" width="64" style="display:block;margin:0 auto 8px">
    <h1 style="text-align:center;font-size:24px;margin:0;color:#9a3412">Swalekhani</h1>
    <p style="text-align:center;margin:4px 0 0;color:#78716c;font-size:13px;letter-spacing:1px">LETTERS THAT GET ANSWERS</p>
    <hr style="border:none;border-top:3px solid #f97316;margin:24px 0">
    <h2 style="font-size:19px;margin:0 0 12px">Reset your password</h2>
    <p style="font-size:15px;line-height:1.6;margin:0 0 24px">We received a request to reset the password for {{ .Email }}. Tap the button below and choose a new password. Your campaigns, databases and letters stay exactly where you left them.</p>
    <p style="text-align:center;margin:0 0 24px"><a href="{{ .ConfirmationURL }}" style="display:inline-block;background:#ea580c;color:#ffffff;text-decoration:none;font-weight:bold;font-size:15px;padding:14px 34px;border-radius:12px">Set a new password</a></p>
    <p style="font-size:13px;line-height:1.6;color:#78716c;margin:0">This link works once and expires after a short time.<br><br>If the button does not work, copy this link into your browser:<br><a href="{{ .ConfirmationURL }}" style="color:#ea580c;word-break:break-all">{{ .ConfirmationURL }}</a></p>
    <hr style="border:none;border-top:1px solid #fed7aa;margin:24px 0">
    <p style="font-size:12px;color:#a8a29e;text-align:center;margin:0">Swalekhani · Swinfosystems LLP<br>If you did not ask for a reset, ignore this email — your password stays unchanged.</p>
  </div>
</div>
```

### 2.4 Magic link

Subject: `Your Swalekhani sign-in link`

```html
<div style="background:#fffaf3;padding:32px 16px;font-family:Arial,Helvetica,sans-serif;color:#2b2118">
  <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #fed7aa;border-radius:16px;padding:36px 32px">
    <img src="https://swalekhani.swinfosystems.tech/dashboard-logo.png" alt="Swalekhani" width="64" style="display:block;margin:0 auto 8px">
    <h1 style="text-align:center;font-size:24px;margin:0;color:#9a3412">Swalekhani</h1>
    <p style="text-align:center;margin:4px 0 0;color:#78716c;font-size:13px;letter-spacing:1px">LETTERS THAT GET ANSWERS</p>
    <hr style="border:none;border-top:3px solid #f97316;margin:24px 0">
    <h2 style="font-size:19px;margin:0 0 12px">Sign in to Swalekhani</h2>
    <p style="font-size:15px;line-height:1.6;margin:0 0 24px">Tap the button below to sign in as {{ .Email }}. No password needed this time.</p>
    <p style="text-align:center;margin:0 0 24px"><a href="{{ .ConfirmationURL }}" style="display:inline-block;background:#ea580c;color:#ffffff;text-decoration:none;font-weight:bold;font-size:15px;padding:14px 34px;border-radius:12px">Sign me in</a></p>
    <p style="font-size:13px;line-height:1.6;color:#78716c;margin:0">This link works once and expires after a short time.<br><br>If the button does not work, copy this link into your browser:<br><a href="{{ .ConfirmationURL }}" style="color:#ea580c;word-break:break-all">{{ .ConfirmationURL }}</a></p>
    <hr style="border:none;border-top:1px solid #fed7aa;margin:24px 0">
    <p style="font-size:12px;color:#a8a29e;text-align:center;margin:0">Swalekhani · Swinfosystems LLP<br>If you did not ask to sign in, ignore this email.</p>
  </div>
</div>
```

## 3. Test after saving

1. Dashboard → User Management → invite a fresh email.
2. Email should show Swalekhani logo, cream/orange design, and a
   **Set my password** button.
3. Button opens `/dashboard/set-password` (not the dashboard
   directly), asks password + confirm, then opens the dashboard
   with a welcome toast.
4. Sign out, sign in again with email + the password just set.
