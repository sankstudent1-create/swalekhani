'use client';

/** Relationship Manager (Phase 3): search every person across all
 *  databases, open their full record, keep notes, see email history,
 *  and jump into a campaign for them. */
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  getDashboardClient,
  resolveWorkspace,
  deptAllowed,
  type PeopleDatabase,
  type DbRow,
} from '@/lib/dashboard/client';
import styles from '../dashboard.module.css';
import { SectionScene } from '../mascot';
import {
  IconSearch, IconPaperPlane, IconPlus, IconPencil, IconTrash,
  IconSmartphone, IconMail, IconChat,
} from '../icons';
import { BrandLogo } from '../logo';
import { fmtDate, statusPill, peopleLabel } from '../format';
import { ConfirmDialog, toast, humanError, PageSkeleton, type ConfirmRequest, useMessageToasts } from '../ui';

interface PersonRef {
  db: PeopleDatabase;
  row: DbRow;
  name: string;
  key: string;
}

function personName(db: PeopleDatabase, row: DbRow): string {
  const col = db.columns.find((c) => /name/i.test(c.label)) ?? db.columns[0];
  return col ? row[col.key] || 'Unnamed' : 'Unnamed';
}

/** Contact details from the person's own row, when present. */
function personContact(db: PeopleDatabase, row: DbRow): { phone: string; email: string } {
  const phoneCol =
    db.columns.find((c) => c.type === 'phone') ??
    db.columns.find((c) => /phone|mobile|whatsapp|contact/i.test(c.label));
  const emailCol =
    db.columns.find((c) => c.type === 'email') ??
    db.columns.find((c) => /e-?mail/i.test(c.label));
  const phone = phoneCol ? (row[phoneCol.key] || '').trim() : '';
  const email = emailCol ? (row[emailCol.key] || '').trim() : '';
  return {
    phone: phone.replace(/\D/g, '').length >= 7 ? phone : '',
    email: email.includes('@') ? email : '',
  };
}

/** wa.me / tel number: digits only, 91 prefixed for 10-digit Indian numbers. */
function dialDigits(phone: string): string {
  const digits = phone.replace(/\D/g, '').replace(/^0+/, '');
  return digits.length === 10 ? `91${digits}` : digits;
}

function personKey(db: PeopleDatabase, row: DbRow): string {
  const emailCol = db.columns.find((c) => c.type === 'email');
  const email = emailCol ? (row[emailCol.key] || '').trim().toLowerCase() : '';
  return email || `${db.id}:${personName(db, row).toLowerCase()}`;
}

