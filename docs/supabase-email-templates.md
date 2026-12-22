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
custom SMTP (Zoho, noreply-swalekhani@swinfosystems.tech) the mail
also stops coming from a Supabase address. Templates below brand
the body either way.

> **Redesigned 2026-12-22** — premium email design system (cream
> sheet, Georgia wordmark, one deep-saffron accent, bulletproof
> button, dark-mode + mobile rules), matching
> `src/lib/email-design.ts` used by every other Swalekhani email.
> **All four templates must be re-pasted in Supabase**
> (Authentication → Email Templates) for the new design to appear
> in live mail. Editing this doc alone does not change live mail.

### 2.1 Confirm signup

Subject: `Confirm your Swalekhani account`

```html
<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.0 Transitional//EN" "http://www.w3.org/TR/xhtml1/DTD/xhtml1-transitional.dtd">
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office" lang="en">
<head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<meta name="x-apple-disable-message-reformatting">
<title>Confirm your Swalekhani account</title>
<!--[if mso]><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml><![endif]-->
<style>body{margin:0;padding:0}img{border:0;height:auto;line-height:100%}table{border-collapse:collapse!important}a{color:#bc4309}
@media only screen and (max-width:640px){.sw-page{padding:16px 8px!important}.sw-sheet{padding:28px 22px!important;border-radius:14px!important}.sw-h1{font-size:23px!important}img{max-width:100%!important;height:auto!important}}
@media (prefers-color-scheme:dark){.sw-page{background:#171310!important}.sw-sheet{background:#221c16!important;border-color:#3a2f22!important}.sw-ink{color:#f3ead9!important}.sw-body{color:#e2d5bf!important}.sw-muted{color:#b3a284!important}.sw-faint{color:#8d7c62!important}.sw-hair{border-color:#3a2f22!important}.sw-soft{background:#2e2115!important}a{color:#f0a35e!important}}
</style></head>
<body class="sw-page" style="margin:0;padding:0;background:#f4eee1">
<div style="display:none;font-size:1px;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;mso-hide:all">Confirm your email and open your Swalekhani dashboard.&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="sw-page" style="background:#f4eee1"><tr><td align="center" class="sw-page" style="padding:36px 14px">
<!--[if mso]><table role="presentation" width="600" cellpadding="0" cellspacing="0"><tr><td><![endif]-->
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%"><tr>
<td class="sw-sheet" style="background:#fffdf8;border:1px solid #e7d9bf;border-radius:18px;padding:40px 44px;font-family:'Poppins','Segoe UI',-apple-system,BlinkMacSystemFont,Roboto,'Helvetica Neue',Arial,sans-serif;font-size:15.5px;line-height:1.68;color:#3f362c">
<div style="text-align:center">
<img src="https://swalekhani.swinfosystems.tech/dashboard-logo.png" alt="Swalekhani" width="58" height="58" style="display:block;margin:0 auto;object-fit:contain">
<div class="sw-ink" style="font-family:Georgia,'Times New Roman',serif;font-size:27px;font-weight:bold;color:#2b2118;margin-top:10px">Swalekhani</div>
<div class="sw-muted" style="font-size:10.5px;letter-spacing:.32em;text-transform:uppercase;color:#7c6f60;margin-top:5px">Letters that get answers</div>
</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:22px 0"><tr><td class="sw-hair" style="border-top:1px solid #e7d9bf;font-size:0;line-height:0">&nbsp;</td><td width="22" align="center" style="color:#b98a2f;font-size:9px;line-height:1">◆</td><td class="sw-hair" style="border-top:1px solid #e7d9bf;font-size:0;line-height:0">&nbsp;</td></tr></table>
<h1 class="sw-h1 sw-ink" style="font-family:Georgia,'Times New Roman',serif;font-size:25px;line-height:1.3;font-weight:bold;color:#2b2118;margin:0 0 16px">Confirm your account</h1>
<div class="sw-body" style="color:#3f362c">
<p class="sw-body" style="margin:0 0 15px;color:#3f362c">Welcome to Swalekhani, <strong>{{ .Email }}</strong>. Tap the button below to confirm your email and open your Creative Director dashboard — write once, reach everyone with print, PDF and email letters.</p><table role="presentation" cellpadding="0" cellspacing="0" align="center" style="margin:26px auto"><tr><td align="center" bgcolor="#bc4309" style="border-radius:999px"><!--[if mso]><v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" href="{{ .ConfirmationURL }}" style="width:240px;height:50px;v-text-anchor:middle" arcsize="50%" fillcolor="#bc4309" strokecolor="#bc4309"><v:textbox inset="0,0,0,0"><center style="font-family:Arial,sans-serif;font-size:15px;font-weight:bold;color:#ffffff">Confirm my account</center></v:textbox></v:roundrect><![endif]--><!--[if !mso]><!--><a href="{{ .ConfirmationURL }}" target="_blank" style="display:inline-block;background:#bc4309;color:#ffffff;font-family:'Poppins','Segoe UI',-apple-system,BlinkMacSystemFont,Roboto,'Helvetica Neue',Arial,sans-serif;font-size:15px;font-weight:bold;text-decoration:none;padding:15px 38px;border-radius:999px;mso-hide:all">Confirm my account</a><!--<![endif]--></td></tr></table><p class="sw-muted" style="font-size:13px;line-height:1.65;color:#7c6f60;margin:0">If the button does not work, copy this link into your browser:<br><a href="{{ .ConfirmationURL }}" style="color:#bc4309;word-break:break-all">{{ .ConfirmationURL }}</a></p>
</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:22px 0"><tr><td class="sw-hair" style="border-top:1px solid #e7d9bf;font-size:0;line-height:0">&nbsp;</td><td width="22" align="center" style="color:#b98a2f;font-size:9px;line-height:1">◆</td><td class="sw-hair" style="border-top:1px solid #e7d9bf;font-size:0;line-height:0">&nbsp;</td></tr></table>
<div class="sw-muted" style="text-align:center;font-size:12px;line-height:1.75;color:#7c6f60">
<span class="sw-ink" style="font-family:Georgia,'Times New Roman',serif;font-size:14px;font-weight:bold;color:#2b2118">Swalekhani</span> &nbsp;·&nbsp; Letters that get answers<br>
If you did not create this account, ignore this email.<br>
Questions? Write to <a href="mailto:advsanket01@gmail.com" style="color:#bc4309;text-decoration:none">advsanket01@gmail.com</a> &nbsp;·&nbsp; <a href="https://swalekhani.swinfosystems.tech" style="color:#bc4309;text-decoration:none">swalekhani.swinfosystems.tech</a><br>
<span class="sw-faint" style="color:#a3947f">Swinfosystems LLP</span>
</div>
</td></tr></table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr></table></body></html>
```

