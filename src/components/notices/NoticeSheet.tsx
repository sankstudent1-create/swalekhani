/** The one rendering of a public notice / press release, shared by
 *  the public page, the dashboard editor preview and print, so all
 *  three match exactly. Inline styles + one scoped <style> block
 *  (for markdown body children) keep it self-contained anywhere. */
import React from 'react';
import {
  formatNoticeDate, noticeBodyHtml, noticeExpired, noticeLabels,
  resolveNoticeText, NOTICE_FONT_STACK,
  type PublicNotice,
} from '@/lib/notices';
import { qrSvg } from '@/lib/qr';

export const NOTICE_BODY_CSS = `
.sw-notice-body{font-size:16.5px;line-height:1.78;overflow-wrap:anywhere}
.sw-notice-body p{margin:0 0 14px}
.sw-notice-body h2{font-size:21px;line-height:1.35;margin:24px 0 10px}
.sw-notice-body h3{font-size:18px;line-height:1.4;margin:20px 0 8px}
.sw-notice-body ul{margin:0 0 14px;padding-left:22px}
.sw-notice-body li{margin-bottom:6px}
.sw-notice-qr svg{width:100%;height:100%;display:block}
@media print{.sw-notice-sheet{border:none!important;box-shadow:none!important;border-radius:0!important;padding:0!important}}
`;

const ink = '#27303a';
const muted = '#68707c';
const accent = '#b3541e';
const line = '#e7dccb';

