'use client';

/** My Templates library: saved letters, reuse in one click. */
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { getDashboardClient, type LetterTemplate } from '@/lib/dashboard/client';
import styles from '../dashboard.module.css';
import { IconRocket, IconTrash, IconSearch } from '../icons';
import { PenMascot } from '../mascot';
import { fmtDate, relTime } from '../format';

export default function TemplatesPage() {
  const [templates, setTemplates] = useState<LetterTemplate[]>([]);
  const [confirmDelete, setConfirmDelete] = useState('');
  const [search, setSearch] = useState('');

  useEffect(() => {
    (async () => {
      const { data } = await getDashboardClient()
        .from('cd_templates')
        .select('*')
        .order('updated_at', { ascending: false });
      setTemplates((data as LetterTemplate[]) ?? []);
    })();
  }, []);

  async function remove(id: string) {
    if (confirmDelete !== id) {
      setConfirmDelete(id);
      return;
    }
    setConfirmDelete('');
    await getDashboardClient().from('cd_templates').delete().eq('id', id);
    setTemplates((cur) => cur.filter((t) => t.id !== id));
  }

  const shown = templates.filter(
    (t) =>
      !search ||
      `${t.name} ${t.category} ${t.subject}`.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <>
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
            placeholder="Search by name, category or subject…"
          />
        </div>
        {templates.length > 0 && (
          <span className={`${styles.pill} ${styles.pillNeutral}`} style={{ alignSelf: 'end' }}>
            {shown.length} of {templates.length}
          </span>
        )}
      </div>
      <div className={styles.grid}>
        {shown.map((t) => (
          <div key={t.id} className={`${styles.card} ${styles.tile}`} style={{ minWidth: 0 }}>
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
                <IconRocket size={15} /> Use template
              </Link>
              <button className={`${styles.btnGhost} ${styles.btnSmall}`} onClick={() => remove(t.id)}>
                <IconTrash /> {confirmDelete === t.id ? 'Tap again to delete' : 'Delete'}
              </button>
            </div>
          </div>
        ))}
        {shown.length === 0 && templates.length === 0 && (
          <div className={`${styles.card} ${styles.emptyState}`}>
            <PenMascot size={84} />
            <p style={{ margin: '12px 0 16px' }}>
              No templates yet. Write a letter in Create Campaign, then “Save this letter as
              template” — it will appear here for reuse.
            </p>
            <Link href="/dashboard/campaigns" className={styles.btn}>
              <IconRocket size={15} /> Create a campaign
            </Link>
          </div>
        )}
        {shown.length === 0 && templates.length > 0 && (
          <div className={`${styles.card} ${styles.emptyState}`}>
            <PenMascot size={72} />
            <p style={{ margin: '12px 0 16px' }}>No template matches “{search}”.</p>
            <button className={styles.btnGhost} onClick={() => setSearch('')}>
              Clear search
            </button>
          </div>
        )}
      </div>
    </>
  );
}