### 2.2 Invite user

Subject: `You are invited to Swalekhani — set your password`

```html
<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.0 Transitional//EN" "http://www.w3.org/TR/xhtml1/DTD/xhtml1-transitional.dtd">
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office" lang="en">
<head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<meta name="x-apple-disable-message-reformatting">
<title>You are invited to Swalekhani — set your password</title>
<!--[if mso]><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml><![endif]-->
<style>body{margin:0;padding:0}img{border:0;height:auto;line-height:100%}table{border-collapse:collapse!important}a{color:#bc4309}
@media only screen and (max-width:640px){.sw-page{padding:16px 8px!important}.sw-sheet{padding:28px 22px!important;border-radius:14px!important}.sw-h1{font-size:23px!important}img{max-width:100%!important;height:auto!important}}
@media (prefers-color-scheme:dark){.sw-page{background:#171310!important}.sw-sheet{background:#221c16!important;border-color:#3a2f22!important}.sw-ink{color:#f3ead9!important}.sw-body{color:#e2d5bf!important}.sw-muted{color:#b3a284!important}.sw-faint{color:#8d7c62!important}.sw-hair{border-color:#3a2f22!important}.sw-soft{background:#2e2115!important}a{color:#f0a35e!important}}
</style></head>
<body class="sw-page" style="margin:0;padding:0;background:#f4eee1">
<div style="display:none;font-size:1px;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;mso-hide:all">Set your password and open your Swalekhani workspace.&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="sw-page" style="background:#f4eee1"><tr><td align="center" class="sw-page" style="padding:36px 14px">
<!--[if mso]><table role="presentation" width="600" cellpadding="0" cellspacing="0"><tr><td><![endif]-->
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%"><tr>
<td class="sw-sheet" style="background:#fffdf8;border:1px solid #e7d9bf;border-radius:18px;padding:40px 44px;font-family:'Poppins','Segoe UI',-apple-system,BlinkMacSystemFont,Roboto,'Helvetica Neue',Arial,sans-serif;font-size:15.5px;line-height:1.68;color:#3f362c">
<div style="text-align:center">
<img src="https://swalekhani.swinfosystems.tech/dashboard-logo.png" alt="Swalekhani" width="58" height="58" style="display:block;margin:0 auto;object-fit:contain">
<div class="sw-ink" style="font-family:Georgia,'Times New Roman',serif;font-size:27px;font-weight:bold;color:#2b2118;margin-top:10px">Swalekhani</div>
<div class="sw-muted" style="font-size:10.5px;letter-spacing:.32em;text-transform:uppercase;color:#7c6f60;margin-top:5px">Letters that get answers</div>
</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:22px 0"><tr><td class="sw-hair" style="border-top:1px solid #e7d9bf;font-size:0;line-height:0">&nbsp;</td><td width="22" align="center" style="color:#b98a2f;font-size:9px;line-height:1">◆</td><td class="sw-hair" style="border-top:1px solid #e7d9bf;font-size:0;line-height:0">&nbsp;</td></tr></table>
<h1 class="sw-h1 sw-ink" style="font-family:Georgia,'Times New Roman',serif;font-size:25px;line-height:1.3;font-weight:bold;color:#2b2118;margin:0 0 16px">You are invited to a Swalekhani workspace</h1>
<div class="sw-body" style="color:#3f362c">
<p class="sw-body" style="margin:0 0 15px;color:#3f362c">Hello, you have been added as a team member on Swalekhani. Tap the button below, <strong>set your password</strong>, and your dashboard opens — with only the departments and tools allotted to you.</p><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 22px"><tr><td class="sw-soft sw-body" style="background:#fdf0e3;border:1px solid #e7d9bf;border-radius:12px;padding:16px 18px;font-size:14px;line-height:1.65;color:#3f362c"><strong>Your workspace owner controls your departments and permissions.</strong> If a database or sender profile is not visible in Campaigns, ask your owner to check your department and permissions in User Management.</td></tr></table><table role="presentation" cellpadding="0" cellspacing="0" align="center" style="margin:26px auto"><tr><td align="center" bgcolor="#bc4309" style="border-radius:999px"><!--[if mso]><v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" href="{{ .ConfirmationURL }}" style="width:240px;height:50px;v-text-anchor:middle" arcsize="50%" fillcolor="#bc4309" strokecolor="#bc4309"><v:textbox inset="0,0,0,0"><center style="font-family:Arial,sans-serif;font-size:15px;font-weight:bold;color:#ffffff">Set my password</center></v:textbox></v:roundrect><![endif]--><!--[if !mso]><!--><a href="{{ .ConfirmationURL }}" target="_blank" style="display:inline-block;background:#bc4309;color:#ffffff;font-family:'Poppins','Segoe UI',-apple-system,BlinkMacSystemFont,Roboto,'Helvetica Neue',Arial,sans-serif;font-size:15px;font-weight:bold;text-decoration:none;padding:15px 38px;border-radius:999px;mso-hide:all">Set my password</a><!--<![endif]--></td></tr></table><p class="sw-muted" style="font-size:13px;line-height:1.65;color:#7c6f60;margin:0">This invite link works once and expires. If it stops working, ask the person who invited you to resend it from User Management.<br><br>If the button does not work, copy this link into your browser:<br><a href="{{ .ConfirmationURL }}" style="color:#bc4309;word-break:break-all">{{ .ConfirmationURL }}</a></p>
</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:22px 0"><tr><td class="sw-hair" style="border-top:1px solid #e7d9bf;font-size:0;line-height:0">&nbsp;</td><td width="22" align="center" style="color:#b98a2f;font-size:9px;line-height:1">◆</td><td class="sw-hair" style="border-top:1px solid #e7d9bf;font-size:0;line-height:0">&nbsp;</td></tr></table>
<div class="sw-muted" style="text-align:center;font-size:12px;line-height:1.75;color:#7c6f60">
<span class="sw-ink" style="font-family:Georgia,'Times New Roman',serif;font-size:14px;font-weight:bold;color:#2b2118">Swalekhani</span> &nbsp;·&nbsp; Letters that get answers<br>
If you were not expecting this invite, ignore this email.<br>
Questions? Write to <a href="mailto:advsanket01@gmail.com" style="color:#bc4309;text-decoration:none">advsanket01@gmail.com</a> &nbsp;·&nbsp; <a href="https://swalekhani.swinfosystems.tech" style="color:#bc4309;text-decoration:none">swalekhani.swinfosystems.tech</a><br>
<span class="sw-faint" style="color:#a3947f">Swinfosystems LLP</span>
</div>
</td></tr></table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr></table></body></html>
```

