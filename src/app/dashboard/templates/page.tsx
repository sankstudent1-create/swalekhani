'use client';

/** My Templates library: saved letters, reuse in one click.
 *  Edit updates the template in place; duplicate and delete are
 *  error-checked with toast feedback (no fake success). */
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { getDashboardClient, type LetterTemplate } from '@/lib/dashboard/client';
import styles from '../dashboard.module.css';
import { IconPaperPlane, IconTrash, IconSearch, IconLayers, IconPencil, IconRefresh } from '../icons';
import { BrandLogo } from '../logo';
import { Mascot } from '../mascot';
import { fmtDate, relTime } from '../format';
import { ConfirmDialog, toast, humanError, type ConfirmRequest } from '../ui';

const CATEGORIES = ['General', 'Loan & Bank', 'Birthday', 'Fees', 'Invitation', 'Welcome', 'Thank You', 'Notice'];

type EditDraft = { name: string; category: string; lang: string; subject: string; body: string };

export default function TemplatesPage() {
  const [templates, setTemplates] = useState<LetterTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [search, setSearch] = useState('');
  const [confirmReq, setConfirmReq] = useState<ConfirmRequest | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<EditDraft>({ name: '', category: 'General', lang: 'en', subject: '', body: '' });
  const [busy, setBusy] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await getDashboardClient()
      .from('cd_templates')
      .select('*')
      .order('updated_at', { ascending: false });
    setLoading(false);
    if (error) {
      setLoadError(humanError(error, 'Could not load your templates.'));
      return;
    }
    setLoadError('');
    setTemplates((data as LetterTemplate[]) ?? []);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  function startEdit(t: LetterTemplate) {
    setEditingId(t.id);
    setDraft({
      name: t.name,
      category: t.category || 'General',
      lang: t.lang || 'en',
      subject: t.subject || '',
      body: t.body || '',
    });
  }

  async function saveEdit(t: LetterTemplate) {
    if (!draft.name.trim()) {
      toast('Give the template a name first.', true);
      return;
    }
    if (!draft.subject.trim() && !draft.body.trim()) {
      toast('Write the letter first — subject and body are both empty.', true);
      return;
    }
    setBusy(`edit-${t.id}`);
    try {
      const { data, error } = await getDashboardClient()
        .from('cd_templates')
        .update({
          name: draft.name.trim(),
          category: draft.category,
          lang: draft.lang,
          subject: draft.subject,
          body: draft.body,
          updated_at: new Date().toISOString(),
        })
        .eq('id', t.id)
        .select('*')
        .single();
      if (error) throw error;
      setTemplates((cur) => cur.map((x) => (x.id === t.id ? (data as LetterTemplate) : x)));
      setEditingId(null);
      toast('Template updated');
    } catch (err) {
      toast(humanError(err, 'Could not update the template.'), true);
    } finally {
      setBusy('');
    }
  }

  async function duplicate(t: LetterTemplate) {
    if (busy) return;
    setBusy(`duplicate-${t.id}`);
    try {
      const { data, error } = await getDashboardClient()
        .from('cd_templates')
        .insert({
          owner_id: t.owner_id,
          name: `${t.name} (copy)`,
          category: t.category,
          subject: t.subject,
          body: t.body,
          lang: t.lang,
          updated_at: new Date().toISOString(),
        })
        .select('*')
        .single();
      if (error) throw error;
      setTemplates((cur) => [data as LetterTemplate, ...cur]);
      toast(`Template duplicated as “${(data as LetterTemplate).name}”`);
    } catch (err) {
      toast(humanError(err, 'Could not duplicate the template.'), true);
    } finally {
      setBusy('');
    }
  }

  function remove(t: LetterTemplate) {
    setConfirmReq({
      title: 'Delete this template?',
      body: `“${t.name}” will be removed from your template library. Campaigns already created from it stay as they are.`,
      confirmLabel: 'Delete template',
      danger: true,
      onConfirm: async () => {
        const { error } = await getDashboardClient()
          .from('cd_templates')
          .delete()
          .eq('id', t.id);
        if (error) {
          toast(humanError(error, 'Could not delete the template.'), true);
          return;
        }
        setTemplates((cur) => cur.filter((x) => x.id !== t.id));
        if (editingId === t.id) setEditingId(null);
        toast('Template deleted');
      },
    });
  }

  const shown = templates.filter(
    (t) =>
      !search ||
      `${t.name} ${t.category} ${t.subject}`.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <>
      <ConfirmDialog request={confirmReq} onClose={() => setConfirmReq(null)} />
      <h1 className={styles.h1}>My Templates</h1>
      <p className={styles.sub}>Your saved letters. One click loads a template into a new campaign.</p>
      <div className={styles.searchRow} style={{ marginBottom: 16 }}>
        <div className={styles.field} style={{ flex: '1 1 220px', minWidth: 0, maxWidth: 420, marginBottom: 0 }}>
          <label className={styles.label}>
            <IconSearch size={13} /> Search templates
          </label>
          <input
            className={styles.input}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search templates…" aria-label="Search templates by name, category or subject"
          />
        </div>
        {templates.length > 0 && (
          <span className={`${styles.pill} ${styles.pillNeutral}`} style={{ alignSelf: 'end' }}>
            {shown.length} of {templates.length}
          </span>
        )}
      </div>

      {loadError ? (
        <div className={`${styles.card} ${styles.emptyState}`}>
          <BrandLogo size={72} />
          <p style={{ margin: '12px 0 16px' }}>{loadError}</p>
          <button className={styles.btn} onClick={load} disabled={loading}>
            <IconRefresh size={15} /> {loading ? 'Loading…' : 'Try again'}
          </button>
        </div>
      ) : loading ? (
        <div className={`${styles.card} ${styles.emptyState}`}>
          <p style={{ margin: 0 }}>Loading your templates…</p>
        </div>
      ) : (
        <div className={styles.grid}>
          {shown.map((t) => (
            <div key={t.id} className={`${styles.card} ${styles.tile}`} style={{ minWidth: 0 }}>
              {editingId === t.id ? (
                <>
                  <div className={styles.field}>
                    <label className={styles.label}>Template name</label>
                    <input
                      className={styles.input}
                      value={draft.name}
                      onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                      placeholder="Template name"
                    />
                  </div>
                  <div className={styles.row} style={{ alignItems: 'end' }}>
                    <div className={styles.field} style={{ marginBottom: 0 }}>
                      <label className={styles.label}>Category</label>
                      <select
                        className={styles.select}
                        value={draft.category}
                        onChange={(e) => setDraft({ ...draft, category: e.target.value })}
                      >
                        {[...new Set([...CATEGORIES, draft.category])].map((c) => (
                          <option key={c}>{c}</option>
                        ))}
                      </select>
                    </div>
                    <div className={styles.field} style={{ marginBottom: 0 }}>
                      <label className={styles.label}>Language</label>
                      <select
                        className={styles.select}
                        value={draft.lang}
                        onChange={(e) => setDraft({ ...draft, lang: e.target.value })}
                      >
                        <option value="en">English</option>
                        <option value="hi">हिंदी</option>
                        <option value="mr">मराठी</option>
                      </select>
                    </div>
                  </div>
                  <div className={styles.field} style={{ marginTop: 12 }}>
                    <label className={styles.label}>Subject</label>
                    <input
                      className={styles.input}
                      value={draft.subject}
                      onChange={(e) => setDraft({ ...draft, subject: e.target.value })}
                      placeholder="Letter subject"
                    />
                  </div>
                  <div className={styles.field}>
                    <label className={styles.label}>Letter body</label>
                    <textarea
                      className={styles.textarea}
                      rows={8}
                      value={draft.body}
                      onChange={(e) => setDraft({ ...draft, body: e.target.value })}
                      placeholder="Dear {name}, …"
                    />
                  </div>
                  <div className={styles.cardActions}>
                    <button
                      className={`${styles.btn} ${styles.btnSmall}`}
                      onClick={() => saveEdit(t)}
                      disabled={busy === `edit-${t.id}`}
                    >
                      {busy === `edit-${t.id}` ? 'Saving…' : 'Save changes'}
                    </button>
                    <button
                      className={`${styles.btnGhost} ${styles.btnSmall}`}
                      onClick={() => setEditingId(null)}
                      disabled={busy === `edit-${t.id}`}
                    >
                      Cancel
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <h3 style={{ margin: '0 0 8px', overflowWrap: 'anywhere' }}>{t.name}</h3>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
                    {t.category && (
                      <span className={`${styles.pill} ${styles.pillInfo}`}>{t.category}</span>
                    )}
                    <span className={`${styles.pill} ${styles.pillNeutral}`}>
                      {t.lang === 'hi' ? 'हिंदी' : t.lang === 'mr' ? 'मराठी' : 'English'}
                    </span>
                  </div>
                  <p
                    className={styles.muted}
                    style={{ margin: '0 0 8px', fontSize: 12.5 }}
                    title={fmtDate(t.updated_at)}
                  >
                    Updated {relTime(t.updated_at)}
                  </p>
                  <p style={{ margin: '0 0 6px', fontWeight: 650, overflowWrap: 'anywhere' }}>{t.subject || '(no subject)'}</p>
                  <p className={styles.muted} style={{ margin: '0 0 14px', overflowWrap: 'anywhere' }}>
                    {t.body.slice(0, 160)}{t.body.length > 160 ? '…' : ''}
                  </p>
                  <div className={styles.cardActions}>
                    <Link
                      href={`/dashboard/campaigns?template=${t.id}`}
                      className={`${styles.btn} ${styles.btnSmall}`}
                    >
                      <IconPaperPlane size={15} /> Use template
                    </Link>
                    <button className={`${styles.btnGhost} ${styles.btnSmall}`} onClick={() => startEdit(t)}>
                      <IconPencil size={14} /> Edit
                    </button>
                    <button
                      className={`${styles.btnGhost} ${styles.btnSmall}`}
                      onClick={() => duplicate(t)}
                      disabled={busy === `duplicate-${t.id}`}
                    >
                      <IconLayers size={14} /> {busy === `duplicate-${t.id}` ? 'Duplicating…' : 'Duplicate'}
                    </button>
                    <button className={`${styles.btnDanger} ${styles.btnSmall}`} onClick={() => remove(t)}>
                      <IconTrash size={14} /> Delete
                    </button>
                  </div>
                </>
              )}
            </div>
          ))}
          {shown.length === 0 && templates.length === 0 && (
            <div className={`${styles.card} ${styles.emptyState}`}>
              <Mascot pose="writing" height={130} />
              <p style={{ margin: '12px 0 16px' }}>
                No templates yet. Write a letter in Create Campaign, then “Save this letter as
                template” — it will appear here for reuse.
              </p>
              <Link href="/dashboard/campaigns" className={styles.btn}>
                <IconPaperPlane size={15} /> Create a campaign
              </Link>
            </div>
          )}
          {shown.length === 0 && templates.length > 0 && (
            <div className={`${styles.card} ${styles.emptyState}`}>
              <BrandLogo size={72} />
              <p style={{ margin: '12px 0 16px' }}>No template matches “{search}”.</p>
              <button className={styles.btnGhost} onClick={() => setSearch('')}>
                Clear search
              </button>
            </div>
          )}
        </div>
      )}
    </>
  );
}
