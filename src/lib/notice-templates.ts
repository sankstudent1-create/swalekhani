/** Guided category templates for Public Notices / Press Releases.
 *  Each template inserts a title, subject/sub-headline and a body
 *  skeleton with ______ blanks, and lists the field prompts the
 *  writer must fill (shown as a checklist in the editor). Shapes
 *  follow Indian bank/co-operative public-notice practice and
 *  standard press-release structure. */
import type { NoticeType } from './notices';

export interface NoticeTemplate {
  id: string;
  type: NoticeType;
  category: string;
  label: string;
  hint: string;
  title: string;
  subject: string;
  body: string;
  /** Field prompts: details the writer must fill before publishing. */
  prompts: string[];
}

export const NOTICE_TEMPLATES: NoticeTemplate[] = [
  {
    id: 'auction', type: 'notice', category: 'Auction',
    label: 'Auction (gold / property / vehicle)',
    hint: 'Reserve price, EMD, date, venue and terms — the bank auction pattern.',
    title: 'Public auction of ______',
    subject: 'Auction of ______ — bids invited',
    body: [
      'Notice is hereby given to the general public that ______ (describe the asset: pledged gold ornaments / property / vehicle, account or lot reference ______) will be sold by public auction on the terms below.',
      '',
      '## Auction details',
      '- **Date and time:** ______',
      '- **Venue:** ______',
      '- **Reserve / upset price:** ₹______',
      '- **Earnest money deposit (EMD):** ₹______ by ______ (cash / DD / NEFT)',
      '- **Inspection:** ______ at ______',
      '',
      '## Terms and conditions',
      '- The auction will be conducted on an "as is, where is" basis.',
      '- The highest bidder shall pay ______% of the bid amount immediately and the balance within ______ days.',
      '- The ______ reserves the right to accept or reject any bid, or to postpone/cancel the auction, without assigning any reason.',
      '- ______',
      '',
      'Interested bidders may contact the undersigned for further details during office hours.',
    ].join('\n'),
    prompts: [
      'Asset / lot description and account reference',
      'Reserve (upset) price and EMD amount + how to pay it',
      'Auction date, time and venue; inspection date',
      'Payment terms for the winning bidder',
      'Notice No., place and last date (EMD / bid submission)',
      'Contact name and phone; authorised signatory',
    ],
  },
  {
    id: 'tender', type: 'notice', category: 'Tender',
    label: 'Tender / quotation invited',
    hint: 'Scope, EMD, submission deadline, opening date and where to get the form.',
    title: 'Tender invited for ______',
    subject: 'Sealed tenders invited for ______',
    body: [
      'Sealed tenders are invited from reputed and experienced ______ for ______ (describe the work / supply / service) at ______.',
      '',
      '## Tender details',
      '- **Estimated cost:** ₹______',
      '- **Earnest money deposit (EMD):** ₹______',
      '- **Tender form:** available at ______ from ______ to ______ (₹______ per set)',
      '- **Last date and time for submission:** ______',
      '- **Date and time of opening:** ______ at ______',
      '',
      '## Conditions',
      '- Tenders received after the last date/time will not be considered.',
      '- The ______ reserves the right to accept or reject any or all tenders without assigning any reason.',
      '- ______',
      '',
      'For the tender document and further details, contact the undersigned.',
    ].join('\n'),
    prompts: [
      'Work / supply scope and location',
      'Estimated cost and EMD',
      'Where and when the tender form is available, its price',
      'Submission last date/time and opening date/venue',
      'Notice No. and place; contact + signatory',
    ],
  },
  {
    id: 'agm', type: 'notice', category: 'Meeting / AGM',
    label: 'AGM / general body meeting',
    hint: 'Statutory meeting notice: date, venue, agenda, quorum note.',
    title: 'Notice of the ______ Annual General Meeting',
    subject: '______ Annual General Meeting of members',
    body: [
      'Notice is hereby given that the ______ Annual General Meeting of the members of ______ will be held on ______ at ______ at ______ to transact the following business:',
      '',
      '## Agenda',
      '- To read and confirm the minutes of the previous Annual General Meeting.',
      '- To receive and adopt the annual report and audited financial statements for the year ended ______.',
      '- To approve appropriation of profit / declaration of dividend of ______%.',
      '- To appoint statutory auditors for the year ______ and fix their remuneration.',
      '- ______',
      '- Any other business with the permission of the Chair.',
      '',
      'Members are requested to attend the meeting in person and bring their identity card / passbook. If quorum is not present, the meeting will be adjourned and reconvened after ______ minutes at the same place, and the business transacted will be valid.',
    ].join('\n'),
    prompts: [
      'Which AGM (e.g. 25th) and financial year',
      'Date, time and full venue address',
      'Agenda items, dividend % if any',
      'Adjournment / quorum rule as per bye-laws',
      'Notice No., place, date of issue; secretary/chairman signatory',
    ],
  },
  {
    id: 'recruitment', type: 'notice', category: 'Recruitment',
    label: 'Recruitment / vacancy',
    hint: 'Post, vacancies, eligibility, how and by when to apply.',
    title: 'Applications invited for the post of ______',
    subject: 'Recruitment — ______ (______ posts)',
    body: [
      'Applications are invited from eligible candidates for the following post(s) at ______:',
      '',
      '## Post details',
      '- **Post:** ______ — **Vacancies:** ______',
      '- **Qualification:** ______',
      '- **Experience:** ______',
      '- **Age limit:** ______ years as on ______',
      '- **Pay / salary:** ______',
      '',
      '## How to apply',
      'Interested candidates may send their application with bio-data and copies of certificates to ______ (address / email) so as to reach on or before **______**. Please write the name of the post on the envelope / email subject.',
      '',
      'Only shortlisted candidates will be called for interview. The ______ reserves the right to cancel the recruitment process at any stage.',
    ].join('\n'),
    prompts: [
      'Post name and number of vacancies',
      'Qualification, experience, age limit, pay',
      'Where to send the application (address / email)',
      'Last date (also set Valid till) and contact phone',
      'Notice No., place and signatory',
    ],
  },
  {
    id: 'lost-found', type: 'notice', category: 'Lost & Found',
    label: 'Lost & found / documents',
    hint: 'What was lost/found, where, and whom to contact.',
    title: 'Lost: ______',
    subject: '______ lost at ______ — finder requested to return',
    body: [
      'This is to inform the general public that ______ (describe the document / article, number if any ______) belonging to ______ has been lost at ______ on ______.',
      '',
      'Whoever finds it is requested to return it to the undersigned / contact on the number below. A suitable reward will be given. The document/article should not be misused; anyone using it will be responsible for the consequences.',
      '',
      'If the above is not received within ______ days, a duplicate will be applied for.',
    ].join('\n'),
    prompts: [
      'Exact description and document/article number',
      'Owner name, place and date of loss',
      'Contact name and phone for the finder',
      'Reward / duplicate-application period if applicable',
    ],
  },
  {
    id: 'general-notice', type: 'notice', category: 'General',
    label: 'General public notice',
    hint: 'Holiday, branch timing, KYC / document submission, any announcement.',
    title: 'Public notice: ______',
    subject: '______',
    body: [
      'All members / customers / the general public are hereby informed that ______.',
      '',
      '## What you need to do',
      '- ______',
      '- ______',
      '',
      'This will be effective from ______ to ______. For any difficulty, please contact ______ during office hours. We regret the inconvenience, if any.',
    ].join('\n'),
    prompts: [
      'What is changing / what people must do',
      'Effective dates and last date (Valid till)',
      'Who it applies to (members / customers / public)',
      'Contact name and phone; signatory',
    ],
  },
  {
    id: 'press-announcement', type: 'press', category: 'Announcement',
    label: 'Press: announcement / launch',
    hint: 'Headline 8–15 words, dateline lead, quote, About boilerplate.',
    title: '______ launches ______ for ______',
    subject: '______',
    body: [
      '______ (organisation) today announced ______ (what) for ______ (whom), effective ______ (when) at ______ (where). ______ (why it matters, in one line).',
      '',
      '______ (key details: numbers, who benefits, how to avail).',
      '',
      '______ (supporting detail, background, next steps).',
    ].join('\n'),
    prompts: [
      'Headline of 8–15 words; one-line sub-headline',
      'Lead answers who / what / when / where / why',
      'Quote from a named person (Quote + Quote by fields)',
      'About-the-organisation boilerplate',
      'Media contact name, phone and email; place for the dateline',
    ],
  },
  {
    id: 'press-achievement', type: 'press', category: 'Achievement',
    label: 'Press: achievement / milestone',
    hint: 'Award, record, anniversary, crossing a member/business milestone.',
    title: '______ crosses ______ milestone',
    subject: '______',
    body: [
      '______ (organisation) has achieved ______ (milestone / award), announced on ______ at ______. ______ (the number or honour, and what it means).',
      '',
      '______ (how it was achieved, growth figures, people behind it).',
      '',
      '______ (what comes next: plans, targets, thanks to members/customers).',
    ].join('\n'),
    prompts: [
      'Exact milestone figure / award name and who gave it',
      'Date and place of announcement (dateline)',
      'Quote from chairman / CEO / named person',
      'About boilerplate and media contact',
    ],
  },
  {
    id: 'press-event', type: 'press', category: 'Event',
    label: 'Press: event / programme',
    hint: 'Programme held or upcoming: guests, attendance, highlights.',
    title: '______ organises ______ at ______',
    subject: '______',
    body: [
      '______ (organisation) organised / will organise ______ (programme) on ______ at ______, attended by ______ (chief guest, dignitaries, number of participants).',
      '',
      '______ (highlights: what happened, speeches, felicitation, decisions).',
      '',
      '______ (closing: thanks, next programme, how public can join).',
    ].join('\n'),
    prompts: [
      'Programme name, date, venue, chief guest',
      'Attendance / participation numbers',
      'Quote from chief guest or organiser',
      'About boilerplate and media contact',
    ],
  },
  {
    id: 'press-statement', type: 'press', category: 'Statement',
    label: 'Press: statement / clarification',
    hint: 'Official position or clarification on an issue in the news.',
    title: '______ clarifies ______',
    subject: 'Official statement of ______',
    body: [
      '______ (organisation) wishes to clarify regarding ______ (issue / news report dated ______).',
      '',
      'The correct position is as follows: ______ (facts, point by point).',
      '',
      '______ (assurance / action taken / appeal to public and media). Members and customers are requested not to believe rumours and to contact us directly for correct information.',
    ].join('\n'),
    prompts: [
      'Issue being clarified, with date of the report/rumour',
      'Verified facts only — point by point',
      'Quote from an authorised named person',
      'Media contact for follow-up questions',
    ],
  },
];

export const templatesFor = (type: NoticeType): NoticeTemplate[] =>
  NOTICE_TEMPLATES.filter((t) => t.type === type);