### 2.3 Reset password

Subject: `Reset your Swalekhani password`

```html
<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.0 Transitional//EN" "http://www.w3.org/TR/xhtml1/DTD/xhtml1-transitional.dtd">
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office" lang="en">
<head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<meta name="x-apple-disable-message-reformatting">
<title>Reset your Swalekhani password</title>
<!--[if mso]><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml><![endif]-->
<style>body{margin:0;padding:0}img{border:0;height:auto;line-height:100%}table{border-collapse:collapse!important}a{color:#bc4309}
@media only screen and (max-width:640px){.sw-page{padding:16px 8px!important}.sw-sheet{padding:28px 22px!important;border-radius:14px!important}.sw-h1{font-size:23px!important}img{max-width:100%!important;height:auto!important}}
@media (prefers-color-scheme:dark){.sw-page{background:#171310!important}.sw-sheet{background:#221c16!important;border-color:#3a2f22!important}.sw-ink{color:#f3ead9!important}.sw-body{color:#e2d5bf!important}.sw-muted{color:#b3a284!important}.sw-faint{color:#8d7c62!important}.sw-hair{border-color:#3a2f22!important}.sw-soft{background:#2e2115!important}a{color:#f0a35e!important}}
</style></head>
<body class="sw-page" style="margin:0;padding:0;background:#f4eee1">
<div style="display:none;font-size:1px;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;mso-hide:all">Choose a new password for your Swalekhani account.&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="sw-page" style="background:#f4eee1"><tr><td align="center" class="sw-page" style="padding:36px 14px">
<!--[if mso]><table role="presentation" width="600" cellpadding="0" cellspacing="0"><tr><td><![endif]-->
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%"><tr>
<td class="sw-sheet" style="background:#fffdf8;border:1px solid #e7d9bf;border-radius:18px;padding:40px 44px;font-family:'Poppins','Segoe UI',-apple-system,BlinkMacSystemFont,Roboto,'Helvetica Neue',Arial,sans-serif;font-size:15.5px;line-height:1.68;color:#3f362c">
<div style="text-align:center">
<img src="https://swalekhani.swinfosystems.tech/dashboard-logo.png" alt="Swalekhani" width="58" height="58" style="display:block;margin:0 auto;object-fit:contain">
<div class="sw-ink" style="font-family:Georgia,'Times New Roman',serif;font-size:27px;font-weight:bold;color:#2b2118;margin-top:10px">Swalekhani</div>
<div class="sw-muted" style="font-size:10.5px;letter-spacing:.32em;text-transform:uppercase;color:#7c6f60;margin-top:5px">Letters that get answers</div>
</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:22px 0"><tr><td class="sw-hair" style="border-top:1px solid #e7d9bf;font-size:0;line-height:0">&nbsp;</td><td width="22" align="center" style="color:#b98a2f;font-size:9px;line-height:1">◆</td><td class="sw-hair" style="border-top:1px solid #e7d9bf;font-size:0;line-height:0">&nbsp;</td></tr></table>
<h1 class="sw-h1 sw-ink" style="font-family:Georgia,'Times New Roman',serif;font-size:25px;line-height:1.3;font-weight:bold;color:#2b2118;margin:0 0 16px">Reset your password</h1>
<div class="sw-body" style="color:#3f362c">
<p class="sw-body" style="margin:0 0 15px;color:#3f362c">We received a request to reset the password for <strong>{{ .Email }}</strong>. Tap the button below and choose a new password. Your campaigns, databases and letters stay exactly where you left them.</p><table role="presentation" cellpadding="0" cellspacing="0" align="center" style="margin:26px auto"><tr><td align="center" bgcolor="#bc4309" style="border-radius:999px"><!--[if mso]><v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" href="{{ .ConfirmationURL }}" style="width:240px;height:50px;v-text-anchor:middle" arcsize="50%" fillcolor="#bc4309" strokecolor="#bc4309"><v:textbox inset="0,0,0,0"><center style="font-family:Arial,sans-serif;font-size:15px;font-weight:bold;color:#ffffff">Set a new password</center></v:textbox></v:roundrect><![endif]--><!--[if !mso]><!--><a href="{{ .ConfirmationURL }}" target="_blank" style="display:inline-block;background:#bc4309;color:#ffffff;font-family:'Poppins','Segoe UI',-apple-system,BlinkMacSystemFont,Roboto,'Helvetica Neue',Arial,sans-serif;font-size:15px;font-weight:bold;text-decoration:none;padding:15px 38px;border-radius:999px;mso-hide:all">Set a new password</a><!--<![endif]--></td></tr></table><p class="sw-muted" style="font-size:13px;line-height:1.65;color:#7c6f60;margin:0">This link works once and expires after a short time.<br><br>If the button does not work, copy this link into your browser:<br><a href="{{ .ConfirmationURL }}" style="color:#bc4309;word-break:break-all">{{ .ConfirmationURL }}</a></p>
</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:22px 0"><tr><td class="sw-hair" style="border-top:1px solid #e7d9bf;font-size:0;line-height:0">&nbsp;</td><td width="22" align="center" style="color:#b98a2f;font-size:9px;line-height:1">◆</td><td class="sw-hair" style="border-top:1px solid #e7d9bf;font-size:0;line-height:0">&nbsp;</td></tr></table>
<div class="sw-muted" style="text-align:center;font-size:12px;line-height:1.75;color:#7c6f60">
<span class="sw-ink" style="font-family:Georgia,'Times New Roman',serif;font-size:14px;font-weight:bold;color:#2b2118">Swalekhani</span> &nbsp;·&nbsp; Letters that get answers<br>
If you did not ask for a reset, ignore this email — your password stays unchanged.<br>
Questions? Write to <a href="mailto:advsanket01@gmail.com" style="color:#bc4309;text-decoration:none">advsanket01@gmail.com</a> &nbsp;·&nbsp; <a href="https://swalekhani.swinfosystems.tech" style="color:#bc4309;text-decoration:none">swalekhani.swinfosystems.tech</a><br>
<span class="sw-faint" style="color:#a3947f">Swinfosystems LLP</span>
</div>
</td></tr></table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr></table></body></html>
```

