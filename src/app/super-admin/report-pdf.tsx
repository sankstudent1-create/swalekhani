/**
 * Report Centre PDF: direct-rendered, print-ready A4 reports for the
 * Super Admin. This is a real PDF document built with
 * @react-pdf/renderer (vector text/bars), NOT a printed web page.
 *
 * Palette (owner order: calm, professional, not much orange):
 * ink slate text, slate-muted secondary, soft cream accents, hairline
 * borders, one restrained deep-teal accent. Orange appears only as the
 * tiny dot in the Swalekhani wordmark.
 */
import React from 'react';
import { Document, Page, Text, View, StyleSheet, Font, pdf } from '@react-pdf/renderer';

export interface ReportKpi { value: string; label: string }
export interface ReportBar { label: string; value: number; max: number; suffix?: string }
export interface ReportTable { title?: string; heads: string[]; rows: string[][]; empty?: string }
export interface ReportSection {
  title: string;
  desc?: string;
  kpis?: ReportKpi[];
  bars?: ReportBar[];
  barsTitle?: string;
  tables?: ReportTable[];
  notes?: string[];
}
export interface ReportModel {
  title: string;
  subtitle: string;
  generatedAt: string;
  meta: string[];
  sections: ReportSection[];
  fileName: string;
}

// Poppins (public/fonts) carries Latin + the ₹ glyph; Noto Sans
// Devanagari is the glyph fallback for Hindi/Marathi names, same
// pattern as src/lib/dashboard/pdf.tsx. In the browser the fonts are
// fetched from our own origin; under Node (tests) they are read from
// the project public/ folder.
const FONT_BASE =
  typeof window !== 'undefined'
    ? `${window.location.origin}/fonts`
    : typeof process !== 'undefined' && typeof process.cwd === 'function'
      ? `${process.cwd()}/public/fonts`
      : '/fonts';
Font.register({
  family: 'ReportPoppins',
  fonts: [
    { src: `${FONT_BASE}/Poppins-Regular.ttf` },
    { src: `${FONT_BASE}/Poppins-SemiBold.ttf`, fontWeight: 600 },
    { src: `${FONT_BASE}/Poppins-Bold.ttf`, fontWeight: 'bold' },
  ],
});
Font.register({
  family: 'ReportDeva',
  fonts: [
    { src: `${FONT_BASE}/NotoSansDevanagari-Regular.ttf` },
    { src: `${FONT_BASE}/NotoSansDevanagari-Bold.ttf`, fontWeight: 'bold' },
  ],
});
const FONT = ['ReportPoppins', 'ReportDeva'] as unknown as string;

const INK = '#1f2a37';
const MUTED = '#5b6b7f';
const CREAM = '#faf7f0';
const HAIRLINE = '#e3ddd0';
const TEAL = '#0f766e';
const SLATE_HEAD = '#2f3e4f';
const TRACK = '#e9e3d3';