export default function NoticeSheet({
  notice, lang, qrUrl,
}: {
  notice: PublicNotice;
  lang?: string;
  /** When given, a scan-to-open QR block is shown in the footer. */
  qrUrl?: string;
}) {
  const text = resolveNoticeText(notice, lang);
  const L = noticeLabels(text.lang);
  const isPress = notice.type === 'press';
  const lh = notice.letterhead && typeof notice.letterhead === 'object' ? notice.letterhead : null;
  const org = lh?.organisation || notice.organisation || '';
  const hasLetterhead = Boolean(lh && (org || lh.logo_url || lh.header_text || lh.header_image_url));
  const dateStr = formatNoticeDate(notice.notice_date, text.lang);
  const validTillStr = notice.valid_till ? formatNoticeDate(notice.valid_till, text.lang) : '';
  const expired = noticeExpired(notice.valid_till);
  const signName = notice.signatory_name || lh?.signature_name || lh?.name || '';
  const signDesig = notice.signatory_designation || lh?.designation || '';
  const contactBits = [notice.contact_phone, notice.contact_email].filter(Boolean);
  const hasContact = Boolean(notice.contact_name || contactBits.length);
  const releaseLine = (notice.release_line || '').trim() ||
    (isPress ? L.forImmediateRelease : '');
  const metaLeft = [
    notice.notice_no ? `${L.noticeNo} ${notice.notice_no}` : '',
    notice.outward_no ? `${L.outwardNo} ${notice.outward_no}` : '',
  ].filter(Boolean).join('   ·   ');
  const metaRight = [
    notice.place ? `${L.place}: ${notice.place}` : '',
    dateStr ? `${L.date}: ${dateStr}` : '',
  ].filter(Boolean).join('   ·   ');

  const kickerSpacing = ['hi', 'mr'].includes(text.lang) ? '0.02em' : '0.22em';
  let qrMarkup = '';
  if (qrUrl) {
    try { qrMarkup = qrSvg(qrUrl); } catch { qrMarkup = ''; }
  }

  return (
    <article
      className="sw-notice-sheet"
      lang={text.lang}
      style={{
        background: '#fff', border: `1px solid #eee1cf`, borderRadius: 20,
        padding: 'clamp(22px,5vw,44px)', boxShadow: '0 10px 30px rgba(120,72,20,0.07)',
        color: ink, fontFamily: NOTICE_FONT_STACK, boxSizing: 'border-box',
        maxWidth: '100%', overflowWrap: 'anywhere',
      }}
    >
      <style>{NOTICE_BODY_CSS}</style>

      {hasLetterhead && lh && (
        <header style={{ borderBottom: '3px double #d8c3a5', paddingBottom: 16, marginBottom: 22 }}>
          {lh.header_image_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={lh.header_image_url} alt="" style={{ width: '100%', maxHeight: 130, objectFit: 'contain' }} />
          ) : (
            <div style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
              {lh.logo_url && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={lh.logo_url} alt="" style={{ width: 72, height: 72, objectFit: 'contain', flexShrink: 0 }} />
              )}
              <div style={{ minWidth: 0, flex: '1 1 220px' }}>
                {org && (
                  <div style={{ fontSize: 'clamp(20px,4vw,27px)', fontWeight: 800, lineHeight: 1.2 }}>
                    {org}
                  </div>
                )}
                {lh.address && <div style={{ color: muted, fontSize: 13.5, lineHeight: 1.55, whiteSpace: 'pre-line' }}>{lh.address}</div>}
                {(lh.phone || lh.email) && (
                  <div style={{ color: muted, fontSize: 13.5, lineHeight: 1.55 }}>
                    {[lh.phone, lh.email].filter(Boolean).join('  ·  ')}
                  </div>
                )}
                {lh.header_text && <div style={{ color: muted, fontSize: 13.5, lineHeight: 1.55, whiteSpace: 'pre-line' }}>{lh.header_text}</div>}
              </div>
            </div>
          )}
          {(metaLeft || metaRight) && (
            <div style={{
              display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap',
              marginTop: 14, fontSize: 13.5, fontWeight: 700, color: '#4b5563',
            }}>
              <span>{metaLeft}</span>
              <span>{metaRight}</span>
            </div>
          )}
        </header>
      )}

      {!hasLetterhead && (metaLeft || metaRight) && (
        <div style={{
          display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap',
          fontSize: 13.5, fontWeight: 700, color: '#4b5563', marginBottom: 16,
        }}>
          <span>{metaLeft}</span>
          <span>{metaRight}</span>
        </div>
      )}

      {isPress && releaseLine && (
        <div style={{
          letterSpacing: kickerSpacing, fontSize: 12.5, fontWeight: 800,
          color: accent, textTransform: 'uppercase', marginBottom: 12,
        }}>
          {releaseLine}
        </div>
      )}
      <div style={{
        letterSpacing: kickerSpacing, fontSize: 12, fontWeight: 800,
        color: accent, textTransform: 'uppercase', marginBottom: 12,
      }}>
        {isPress ? L.press : L.notice} · {notice.category}
      </div>

      {notice.issuing_authority && (
        <div style={{ fontSize: 14, fontWeight: 700, color: '#4b5563', marginBottom: 8 }}>
          {notice.issuing_authority}
        </div>
      )}

      <h1 style={{
        fontSize: 'clamp(26px,5vw,38px)', lineHeight: 1.2, margin: '0 0 14px',
        letterSpacing: '-0.02em', overflowWrap: 'anywhere',
      }}>
        {text.title}
      </h1>

      {text.subject && (
        isPress ? (
          <p style={{ fontSize: 18, lineHeight: 1.55, color: '#4b5563', margin: '0 0 16px', fontWeight: 600 }}>
            {text.subject}
          </p>
        ) : (
          <p style={{ fontSize: 16, lineHeight: 1.6, margin: '0 0 16px' }}>
            <strong>{L.subject}:</strong> {text.subject}
          </p>
        )
      )}

      <div style={{
        display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center',
        color: muted, fontSize: 14, paddingBottom: 18,
        borderBottom: '2px solid #f3e7d3', marginBottom: 22,
      }}>
        {org && <strong style={{ color: ink }}>{org}</strong>}
        {dateStr && <span>{dateStr}</span>}
        {notice.place && <span>{notice.place}</span>}
        {validTillStr && (
          <span style={{
            background: expired ? '#fee2e2' : '#fef3c7',
            color: expired ? '#991b1b' : '#92400e',
            padding: '3px 10px', borderRadius: 999, fontWeight: 700, fontSize: 12.5,
          }}>
            {expired ? L.closed : `${L.validTill}: ${validTillStr}`}
          </span>
        )}
      </div>

      {notice.image_url && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={notice.image_url} alt="" style={{
          width: '100%', maxHeight: 420, objectFit: 'cover',
          borderRadius: 14, marginBottom: 22,
        }} />
      )}

      {isPress && (notice.place || dateStr) && (
        <p style={{ fontSize: 16.5, lineHeight: 1.6, margin: '0 0 14px', fontWeight: 700 }}>
          {[notice.place?.toUpperCase(), dateStr].filter(Boolean).join(', ')} —
        </p>
      )}

      <div
        className="sw-notice-body"
        dangerouslySetInnerHTML={{ __html: noticeBodyHtml(text.body) }}
      />

      {notice.quote && (
        <blockquote style={{
          margin: '22px 0', padding: '16px 20px', borderLeft: `4px solid ${accent}`,
          background: '#fff8f0', borderRadius: '0 14px 14px 0',
          fontSize: 17, lineHeight: 1.65, fontStyle: 'italic',
        }}>
          “{notice.quote}”
          {notice.quote_by && (
            <footer style={{ marginTop: 8, fontSize: 14.5, fontStyle: 'normal', fontWeight: 700, color: '#4b5563' }}>
              — {notice.quote_by}
            </footer>
          )}
        </blockquote>
      )}

      {!isPress && validTillStr && (
        <div style={{
          margin: '22px 0', padding: '14px 18px', borderRadius: 14,
          background: expired ? '#fef2f2' : '#fffbeb',
          border: `1.5px solid ${expired ? '#fecaca' : '#fde68a'}`,
          fontSize: 15.5, fontWeight: 700,
        }}>
          {expired ? L.closed : `${L.validTill}: ${validTillStr}`}
        </div>
      )}

      {isPress && notice.boilerplate && (
        <section style={{ marginTop: 26 }}>
          <h2 style={{ fontSize: 17, margin: '0 0 8px' }}>
            {L.about}{org ? ` ${org}` : ''}
          </h2>
          <p style={{ margin: 0, fontSize: 15, lineHeight: 1.7, color: '#4b5563', whiteSpace: 'pre-line' }}>
            {notice.boilerplate}
          </p>
        </section>
      )}

      {hasContact && (
        <div style={{
          marginTop: 24, padding: '14px 18px', borderRadius: 14,
          border: `1.5px solid ${line}`, background: '#fffdf8', fontSize: 15, lineHeight: 1.65,
        }}>
          <strong>{isPress ? L.mediaContact : L.contact}:</strong>{' '}
          {[notice.contact_name, ...contactBits].filter(Boolean).join('  ·  ')}
        </div>
      )}

      {isPress && (
        <div style={{ textAlign: 'center', letterSpacing: '0.4em', color: muted, margin: '26px 0 0', fontWeight: 700 }}>
          ###
        </div>
      )}

      {(signName || lh?.footer_text || lh?.footer_image_url || qrMarkup) && (
        <footer style={{ marginTop: 30 }}>
          <div style={{
            display: 'flex', gap: 20, flexWrap: 'wrap',
            justifyContent: qrMarkup ? 'space-between' : 'flex-end', alignItems: 'flex-end',
          }}>
            {qrMarkup && (
              <div style={{ textAlign: 'center' }}>
                <div
                  className="sw-notice-qr"
                  style={{ width: 104, height: 104 }}
                  dangerouslySetInnerHTML={{ __html: qrMarkup }}
                />
                <div style={{ fontSize: 11.5, color: muted, marginTop: 4, maxWidth: 130 }}>
                  Scan to open this {isPress ? 'release' : 'notice'}
                </div>
              </div>
            )}
            {signName && (
              <div style={{ textAlign: 'right', fontWeight: 700, lineHeight: 1.6, marginLeft: 'auto' }}>
                <div style={{ minHeight: 34 }} />
                <div>{signName}</div>
                {signDesig && <div style={{ color: muted, fontWeight: 400, fontSize: 14 }}>{signDesig}</div>}
                {org && <div style={{ color: muted, fontWeight: 400, fontSize: 14 }}>{org}</div>}
                <div style={{ color: muted, fontWeight: 400, fontSize: 12.5 }}>({L.authorisedSignatory})</div>
              </div>
            )}
          </div>
          {lh?.footer_image_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={lh.footer_image_url} alt="" style={{ width: '100%', maxHeight: 70, objectFit: 'contain', marginTop: 22 }} />
          ) : lh?.footer_text ? (
            <div style={{
              borderTop: `1.5px solid ${line}`, marginTop: 22, paddingTop: 10,
              textAlign: 'center', color: muted, fontSize: 12.5, lineHeight: 1.6, whiteSpace: 'pre-line',
            }}>
              {lh.footer_text}
            </div>
          ) : null}
        </footer>
      )}
    </article>
  );
}