export default function PeoplePage() {
  const [databases, setDatabases] = useState<PeopleDatabase[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<PersonRef | null>(null);
  const [notes, setNotes] = useState<{ id: number; note: string; created_at: string }[]>([]);
  const [noteText, setNoteText] = useState('');
  const [history, setHistory] = useState<{ subject: string; status: string; created_at: string }[]>([]);
  const [error, setError] = useState('');
  useMessageToasts(error);
  const [editingNote, setEditingNote] = useState<number | null>(null);
  const [editText, setEditText] = useState('');
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get('q');
    if (q) setQuery(q);
    (async () => {
     try {
      const ws = await resolveWorkspace();
      const { data, error: err } = await getDashboardClient()
        .from('cd_databases')
        .select('*')
        .eq('user_id', ws?.ownerId ?? '')
        .order('created_at', { ascending: false });
      if (err) {
        setError(humanError(err, 'Could not load your people. Please try again.'));
        return;
      }
      setDatabases(((data as PeopleDatabase[]) ?? []).filter((x) => deptAllowed(ws, x.department)));
     } catch (err) {
      setError(humanError(err, 'Could not load your people. Please try again.'));
     } finally {
      setLoading(false);
     }
    })();
  }, []);

  const { people, matched } = useMemo(() => {
    const all: PersonRef[] = [];
    for (const db of databases) {
      for (const row of db.rows) {
        all.push({ db, row, name: personName(db, row), key: personKey(db, row) });
      }
    }
    const q = query.trim().toLowerCase();
    const hits = q
      ? all.filter((p) => Object.values(p.row).some((v) => v.toLowerCase().includes(q)))
      : all;
    return { people: hits.slice(0, 60), matched: hits.length };
  }, [databases, query]);

  const totalPeople = databases.reduce((n, d) => n + (d.row_count || 0), 0);

  async function openPerson(p: PersonRef) {
    setSelected(p);
    setNoteText('');
    setEditingNote(null);
    const supabase = getDashboardClient();
    const [
      { data: noteRows, error: notesErr },
      { data: sends, error: sendsErr },
    ] = await Promise.all([
      supabase
        .from('cd_people_notes')
        .select('id,note,created_at')
        .eq('user_id', (await resolveWorkspace())?.ownerId ?? '')
        .eq('person_key', p.key)
        .order('created_at', { ascending: false }),
      p.key.includes('@')
        ? supabase
            .from('cd_email_sends')
            .select('subject,status,created_at')
            .eq('recipient_email', p.key)
            .order('created_at', { ascending: false })
            .limit(10)
        : Promise.resolve({ data: [], error: null }),
    ]);
    if (notesErr) toast(humanError(notesErr, 'Could not load notes for this person.'), true);
    if (sendsErr) toast(humanError(sendsErr, 'Could not load email history.'), true);
    setNotes((noteRows as typeof notes) ?? []);
    setHistory((sends as typeof history) ?? []);
  }

  async function addNote() {
    if (!selected || !noteText.trim()) return;
    try {
      const supabase = getDashboardClient();
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) throw new Error('Please log in again.');
      const { data, error: err } = await supabase
        .from('cd_people_notes')
        .insert({
          user_id: (await resolveWorkspace())?.ownerId ?? auth.user.id,
          database_id: selected.db.id,
          person_key: selected.key,
          person_name: selected.name,
          note: noteText.trim(),
        })
        .select('id,note,created_at')
        .single();
      if (err) throw err;
      setNotes((cur) => [data as (typeof notes)[0], ...cur]);
      setNoteText('');
      toast('Note added.');
    } catch (err) {
      toast(humanError(err, 'Could not save note. Please try again.'), true);
    }
  }

  async function saveNote(id: number) {
    const text = editText.trim();
    if (!text) {
      toast('Note cannot be empty.', true);
      return;
    }
    const { error: err } = await getDashboardClient()
      .from('cd_people_notes')
      .update({ note: text })
      .eq('id', id);
    if (err) {
      toast(humanError(err, 'Could not update note. Please try again.'), true);
      return;
    }
    setNotes((cur) => cur.map((n) => (n.id === id ? { ...n, note: text } : n)));
    setEditingNote(null);
    toast('Note updated.');
  }

  function deleteNote(note: (typeof notes)[0]) {
    setConfirm({
      title: 'Delete this note?',
      body: `“${note.note}” will be removed from ${selected?.name ?? 'this person'}'s record. This cannot be undone.`,
      confirmLabel: 'Delete note',
      danger: true,
      onConfirm: async () => {
        const { error: err } = await getDashboardClient()
          .from('cd_people_notes')
          .delete()
          .eq('id', note.id);
        if (err) {
          toast(humanError(err, 'Could not delete note. Please try again.'), true);
          return;
        }
        setNotes((cur) => cur.filter((n) => n.id !== note.id));
        if (editingNote === note.id) setEditingNote(null);
        toast('Note deleted.');
      },
    });
  }

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: 'min(280px, 100%)' }}>
        <h1 className={styles.h1}>Relationship Manager</h1>
        <p className={styles.sub}>
          Every person from all your databases in one place{loading ? '' : <> — {peopleLabel(totalPeople)}</>}.
          Search, open a record, keep notes, see letter history.
        </p>
        </div>
        <SectionScene scene="people" />
      </div>
      {error && <div className={styles.error}>{error}</div>}

      <div className={styles.searchRow} style={{ marginBottom: 16 }}>
        <div className={styles.field} style={{ flex: '1 1 240px', minWidth: 0, maxWidth: 520, marginBottom: 0 }}>
          <label className={styles.label}>
            <IconSearch size={13} /> Search by name, village, phone, email, amount…
          </label>
          <input
            className={styles.input}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="e.g. John Smith, Example Village, 50000"
          />
        </div>
        {databases.length > 0 && (
          <span className={`${styles.pill} ${styles.pillNeutral}`} style={{ alignSelf: 'end' }}>
            {people.length} shown
          </span>
        )}
      </div>

      {loading ? (
        <PageSkeleton label="Loading your people…" cards={3} />
      ) : databases.length === 0 && !error ? (
        <div className={`${styles.card} ${styles.emptyState}`}>
          <BrandLogo size={84} />
          <p style={{ margin: '12px 0 16px' }}>
            No databases yet — import your people first, then everyone appears here in one place.
          </p>
          <Link href="/dashboard/databases" className={styles.btn}>
            Import your people
          </Link>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(min(300px,100%),1fr))', gap: 16, alignItems: 'start' }}>
          <div className={styles.card} style={{ padding: 10 }}>
            {people.length === 0 && (
              <div className={styles.emptyState} style={{ padding: '22px 14px' }}>
                <BrandLogo size={64} />
                <p style={{ margin: '10px 0 12px' }}>No person matches “{query}”.</p>
                <button className={`${styles.btnGhost} ${styles.btnSmall}`} onClick={() => setQuery('')}>
                  Clear search
                </button>
              </div>
            )}
            {people.map((p, i) => (
              <button
                key={`${p.db.id}-${i}`}
                onClick={() => openPerson(p)}
                style={{
                  display: 'flex', width: '100%', textAlign: 'left', gap: 12, alignItems: 'center',
                  padding: '10px 12px', border: 'none', borderRadius: 13, cursor: 'pointer',
                  background: selected === p ? 'var(--cd-accent-soft)' : 'transparent',
                  color: 'inherit', fontFamily: 'inherit',
                }}
              >
                <span className={styles.avatar} style={{ width: 38, height: 38 }}>
                  {p.name.charAt(0).toUpperCase()}
                </span>
                <span style={{ minWidth: 0, flex: 1 }}>
                  <strong style={{ display: 'block', fontSize: 14.5, overflowWrap: 'anywhere' }}>{p.name}</strong>
                  <span
                    className={styles.muted}
                    style={{ fontSize: 12, display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                  >
                    {p.db.name}
                    {p.key.includes('@') ? ` · ${p.key}` : ''}
                  </span>
                </span>
              </button>
            ))}
            {matched > 60 && (
              <p className={styles.muted} style={{ padding: '4px 12px' }}>
                Showing first 60 of {matched.toLocaleString('en-IN')} — refine search to find anyone.
              </p>
            )}
          </div>

          <div className={styles.card}>
            {!selected ? (
              <div className={styles.emptyState}>
                <BrandLogo size={84} />
                <p style={{ margin: '12px 0 0' }}>
                  Select a person to see their full record, notes and letter history.
                </p>
              </div>
            ) : (
              <>
                <h3 style={{ margin: '0 0 2px', fontSize: 19, overflowWrap: 'anywhere' }}>
                  {selected.name}
                </h3>
                <p className={styles.muted} style={{ marginTop: 0 }}>From {selected.db.name}</p>
                <div className={styles.tableWrap} style={{ marginBottom: 14 }}>
                  <table className={styles.table}>
                    <tbody>
                      {selected.db.columns.map((c) => (
                        <tr key={c.key}>
                          <th style={{ textTransform: 'none', letterSpacing: 0 }}>{c.label}</th>
                          <td style={{ whiteSpace: 'normal' }}>{selected.row[c.key] || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {(() => {
                  const contact = personContact(selected.db, selected.row);
                  const digits = contact.phone ? dialDigits(contact.phone) : '';
                  if (!contact.phone && !contact.email) return null;
                  return (
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
                      {contact.phone && (
                        <a href={`tel:+${digits}`} className={`${styles.btnGhost} ${styles.btnSmall}`}>
                          <IconSmartphone size={14} /> Call
                        </a>
                      )}
                      {contact.email && (
                        <a href={`mailto:${contact.email}`} className={`${styles.btnGhost} ${styles.btnSmall}`}>
                          <IconMail size={14} /> Email
                        </a>
                      )}
                      {contact.phone && (
                        <a
                          href={`https://wa.me/${digits}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={`${styles.btnGhost} ${styles.btnSmall}`}
                        >
                          <IconChat size={14} /> WhatsApp
                        </a>
                      )}
                    </div>
                  );
                })()}
                <Link
                  href={`/dashboard/campaigns?db=${selected.db.id}`}
                  className={`${styles.btn} ${styles.btnSmall}`}
                  style={{ marginBottom: 18 }}
                >
                  <IconPaperPlane size={14} /> Campaign for this database
                </Link>

                <h4 style={{ margin: '14px 0 8px' }}>Notes</h4>
                <div style={{ display: 'flex', gap: 8, marginBottom: 10, flexWrap: 'wrap' }}>
                  <input
                    className={styles.input}
                    style={{ flex: '1 1 180px', minWidth: 0 }}
                    value={noteText}
                    onChange={(e) => setNoteText(e.target.value)}
                    placeholder="e.g. Promised payment on 20th, visited office"
                    onKeyDown={(e) => e.key === 'Enter' && addNote()}
                  />
                  <button
                    className={`${styles.btn} ${styles.btnSmall}`}
                    onClick={addNote}
                    disabled={!noteText.trim()}
                    style={!noteText.trim() ? { opacity: 0.55, cursor: 'not-allowed' } : undefined}
                    title={noteText.trim() ? 'Add note' : 'Write a note first'}
                  >
                    <IconPlus size={14} /> Add
                  </button>
                </div>
                {!noteText.trim() && (
                  <p className={styles.muted} style={{ margin: '-4px 0 10px', fontSize: 12.5 }}>
                    Write a note above, then tap Add.
                  </p>
                )}
                {notes.length === 0 ? (
                  <div className={styles.emptyState} style={{ padding: '18px 14px' }}>
                    <BrandLogo size={60} />
                    <p style={{ margin: '10px 0 0' }}>
                      No notes yet for {selected.name} — add the first one above.
                    </p>
                  </div>
                ) : (
                  <ul style={{ margin: 0, padding: 0, listStyle: 'none', fontSize: 13.5, lineHeight: 1.6 }}>
                    {notes.map((n) => (
                      <li
                        key={n.id}
                        style={{
                          padding: '8px 0', borderBottom: '1px solid var(--cd-border)',
                          overflowWrap: 'anywhere',
                        }}
                      >
                        {editingNote === n.id ? (
                          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                            <input
                              className={styles.input}
                              style={{ flex: '1 1 180px', minWidth: 0 }}
                              value={editText}
                              onChange={(e) => setEditText(e.target.value)}
                              onKeyDown={(e) => e.key === 'Enter' && saveNote(n.id)}
                              autoFocus
                            />
                            <button
                              className={`${styles.btn} ${styles.btnSmall}`}
                              onClick={() => saveNote(n.id)}
                              disabled={!editText.trim()}
                              style={!editText.trim() ? { opacity: 0.55, cursor: 'not-allowed' } : undefined}
                            >
                              Save
                            </button>
                            <button
                              className={`${styles.btnGhost} ${styles.btnSmall}`}
                              onClick={() => setEditingNote(null)}
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start', flexWrap: 'wrap' }}>
                            <span style={{ flex: '1 1 180px', minWidth: 0 }}>
                              {n.note}{' '}
                              <span className={styles.muted}>({fmtDate(n.created_at)})</span>
                            </span>
                            <button
                              className={`${styles.btnGhost} ${styles.btnSmall}`}
                              onClick={() => { setEditingNote(n.id); setEditText(n.note); }}
                            >
                              <IconPencil size={13} /> Edit
                            </button>
                            <button
                              className={`${styles.btnGhost} ${styles.btnSmall}`}
                              onClick={() => deleteNote(n)}
                            >
                              <IconTrash size={13} /> Delete
                            </button>
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                )}

                <h4 style={{ margin: '18px 0 8px' }}>Email history</h4>
                {history.length === 0 ? (
                  <p className={styles.muted}>No campaign emails sent to this person yet.</p>
                ) : (
                  <ul style={{ margin: 0, padding: 0, listStyle: 'none', fontSize: 13.5, lineHeight: 1.6 }}>
                    {history.map((h, i) => (
                      <li
                        key={i}
                        style={{
                          display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center',
                          padding: '7px 0', borderBottom: '1px solid var(--cd-border)',
                        }}
                      >
                        <span style={{ flex: '1 1 160px', minWidth: 0, overflowWrap: 'anywhere' }}>
                          {h.subject || '(no subject)'}
                        </span>
                        <span
                          className={`${styles.pill} ${styles[statusPill(h.status)]}`}
                          style={{ textTransform: 'capitalize' }}
                        >
                          {h.status}
                        </span>
                        <span className={styles.muted} style={{ fontSize: 12.5 }}>
                          {fmtDate(h.created_at)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </div>
        </div>
      )}
      <ConfirmDialog request={confirm} onClose={() => setConfirm(null)} />
    </>
  );
}
