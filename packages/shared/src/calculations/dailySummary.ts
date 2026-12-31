type Lang = 'bn' | 'en' | 'ar';
type Text = Record<Lang, string>;

export interface DailySummaryTotals {
  academicStudyMinutes: number | null;
  bookPages: number | null;
  organizationalMinutes: number | null;
  restMinutes: number | null;
  sleepMinutes: number | null;
}

export interface DayComparisonRow {
  id: string;
  label: string;
  /** Null when nothing was entered. */
  today: string | null;
  yesterday: string | null;
  /** With its sign. Null when one of the two days has no value. */
  change: string | null;
}

const DIGITS = { bn: '০১২৩৪৫৬৭৮৯', ar: '٠١٢٣٤٥٦٧٨٩' };
const HOURS: Text = { bn: 'ঘ', en: 'h', ar: ' س' };
const MINUTES: Text = { bn: 'মি', en: 'm', ar: ' د' };
const PAGES: Text = { bn: 'পৃষ্ঠা', en: 'pages', ar: 'صفحة' };

const digits = (value: number, lang: Lang): string =>
  lang === 'en' ? String(value) : String(value).replace(/\d/g, (d) => DIGITS[lang][Number(d)]);

/** 90 becomes "1h 30m", "১ঘ ৩০মি" or "١ س ٣٠ د". */
export function formatMinutes(minutes: number, lang: Lang = 'bn'): string {
  const total = Math.round(minutes);
  const hours = Math.floor(total / 60);
  const rest = total % 60;
  const parts = [hours > 0 && digits(hours, lang) + HOURS[lang], (rest > 0 || hours === 0) && digits(rest, lang) + MINUTES[lang]];
  return parts.filter(Boolean).join(' ');
}

export function formatPages(pages: number, lang: Lang = 'bn'): string {
  return `${digits(Math.round(pages), lang)} ${PAGES[lang]}`;
}

/** Adds a day's entries up into the five lines of the comparison. Null means that nothing was entered. */
export function calculateDailySummary(values: Record<string, any> = {}): DailySummaryTotals {
  const sum = (...keys: string[]): number | null => {
    const entered = keys.map((key) => values[key]).filter((v) => typeof v === 'number' && !isNaN(v));
    return entered.length > 0 ? entered.reduce((total, v) => total + Math.max(0, v), 0) : null;
  };
  const sleepHours = sum('routine_sleep_hours');
  return {
    academicStudyMinutes: sum('academic_study_minutes'),
    bookPages: sum('islamic_book_pages', 'other_literature_pages'),
    organizationalMinutes: sum('org_dawah_minutes', 'org_meeting_minutes'),
    restMinutes: sum('routine_rest_minutes') ?? sum('routine_exercise_minutes'),
    sleepMinutes: sleepHours === null ? null : Math.round(sleepHours * 60),
  };
}

const ROWS: { id: string; field: keyof DailySummaryTotals; format: typeof formatMinutes; label: Text }[] = [
  {
    id: 'academic',
    field: 'academicStudyMinutes',
    format: formatMinutes,
    label: { bn: 'প্রাতিষ্ঠানিক ও পাঠ্যবই অধ্যয়ন', en: 'Academic Education', ar: 'الدراسة الأكاديمية والمنهجية' },
  },
  {
    id: 'reading',
    field: 'bookPages',
    format: formatPages,
    label: { bn: 'বই পাঠ (ইসলামী ও সাহিত্য)', en: 'Book Pages Read', ar: 'قراءة الكتب (إسلامية وأدبية)' },
  },
  {
    id: 'organizational',
    field: 'organizationalMinutes',
    format: formatMinutes,
    label: { bn: 'সাংগঠনিক দায়িত্ব ও সময়', en: 'Organizational Activities', ar: 'الأنشطة والمسؤوليات الدعوية' },
  },
  {
    id: 'rest',
    field: 'restMinutes',
    format: formatMinutes,
    label: { bn: 'শরীরচর্চা ও বিশ্রাম', en: 'Rest & Recreation', ar: 'الرياضة والراحة' },
  },
  {
    id: 'sleep',
    field: 'sleepMinutes',
    format: formatMinutes,
    label: { bn: 'ঘুম (দৈনন্দিন নিদ্রা)', en: 'Sleep Time', ar: 'وقت النوم' },
  },
];

/** Sets a day's totals beside those of the day before. */
export function compareDailySummaries(today: DailySummaryTotals, yesterday: DailySummaryTotals, lang: Lang = 'bn'): DayComparisonRow[] {
  return ROWS.map(({ id, field, format, label }) => {
    const now = today[field];
    const before = yesterday[field];
    const show = (value: number | null) => (value === null ? null : format(value, lang));
    const difference = now === null || before === null ? null : now - before;
    const sign = !difference ? '' : difference > 0 ? '+' : '-';
    return {
      id,
      label: label[lang],
      today: show(now),
      yesterday: show(before),
      change: difference === null ? null : sign + format(Math.abs(difference), lang),
    };
  });
}
