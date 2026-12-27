'use client';

/** Manage Databases: import CSV/XLSX/SQL, create manually, link a
 *  Google Sheet (re-syncable), spreadsheet-style editing of columns
 *  and rows, export, delete. Batch B (2026-12-16). People storage is
 *  cd_databases.columns/rows JSONB — no schema change needed for
 *  editing; only source_url (sheet re-sync) is a new column, handled
 *  tolerantly until dashboard-batch-b-schema.sql runs.
 *  Phase 8 (12a): per-database auto_sync toggle — on page load, a
 *  sheet database with auto-sync on and a last sync over 6 hours old
 *  re-syncs silently (toast reports the result). Tolerant until
 *  dashboard-phase8-features.sql runs. */
import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  CD_PLANS,
  dashboardApi,
  effectiveLimits,
  peopleCapacityText,
  type CdProfile,
  getDashboardClient,
  isMissingColumnError,
  logUsage,
  resolveWorkspace,
  deptAllowed,
  parseCsv,
  parseSqlInserts,
  slugKey,
  tableToDatabase,
  type DbColumn,
  type DbRow,
  type PeopleDatabase,
} from '@/lib/dashboard/client';
import styles from '../dashboard.module.css';
import { SectionScene } from '../mascot';
import { csvCell } from '@/lib/security/csv';
import {
  IconUpload, IconSparkles, IconEye, IconPaperPlane, IconTrash, IconSearch,
  IconPlus, IconCheck, IconLink, IconRefresh, IconTable, IconPencil, IconX,
} from '../icons';
import { BrandLogo } from '../logo';
import { fmtDate, fmtDateTime, relTime, peopleLabel } from '../format';
import { ConfirmDialog, toast, humanError, PageSkeleton, type ConfirmRequest, useMessageToasts } from '../ui';

const SAMPLE_CSV = `name,gender,phone,email,village,loan_amount,due_date,date_of_birth
John Smith,male,9000000001,john.smith@example.com,Example Village,50000,2025-06-15,1990-12-12
Jane Doe,female,9000000002,jane.doe@example.com,Sample Town,25000,2026-01-10,1995-03-04
Alex Brown,male,9000000003,alex.brown@example.com,Example Village,120000,2024-11-01,1988-07-21`;

const COLUMN_TYPES: DbColumn['type'][] = ['text', 'number', 'date', 'email', 'phone'];
const PAGE_SIZE = 25;

const DEPARTMENTS = ['Loan', 'KYC', 'Customer Management', 'Recovery', 'General'];
type DbRow2 = PeopleDatabase & { department?: string };
const deptOf = (d: { department?: string }) => (d.department || 'General').trim() || 'General';