const s = StyleSheet.create({
  page: {
    paddingTop: 38,
    paddingBottom: 54,
    paddingHorizontal: 42,
    fontFamily: FONT,
    fontSize: 10,
    // NOTE: no lineHeight here — in @react-pdf/renderer 4.9 a Page-level
    // lineHeight silently drops the fixed footer (verified by render).
    // Line heights live on the individual text styles below.
    color: INK,
  },
  // --- Cover header band (page 1 only, flows with content) ---
  cover: {
    backgroundColor: CREAM,
    border: `0.7pt solid ${HAIRLINE}`,
    borderRadius: 6,
    paddingTop: 16,
    paddingBottom: 14,
    paddingHorizontal: 20,
    marginBottom: 22,
  },
  wordmarkRow: { flexDirection: 'row', alignItems: 'center' },
  wordmark: { fontSize: 15, fontWeight: 'bold', letterSpacing: 0.2, color: INK },
  wordmarkDot: {
    width: 6, height: 6, borderRadius: 3,
    backgroundColor: '#ea580c', marginLeft: 5, marginTop: 5,
  },
  coverKicker: {
    marginLeft: 'auto', fontSize: 7.5, fontWeight: 600,
    letterSpacing: 1.6, color: MUTED,
  },
  coverTitle: { fontSize: 20, fontWeight: 'bold', lineHeight: 1.25, marginTop: 12, color: INK },
  coverSubtitle: { fontSize: 10.5, lineHeight: 1.4, color: MUTED, marginTop: 4 },
  coverMeta: {
    marginTop: 12, paddingTop: 9,
    borderTop: `0.7pt solid ${HAIRLINE}`,
    fontSize: 8.5, color: MUTED,
  },
  // --- Sections ---
  sectionTitle: { fontSize: 13, fontWeight: 600, color: INK },
  sectionRule: { flexDirection: 'row', alignItems: 'center', marginTop: 6, marginBottom: 10 },
  sectionRuleAccent: { width: 28, height: 2, backgroundColor: TEAL },
  sectionRuleLine: { flex: 1, height: 0.7, backgroundColor: HAIRLINE, marginLeft: 8 },
  sectionDesc: { fontSize: 9.5, lineHeight: 1.45, color: MUTED, marginBottom: 12 },
  subHead: { fontSize: 10.5, fontWeight: 600, color: SLATE_HEAD, marginTop: 16, marginBottom: 8 },
  // --- KPI cards ---
  kpiRow: { flexDirection: 'row', marginBottom: 10 },
  kpiCard: {
    flex: 1,
    backgroundColor: CREAM,
    border: `0.7pt solid ${HAIRLINE}`,
    borderTop: `1.5pt solid ${TEAL}`,
    borderRadius: 4,
    paddingTop: 9,
    paddingBottom: 8,
    paddingHorizontal: 12,
  },
  kpiValue: { fontSize: 15, fontWeight: 600, lineHeight: 1.2, color: INK },
  kpiLabel: {
    fontSize: 7.5, fontWeight: 600, letterSpacing: 0.8,
    color: MUTED, marginTop: 3, textTransform: 'uppercase',
  },
  // --- Bars ---
  barRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 7 },
  barLabel: { width: '30%', fontSize: 9, color: INK, paddingRight: 10 },
  barTrack: { flex: 1, height: 7, backgroundColor: TRACK, borderRadius: 3.5 },
  barFill: { height: 7, backgroundColor: TEAL, borderRadius: 3.5 },
  barValue: { width: 86, fontSize: 9, fontWeight: 600, color: INK, textAlign: 'right' },
  // --- Tables ---
  table: { border: `0.7pt solid ${HAIRLINE}`, marginBottom: 6 },
  tableHeadRow: { flexDirection: 'row', backgroundColor: SLATE_HEAD },
  tableHeadCell: {
    fontSize: 8.5, fontWeight: 600, color: '#f5f1e8',
    paddingVertical: 6, paddingHorizontal: 7, lineHeight: 1.35,
  },
  tableRow: { flexDirection: 'row', borderTop: `0.5pt solid ${HAIRLINE}` },
  tableCell: {
    fontSize: 8.8, color: INK,
    paddingVertical: 5, paddingHorizontal: 7, lineHeight: 1.35,
  },
  tableEmpty: { fontSize: 9, color: MUTED, paddingVertical: 10, paddingHorizontal: 7 },
  // --- Notes ---
  noteRow: { flexDirection: 'row', marginTop: 4 },
  noteDot: { width: 14, fontSize: 9, color: TEAL },
  noteText: { flex: 1, fontSize: 9, lineHeight: 1.45, color: MUTED },
  // --- Footer (every page) ---
  footer: {
    position: 'absolute',
    bottom: 26,
    left: 42,
    right: 42,
    flexDirection: 'row',
    borderTop: `0.7pt solid ${HAIRLINE}`,
    paddingTop: 8,
    fontSize: 8,
    color: MUTED,
  },
});

function chunk<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

function formatBarValue(bar: ReportBar): string {
  const n = Number.isInteger(bar.value)
    ? bar.value.toLocaleString('en-IN')
    : bar.value.toLocaleString('en-IN', { maximumFractionDigits: 1 });
  return `${n}${bar.suffix ?? ''}`;
}

