/** The one rendering of a public notice / press release / advisory /
 *  statement / circular / announcement, shared by the public page,
 *  the dashboard editor preview and print, so all three match.
 *  Four designs (notice.design_style, default per type):
 *  bank-classic (SBI public notice), letterhead-press (BOB press
 *  release), poster-card (BOB poster notice), framed (HDFC press /
 *  MEA statement / embassy advisory). Inline styles + one scoped
 *  <style> block keep it self-contained anywhere. */
import React from 'react';
import {
  accentTint, formatNoticeDate, noticeBodyHtml, noticeExpired,
  noticeHeading, noticeLabels, resolveNoticeAccent, resolveNoticeStyle,
  resolveNoticeText, resolveNoticeTypography,
  type PublicNotice,
} from '@/lib/notices';
import { qrSvg } from '@/lib/qr';

export const NOTICE_BODY_CSS = `
.sw-notice-body{font-size:var(--sw-body-size,16.5px);line-height:var(--sw-line-height,1.78);overflow-wrap:anywhere}
.sw-notice-body p{margin:0 0 14px;text-align:justify}
.sw-notice-body h2{font-size:calc(var(--sw-body-size,16.5px)*1.27);line-height:1.35;margin:24px 0 10px;font-family:var(--sw-heading-font,inherit)}
.sw-notice-body h3{font-size:calc(var(--sw-body-size,16.5px)*1.09);line-height:1.4;margin:20px 0 8px;font-family:var(--sw-heading-font,inherit)}
.sw-notice-body ul{margin:0 0 14px;padding-left:22px}
.sw-notice-body ol{margin:0 0 14px;padding-left:26px}
.sw-notice-body li{margin-bottom:8px;text-align:justify}
.sw-notice-body li::marker{color:var(--sw-accent,#b3541e);font-weight:700}
.sw-notice-qr svg{width:100%;height:100%;display:block}
.sw-frame-inner{padding:32px 34px}
.sw-statement-bar{margin:32px -34px -32px}
@media (max-width:560px){
  .sw-frame-inner{padding:22px 18px}
  .sw-statement-bar{margin:26px -18px -22px}
}
@media print{
  .sw-notice-sheet{box-shadow:none!important;-webkit-print-color-adjust:exact;print-color-adjust:exact}
  .sw-notice-bank-classic,.sw-notice-letterhead-press{border:none!important;border-radius:0!important}
}
`;

