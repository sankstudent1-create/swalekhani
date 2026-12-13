'use client';

/** My Templates library: saved letters, reuse in one click. */
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { getDashboardClient, type LetterTemplate } from '@/lib/dashboard/client';
import styles from '../dashboard.module.css';
import { IconRocket, IconTrash, IconSparkles } from '../icons';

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
      <div className={styles.pageHead}>
        <h1>My Templates</h1>
        <p>Your saved letters. One click loads a template into a new campaign.</p>
      </div>
      <div className={styles.field} style={{ maxWidth: 420 }}>
        <input
          className={styles.input}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search templates…"
        />
      </div>
      <div className={styles.grid}>
        {shown.map((t) => (
          <div key={t.id} className={styles.card}>
            <h3 style={{ margin: '0 0 4px' }}>{t.name}</h3>
            <p className={styles.muted} style={{ margin: '0 0 8px' }}>
              {t.category} · {t.lang === 'hi' ? 'हिंदी' : t.lang === 'mr' ? 'मराठी' : 'English'} ·{' '}
              {new Date(t.updated_at).toLocaleDateString('en-IN', {
                day: 'numeric', month: 'short', year: 'numeric',
              })}
            </p>
            <p style={{ margin: '0 0 6px', fontWeight: 650 }}>{t.subject || '(no subject)'}</p>
            <p className={styles.muted} style={{ margin: '0 0 14px' }}>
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
        {shown.length === 0 && (
          <div className={`${styles.card} ${styles.emptyState}`}>
            <div className={`${styles.iconBadge} ${styles.iconTeal}`}><IconSparkles size={24} /></div>
            <p style={{ margin: 0 }}>
              No templates yet. Write a letter in Create Campaign, then “Save this letter as
              template” — it will appear here for reuse.
            </p>
          </div>
        )}
      </div>
    </>
  );
}