/**
 * Column weights from content: a column of long emails gets more room
 * than a column of counts, without the caller specifying widths.
 */
function columnWeights(table: ReportTable): number[] {
  return table.heads.map((head, col) => {
    let longest = head.length;
    for (const row of table.rows) {
      const cell = row[col] ?? '';
      if (cell.length > longest) longest = cell.length;
    }
    return Math.min(Math.max(longest, 6), 34);
  });
}

/**
 * Split rows into page-sized groups, each rendered with its own header
 * row, so long tables repeat their header as they flow.
 *
 * (react-pdf's `fixed` cannot do this: a fixed element repeats at the
 * same position on EVERY page of the document — verified by render —
 * so a mid-page table header would overlay later sections.)
 * Heights are estimated from text length vs. column width; a group is
 * packed to roughly one page of rows.
 */
function tableGroups(
  table: ReportTable,
  weights: number[],
): { rows: string[][]; height: number }[] {
  const totalWeight = weights.reduce((a, b) => a + b, 0) || 1;
  const contentWidth = 595 - 84; // A4 width minus page padding
  const rowHeight = (row: string[]) => {
    let lines = 1;
    row.forEach((cell, col) => {
      const colWidth = (weights[col] / totalWeight) * contentWidth - 14;
      const charsPerLine = Math.max(4, colWidth / 4.5);
      lines = Math.max(lines, Math.ceil((cell?.length ?? 0) / charsPerLine));
    });
    return lines * 11.9 + 10.5;
  };
  const groups: { rows: string[][]; height: number }[] = [];
  let current: string[][] = [];
  let height = 0;
  for (const row of table.rows) {
    const h = rowHeight(row);
    if (current.length > 0 && height + h > 630) {
      groups.push({ rows: current, height });
      current = [];
      height = 0;
    }
    current.push(row);
    height += h;
  }
  if (current.length > 0) groups.push({ rows: current, height });
  return groups;
}

function ReportTableView({ table }: { table: ReportTable }) {
  const weights = columnWeights(table);
  const groups = tableGroups(table, weights);
  let rowIndex = 0;
  return (
    <View>
      {table.title ? <Text style={s.subHead}>{table.title}</Text> : null}
      {table.rows.length === 0 ? (
        <View style={s.table}>
          <View style={s.tableHeadRow} wrap={false}>
            {table.heads.map((head, col) => (
              <Text key={col} style={{ ...s.tableHeadCell, flex: weights[col] }}>{head}</Text>
            ))}
          </View>
          <Text style={s.tableEmpty}>{table.empty ?? 'No records for this period.'}</Text>
        </View>
      ) : (
        groups.map((group, gi) => (
          <View key={gi} style={s.table}>
            {/* minPresenceAhead: a repeated header moves to the next page
                rather than orphaning at the bottom with a row or two;
                capped at the group's own height so small tables that
                fit in the remaining space are not pushed. */}
            <View
              style={s.tableHeadRow}
              wrap={false}
              minPresenceAhead={Math.min(200, group.height)}
            >
              {table.heads.map((head, col) => (
                <Text key={col} style={{ ...s.tableHeadCell, flex: weights[col] }}>{head}</Text>
              ))}
            </View>
            {group.rows.map((row) => {
              const zebra = rowIndex++ % 2 === 1;
              // Keep ordinary rows intact across page breaks; a row with
              // a very long cell is allowed to split rather than overflow.
              const keepIntact = row.every((cell) => (cell?.length ?? 0) < 180);
              return (
                <View
                  key={rowIndex}
                  wrap={!keepIntact}
                  style={{
                    ...s.tableRow,
                    backgroundColor: zebra ? CREAM : '#ffffff',
                  }}
                >
                  {table.heads.map((_, col) => (
                    <Text key={col} style={{ ...s.tableCell, flex: weights[col] }}>
                      {row[col] ?? ''}
                    </Text>
                  ))}
                </View>
              );
            })}
          </View>
        ))
      )}
    </View>
  );
}