/** Department picker: preset departments + custom name. */
function DepartmentSelect({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const custom = !DEPARTMENTS.includes(value);
  return (
    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
      <select className={styles.select} style={{ flex: '1 1 170px', width: 'auto' }}
        value={custom ? '__custom' : value} aria-label="Department"
        onChange={(e) => onChange(e.target.value === '__custom' ? '' : e.target.value)}>
        {DEPARTMENTS.map((d) => <option key={d} value={d}>{d}</option>)}
        <option value="__custom">Custom department…</option>
      </select>
      {custom && (
        <input className={styles.input} style={{ flex: '1 1 170px', width: 'auto' }}
          value={value} placeholder="Department name, e.g. Deposits"
          aria-label="Custom department name" onChange={(e) => onChange(e.target.value)} />
      )}
    </div>
  );
}

interface EditorDraft {
  id: string;
  name: string;
  department: string;
  columns: DbColumn[];
  rows: DbRow[];
  source: string;
  source_url?: string | null;
}

export default function DatabasesPage() {
  const [databases, setDatabases] = useState<DbRow2[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [newDept, setNewDept] = useState('General');
  const [deptFilter, setDeptFilter] = useState('All');
  const deptNoteShown = useRef(false);
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  useMessageToasts(error, notice);
  const fileRef = useRef<HTMLInputElement>(null);
  const [sqlText, setSqlText] = useState('');
  const [showSql, setShowSql] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState('');
  const [search, setSearch] = useState('');
  const [limits, setLimits] = useState(() => effectiveLimits(null));
  // Workspace-wide totals (before department filtering) for limits.
  const [totals, setTotals] = useState({ databases: 0, people: 0 });

  // Manual create
  const [showManual, setShowManual] = useState(false);
  const [manualCols, setManualCols] = useState<{ label: string; type: DbColumn['type'] }[]>([
    { label: 'Name', type: 'text' },
    { label: 'Phone', type: 'phone' },
    { label: 'Email', type: 'email' },
  ]);

  // Google Sheets / CSV URL
  const [showSheet, setShowSheet] = useState(false);
  const [sheetUrl, setSheetUrl] = useState('');
  const [confirmResync, setConfirmResync] = useState('');
  const [resyncBusy, setResyncBusy] = useState('');
  const [autoSyncBusy, setAutoSyncBusy] = useState('');
  // Auto-sync check runs once per page load, never in a loop.
  const autoSyncChecked = useRef(false);

  // Editor
  const [draft, setDraft] = useState<EditorDraft | null>(null);
  const editorRef = useRef<HTMLDivElement>(null);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [rowSearch, setRowSearch] = useState('');
  const [page, setPage] = useState(0);
  const [confirmColDelete, setConfirmColDelete] = useState('');
  const [confirmRowDelete, setConfirmRowDelete] = useState(-1);
  const [newColLabel, setNewColLabel] = useState('');
  const [newColType, setNewColType] = useState<DbColumn['type']>('text');
  const [confirmRequest, setConfirmRequest] = useState<ConfirmRequest | null>(null);
  const [dupBusy, setDupBusy] = useState('');

  // Effective plan: standard plan merged with custom_* overrides.
  const plan = {
    ...limits.plan,
    databases: limits.databases,
    people: limits.people,
    peoplePerDb: limits.peoplePerDb,
  };
  const totalPeople = totals.people;

  async function load(): Promise<{ list: DbRow2[]; planObj: (typeof CD_PLANS)[number] } | null> {
    try {
    const supabase = getDashboardClient();
    const ws = await resolveWorkspace();
    const { data: auth } = await supabase.auth.getUser();
    const ownerId = ws?.ownerId ?? auth.user?.id ?? '';
    const { data, error: err } = await supabase
      .from('cd_databases')
      .select('*')
      .eq('user_id', ownerId)
      .order('created_at', { ascending: false });
    if (err) {
      setLoadFailed(true);
      setError(humanError(err, 'Could not load. Please try again.'));
      return null;
    }
    setLoadFailed(false);
    const all = (data as DbRow2[]) ?? [];
    const list = all.filter((d) =>
      deptAllowed(ws, (d as { department?: string }).department)
    );
    setDatabases(list);
    setTotals({
      databases: all.length,
      people: all.reduce((n, d) => n + (d.row_count || 0), 0),
    });
    let planObj = { ...CD_PLANS[0] };
    if (ownerId) {
      // select('*'): custom_*/add-on columns may not exist yet.
      const { data: profile } = await supabase
        .from('cd_profiles')
        .select('*')
        .eq('id', ownerId)
        .maybeSingle();
      const eff = effectiveLimits(profile as Partial<CdProfile> | null);
      setLimits(eff);
      planObj = {
        ...eff.plan,
        databases: eff.databases,
        people: eff.people,
        peoplePerDb: eff.peoplePerDb,
      };
    }
    return { list, planObj };
    } catch (err) {
      setLoadFailed(true);
      setError(humanError(err, 'Could not load your databases. Please try again.'));
      return null;
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    (async () => {
      const loaded = await load();
      if (loaded) await maybeAutoSync(loaded.list, loaded.planObj);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Best-effort audit trail — never blocks or breaks the action. */
  async function audit(action: string, targetId: string, detail: Record<string, unknown>) {
    try {
      const supabase = getDashboardClient();
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) return;
      await supabase.from('cd_audit_log').insert({
        owner_id: (await resolveWorkspace())?.ownerId ?? auth.user.id, actor_id: auth.user.id,
        actor_email: auth.user.email ?? '', action,
        target_type: 'database', target_id: targetId, detail,
      });
    } catch { /* audit table may not exist yet */ }
  }

  function deptMigrationNote() {
    if (deptNoteShown.current) return;
    deptNoteShown.current = true;
    toast('Saved. Department tagging needs the one-time database update (dashboard-phase4-schema.sql) — it will start saving after that.');
  }

  /** Insert a database row, dropping columns the DB does not have
   *  yet (department = phase 4, source_url = batch B) and retrying. */
  async function insertDatabase(base: Record<string, unknown>) {
    const supabase = getDashboardClient();
    const body: Record<string, unknown> = { ...base };
    let droppedDept = false;
    for (let attempt = 0; attempt < 4; attempt++) {
      const res = await supabase.from('cd_databases').insert(body).select('*').single();
      if (!res.error) {
        if (droppedDept) deptMigrationNote();
        return res.data as DbRow2;
      }
      if (!isMissingColumnError(res.error)) throw res.error;
      const msg = String((res.error as { message?: string }).message ?? '');
      let dropped = false;
      for (const col of ['department', 'source_url', 'source_synced_at'])
        if (msg.includes(col) && col in body) {
          delete body[col]; dropped = true;
          if (col === 'department') droppedDept = true;
        }
      if (!dropped) throw res.error;
    }
    throw new Error('Could not save this database.');
  }

  function checkDatabaseLimit(
    additionalPeople = 0,
    counts: { databases: number; people: number } = totals,
    eff = limits
  ): string | null {
    if (counts.databases >= eff.databases)
      return `Your ${eff.plan.name} plan allows ${eff.databases} database${eff.databases === 1 ? '' : 's'} and you already have ${counts.databases}. Delete one or upgrade your plan to add more. Existing databases stay fully usable.`;
    if (additionalPeople > eff.peoplePerDb)
      return `Your ${eff.plan.name} plan allows ${eff.peoplePerDb.toLocaleString('en-IN')} people in one database, but this has ${additionalPeople.toLocaleString('en-IN')}. Split it into smaller databases or upgrade your plan.`;
    if (counts.people + additionalPeople > eff.people)
      return `Your ${eff.plan.name} plan allows ${eff.people.toLocaleString('en-IN')} people in total (you have ${counts.people.toLocaleString('en-IN')}). This would go over the limit — upgrade your plan or import fewer people.`;
    return null;
  }

  /** Fresh limit check right before creating a database (state may
   *  be stale). This page writes straight to Supabase (RLS); the
   *  sheet-import API enforces the same limits server-side for
   *  sheet imports. A failed check never blocks work. */
  async function freshDatabaseLimit(additionalPeople = 0): Promise<string | null> {
    try {
      const supabase = getDashboardClient();
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) return checkDatabaseLimit(additionalPeople);
      const ownerId = (await resolveWorkspace())?.ownerId ?? auth.user.id;
      const [profileRes, dbsRes] = await Promise.all([
        supabase.from('cd_profiles').select('*').eq('id', ownerId).maybeSingle(),
        supabase.from('cd_databases').select('row_count').eq('user_id', ownerId),
      ]);
      if (profileRes.error || dbsRes.error) return checkDatabaseLimit(additionalPeople);
      const eff = effectiveLimits(profileRes.data as Partial<CdProfile> | null);
      setLimits(eff);
      const rows = (dbsRes.data as { row_count: number }[]) ?? [];
      const counts = {
        databases: rows.length,
        people: rows.reduce((n, d) => n + (d.row_count || 0), 0),
      };
      setTotals(counts);
      return checkDatabaseLimit(additionalPeople, counts, eff);
    } catch {
      return checkDatabaseLimit(additionalPeople);
    }
  }

  function openEditor(db: DbRow2) {
    if (dirty && draft && draft.id !== db.id) {
      setError('You have unsaved changes in the editor below. Save or discard them first, then open another database.');
      return;
    }
    setDraft({
      id: db.id,
      name: db.name,
      department: deptOf(db),
      columns: db.columns.map((c) => ({ ...c })),
      rows: db.rows.map((r) => ({ ...r })),
      source: db.source,
      source_url: db.source_url ?? null,
    });
    setDirty(false);
    setRowSearch('');
    setPage(0);
    setConfirmColDelete('');
    // Editor renders below the cards — bring it into view so the
    // tap visibly does something (mobile especially).
    requestAnimationFrame(() => {
      editorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    setConfirmRowDelete(-1);
  }

  async function saveDatabase(
    dbName: string,
    source: string,
    header: string[],
    data: string[][],
    sourceUrl?: string
  ) {
    const { columns, rows } = tableToDatabase(header, data);
    if (!columns.length || !rows.length)
      throw new Error('No data rows found. The first row must be column names like name, phone, email.');
    const limitError = await freshDatabaseLimit(rows.length);
    if (limitError) throw new Error(limitError);
    const supabase = getDashboardClient();
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) throw new Error('Please log in again.');
    const base: Record<string, unknown> = {
      user_id: (await resolveWorkspace())?.ownerId ?? auth.user.id,
      name: dbName || 'Imported database',
      source,
      columns,
      rows,
      row_count: rows.length,
      department: newDept.trim() || 'General',
    };
    if (sourceUrl) {
      base.source_url = sourceUrl;
      base.source_synced_at = new Date().toISOString();
    }
    const inserted = await insertDatabase(base);
    const syncNote = sourceUrl && !inserted.source_url
      ? ' Note: re-sync needs the one-time database update (dashboard-batch-b-schema.sql) — until then, paste the sheet link again to refresh.'
      : '';
    audit('database.create', inserted.id, {
      name: inserted.name, source, people: rows.length,
      department: newDept.trim() || 'General',
    });
    await logUsage('database_imported');
    setNotice(
      `Imported ${peopleLabel(rows.length)} with ${columns.length} columns (${columns
        .map((c) => c.label)
        .join(', ')}).${syncNote}`
    );
    await load();
    openEditor(inserted);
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
      setError(humanError(err, 'Import failed.'));
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  async function loadSample() {
    const existing = databases.find((d) => d.name === 'Sample customers');
    if (existing) {
      openEditor(existing);
      setNotice('Sample data is already in your account — showing it below.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const table = parseCsv(SAMPLE_CSV);
      await saveDatabase('Sample customers', 'sample', table[0], table.slice(1));
    } catch (err) {
      setError(humanError(err, 'Could not load sample.'));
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
    const victim = databases.find((d) => d.id === id);
    const { error: err } = await getDashboardClient().from('cd_databases').delete().eq('id', id);
    if (err) { setError(err.message); toast(humanError(err, 'Could not delete this database.'), true); }
    else {
      audit('database.delete', id, {
        name: victim?.name, people: victim?.row_count,
        department: victim ? deptOf(victim) : '',
      });
      toast('Database deleted.');
      if (draft?.id === id) {
        setDraft(null);
        setDirty(false);
      }
      load();
    }
  }

  async function duplicateDatabase(db: DbRow2) {
    const rows = db.rows ?? [];
    const limitError = await freshDatabaseLimit(rows.length);
    if (limitError) {
      toast(limitError, true);
      setError(limitError);
      return;
    }
    setDupBusy(db.id);
    setError('');
    try {
      const supabase = getDashboardClient();
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) throw new Error('Please log in again.');
      // Copy the data, not the sheet link: a duplicate must never be
      // overwritten by re-syncing the original's Google Sheet.
      const inserted = await insertDatabase({
        user_id: (await resolveWorkspace())?.ownerId ?? auth.user.id,
        name: `${db.name} (copy)`,
        source: db.source,
        columns: db.columns.map((c) => ({ ...c })),
        rows: rows.map((r) => ({ ...r })),
        row_count: rows.length,
        department: deptOf(db),
      });
      audit('database.duplicate', inserted.id, { from: db.id, department: deptOf(db) });
      await load();
      toast(`Duplicated as “${inserted.name}” — ${peopleLabel(rows.length)} copied.`);
    } catch (err) {
      const msg = humanError(err, 'Could not duplicate this database.');
      toast(msg, true);
      setError(msg);
    } finally {
      setDupBusy('');
    }
  }

  /** Close/discard must never silently throw away unsaved edits. */
  function closeEditor(mode: 'close' | 'discard') {
    if (!draft) return;
    const doClose = () => {
      if (mode === 'discard') {
        const original = databases.find((d) => d.id === draft.id);
        if (original) {
          setDraft({
            id: original.id,
            name: original.name,
            department: deptOf(original),
            columns: original.columns.map((c) => ({ ...c })),
            rows: original.rows.map((r) => ({ ...r })),
            source: original.source,
            source_url: original.source_url ?? null,
          });
        } else setDraft(null);
      } else setDraft(null);
      setDirty(false);
    };
    if (!dirty) {
      doClose();
      return;
    }
    setConfirmRequest({
      title: 'Discard unsaved changes?',
      body: `“${draft.name}” has changes you have not saved. ${mode === 'close' ? 'Closing' : 'Discarding'} now will lose them. Press Cancel and tap “Save changes” to keep them.`,
      confirmLabel: 'Discard changes',
      danger: true,
      onConfirm: doClose,
    });
  }

  async function importSql() {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const { header, rows } = parseSqlInserts(sqlText);
      if (!rows.length)
        throw new Error(
          'No INSERT rows found. Paste SQL like: INSERT INTO customers (name, phone, email) VALUES (\'John Smith\', \'9000000001\', \'john.smith@example.com\');'
        );
      await saveDatabase(name.trim() || 'SQL import', 'sql', header, rows);
      setSqlText('');
      setName('');
      setShowSql(false);
    } catch (err) {
      setError(humanError(err, 'SQL import failed.'));
    } finally {
      setBusy(false);
    }
  }

  async function createManual() {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const cols = manualCols.filter((c) => c.label.trim());
      if (!name.trim()) throw new Error('Give the database a name in the Database name field above.');
      if (!cols.length) throw new Error('Add at least one column.');
      const limitError = await freshDatabaseLimit(0);
      if (limitError) throw new Error(limitError);
      const used = new Set<string>();
      const columns: DbColumn[] = cols.map((c) => ({
        key: slugKey(c.label, used),
        label: c.label.trim(),
        type: c.type,
      }));
      const supabase = getDashboardClient();
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) throw new Error('Please log in again.');
      const inserted = await insertDatabase({
        user_id: (await resolveWorkspace())?.ownerId ?? auth.user.id,
        name: name.trim(),
        source: 'manual',
        columns,
        rows: [],
        row_count: 0,
        department: newDept.trim() || 'General',
      });
      audit('database.create', inserted.id, {
        name: inserted.name, source: 'manual', department: newDept.trim() || 'General',
      });
      setNotice(`Database “${name.trim()}” created. Add people in the editor below, then Save.`);
      setName('');
      setShowManual(false);
      await load();
      openEditor(inserted);
    } catch (err) {
      setError(humanError(err, 'Could not create database.'));
    } finally {
      setBusy(false);
    }
  }

  async function importSheet() {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const res = await dashboardApi<{
        header: string[];
        rows: string[][];
        kind: string;
        sourceUrl: string;
      }>('/api/dashboard/sheet-import', {
        method: 'POST',
        body: JSON.stringify({ url: sheetUrl.trim() }),
      });
      await saveDatabase(
        name.trim() || (res.kind === 'google-sheet' ? 'Google Sheet import' : 'Online CSV import'),
        res.kind === 'google-sheet' ? 'google-sheet' : 'csv-url',
        res.header,
        res.rows,
        res.sourceUrl
      );
      setSheetUrl('');
      setName('');
      setShowSheet(false);
    } catch (err) {
      setError(humanError(err, 'Sheet import failed.'));
    } finally {
      setBusy(false);
    }
  }

  /** Shared re-sync core (manual + auto). Replaces rows/columns from
   *  the linked sheet and stamps source_synced_at. Department, name,
   *  source_url and auto_sync are deliberately NOT in the update, so
   *  they are preserved exactly as they were. */
  async function performResync(
    db: DbRow2,
    planObj: (typeof CD_PLANS)[number],
    totalPeopleNow: number
  ): Promise<{ columns: DbColumn[]; rows: DbRow[] }> {
    const res = await dashboardApi<{ header: string[]; rows: string[][] }>(
      '/api/dashboard/sheet-import',
      { method: 'POST', body: JSON.stringify({ url: db.source_url, databaseId: db.id }) }
    );
    const { columns, rows } = tableToDatabase(res.header, res.rows);
    if (!rows.length) throw new Error('The sheet now has no data rows. Nothing was changed.');
    if (rows.length > planObj.peoplePerDb)
      throw new Error(
        `Re-sync would put ${rows.length.toLocaleString('en-IN')} people in one database, over your ${planObj.name} plan limit of ${planObj.peoplePerDb.toLocaleString('en-IN')} per database. Nothing was changed.`
      );
    const others = totalPeopleNow - (db.row_count || 0);
    if (others + rows.length > planObj.people)
      throw new Error(
        `Re-sync would take you over your ${planObj.name} plan limit of ${planObj.people.toLocaleString('en-IN')} people. Nothing was changed.`
      );
    const supabase = getDashboardClient();
    let { data: updated, error: err } = await supabase
      .from('cd_databases')
      .update({
        columns,
        rows,
        row_count: rows.length,
        source_synced_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq('id', db.id)
      .select('id');
    if (err && isMissingColumnError(err)) {
      ({ data: updated, error: err } = await supabase
        .from('cd_databases')
        .update({ columns, rows, row_count: rows.length, updated_at: new Date().toISOString() })
        .eq('id', db.id)
        .select('id'));
    }
    if (err) throw err;
    // RLS can turn an update into a silent no-op (e.g. viewer role):
    // never report a sync that did not actually save.
    if (!updated?.length)
      throw new Error('Re-sync could not save — your role may not allow editing this database. Nothing was changed.');
    audit('database.resync', db.id, { name: db.name, people: rows.length, department: deptOf(db) });
    return { columns, rows };
  }

  async function resync(db: DbRow2) {
    if (!db.source_url) return;
    if (confirmResync !== db.id) {
      setConfirmResync(db.id);
      return;
    }
    setConfirmResync('');
    setResyncBusy(db.id);
    setError('');
    setNotice('');
    try {
      const { columns, rows } = await performResync(db, plan, totalPeople);
      setNotice(`Re-synced “${db.name}”: now ${peopleLabel(rows.length)}, ${columns.length} column${columns.length === 1 ? '' : 's'}.`);
      toast(`Re-synced “${db.name}” — ${peopleLabel(rows.length)}`);
      if (draft?.id === db.id) setDirty(false);
      await load();
      const fresh = { ...db, columns, rows, row_count: rows.length };
      openEditor(fresh);
    } catch (err) {
      setError(humanError(err, 'Re-sync failed. Your existing data is unchanged.'));
      toast(humanError(err, 'Re-sync failed. Your existing data is unchanged.'), true);
    } finally {
      setResyncBusy('');
    }
  }

  /** Phase 8 (12a): on page load, silently re-sync sheet databases
   *  whose auto-sync is on and whose last sync is over 6 hours old
   *  (or never recorded). One toast summarises the result; a failure
   *  leaves the existing rows untouched and says so. Runs once per
   *  page load — the guard ref stops reload() calls re-triggering it. */
  async function maybeAutoSync(list: DbRow2[], planObj: (typeof CD_PLANS)[number]) {
    if (autoSyncChecked.current) return;
    autoSyncChecked.current = true;
    const SIX_HOURS = 6 * 60 * 60 * 1000;
    const due = list.filter((db) => {
      if (!db.source_url || !db.auto_sync) return false;
      const last = db.source_synced_at ? new Date(db.source_synced_at).getTime() : NaN;
      return Number.isNaN(last) || Date.now() - last > SIX_HOURS;
    });
    if (!due.length) return;
    let total = list.reduce((n, d) => n + (d.row_count || 0), 0);
    const done: string[] = [];
    const failed: string[] = [];
    for (const db of due) {
      setResyncBusy(db.id);
      try {
        const { rows } = await performResync(db, planObj, total);
        total += rows.length - (db.row_count || 0);
        done.push(`“${db.name}” (${peopleLabel(rows.length)})`);
      } catch {
        failed.push(`“${db.name}”`);
      } finally {
        setResyncBusy('');
      }
    }
    if (done.length) {
      toast(`Auto-synced ${done.join(', ')} from Google Sheet.`);
      await load();
    }
    if (failed.length)
      toast(
        `Auto-sync could not refresh ${failed.join(', ')} — existing data is unchanged. Use Re-sync sheet to see the reason.`,
        true
      );
  }

  /** Phase 8 (12a) toggle. Optimistic; reverts with a clear toast if
   *  the phase-8 column does not exist yet. */
  async function toggleAutoSync(db: DbRow2, next: boolean) {
    if (autoSyncBusy) return;
    setAutoSyncBusy(db.id);
    setDatabases((cur) => cur.map((d) => (d.id === db.id ? { ...d, auto_sync: next } : d)));
    try {
      const { data: updated, error: err } = await getDashboardClient()
        .from('cd_databases')
        .update({ auto_sync: next })
        .eq('id', db.id)
        .select('id');
      if (err) throw err;
      if (!updated?.length)
        throw new Error('Your role does not allow changing this database’s auto-sync setting.');
      toast(
        next
          ? `Auto-sync on for “${db.name}” — it refreshes when you open this page and the last sync is over 6 hours old.`
          : `Auto-sync off for “${db.name}”.`
      );
    } catch (err) {
      setDatabases((cur) => cur.map((d) => (d.id === db.id ? { ...d, auto_sync: !next } : d)));
      toast(
        isMissingColumnError(err)
          ? 'Auto-sync needs the one-time database update (dashboard-phase8-features.sql) — ask the admin to run it, then this toggle will save.'
          : humanError(err, 'Could not save the auto-sync setting.'),
        true
      );
    } finally {
      setAutoSyncBusy('');
    }
  }

  /* ── Editor operations ─────────────────────────────────────── */
  const filteredRows = useMemo(() => {
    if (!draft) return [];
    const q = rowSearch.trim().toLowerCase();
    return draft.rows
      .map((row, index) => ({ row, index }))
      .filter(
        ({ row }) =>
          !q || draft.columns.some((c) => String(row[c.key] ?? '').toLowerCase().includes(q))
      );
  }, [draft, rowSearch]);
  const pageCount = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const safePage = Math.min(page, pageCount - 1);
  const pageRows = filteredRows.slice(safePage * PAGE_SIZE, safePage * PAGE_SIZE + PAGE_SIZE);

  function editDraft(next: EditorDraft) {
    setDraft(next);
    setDirty(true);
  }

  async function saveDraft() {
    if (!draft) return;
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const labels = draft.columns.map((c) => c.label.trim());
      if (!draft.name.trim()) throw new Error('Database name cannot be empty.');
      if (!draft.columns.length) throw new Error('Keep at least one column.');
      if (labels.some((l) => !l)) throw new Error('Every column needs a name.');
      const dup = labels.find(
        (l, i) => labels.findIndex((x) => x.toLowerCase() === l.toLowerCase()) !== i
      );
      if (dup) throw new Error(`Two columns are both named “${dup}”. Rename one of them.`);
      if (draft.rows.length > plan.peoplePerDb)
        throw new Error(
          `Your ${plan.name} plan allows ${plan.peoplePerDb.toLocaleString('en-IN')} people in one database. Remove some rows or upgrade your plan.`
        );
      const others = totalPeople - (databases.find((d) => d.id === draft.id)?.row_count || 0);
      if (others + draft.rows.length > plan.people)
        throw new Error(
          `Your ${plan.name} plan allows ${plan.people.toLocaleString('en-IN')} people in total. Remove some rows or upgrade your plan.`
        );
      const columns = draft.columns.map((c) => ({ ...c, label: c.label.trim() }));
      const updateBody: Record<string, unknown> = {
        name: draft.name.trim(),
        columns,
        rows: draft.rows,
        row_count: draft.rows.length,
        department: draft.department.trim() || 'General',
        updated_at: new Date().toISOString(),
      };
      let { error: err } = await getDashboardClient()
        .from('cd_databases').update(updateBody).eq('id', draft.id);
      if (err && isMissingColumnError(err)) {
        delete updateBody.department;
        ({ error: err } = await getDashboardClient()
          .from('cd_databases').update(updateBody).eq('id', draft.id));
        if (!err) deptMigrationNote();
      }
      if (err) throw err;
      audit('database.update', draft.id, {
        name: draft.name.trim(), people: draft.rows.length,
        department: draft.department.trim() || 'General',
      });
      setDraft({ ...draft, name: draft.name.trim(), columns });
      setDirty(false);
      // Refresh the card + totals immediately — never leave a stale
      // "0 people" on the card while the refetch runs.
      setDatabases((cur) => cur.map((d) => (d.id === draft.id
        ? { ...d, name: draft.name.trim(), columns, rows: draft.rows, row_count: draft.rows.length, department: draft.department.trim() || 'General', updated_at: new Date().toISOString() }
        : d)));
      setTotals((cur) => ({ ...cur, people: Math.max(0, others + draft.rows.length) }));
      setNotice(`Saved “${draft.name.trim()}” — ${peopleLabel(draft.rows.length)}, ${columns.length} column${columns.length === 1 ? '' : 's'}.`);
      await load();
    } catch (err) {
      setError(humanError(err, 'Could not save changes.'));
    } finally {
      setSaving(false);
    }
  }

  const departmentsPresent = Array.from(new Set(databases.map(deptOf)));
  const shown = databases.filter(
    (db) =>
      (deptFilter === 'All' || deptOf(db) === deptFilter) &&
      (!search.trim() ||
        `${db.name} ${deptOf(db)}`.toLowerCase().includes(search.trim().toLowerCase()))
  );

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: 'min(280px, 100%)' }}>
        <h1 className={styles.h1}>Manage Databases</h1>
        <p className={styles.sub}>
          Import your people — customers, members, students — from CSV, Excel, SQL or a Google
          Sheet, create a database manually, and edit everything like a spreadsheet. First row
          should be column names like <code>name, phone, email, village, amount</code>.
        </p>
        </div>
        <SectionScene scene="databases" />
      </div>
      {error && <div className={styles.error}>{error}</div>}
      {notice && (
        <div className={styles.notice}>
          <IconCheck size={17} />
          <span>{notice}</span>
        </div>
      )}

      {loading ? (
        <div style={{ marginBottom: 16 }}><PageSkeleton label="Loading your databases…" cards={3} /></div>
      ) : (
      <div
        className={styles.card}
        style={{ marginBottom: 16, display: 'flex', gap: 14, flexWrap: 'wrap', alignItems: 'center' }}
      >
        <div style={{ flex: '1 1 220px' }}>
          <strong>{plan.name} plan</strong>
          <div className={styles.muted} style={{ fontSize: 12.5 }}>
            {totals.databases} of {plan.databases} databases ·{' '}
            {totalPeople.toLocaleString('en-IN')} of {plan.people.toLocaleString('en-IN')} people in total
            <br />
            Capacity: {peopleCapacityText(plan.databases, plan.peoplePerDb, plan.people)} —
            each single database holds up to {plan.peoplePerDb.toLocaleString('en-IN')} people.
          </div>
          <div className={styles.usageTrack} style={{ marginTop: 8 }}>
            <div
              className={`${styles.usageFill} ${totals.databases >= plan.databases ? styles.usageFillHot : ''}`}
              style={{ width: `${Math.min(100, (totals.databases / plan.databases) * 100)}%` }}
            />
          </div>
        </div>
        <Link href="/dashboard/plan" className={`${styles.btnGhost} ${styles.btnSmall}`}>
          View plans
        </Link>
      </div>
      )}

      <div className={styles.card} style={{ marginBottom: 22 }}>
        <h2 style={{ marginTop: 0, fontSize: 18 }}>Add a database</h2>
        <div className={styles.field}>
          <label className={styles.label}>Department for the new database</label>
          <DepartmentSelect value={newDept} onChange={setNewDept} />
          <p className={styles.muted} style={{ margin: '6px 0 0' }}>
            Tag it to a department (Loan, KYC…). You as owner can use every department;
            department users only see their allotted ones. You can change it later in the editor.
          </p>
        </div>
        <div className={styles.row}>
          <div className={styles.field}>
            <label className={styles.label}>Database name{showManual ? ' *' : ' (optional)'}</label>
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
              {busy ? 'Working…' : <><IconUpload size={16} /> Import CSV / Excel</>}
            </button>
            <button
              className={styles.btnGhost}
              disabled={busy}
              onClick={() => { setShowSheet((v) => !v); setShowManual(false); setShowSql(false); }}
            >
              <IconLink size={16} /> Google Sheet link
            </button>
            <button
              className={styles.btnGhost}
              disabled={busy}
              onClick={() => { setShowManual((v) => !v); setShowSheet(false); setShowSql(false); }}
            >
              <IconTable size={16} /> Create manually
            </button>
            <button
              className={styles.btnGhost}
              disabled={busy}
              onClick={() => { setShowSql((v) => !v); setShowSheet(false); setShowManual(false); }}
            >
              Import from SQL
            </button>
            <button className={styles.btnGhost} disabled={busy} onClick={loadSample}>
              <IconSparkles size={16} /> Try sample data
            </button>
          </div>
        </div>

        {showSheet && (
          <div style={{ marginTop: 16 }}>
            <div className={styles.field}>
              <label className={styles.label}>Google Sheet link, sheet ID, or public CSV link</label>
              <input
                className={styles.input}
                value={sheetUrl}
                onChange={(e) => setSheetUrl(e.target.value)}
                placeholder="https://docs.google.com/spreadsheets/d/…/edit?usp=sharing"
              />
            </div>
            <div
              style={{
                background: 'var(--cd-warning-bg)', border: '1px solid var(--cd-warning)', borderRadius: 14,
                padding: '12px 15px', marginBottom: 14, fontSize: 13.5, lineHeight: 1.6, color: '#92400e',
              }}
            >
              <strong>Before you paste:</strong> in Google Sheets tap <strong>Share</strong> and
              set <strong>“Anyone with the link”</strong> to Viewer — or use File → Share →
              Publish to web. Private sheets cannot be read. The first row must be column names.
              After importing, a <strong>Re-sync</strong> button on the database refreshes the
              rows from the same sheet whenever you update it — or turn on{' '}
              <strong>Auto-sync</strong> on its card and it refreshes by itself when you open
              this page (if the last sync is over 6 hours old).
            </div>
            <button className={styles.btn} disabled={busy || !sheetUrl.trim()} onClick={importSheet}>
              <IconLink size={16} /> {busy ? 'Importing…' : 'Import from link'}
            </button>
          </div>
        )}

        {showManual && (
          <div style={{ marginTop: 16 }}>
            <p className={styles.muted} style={{ margin: '0 0 12px' }}>
              {name.trim()
                ? <>This database will be named <strong>“{name.trim()}”</strong> (from the Database name field above).</>
                : 'Type the database name in the Database name field above, then choose its columns here.'}
            </p>
            <label className={styles.label}>Columns</label>
            <div style={{ display: 'grid', gap: 9, marginBottom: 12 }}>
              {manualCols.map((c, i) => (
                <div key={i} style={{ display: 'flex', gap: 9, flexWrap: 'wrap' }}>
                  <input
                    className={styles.input}
                    style={{ flex: '2 1 180px', width: 'auto' }}
                    value={c.label}
                    placeholder={`Column ${i + 1} name, e.g. Village`}
                    aria-label={`Column ${i + 1} name`}
                    onChange={(e) =>
                      setManualCols((all) => all.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))
                    }
                  />
                  <select
                    className={styles.select}
                    style={{ flex: '1 1 130px', width: 'auto' }}
                    value={c.type}
                    aria-label={`Column ${i + 1} type`}
                    onChange={(e) =>
                      setManualCols((all) =>
                        all.map((x, j) => (j === i ? { ...x, type: e.target.value as DbColumn['type'] } : x))
                      )
                    }
                  >
                    {COLUMN_TYPES.map((t) => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className={`${styles.btnGhost} ${styles.btnSmall}`}
                    disabled={manualCols.length <= 1}
                    onClick={() => setManualCols((all) => all.filter((_, j) => j !== i))}
                    aria-label={`Remove column ${i + 1}`}
                  >
                    <IconX size={14} />
                  </button>
                </div>
              ))}
            </div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button
                type="button"
                className={styles.btnGhost}
                onClick={() => setManualCols((all) => [...all, { label: '', type: 'text' }])}
              >
                <IconPlus size={15} /> Add column
              </button>
              <button className={styles.btn} disabled={busy} onClick={createManual}>
                <IconTable size={16} /> {busy ? 'Creating…' : 'Create database'}
              </button>
            </div>
            <p className={styles.muted}>
              The database opens in the editor below — add people row by row, then Save.
            </p>
          </div>
        )}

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
                placeholder={"INSERT INTO customers (name, phone, email, loan_amount) VALUES\n('John Smith', '9000000001', 'john.smith@example.com', 50000),\n('Jane Doe', '9000000002', 'jane.doe@example.com', 25000);"}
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
        {!showSql && !showSheet && !showManual && (
          <p className={styles.muted} style={{ margin: 0 }}>
            Your data stays in your account only — nobody else can see it.
          </p>
        )}
      </div>

      {databases.length > 0 && (
        <div className={styles.searchRow} style={{ marginBottom: 16 }}>
          <div className={styles.field} style={{ flex: '1 1 220px', minWidth: 0, marginBottom: 0 }}>
            <label className={styles.label}>
              <IconSearch size={13} /> Search databases
            </label>
            <input
              className={styles.input}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search databases…" aria-label="Search by database name"
            />
          </div>
          <span className={`${styles.pill} ${styles.pillNeutral}`} style={{ alignSelf: 'end' }}>
            {shown.length} of {databases.length}
          </span>
        </div>
      )}

      {databases.length > 0 && (
        <div className={styles.filterChips} role="group" aria-label="Filter by department">
          {['All', ...departmentsPresent].map((d) => (
            <button key={d} type="button"
              className={`${styles.filterChip} ${deptFilter === d ? styles.filterChipOn : ''}`}
              aria-pressed={deptFilter === d} onClick={() => setDeptFilter(d)}>
              {d === 'All' ? 'All departments' : d}
            </button>
          ))}
        </div>
      )}

      <div className={styles.grid} style={{ marginBottom: 22 }}>
        {shown.map((db) => (
          <div
            key={db.id}
            className={styles.card}
            style={{ minWidth: 0, borderColor: draft?.id === db.id ? 'var(--cd-accent)' : undefined }}
          >
            <h3 style={{ margin: '0 0 8px', overflowWrap: 'anywhere' }}>{db.name}</h3>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
              <span className={`${styles.pill} ${styles.pillInfo}`}>
                {peopleLabel(db.row_count)}
              </span>
              <span className={`${styles.pill} ${styles.pillNeutral}`}>{db.columns.length} columns</span>
              <span className={`${styles.pill} ${styles.pillNeutral}`}>{db.source.toUpperCase()}</span>
              <span className={`${styles.pill} ${styles.pillInfo}`}>{deptOf(db)}</span>
              {db.source_url && (
                <span className={`${styles.pill} ${styles.pillSuccess}`}>
                  <IconLink size={11} /> linked sheet
                </span>
              )}
            </div>
            <p className={styles.muted} style={{ margin: '0 0 6px', overflowWrap: 'anywhere' }}>
              {db.columns.map((c) => c.label).join(', ')}
            </p>
            <p className={styles.muted} style={{ margin: '0 0 12px', fontSize: 12.5 }}>
              Created {fmtDate(db.created_at)}
              {db.updated_at ? ` · Updated ${relTime(db.updated_at)}` : ''}
            </p>
            {db.source_url && (
              <div style={{ margin: '0 0 12px' }}>
                <p className={styles.muted} style={{ margin: '0 0 8px', fontSize: 12.5 }}>
                  Last synced:{' '}
                  {db.source_synced_at
                    ? `${relTime(db.source_synced_at)} (${fmtDateTime(db.source_synced_at)})`
                    : 'never recorded'}
                </p>
                <label
                  style={{
                    display: 'flex', gap: 9, alignItems: 'flex-start',
                    fontSize: 13.5, fontWeight: 600, cursor: 'pointer',
                  }}
                >
                  <input
                    type="checkbox"
                    checked={Boolean(db.auto_sync)}
                    disabled={autoSyncBusy === db.id}
                    aria-label={`Auto-sync ${db.name} from its Google Sheet`}
                    onChange={(e) => toggleAutoSync(db, e.target.checked)}
                    style={{ width: 18, height: 18, marginTop: 1, accentColor: '#ea580c', flexShrink: 0 }}
                  />
                  <span>
                    Auto-sync from sheet
                    <span className={styles.muted} style={{ display: 'block', fontWeight: 400, fontSize: 12.5 }}>
                      Refreshes automatically when you open this page and the last sync is
                      over 6 hours old. Manual edits in this database are replaced, like Re-sync.
                    </span>
                  </span>
                </label>
              </div>
            )}
            {confirmResync === db.id && (
              <div
                style={{
                  background: 'var(--cd-warning-bg)', border: '1px solid var(--cd-warning)', borderRadius: 12,
                  padding: '10px 12px', marginBottom: 12, fontSize: 13, lineHeight: 1.55, color: '#92400e',
                }}
              >
                Re-sync replaces all {db.row_count.toLocaleString('en-IN')} rows in “{db.name}”
                with the current sheet contents. Any manual edits here will be lost.
              </div>
            )}
            <div className={styles.cardActions} style={{ flexWrap: 'wrap' }}>
              <button className={`${styles.btnGhost} ${styles.btnSmall}`} style={{ flex: '1 1 110px' }} disabled={resyncBusy === db.id} onClick={() => openEditor(db)}>
                <IconPencil size={15} /> View / edit
              </button>
              <Link href={`/dashboard/campaigns?db=${db.id}`} className={`${styles.btn} ${styles.btnSmall}`} style={{ flex: '1 1 110px' }}>
                <IconPaperPlane size={15} /> Campaign
              </Link>
              {db.source_url && (
                <button
                  className={`${styles.btnGhost} ${styles.btnSmall}`}
                  style={{ flex: '1 1 110px' }}
                  disabled={resyncBusy === db.id}
                  onClick={() => resync(db)}
                >
                  <IconRefresh size={15} />{' '}
                  {resyncBusy === db.id
                    ? 'Syncing…'
                    : confirmResync === db.id
                      ? 'Tap again to replace rows'
                      : 'Re-sync sheet'}
                </button>
              )}
              <button
                className={`${styles.btnGhost} ${styles.btnSmall}`}
                style={{ flex: '1 1 110px' }}
                onClick={() => {
                  const esc = csvCell; // incl. formula-injection prefix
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
              <button
                className={`${styles.btnGhost} ${styles.btnSmall}`}
                style={{ flex: '1 1 110px' }}
                disabled={dupBusy === db.id}
                onClick={() => duplicateDatabase(db)}
              >
                {dupBusy === db.id ? 'Duplicating…' : 'Duplicate'}
              </button>
              <button
                className={`${confirmDelete === db.id ? styles.btnDanger : styles.btnGhost} ${styles.btnSmall}`}
                style={{ flex: '1 1 110px' }}
                onClick={() => remove(db.id)}
              >
                <IconTrash /> {confirmDelete === db.id ? 'Tap again to delete' : 'Delete'}
              </button>
            </div>
          </div>
        ))}
        {!loading && !loadFailed && databases.length === 0 && (
          <div className={`${styles.card} ${styles.emptyState}`}>
            <BrandLogo size={84} />
            <p style={{ margin: '12px 0 16px' }}>
              No databases yet. Import your people from a CSV or Excel file above, link a
              Google Sheet, create one manually — or start with the sample data.
            </p>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
              <button className={styles.btn} disabled={busy} onClick={() => fileRef.current?.click()}>
                <IconUpload size={16} /> Import CSV / Excel
              </button>
              <button className={styles.btnGhost} disabled={busy} onClick={() => setShowManual(true)}>
                <IconTable size={16} /> Create manually
              </button>
              <button className={styles.btnGhost} disabled={busy} onClick={loadSample}>
                <IconSparkles size={16} /> Try sample data
              </button>
            </div>
          </div>
        )}
        {databases.length > 0 && shown.length === 0 && (
          <div className={`${styles.card} ${styles.emptyState}`}>
            <BrandLogo size={72} />
            <p style={{ margin: '12px 0 16px' }}>
              No database matches{search ? ` “${search}”` : ''}
              {deptFilter !== 'All' ? ` in ${deptFilter}` : ''}.
            </p>
            <button className={styles.btnGhost} onClick={() => { setSearch(''); setDeptFilter('All'); }}>
              Clear search + department
            </button>
          </div>
        )}
      </div>

      {draft && (
        <div ref={editorRef} className={styles.card} style={{ marginBottom: 22, scrollMarginTop: 76 }}>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'end', marginBottom: 14 }}>
            <div className={styles.field} style={{ flex: '1 1 240px', marginBottom: 0 }}>
              <label className={styles.label}>
                <IconEye size={13} /> Editing database — name
              </label>
              <input
                className={styles.input}
                value={draft.name}
                onChange={(e) => editDraft({ ...draft, name: e.target.value })}
              />
            </div>
            <div className={styles.field} style={{ flex: '1 1 220px', marginBottom: 0 }}>
              <label className={styles.label}>Department</label>
              <DepartmentSelect value={draft.department}
                onChange={(v) => editDraft({ ...draft, department: v })} />
            </div>
            <span className={`${styles.pill} ${dirty ? styles.pillWarning : styles.pillSuccess}`} style={{ marginBottom: 12 }}>
              {dirty ? 'Unsaved changes' : 'All changes saved'}
            </span>
            <span className={`${styles.pill} ${styles.pillNeutral}`} style={{ marginBottom: 12 }}>
              {peopleLabel(draft.rows.length)} · {draft.columns.length} column{draft.columns.length === 1 ? '' : 's'}
            </span>
          </div>

          <div style={{ display: 'flex', gap: 9, flexWrap: 'wrap', alignItems: 'end', marginBottom: 14 }}>
            <div className={styles.field} style={{ flex: '1 1 200px', marginBottom: 0 }}>
              <label className={styles.label}>
                <IconSearch size={13} /> Search people
              </label>
              <input
                className={styles.input}
                value={rowSearch}
                onChange={(e) => { setRowSearch(e.target.value); setPage(0); }}
                placeholder="Search rows…" aria-label="Search any column"
              />
            </div>
            <div className={styles.field} style={{ flex: '1 1 170px', marginBottom: 0 }}>
              <label className={styles.label}>New column name</label>
              <input
                className={styles.input}
                value={newColLabel}
                onChange={(e) => setNewColLabel(e.target.value)}
                placeholder="e.g. Village"
              />
            </div>
            <select
              className={styles.select}
              style={{ flex: '0 1 130px', width: 'auto' }}
              value={newColType}
              aria-label="New column type"
              onChange={(e) => setNewColType(e.target.value as DbColumn['type'])}
            >
              {COLUMN_TYPES.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
            <button
              type="button"
              className={styles.btnGhost}
              disabled={!newColLabel.trim()}
              onClick={() => {
                const used = new Set(draft.columns.map((c) => c.key));
                const col: DbColumn = {
                  key: slugKey(newColLabel, used),
                  label: newColLabel.trim(),
                  type: newColType,
                };
                editDraft({
                  ...draft,
                  columns: [...draft.columns, col],
                  rows: draft.rows.map((r) => ({ ...r, [col.key]: '' })),
                });
                setNewColLabel('');
              }}
            >
              <IconPlus size={15} /> Add column
            </button>
            <button
              type="button"
              className={styles.btnGhost}
              onClick={() => {
                const empty: DbRow = {};
                draft.columns.forEach((c) => { empty[c.key] = ''; });
                const rows = [...draft.rows, empty];
                editDraft({ ...draft, rows });
                setRowSearch('');
                setPage(Math.floor((rows.length - 1) / PAGE_SIZE));
                setConfirmRowDelete(-1);
              }}
            >
              <IconPlus size={15} /> Add person
            </button>
          </div>

          <p className={styles.muted} style={{ marginTop: 0 }}>
            Tap any cell to edit it. Renaming a column changes its heading only — merge fields
            like <code>{`{${draft.columns[0]?.key ?? 'name'}}`}</code> in your letters keep working.
            Nothing is stored until you press Save changes.
          </p>

          {draft.columns.length > 2 && (
            <p className={styles.sheetScrollHint}>Swipe sideways to see all columns →</p>
          )}
          <div className={styles.sheetWrap}>
            <table className={styles.sheetTable}>
              <thead>
                <tr>
                  <th className={styles.sheetRowNum}>#</th>
                  {draft.columns.map((col) => (
                    <th key={col.key}>
                      <input
                        className={styles.sheetHeadInput}
                        value={col.label}
                        aria-label={`Column name ${col.label}`}
                        onChange={(e) =>
                          editDraft({
                            ...draft,
                            columns: draft.columns.map((c) =>
                              c.key === col.key ? { ...c, label: e.target.value } : c
                            ),
                          })
                        }
                      />
                      <div style={{ display: 'flex', gap: 6, alignItems: 'center', padding: '2px 4px 0' }}>
                        <select
                          value={col.type}
                          aria-label={`Type of ${col.label}`}
                          style={{
                            fontSize: 11.5, borderRadius: 7, padding: '2px 4px',
                            border: '1px solid var(--cd-border)', background: 'var(--cd-surface)',
                            color: 'var(--cd-muted)', fontFamily: 'inherit',
                          }}
                          onChange={(e) =>
                            editDraft({
                              ...draft,
                              columns: draft.columns.map((c) =>
                                c.key === col.key
                                  ? { ...c, type: e.target.value as DbColumn['type'] }
                                  : c
                              ),
                            })
                          }
                        >
                          {COLUMN_TYPES.map((t) => (
                            <option key={t} value={t}>{t}</option>
                          ))}
                        </select>
                        <code className={styles.muted} style={{ fontSize: 11 }}>{`{${col.key}}`}</code>
                        <button
                          type="button"
                          className={`${styles.btnGhost} ${styles.btnSmall}`}
                          style={{ padding: '3px 8px', marginLeft: 'auto' }}
                          disabled={draft.columns.length <= 1}
                          title={`Delete column ${col.label}`}
                          onClick={() => {
                            if (confirmColDelete !== col.key) {
                              setConfirmColDelete(col.key);
                              return;
                            }
                            setConfirmColDelete('');
                            editDraft({
                              ...draft,
                              columns: draft.columns.filter((c) => c.key !== col.key),
                              rows: draft.rows.map((r) => {
                                const next = { ...r };
                                delete next[col.key];
                                return next;
                              }),
                            });
                          }}
                        >
                          <IconTrash size={13} />{' '}
                          {confirmColDelete === col.key ? 'Tap again: delete column + its data' : ''}
                        </button>
                      </div>
                    </th>
                  ))}
                  <th style={{ padding: 8 }}>
                    <span className={styles.muted} style={{ fontSize: 11.5 }}>Row</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {pageRows.map(({ row, index }) => (
                  <tr key={index}>
                    <td className={styles.sheetRowNum}>{index + 1}</td>
                    {draft.columns.map((col) => (
                      <td key={col.key}>
                        <input
                          className={styles.sheetCell}
                          value={row[col.key] ?? ''}
                          inputMode={col.type === 'number' ? 'decimal' : col.type === 'phone' ? 'tel' : col.type === 'email' ? 'email' : undefined}
                          aria-label={`${col.label}, person ${index + 1}`}
                          onChange={(e) =>
                            editDraft({
                              ...draft,
                              rows: draft.rows.map((r, j) =>
                                j === index ? { ...r, [col.key]: e.target.value } : r
                              ),
                            })
                          }
                        />
                      </td>
                    ))}
                    <td style={{ padding: '4px 8px', whiteSpace: 'nowrap' }}>
                      <button
                        type="button"
                        className={`${styles.btnGhost} ${styles.btnSmall}`}
                        style={{ padding: '5px 9px' }}
                        title={`Delete person ${index + 1}`}
                        onClick={() => {
                          if (confirmRowDelete !== index) {
                            setConfirmRowDelete(index);
                            return;
                          }
                          setConfirmRowDelete(-1);
                          editDraft({
                            ...draft,
                            rows: draft.rows.filter((_, j) => j !== index),
                          });
                        }}
                      >
                        <IconTrash size={13} />{' '}
                        {confirmRowDelete === index ? 'Tap again to delete' : ''}
                      </button>
                    </td>
                  </tr>
                ))}
                {pageRows.length === 0 && (
                  <tr>
                    <td colSpan={draft.columns.length + 2} style={{ padding: 22, textAlign: 'center' }}>
                      {draft.rows.length === 0 ? (
                        <>
                          <BrandLogo size={64} />
                          <p className={styles.muted} style={{ margin: '8px 0 0' }}>
                            No people yet — tap “Add person” above to add the first row.
                          </p>
                        </>
                      ) : (
                        <span className={styles.muted}>No person matches “{rowSearch}”.</span>
                      )}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', marginTop: 14 }}>
            <button className={styles.btn} disabled={!dirty || saving} onClick={saveDraft}>
              <IconCheck size={16} /> {saving ? 'Saving…' : 'Save changes'}
            </button>
            <button
              className={styles.btnGhost}
              disabled={!dirty || saving}
              onClick={() => closeEditor('discard')}
            >
              Discard changes
            </button>
            <button
              className={styles.btnGhost}
              disabled={saving}
              onClick={() => closeEditor('close')}
            >
              Close editor
            </button>
            <div className={styles.spacer} />
            {pageCount > 1 && (
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <button
                  className={`${styles.btnGhost} ${styles.btnSmall}`}
                  disabled={safePage <= 0}
                  onClick={() => setPage(safePage - 1)}
                >
                  Previous
                </button>
                <span className={styles.muted} style={{ fontSize: 13 }}>
                  Page {safePage + 1} of {pageCount} · {peopleLabel(filteredRows.length)}
                </span>
                <button
                  className={`${styles.btnGhost} ${styles.btnSmall}`}
                  disabled={safePage >= pageCount - 1}
                  onClick={() => setPage(safePage + 1)}
                >
                  Next
                </button>
              </div>
            )}
          </div>
        </div>
      )}
      <ConfirmDialog request={confirmRequest} onClose={() => setConfirmRequest(null)} />
    </>
  );
}