const ink = '#27303a';
const muted = '#68707c';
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
  const style = resolveNoticeStyle(notice);
  const accent = resolveNoticeAccent(notice);
  const typo = resolveNoticeTypography(notice);
  const headingFont = typo.heading.headingStack;
  const bodyFont = typo.preset.bodyStack;
  const bodySize = Math.round(16.5 * typo.scale * 10) / 10;
  const isPress = notice.type === 'press';
  const isAdvisory = notice.type === 'advisory';
  const isStatement = notice.type === 'statement';
  const centredHead = style === 'bank-classic' || style === 'framed' || style === 'poster-card';
  const lh = notice.letterhead && typeof notice.letterhead === 'object' ? notice.letterhead : null;
  const org = lh?.organisation || notice.organisation || '';
  const dateStr = formatNoticeDate(notice.notice_date, text.lang);
  const validTillStr = notice.valid_till ? formatNoticeDate(notice.valid_till, text.lang) : '';
  const expired = noticeExpired(notice.valid_till);
  const signName = notice.signatory_name || lh?.signature_name || lh?.name || '';
  const signDesig = notice.signatory_designation || lh?.designation || '';
  const contactBits = [notice.contact_phone, notice.contact_email].filter(Boolean);
  const hasContact = Boolean(notice.contact_name || contactBits.length);
  const releaseLine = (notice.release_line || '').trim() ||
    (isPress ? L.forImmediateRelease : '');
  const heading = noticeHeading(notice.type, text.lang);
  /* BOB letterhead carries the heading in both languages. */
  const headingText = style === 'letterhead-press' && text.lang !== 'en'
    ? `${heading} / ${noticeHeading(notice.type, 'en')}`
    : heading;
  const metaLeft = [
    notice.notice_no ? `${L.noticeNo} ${notice.notice_no}` : '',
    notice.outward_no ? `${L.outwardNo} ${notice.outward_no}` : '',
  ].filter(Boolean).join('   ·   ');
  const metaRight = [
    notice.place ? `${L.place}: ${notice.place}` : '',
    dateStr ? `${L.date}: ${dateStr}` : '',
  ].filter(Boolean).join('   ·   ');
  const lhContact = [lh?.phone, lh?.email, lh?.website].filter(Boolean).join('  ·  ');
  const kickerSpacing = ['hi', 'mr'].includes(text.lang) ? '0.02em' : '0.22em';
  let qrMarkup = '';
  if (qrUrl) {
    try { qrMarkup = qrSvg(qrUrl); } catch { qrMarkup = ''; }
  }

  const metaRow = (metaLeft || metaRight) ? (
    <div style={{
      display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap',
      fontSize: 13.5, fontWeight: 700, color: '#4b5563',
    }}>
      <span>{metaLeft}</span>
      <span style={{ textAlign: 'right' }}>{metaRight}</span>
    </div>
  ) : null;

  const headingEl = centredHead ? (
    <div style={{ textAlign: 'center', margin: '4px 0 18px' }}>
      <span style={{
        fontSize: style === 'poster-card' ? 15 : 19, fontWeight: typo.headingWeight,
        fontFamily: headingFont,
        letterSpacing: kickerSpacing, textTransform: 'uppercase', color: accent,
        textDecoration: 'underline', textUnderlineOffset: 6,
        textDecorationThickness: 2,
      }}>
        {headingText}
      </span>
      {notice.category && (
        <div style={{ fontSize: 12.5, fontWeight: 700, color: muted, marginTop: 8, letterSpacing: '0.06em', textTransform: 'uppercase' }}>
          {notice.category}
        </div>
      )}
    </div>
  ) : (
    <div style={{
      letterSpacing: kickerSpacing, fontSize: 12.5, fontWeight: typo.headingWeight,
      fontFamily: headingFont,
      color: accent, textTransform: 'uppercase', marginBottom: 12,
    }}>
      {headingText}{notice.category ? ` · ${notice.category}` : ''}
    </div>
  );

  const titleEl = (
    <>
      {notice.issuing_authority && (
        <div style={{
          fontSize: 14, fontWeight: 700, color: '#4b5563', marginBottom: 8,
          textAlign: centredHead ? 'center' : 'left',
        }}>
          {notice.issuing_authority}
        </div>
      )}
      <h1 style={{
        fontSize: centredHead ? 'clamp(23px,4.4vw,32px)' : 'clamp(26px,5vw,38px)',
        lineHeight: 1.22, margin: '0 0 14px', letterSpacing: '-0.01em',
        overflowWrap: 'anywhere', textAlign: centredHead ? 'center' : 'left',
        fontFamily: headingFont, fontWeight: typo.headingWeight,
      }}>
        {text.title}
      </h1>
      {text.subject && (
        isPress || style === 'poster-card' ? (
          <p style={{
            fontSize: 17.5 * typo.scale, lineHeight: 1.55, color: '#4b5563', margin: '0 0 16px',
            fontWeight: 600, textAlign: centredHead ? 'center' : 'left',
          }}>
            {text.subject}
          </p>
        ) : (
          <p style={{
            fontSize: 16, lineHeight: 1.6, margin: '0 0 16px',
            textAlign: centredHead ? 'center' : 'left',
          }}>
            <strong>{L.subject}:</strong> {text.subject}
          </p>
        )
      )}
    </>
  );

  const detailRow = style === 'letterhead-press' ? (
    <div style={{
      display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center',
      color: muted, fontSize: 14, paddingBottom: 18,
      borderBottom: `2px solid ${accentTint(accent, 0.25)}`, marginBottom: 22,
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
  ) : null;

  const heroEl = notice.image_url ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={notice.image_url} alt="" style={{
      width: '100%', maxHeight: 420, objectFit: 'cover',
      borderRadius: 14, marginBottom: 22,
    }} />
  ) : null;

  const bodyEl = (
    <>
      {isPress && (notice.place || dateStr) && (
        <p style={{ fontSize: 16.5, lineHeight: 1.6, margin: '0 0 14px', fontWeight: 700 }}>
          {[notice.place?.toUpperCase(), dateStr].filter(Boolean).join(', ')} —
        </p>
      )}
      <div
        className="sw-notice-body"
        style={{ fontFamily: bodyFont }}
        dangerouslySetInnerHTML={{
          __html: noticeBodyHtml(text.body, { numbered: isAdvisory }),
        }}
      />
      {notice.quote && (
        <blockquote style={{
          margin: '22px 0', padding: '16px 20px', borderLeft: `4px solid ${accent}`,
          background: accentTint(accent, 0.07), borderRadius: '0 14px 14px 0',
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
          fontSize: 15.5, fontWeight: 700, textAlign: centredHead ? 'center' : 'left',
        }}>
          {expired ? L.closed : `${L.validTill}: ${validTillStr}`}
        </div>
      )}
      {isPress && notice.boilerplate && (
        <section style={{ marginTop: 26 }}>
          <h2 style={{ fontSize: 17, margin: '0 0 8px' }}>
            {L.about}{org ? ` ${org}` : ''}
          </h2>
          <p style={{ margin: 0, fontSize: 15, lineHeight: 1.7, color: '#4b5563', whiteSpace: 'pre-line', textAlign: 'justify' }}>
            {notice.boilerplate}
          </p>
        </section>
      )}
      {hasContact && (
        <div style={{
          marginTop: 24, padding: '14px 18px', borderRadius: 14,
          border: `1.5px solid ${accentTint(accent, 0.35)}`,
          background: accentTint(accent, 0.05), fontSize: 15, lineHeight: 1.65,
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
    </>
  );

  const signFooter = (signName || lh?.footer_text || lh?.footer_image_url || qrMarkup) ? (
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
              Scan to open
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
  ) : null;

  /* MEA-style black date bar closing a statement. */
  const statementBar = isStatement && (dateStr || notice.place) ? (
    <div
      className={style === 'framed' ? 'sw-statement-bar' : undefined}
      style={{
        background: '#14181d', color: '#fff', padding: '12px 20px',
        display: 'flex', justifyContent: 'space-between', gap: 14, flexWrap: 'wrap',
        fontSize: 13.5, fontWeight: 700, letterSpacing: '0.04em',
        marginTop: style === 'framed' ? undefined : 30,
        borderRadius: style === 'framed' ? 0 : 10,
      }}
    >
      <span>{[notice.place, dateStr].filter(Boolean).join('  ·  ')}</span>
      {org && <span style={{ fontWeight: 400, opacity: 0.85 }}>{org}</span>}
    </div>
  ) : null;

  const logoImg = (size: number) => (lh?.logo_url ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={lh.logo_url} alt="" style={{ width: size, height: size, objectFit: 'contain', flexShrink: 0 }} />
  ) : null);

  const headerImage = lh?.header_image_url ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={lh.header_image_url} alt="" style={{ width: '100%', maxHeight: 130, objectFit: 'contain' }} />
  ) : null;

  const orgLines = (align: 'left' | 'center' | 'right') => (
    <div style={{ minWidth: 0, textAlign: align }}>
      {org && (
        <div style={{
          fontSize: 'clamp(19px,4vw,26px)', fontWeight: typo.headingWeight, lineHeight: 1.2,
          color: style === 'bank-classic' || style === 'framed' ? accent : ink,
          fontFamily: headingFont,
        }}>
          {org}
        </div>
      )}
      {lh?.address && <div style={{ color: muted, fontSize: 13.5, lineHeight: 1.55, whiteSpace: 'pre-line' }}>{lh.address}</div>}
      {lhContact && <div style={{ color: muted, fontSize: 13.5, lineHeight: 1.55 }}>{lhContact}</div>}
      {lh?.header_text && <div style={{ color: muted, fontSize: 13.5, lineHeight: 1.55, whiteSpace: 'pre-line' }}>{lh.header_text}</div>}
    </div>
  );

  const sheetBase: React.CSSProperties = {
    color: ink, fontFamily: bodyFont, boxSizing: 'border-box',
    maxWidth: '100%', overflowWrap: 'anywhere', position: 'relative',
    ['--sw-accent' as string]: accent,
    ['--sw-body-size' as string]: `${bodySize}px`,
    ['--sw-line-height' as string]: String(typo.lineHeight),
    ['--sw-heading-font' as string]: headingFont,
  };

  if (style === 'poster-card') {
    return (
      <article
        className="sw-notice-sheet sw-notice-poster-card"
        lang={text.lang}
        style={{
          ...sheetBase, background: accentTint(accent, 0.10),
          border: `1px solid ${accentTint(accent, 0.25)}`, borderRadius: 24,
          padding: 'clamp(14px,3.5vw,28px)', overflow: 'hidden',
          boxShadow: '0 10px 30px rgba(60,40,10,0.08)',
        }}
      >
        <style>{NOTICE_BODY_CSS}</style>
        <div style={{
          background: accent, color: '#fff', borderRadius: 16,
          padding: '20px clamp(16px,4vw,30px)',
          display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap',
        }}>
          {lh?.logo_url && (
            <span style={{
              background: '#fff', borderRadius: 12, padding: 6,
              display: 'inline-flex', flexShrink: 0,
            }}>
              {logoImg(52)}
            </span>
          )}
          <div style={{ minWidth: 0, flex: '1 1 200px' }}>
            <div style={{
              fontSize: 'clamp(22px,5vw,32px)', fontWeight: typo.headingWeight, lineHeight: 1.15,
              fontFamily: headingFont,
              letterSpacing: kickerSpacing, textTransform: 'uppercase',
            }}>
              {heading}
            </div>
            {(org || notice.category) && (
              <div style={{ fontSize: 14, fontWeight: 600, opacity: 0.92, marginTop: 4 }}>
                {[org, notice.category].filter(Boolean).join('  ·  ')}
              </div>
            )}
          </div>
          {(lh?.website || lh?.phone) && (
            <div style={{ fontSize: 13.5, fontWeight: 700, textAlign: 'right', whiteSpace: 'pre-line' }}>
              {[lh?.website, lh?.phone].filter(Boolean).join('\n')}
            </div>
          )}
        </div>
        <div style={{
          background: '#fff', borderRadius: 18, marginTop: 18,
          padding: 'clamp(20px,4.5vw,38px)',
          boxShadow: '0 8px 24px rgba(60,40,10,0.10)',
        }}>
          {metaRow && <div style={{ marginBottom: 16 }}>{metaRow}</div>}
          {titleEl}
          {heroEl}
          {bodyEl}
          {signFooter}
          {statementBar}
        </div>
      </article>
    );
  }

  if (style === 'framed') {
    const centredMasthead = isAdvisory || isStatement;
    return (
      <article
        className="sw-notice-sheet sw-notice-framed"
        lang={text.lang}
        style={{
          ...sheetBase, background: '#fff',
          border: `2.5px solid ${accent}`, borderRadius: 6, padding: 5,
          boxShadow: '0 10px 30px rgba(30,40,60,0.08)',
        }}
      >
        <style>{NOTICE_BODY_CSS}</style>
        <div
          className="sw-frame-inner"
          style={{ border: `1px solid ${accentTint(accent, 0.55)}` }}
        >
          {headerImage || (centredMasthead ? (
            <header style={{ textAlign: 'center', marginBottom: 18 }}>
              {lh?.logo_url && (
                <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 10 }}>
                  {logoImg(76)}
                </div>
              )}
              {orgLines('center')}
            </header>
          ) : (
            <header style={{
              display: 'flex', gap: 16, alignItems: 'flex-start',
              justifyContent: 'space-between', flexWrap: 'wrap', marginBottom: 18,
            }}>
              <div style={{ flex: '1 1 220px', minWidth: 0 }}>{orgLines('left')}</div>
              {logoImg(72)}
            </header>
          ))}
          {metaRow && <div style={{ marginBottom: 14 }}>{metaRow}</div>}
          {headingEl}
          {titleEl}
          {heroEl}
          {bodyEl}
          {signFooter}
          {statementBar}
        </div>
      </article>
    );
  }

  if (style === 'letterhead-press') {
    return (
      <article
        className="sw-notice-sheet sw-notice-letterhead-press"
        lang={text.lang}
        style={{
          ...sheetBase, background: '#fff', border: '1px solid #eee1cf',
          borderRadius: 20, padding: 'clamp(22px,5vw,44px)',
          boxShadow: '0 10px 30px rgba(120,72,20,0.07)',
        }}
      >
        <style>{NOTICE_BODY_CSS}</style>
        <header style={{ marginBottom: 20 }}>
          {headerImage || (
            <div style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
              {logoImg(72)}
              <div style={{ flex: '1 1 220px', minWidth: 0 }}>{orgLines('left')}</div>
            </div>
          )}
          <div style={{ borderBottom: `3.5px solid ${accent}`, marginTop: 16 }} />
          <div style={{ borderBottom: `1px solid ${accentTint(accent, 0.5)}`, marginTop: 3 }} />
          <div style={{
            display: 'flex', justifyContent: 'space-between', gap: 12,
            flexWrap: 'wrap', marginTop: 14, alignItems: 'flex-start',
          }}>
            <span style={{ fontSize: 13.5, fontWeight: 700, color: '#4b5563' }}>{metaLeft}</span>
            <span style={{ textAlign: 'right', fontSize: 13.5, fontWeight: 700, color: '#4b5563', lineHeight: 1.6 }}>
              {notice.place && <span style={{ display: 'block' }}>{L.place}: {notice.place}</span>}
              {dateStr && <span style={{ display: 'block' }}>{L.date}: {dateStr}</span>}
            </span>
          </div>
        </header>
        {releaseLine && (
          <div style={{
            letterSpacing: kickerSpacing, fontSize: 12.5, fontWeight: 800,
            color: accent, textTransform: 'uppercase', marginBottom: 12,
          }}>
            {releaseLine}
          </div>
        )}
        {headingEl}
        {titleEl}
        {detailRow}
        {heroEl}
        {bodyEl}
        {signFooter}
        {statementBar}
      </article>
    );
  }

  /* bank-classic — SBI public notice. */
  return (
    <article
      className="sw-notice-sheet sw-notice-bank-classic"
      lang={text.lang}
      style={{
        ...sheetBase, background: '#fff', border: `1px solid ${accentTint(accent, 0.35)}`,
        borderRadius: 10, padding: 'clamp(24px,5vw,46px)',
        boxShadow: '0 10px 30px rgba(30,50,90,0.07)', overflow: 'hidden',
      }}
    >
      <style>{NOTICE_BODY_CSS}</style>
      {/* Corner accents, top-right and bottom-left. */}
      <div aria-hidden style={{
        position: 'absolute', top: 0, right: 0, width: 120, height: 120,
        background: accent, opacity: 0.92,
        clipPath: 'polygon(100% 0, 0 0, 100% 100%)', pointerEvents: 'none',
      }} />
      <div aria-hidden style={{
        position: 'absolute', bottom: 0, left: 0, width: 120, height: 120,
        background: accentTint(accent, 0.16),
        clipPath: 'polygon(0 100%, 0 0, 100% 100%)', pointerEvents: 'none',
      }} />
      <div style={{ position: 'relative' }}>
        <header style={{ marginBottom: 18 }}>
          {headerImage || (
            <div style={{
              display: 'flex', gap: 16, alignItems: 'flex-start', flexWrap: 'wrap',
            }}>
              {logoImg(68)}
              <div style={{ flex: '1 1 220px', minWidth: 0 }}>{orgLines('left')}</div>
            </div>
          )}
          <div style={{ borderBottom: `2.5px solid ${accent}`, marginTop: 16 }} />
          {metaRow && <div style={{ marginTop: 12 }}>{metaRow}</div>}
        </header>
        {isPress && releaseLine && (
          <div style={{
            letterSpacing: kickerSpacing, fontSize: 12.5, fontWeight: 800,
            color: accent, textTransform: 'uppercase', marginBottom: 12, textAlign: 'center',
          }}>
            {releaseLine}
          </div>
        )}
        {headingEl}
        {titleEl}
        {heroEl}
        {bodyEl}
        {signFooter}
        {statementBar}
      </div>
    </article>
  );
}