function ReportSectionView({ section, breakBefore }: { section: ReportSection; breakBefore: boolean }) {
  return (
    <View break={breakBefore}>
      <Text style={s.sectionTitle}>{section.title}</Text>
      <View style={s.sectionRule}>
        <View style={s.sectionRuleAccent} />
        <View style={s.sectionRuleLine} />
      </View>
      {section.desc ? <Text style={s.sectionDesc}>{section.desc}</Text> : null}

      {section.kpis && section.kpis.length > 0
        ? chunk(section.kpis, 4).map((row, ri) => (
            <View key={ri} style={s.kpiRow} wrap={false}>
              {row.map((kpi, i) => (
                <View
                  key={i}
                  style={{ ...s.kpiCard, marginRight: i < row.length - 1 ? 10 : 0 }}
                >
                  <Text style={s.kpiValue}>{kpi.value}</Text>
                  <Text style={s.kpiLabel}>{kpi.label}</Text>
                </View>
              ))}
              {/* keep a short last row the same card width as full rows */}
              {row.length < 4 && (section.kpis?.length ?? 0) > 4
                ? Array.from({ length: 4 - row.length }).map((_, i) => (
                    <View key={`sp-${i}`} style={{ flex: 1, marginLeft: 10 }} />
                  ))
                : null}
            </View>
          ))
        : null}

      {section.bars && section.bars.length > 0 ? (
        <View>
          {section.barsTitle ? <Text style={s.subHead}>{section.barsTitle}</Text> : null}
          {section.bars.map((bar, i) => {
            const pct = bar.max > 0 ? Math.min(100, Math.max(0, (bar.value / bar.max) * 100)) : 0;
            return (
              <View key={i} style={s.barRow} wrap={false}>
                <Text style={s.barLabel}>{bar.label}</Text>
                <View style={s.barTrack}>
                  {pct > 0 ? <View style={{ ...s.barFill, width: `${pct}%` }} /> : null}
                </View>
                <Text style={s.barValue}>{formatBarValue(bar)}</Text>
              </View>
            );
          })}
        </View>
      ) : null}

      {section.tables?.map((table, i) => <ReportTableView key={i} table={table} />)}

      {section.notes && section.notes.length > 0 ? (
        <View style={{ marginTop: 10 }}>
          {section.notes.map((note, i) => (
            <View key={i} style={s.noteRow}>
              <Text style={s.noteDot}>•</Text>
              <Text style={s.noteText}>{note}</Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

export function ReportPdfDocument({ model }: { model: ReportModel }) {
  const metaLine = [model.generatedAt, ...model.meta].filter(Boolean).join('  ·  ');
  // Multi-section reports (e.g. Full MDR) start each section on a fresh
  // page; a single-section report flows straight after the cover band.
  const breakSections = model.sections.length > 1;
  return (
    <Document title={model.title} author="Swinfosystems LLP" creator="Swalekhani Super Admin">
      <Page size="A4" style={s.page}>
        {/* Fixed footer: repeats on every page. */}
        <View style={s.footer} fixed>
          <Text>Swinfosystems LLP · Swalekhani Super Admin</Text>
          <Text
            style={{ marginLeft: 'auto' }}
            render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`}
          />
        </View>

        <View style={s.cover} wrap={false}>
          <View style={s.wordmarkRow}>
            <Text style={s.wordmark}>Swalekhani</Text>
            <View style={s.wordmarkDot} />
            <Text style={s.coverKicker}>SUPER ADMIN</Text>
          </View>
          <Text style={s.coverTitle}>{model.title}</Text>
          {model.subtitle ? <Text style={s.coverSubtitle}>{model.subtitle}</Text> : null}
          {metaLine ? <Text style={s.coverMeta}>{metaLine}</Text> : null}
        </View>

        {model.sections.map((section, i) => (
          <ReportSectionView
            key={i}
            section={section}
            breakBefore={breakSections && i > 0}
          />
        ))}
      </Page>
    </Document>
  );
}

export async function downloadReportPdf(model: ReportModel): Promise<void> {
  const blob = await pdf(<ReportPdfDocument model={model} />).toBlob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = model.fileName.toLowerCase().endsWith('.pdf')
    ? model.fileName
    : `${model.fileName}.pdf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  // Revoke after the browser has taken the download.
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