### 2.4 Magic link

Subject: `Your Swalekhani sign-in link`

```html
<!DOCTYPE html PUBLIC "-//W3C//DTD XHTML 1.0 Transitional//EN" "http://www.w3.org/TR/xhtml1/DTD/xhtml1-transitional.dtd">
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office" lang="en">
<head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<meta name="x-apple-disable-message-reformatting">
<title>Your Swalekhani sign-in link</title>
<!--[if mso]><xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml><![endif]-->
<style>body{margin:0;padding:0}img{border:0;height:auto;line-height:100%}table{border-collapse:collapse!important}a{color:#bc4309}
@media only screen and (max-width:640px){.sw-page{padding:16px 8px!important}.sw-sheet{padding:28px 22px!important;border-radius:14px!important}.sw-h1{font-size:23px!important}img{max-width:100%!important;height:auto!important}}
@media (prefers-color-scheme:dark){.sw-page{background:#171310!important}.sw-sheet{background:#221c16!important;border-color:#3a2f22!important}.sw-ink{color:#f3ead9!important}.sw-body{color:#e2d5bf!important}.sw-muted{color:#b3a284!important}.sw-faint{color:#8d7c62!important}.sw-hair{border-color:#3a2f22!important}.sw-soft{background:#2e2115!important}a{color:#f0a35e!important}}
</style></head>
<body class="sw-page" style="margin:0;padding:0;background:#f4eee1">
<div style="display:none;font-size:1px;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;mso-hide:all">Tap to sign in to Swalekhani — no password needed this time.&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="sw-page" style="background:#f4eee1"><tr><td align="center" class="sw-page" style="padding:36px 14px">
<!--[if mso]><table role="presentation" width="600" cellpadding="0" cellspacing="0"><tr><td><![endif]-->
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%"><tr>
<td class="sw-sheet" style="background:#fffdf8;border:1px solid #e7d9bf;border-radius:18px;padding:40px 44px;font-family:'Poppins','Segoe UI',-apple-system,BlinkMacSystemFont,Roboto,'Helvetica Neue',Arial,sans-serif;font-size:15.5px;line-height:1.68;color:#3f362c">
<div style="text-align:center">
<img src="https://swalekhani.swinfosystems.tech/dashboard-logo.png" alt="Swalekhani" width="58" height="58" style="display:block;margin:0 auto;object-fit:contain">
<div class="sw-ink" style="font-family:Georgia,'Times New Roman',serif;font-size:27px;font-weight:bold;color:#2b2118;margin-top:10px">Swalekhani</div>
<div class="sw-muted" style="font-size:10.5px;letter-spacing:.32em;text-transform:uppercase;color:#7c6f60;margin-top:5px">Letters that get answers</div>
</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:22px 0"><tr><td class="sw-hair" style="border-top:1px solid #e7d9bf;font-size:0;line-height:0">&nbsp;</td><td width="22" align="center" style="color:#b98a2f;font-size:9px;line-height:1">◆</td><td class="sw-hair" style="border-top:1px solid #e7d9bf;font-size:0;line-height:0">&nbsp;</td></tr></table>
<h1 class="sw-h1 sw-ink" style="font-family:Georgia,'Times New Roman',serif;font-size:25px;line-height:1.3;font-weight:bold;color:#2b2118;margin:0 0 16px">Sign in to Swalekhani</h1>
<div class="sw-body" style="color:#3f362c">
<p class="sw-body" style="margin:0 0 15px;color:#3f362c">Tap the button below to sign in as <strong>{{ .Email }}</strong>. No password needed this time.</p><table role="presentation" cellpadding="0" cellspacing="0" align="center" style="margin:26px auto"><tr><td align="center" bgcolor="#bc4309" style="border-radius:999px"><!--[if mso]><v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" href="{{ .ConfirmationURL }}" style="width:240px;height:50px;v-text-anchor:middle" arcsize="50%" fillcolor="#bc4309" strokecolor="#bc4309"><v:textbox inset="0,0,0,0"><center style="font-family:Arial,sans-serif;font-size:15px;font-weight:bold;color:#ffffff">Sign me in</center></v:textbox></v:roundrect><![endif]--><!--[if !mso]><!--><a href="{{ .ConfirmationURL }}" target="_blank" style="display:inline-block;background:#bc4309;color:#ffffff;font-family:'Poppins','Segoe UI',-apple-system,BlinkMacSystemFont,Roboto,'Helvetica Neue',Arial,sans-serif;font-size:15px;font-weight:bold;text-decoration:none;padding:15px 38px;border-radius:999px;mso-hide:all">Sign me in</a><!--<![endif]--></td></tr></table><p class="sw-muted" style="font-size:13px;line-height:1.65;color:#7c6f60;margin:0">This link works once and expires after a short time.<br><br>If the button does not work, copy this link into your browser:<br><a href="{{ .ConfirmationURL }}" style="color:#bc4309;word-break:break-all">{{ .ConfirmationURL }}</a></p>
</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:22px 0"><tr><td class="sw-hair" style="border-top:1px solid #e7d9bf;font-size:0;line-height:0">&nbsp;</td><td width="22" align="center" style="color:#b98a2f;font-size:9px;line-height:1">◆</td><td class="sw-hair" style="border-top:1px solid #e7d9bf;font-size:0;line-height:0">&nbsp;</td></tr></table>
<div class="sw-muted" style="text-align:center;font-size:12px;line-height:1.75;color:#7c6f60">
<span class="sw-ink" style="font-family:Georgia,'Times New Roman',serif;font-size:14px;font-weight:bold;color:#2b2118">Swalekhani</span> &nbsp;·&nbsp; Letters that get answers<br>
If you did not ask to sign in, ignore this email.<br>
Questions? Write to <a href="mailto:advsanket01@gmail.com" style="color:#bc4309;text-decoration:none">advsanket01@gmail.com</a> &nbsp;·&nbsp; <a href="https://swalekhani.swinfosystems.tech" style="color:#bc4309;text-decoration:none">swalekhani.swinfosystems.tech</a><br>
<span class="sw-faint" style="color:#a3947f">Swinfosystems LLP</span>
</div>
</td></tr></table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr></table></body></html>
```

## 3. Test after saving

1. Dashboard → User Management → invite a fresh email.
2. Email should show Swalekhani logo, cream premium design, and a
   **Set my password** button.
3. Button opens `/dashboard/set-password` (not the dashboard
   directly), asks password + confirm, then opens the dashboard
   with a welcome toast.
4. Sign out, sign in again with email + the password just set.
