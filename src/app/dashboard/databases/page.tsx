'use client';

/** Manage Databases: import CSV/XLSX, view people table, delete. */
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  getDashboardClient,
  logUsage,
  parseCsv,
  parseSqlInserts,
  tableToDatabase,
  type PeopleDatabase,
} from '@/lib/dashboard/client';
import styles from '../dashboard.module.css';
import { IconUpload, IconSparkles, IconEye, IconRocket, IconTrash, IconDatabase } from '../icons';

const SAMPLE_CSV = `name,gender,phone,email,village,loan_amount,due_date,date_of_birth
Ramesh Patil,male,9876543210,ramesh@example.com,Gangamasla,50000,2025-06-15,1990-12-12
Sunita Deshmukh,female,9876543211,sunita@example.com,Majalgaon,25000,2026-01-10,1995-03-04
Amit Jadhav,male,9876543212,amit@example.com,Gangamasla,120000,2024-11-01,1988-07-21`;

export default function DatabasesPage() {
  const [databases, setDatabases] = useState<PeopleDatabase[]>([]);
  const [selected, setSelected] = useState<PeopleDatabase | null>(null);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const [sqlText, setSqlText] = useState('');
  const [showSql, setShowSql] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState('');

  async function load() {
    const { data, error: err } = await getDashboardClient()
      .from('cd_databases')
      .select('*')
      .order('created_at', { ascending: false });
    if (err) setError(err.message);
    else setDatabases((data as PeopleDatabase[]) ?? []);
  }
  useEffect(() => {
    load();
  }, []);

  async function saveDatabase(dbName: string, source: string, header: string[], data: string[][]) {
    const { columns, rows } = tableToDatabase(header, data);
    if (!columns.length || !rows.length)
      throw new Error('No data rows found. The first row must be column names like name, phone, email.');
    const supabase = getDashboardClient();
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) throw new Error('Please log in again.');
    const { data: inserted, error: err } = await supabase
      .from('cd_databases')
      .insert({
        user_id: auth.user.id,
        name: dbName || 'Imported database',
        source,
        columns,
        rows,
        row_count: rows.length,
      })
      .select('*')
      .single();
    if (err) throw err;
    await logUsage('database_imported');
    setNotice(
      `Imported ${rows.length} people with ${columns.length} columns (${columns
        .map((c) => c.label)
        .join(', ')}).`
    );
    setSelected(inserted as PeopleDatabase);
    await load();
  }

  async function onFile(file: File) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const dbName = name.trim() || file.name.replace(/\.[^.]+$/, '');
      if (/\.xlsx$/i.test(file.name)) {
        const readXlsxFile = (await import('read-excel-file/browser')).default;
        const sheets = await readXlsxFile(file);
        const sheet = sheets[0]?.data ?? [];
        const table = sheet.map((r) =>
          r.map((c) => (c instanceof Date ? c.toISOString().slice(0, 10) : String(c ?? '')))
        );
        await saveDatabase(dbName, 'xlsx', table[0] ?? [], table.slice(1));
      } else {
        const text = await file.text();
        const table = parseCsv(text);
        await saveDatabase(dbName, 'csv', table[0] ?? [], table.slice(1));
      }
      setName('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Import failed.');
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  async function loadSample() {
    const existing = databases.find((d) => d.name === 'Sample customers');
    if (existing) {
      setSelected(existing);
      setNotice('Sample data is already in your account — showing it below.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const table = parseCsv(SAMPLE_CSV);
      await saveDatabase('Sample customers', 'sample', table[0], table.slice(1));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load sample.');
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    if (confirmDelete !== id) {
      setConfirmDelete(id);
      return;
    }
    setConfirmDelete('');
    const { error: err } = await getDashboardClient().from('cd_databases').delete().eq('id', id);
    if (err) setError(err.message);
    else {
      if (selected?.id === id) setSelected(null);
      load();
    }
  }

  async function importSql() {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const { header, rows } = parseSqlInserts(sqlText);
      if (!rows.length)
        throw new Error(
          'No INSERT rows found. Paste SQL like: INSERT INTO customers (name, phone, email) VALUES (\'Ramesh\', \'98765\', \'r@example.com\');'
        );
      await saveDatabase(name.trim() || 'SQL import', 'sql', header, rows);
      setSqlText('');
      setName('');
      setShowSql(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'SQL import failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <h1 className={styles.h1}>Manage Databases</h1>
      <p className={styles.sub}>
        Import your people — customers, members, students — from CSV, Excel or SQL. First row should be
        column names like <code>name, phone, email, village, amount</code>.
      </p>
      {error && <div className={styles.error}>{error}</div>}
      {notice && <div className={styles.notice}>{notice}</div>}

      <div className={styles.card} style={{ marginBottom: 22 }}>
        <h2 style={{ marginTop: 0, fontSize: 18 }}>Import a database</h2>
        <div className={styles.row}>
          <div className={styles.field}>
            <label className={styles.label}>Database name (optional)</label>
            <input
              className={styles.input}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Bank customers 2026"
            />
          </div>
          <div className={styles.field} style={{ alignSelf: 'end', display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <input
              ref={fileRef}
              type="file"
              accept=".csv,.xlsx,text/csv"
              style={{ display: 'none' }}
              onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])}
            />
            <button className={styles.btn} disabled={busy} onClick={() => fileRef.current?.click()}>
              {busy ? 'Importing…' : <><IconUpload size={16} /> Import CSV / Excel</>}
            </button>
            <button className={styles.btnGhost} disabled={busy} onClick={loadSample}>
              <IconSparkles size={16} /> Try sample data
            </button>
            <button className={styles.btnGhost} disabled={busy} onClick={() => setShowSql((v) => !v)}>
              Import from SQL
            </button>
          </div>
        </div>
        {showSql && (
          <div style={{ marginTop: 16 }}>
            <div className={styles.field}>
              <label className={styles.label}>
                Paste SQL INSERT data (from MySQL / PostgreSQL / phpMyAdmin export)
              </label>
              <textarea
                className={`${styles.textarea} ${styles.mono}`}
                rows={6}
                value={sqlText}
                onChange={(e) => setSqlText(e.target.value)}
                placeholder={"INSERT INTO customers (name, phone, email, loan_amount) VALUES\n('Ramesh Patil', '9876543210', 'ramesh@example.com', 50000),\n('Sunita Deshmukh', '9876543211', 'sunita@example.com', 25000);"}
              />
            </div>
            <button className={styles.btn} disabled={busy || !sqlText.trim()} onClick={importSql}>
              {busy ? 'Importing…' : 'Import SQL data'}
            </button>
            <p className={styles.muted}>
              Direct live database connection is coming later — for now export INSERT statements
              from your system and paste them here. Your data stays in your account only.
            </p>
          </div>
        )}
        {!showSql && (
          <p className={styles.muted} style={{ margin: 0 }}>
            Your data stays in your account only — nobody else can see it.
          </p>
        )}
      </div>

      <div className={styles.grid} style={{ marginBottom: 22 }}>
        {databases.map((db) => (
          <div key={db.id} className={styles.card}>
            <h3 style={{ margin: '0 0 4px' }}>{db.name}</h3>
            <p className={styles.muted} style={{ margin: '0 0 12px' }}>
              {db.row_count} people · {db.columns.length} columns · {db.source.toUpperCase()}
              <br />
              {db.columns.map((c) => c.label).join(', ')}
            </p>
            <div className={styles.cardActions}>
              <button className={`${styles.btnGhost} ${styles.btnSmall}`} onClick={() => setSelected(db)}>
                <IconEye size={15} /> View
              </button>
              <Link href={`/dashboard/campaigns?db=${db.id}`} className={`${styles.btn} ${styles.btnSmall}`}>
                <IconRocket size={15} /> Campaign
              </Link>
              <button
                className={`${styles.btnGhost} ${styles.btnSmall}`}
                onClick={() => {
                  const esc = (v: string) => `"${String(v ?? '').replace(/"/g, '""')}"`;
                  const csv = [
                    db.columns.map((c) => esc(c.label)).join(','),
                    ...db.rows.map((r) => db.columns.map((c) => esc(r[c.key] ?? '')).join(',')),
                  ].join('\n');
                  const a = document.createElement('a');
                  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
                  a.download = `${db.name.replace(/[^\w-]+/g, '-')}.csv`;
                  a.click();
                }}
              >
                Export CSV
              </button>
              <button className={`${styles.btnGhost} ${styles.btnSmall}`} onClick={() => remove(db.id)}>
                <IconTrash /> {confirmDelete === db.id ? 'Tap again to delete' : 'Delete'}
              </button>
            </div>
          </div>
        ))}
        {databases.length === 0 && (
          <div className={`${styles.card} ${styles.emptyState}`}>
            <div className={`${styles.iconBadge} ${styles.iconTeal}`}><IconDatabase size={24} /></div>
            <p style={{ margin: 0 }}>No databases yet — import a CSV/Excel file or try the sample data.</p>
          </div>
        )}
      </div>

      {selected && (
        <>
          <h2 style={{ fontSize: 18 }}>
            {selected.name} — {selected.row_count} people
          </h2>
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  {selected.columns.map((c) => (
                    <th key={c.key}>
                      {c.label} <span className={styles.muted}>({c.type})</span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {selected.rows.slice(0, 100).map((row, i) => (
                  <tr key={i}>
                    {selected.columns.map((c) => (
                      <td key={c.key}>{row[c.key]}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {selected.rows.length > 100 && (
            <p className={styles.muted}>Showing first 100 of {selected.rows.length} people.</p>
          )}
        </>
      )}
    </>
  );
}
