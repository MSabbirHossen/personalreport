import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateDailySummary,
  compareDailySummaries,
  formatMinutes,
  formatPages,
} from '../calculations/dailySummary.js';
import { SaveDailyReportInputSchema } from '../schemas/index.js';

describe('Daily Summary & Input Validation Unit Tests', () => {
  test('Empty/null report returns null for all summary categories', () => {
    const summary = calculateDailySummary({});
    assert.equal(summary.academicStudyMinutes, null);
    assert.equal(summary.bookPages, null);
    assert.equal(summary.organizationalMinutes, null);
    assert.equal(summary.restMinutes, null);
    assert.equal(summary.sleepMinutes, null);
  });

  test('Correctly calculates Academic Education Time without double counting', () => {
    const summary = calculateDailySummary({
      academic_study_minutes: 180,
      class_attended_count: 3, // Classes count should NOT be added to duration minutes
    });
    assert.equal(summary.academicStudyMinutes, 180);
    assert.equal(formatMinutes(summary.academicStudyMinutes!, 'en'), '3h');
    assert.equal(formatMinutes(summary.academicStudyMinutes!, 'bn'), '৩ঘ');
  });

  test('Correctly calculates Total Book Pages Read by summing islamic and general literature', () => {
    const summary = calculateDailySummary({
      islamic_book_pages: 15,
      other_literature_pages: 10,
    });
    assert.equal(summary.bookPages, 25);
    assert.equal(formatPages(summary.bookPages!, 'en'), '25 pages');
    assert.equal(formatPages(summary.bookPages!, 'bn'), '২৫ পৃষ্ঠা');
  });

  test('Book pages handles partial input (only one field answered)', () => {
    const summary1 = calculateDailySummary({ islamic_book_pages: 12 });
    assert.equal(summary1.bookPages, 12);

    const summary2 = calculateDailySummary({ other_literature_pages: 8 });
    assert.equal(summary2.bookPages, 8);
  });

  test('Correctly calculates Organizational Work Time by summing dawah and meetings', () => {
    const summary = calculateDailySummary({
      org_dawah_minutes: 45,
      org_meeting_minutes: 75,
    });
    assert.equal(summary.organizationalMinutes, 120);
    assert.equal(formatMinutes(summary.organizationalMinutes!, 'en'), '2h');
    assert.equal(formatMinutes(summary.organizationalMinutes!, 'bn'), '২ঘ');
  });

  test('Correctly calculates Rest & Sleep Time from routine_sleep_hours into minutes', () => {
    const summary = calculateDailySummary({
      routine_exercise_minutes: 40,
      routine_sleep_hours: 7.5,
    });
    assert.equal(summary.restMinutes, 40);
    assert.equal(summary.sleepMinutes, 450); // 7.5 * 60 = 450 mins = 7h 30m
    assert.equal(formatMinutes(summary.sleepMinutes!, 'en'), '7h 30m');
    assert.equal(formatMinutes(summary.sleepMinutes!, 'bn'), '৭ঘ ৩০মি');
  });

  test('Legitimate zero values are preserved in summary totals', () => {
    const summary = calculateDailySummary({
      academic_study_minutes: 0,
      islamic_book_pages: 0,
      other_literature_pages: 0,
    });
    assert.equal(summary.academicStudyMinutes, 0);
    assert.equal(summary.bookPages, 0);
    assert.equal(formatMinutes(summary.academicStudyMinutes!, 'en'), '0m');
    assert.equal(formatPages(summary.bookPages!, 'en'), '0 pages');
  });

  test('A value missing on one of the days gives no change', () => {
    const [academic] = compareDailySummaries(calculateDailySummary({ academic_study_minutes: 120 }), calculateDailySummary({}), 'bn');
    assert.deepEqual([academic.today, academic.yesterday, academic.change], ['২ঘ', null, null]);
  });

  test('Comparison correctly identifies increases, decreases, and no-change', () => {
    const today = calculateDailySummary({
      academic_study_minutes: 330, // 5h 30m
      islamic_book_pages: 20,
      org_dawah_minutes: 60,       // 1h
      routine_exercise_minutes: 60,// 1h
      routine_sleep_hours: 7,      // 7h
    });

    const yesterday = calculateDailySummary({
      academic_study_minutes: 240, // 4h
      islamic_book_pages: 15,
      org_dawah_minutes: 90,       // 1h 30m
      routine_exercise_minutes: 45,// 45m
      routine_sleep_hours: 8,      // 8h
    });

    const changes = compareDailySummaries(today, yesterday, 'en').map((row) => [row.id, row.change]);
    assert.deepEqual(changes, [
      ['academic', '+1h 30m'],
      ['reading', '+5 pages'],
      ['organizational', '-30m'],
      ['rest', '+15m'],
      ['sleep', '-1h'],
    ]);
  });

  test('SaveDailyReportInputSchema accepts legitimate zero values and non-negative numbers', () => {
    const valid = SaveDailyReportInputSchema.safeParse({
      dateKey: '2026-10-27',
      values: {
        quran_study_ayat: 0,
        academic_study_minutes: 120,
        routine_self_reflection: true,
        notes: null,
      },
    });
    assert.equal(valid.success, true);
  });

  test('SaveDailyReportInputSchema rejects negative numeric values', () => {
    const invalid = SaveDailyReportInputSchema.safeParse({
      dateKey: '2026-10-27',
      values: {
        academic_study_minutes: -15,
      },
    });
    assert.equal(invalid.success, false);
    if (!invalid.success) {
      assert.ok(invalid.error.issues.some((i) => i.message.includes('Negative values are not permitted')));
    }
  });

  test('SaveDailyReportInputSchema rejects negative strings that represent numbers', () => {
    const invalid = SaveDailyReportInputSchema.safeParse({
      dateKey: '2026-10-27',
      values: {
        quran_study_ayat: '-5',
      },
    });
    assert.equal(invalid.success, false);
  });

  test('SaveDailyReportInputSchema rejects NaN values', () => {
    const invalid = SaveDailyReportInputSchema.safeParse({
      dateKey: '2026-10-27',
      values: {
        academic_study_minutes: NaN,
      },
    });
    assert.equal(invalid.success, false);
  });

  test('SaveDailyReportInputSchema rejects attended classes exceeding total classes held', () => {
    const invalid = SaveDailyReportInputSchema.safeParse({
      dateKey: '2026-10-27',
      values: {
        class_total_count: 3,
        class_attended_count: 5,
      },
    });
    assert.equal(invalid.success, false);
    if (!invalid.success) {
      assert.ok(
        invalid.error.issues.some((i) =>
          i.message.includes('উপস্থিত ক্লাসের সংখ্যা মোট ক্লাসের সংখ্যার চেয়ে বেশি হতে পারে না')
        )
      );
    }
  });

  test('SaveDailyReportInputSchema accepts attended classes less than or equal to total classes', () => {
    const valid = SaveDailyReportInputSchema.safeParse({
      dateKey: '2026-10-27',
      values: {
        class_total_count: 4,
        class_attended_count: 4,
        hadith_explanation: 'হাদিস থেকে গুরুত্বপূর্ণ তাকওয়া ও ইখলাসের শিক্ষা',
        contact_ulama_count: 2,
        contact_family_meeting: true,
        dist_online_dawah_count: 10,
        social_work_count: 1,
        routine_report_confirmed: true,
      },
    });
    assert.equal(valid.success, true);
  });
});
