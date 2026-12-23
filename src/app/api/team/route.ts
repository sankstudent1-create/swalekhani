/**
 * Team logins (Phase 4, 2026-12-20): the account owner (Creative
 * Director) invites department heads / staff / viewers. The invite
 * email is Supabase Auth email verification — the member sets their
 * own password from the invite link and lands in the dashboard
 * already linked to the owner via cd_team_members.
 *
 * Security: caller is validated with requireDashboardUser (their own
 * Bearer token). The service-role client is used only after that,
 * and every query is scoped to owner_id = caller id (or, for
 * 'activate', to the caller's own email). The service key never
 * leaves the server.
 *
 * Tolerant before supabase/dashboard-phase4-schema.sql runs: a
 * missing cd_team_members table returns a clear "not ready" message
 * instead of a 500.
 */
import { requireDashboardUser, serviceClient, apiError } from '@/lib/dashboard/server';
import {
  effectiveLimits,
  EXTRA_USER_PRICE_INR,
  type CdProfile,
} from '@/lib/dashboard/client';

const ROLES = ['department_head', 'staff', 'viewer'] as const;
const PERMISSION_KEYS = ['campaigns', 'databases', 'people', 'analytics', 'support', 'profiles'] as const;

/** Team seats come from effectiveLimits() (plan users incl. owner,
 *  minus the owner, plus extra_users add-ons) — no local table. */

type Body = {
  action?: string;
  memberId?: string;
  name?: string;
  email?: string;
  role?: string;
  departments?: unknown;
  permissions?: unknown;
  suspend?: boolean;
};

function cleanDepartments(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const out = value.map((d) => String(d).trim().slice(0, 60)).filter(Boolean);
  // Explicit ['All'] = every department. Empty = NO departments
  // (phase-5 security: never silently widen access).
  if (out.includes('All')) return ['All'];
  return [...new Set(out)].slice(0, 12);
}

function cleanPermissions(value: unknown): Record<string, boolean> {
  const src = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>;
  const out: Record<string, boolean> = {};
  for (const k of PERMISSION_KEYS) out[k] = src[k] === true;
  return out;
}

function cleanRole(value: unknown): string {
  return ROLES.includes(value as (typeof ROLES)[number]) ? String(value) : 'staff';
}

function isMissingTable(err: unknown): boolean {
  const m = String((err as { message?: string })?.message || err || '').toLowerCase();
  return (
    m.includes('cd_team_members') &&
    (m.includes('does not exist') || m.includes('could not find') || m.includes('schema cache'))
  );
}

const NOT_READY =
  'Team logins are not ready on this account yet. The Phase 4 setup (dashboard-phase4-schema.sql) has to be run once in Supabase first.';

export async function POST(req: Request) {
  try {
    const { userId, email: ownerEmail, emailConfirmedAt } = await requireDashboardUser(req);
    const body = (await req.json().catch(() => ({}))) as Body;
    const action = String(body.action || '');
    const db = serviceClient();

    /* ── Member first login: link auth user, mark active ─────────── */
    if (action === 'activate') {
      if (!emailConfirmedAt) {
        return Response.json({ member: null, error: 'Confirm your email first, then log in to join the workspace.' });
      }
      const email = ownerEmail.trim().toLowerCase();
      const cols = 'id, owner_id, role, departments, permissions, status';
      const [byId, byEmail] = await Promise.all([
        db.from('cd_team_members').select(cols).eq('user_id', userId).neq('status', 'suspended').limit(5),
        email
          ? db.from('cd_team_members').select(cols).eq('email', email).neq('status', 'suspended').limit(5)
          : Promise.resolve({ data: [], error: null }),
      ]);
      const rows = [...(byId.data ?? []), ...(byEmail.data ?? [])];
      const error = byId.error && byEmail.error ? byId.error : null;
      if (error) {
        if (isMissingTable(error)) return Response.json({ member: null, notReady: true });
        throw error;
      }
      const mine = (rows ?? []).filter((r) => r.owner_id !== userId);
      if (!mine.length) return Response.json({ member: null });
      const row = mine[0];
      await db
        .from('cd_team_members')
        .update({ user_id: userId, status: 'active', joined_at: new Date().toISOString() })
        .eq('id', row.id);
      return Response.json({ member: { ...row, status: 'active' } });
    }

    /* ── Everything below is owner-only ───────────────────────────── */
    if (!['invite', 'resend', 'update', 'suspend', 'remove'].includes(action)) {
      throw new Error('Unknown action.');
    }

    // select('*'): extra_users may not exist pre-migration.
    const { data: profile } = await db
      .from('cd_profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();
    const limits = effectiveLimits(profile as Partial<CdProfile> | null);
    const plan = limits.plan.name;
    const seatLimit = limits.teamUsers;

    async function ownMember(memberId: string) {
      const { data, error } = await db
        .from('cd_team_members')
        .select('*')
        .eq('id', memberId)
        .eq('owner_id', userId)
        .maybeSingle();
      if (error) {
        if (isMissingTable(error)) throw new Error(NOT_READY);
        throw error;
      }
      if (!data) throw new Error('That team member was not found in your account.');
      return data;
    }

    async function sendInvite(email: string, name: string): Promise<string> {
      // Returns '' on success, or a user-facing warning. The member
      // row is saved either way; the owner can resend.
      const origin = new URL(req.url).origin;
      const { data, error } = await db.auth.admin.inviteUserByEmail(email, {
        data: { full_name: name, invited_by: ownerEmail },
        // Invite link lands on set-password: the one-time session
        // alone must not drop them into the dashboard with no
        // password for next time.
        redirectTo: `${origin}/dashboard/set-password`,
      });
      if (!error && data.user) {
        await db
          .from('cd_team_members')
          .update({ user_id: data.user.id })
          .eq('owner_id', userId)
          .eq('email', email);
        return '';
      }
      const msg = String(error?.message || '').toLowerCase();
      if (msg.includes('already') && (msg.includes('registered') || msg.includes('exists'))) {
        // Existing Swalekhani account: link it directly, they just
        // log in with their normal password.
        const { data: list } = await db.auth.admin.listUsers({ perPage: 1000 });
        const existing = list?.users.find(
          (u) => (u.email || '').toLowerCase() === email.toLowerCase()
        );
        if (existing && existing.email_confirmed_at) {
          await db
            .from('cd_team_members')
            .update({ user_id: existing.id, status: 'active', joined_at: new Date().toISOString() })
            .eq('owner_id', userId)
            .eq('email', email);
          return 'This email already has a Swalekhani account, so no invite email was needed — they can log in with their existing password.';
        }
        if (existing) {
          return 'Member saved. Their existing account email is not confirmed yet — they must confirm it before workspace access activates.';
        }
      }
      console.error('[team invite]', error);
      return 'Member saved, but the invite email could not be sent. Use Resend invite to try again.';
    }

    if (action === 'invite') {
      const email = String(body.email || '').trim().toLowerCase();
      const name = String(body.name || '').trim().slice(0, 120);
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        throw new Error('Enter a valid email address for the team member.');
      }
      if (cleanDepartments(body.departments).length === 0) {
        throw new Error('Choose at least one department, or All departments.');
      }
      if (email === ownerEmail.toLowerCase()) {
        throw new Error('That is your own email — you already have full access as owner.');
      }
      if (seatLimit === 0) {
        throw new Error(
          'Your Free Trial plan includes 1 user (only you), so team logins are locked. Upgrade to Pro (3 users) to add department users.'
        );
      }
      const { count, error: countErr } = await db
        .from('cd_team_members')
        .select('id', { count: 'exact', head: true })
        .eq('owner_id', userId);
      if (countErr) {
        if (isMissingTable(countErr)) throw new Error(NOT_READY);
        throw countErr;
      }
      const { data: existing } = await db
        .from('cd_team_members')
        .select('id')
        .eq('owner_id', userId)
        .eq('email', email)
        .maybeSingle();
      if (!existing && (count ?? 0) >= seatLimit) {
        throw new Error(
          `Your ${plan} plan includes ${limits.users} users (you + ${seatLimit} team seat${seatLimit === 1 ? '' : 's'}) and all seats are full. ` +
            `Add an extra user for ₹${EXTRA_USER_PRICE_INR}/month, remove a member, or upgrade your plan. Existing members keep working.`
        );
      }
      const { data: member, error } = await db
        .from('cd_team_members')
        .upsert(
          {
            owner_id: userId,
            email,
            full_name: name,
            role: cleanRole(body.role),
            departments: cleanDepartments(body.departments),
            permissions: cleanPermissions(body.permissions),
            status: 'invited',
            invited_at: new Date().toISOString(),
          },
          { onConflict: 'owner_id,email' }
        )
        .select('*')
        .single();
      if (error) {
        if (isMissingTable(error)) throw new Error(NOT_READY);
        throw error;
      }
      const warning = await sendInvite(email, name);
      const { data: fresh } = await db
        .from('cd_team_members')
        .select('*')
        .eq('id', member.id)
        .maybeSingle();
      return Response.json({
        member: fresh ?? member,
        message: warning || `Invite sent to ${email}. They set their own password from the email link.`,
        warning: Boolean(warning),
      });
    }

    if (action === 'resend') {
      const member = await ownMember(String(body.memberId || ''));
      if (member.status === 'active') {
        return Response.json({
          member,
          message: 'This member is already active — they can log in normally, no invite needed.',
        });
      }
      await db
        .from('cd_team_members')
        .update({ status: 'invited', invited_at: new Date().toISOString() })
        .eq('id', member.id)
        .eq('owner_id', userId);
      const warning = await sendInvite(String(member.email), String(member.full_name || ''));
      return Response.json({
        message: warning || `Invite re-sent to ${member.email}.`,
        warning: Boolean(warning),
      });
    }

    if (action === 'update') {
      if (cleanDepartments(body.departments).length === 0) {
        throw new Error('Choose at least one department, or All departments.');
      }
      const member = await ownMember(String(body.memberId || ''));
      const { data: updated, error } = await db
        .from('cd_team_members')
        .update({
          full_name: String(body.name ?? member.full_name ?? '').trim().slice(0, 120),
          role: cleanRole(body.role ?? member.role),
          departments: cleanDepartments(body.departments),
          permissions: cleanPermissions(body.permissions),
        })
        .eq('id', member.id)
        .eq('owner_id', userId)
        .select('*')
        .single();
      if (error) throw error;
      return Response.json({
        member: updated,
        message: 'Access updated. It applies from their next page load.',
      });
    }

    if (action === 'suspend') {
      const member = await ownMember(String(body.memberId || ''));
      const suspend = body.suspend !== false;
      const { data: updated, error } = await db
        .from('cd_team_members')
        .update({ status: suspend ? 'suspended' : member.user_id ? 'active' : 'invited' })
        .eq('id', member.id)
        .eq('owner_id', userId)
        .select('*')
        .single();
      if (error) throw error;
      return Response.json({
        member: updated,
        message: suspend
          ? `${member.email} is suspended and can no longer open your workspace.`
          : `${member.email} can open your workspace again.`,
      });
    }

    // remove — deletes the membership only, never their auth account.
    const member = await ownMember(String(body.memberId || ''));
    const { error } = await db
      .from('cd_team_members')
      .delete()
      .eq('id', member.id)
      .eq('owner_id', userId);
    if (error) throw error;
    return Response.json({
      message: `${member.email} removed from your team. Their own Swalekhani account is untouched.`,
    });
  } catch (err) {
    return apiError(err);
  }
}
