import { describe, expect, it } from 'vitest';
import {
  addDaysYmd,
  diffDaysYmd,
  formatDaysPassed,
  formatDisplayDate,
  formatDueStatus,
  formatFullDayDate,
  formatShortDate,
  getGreetingKarachi,
  getTodayKarachi,
} from '../utils/date';
import { buildTodaySummary, searchApp } from '../utils/reminders';
import {
  createEmptyState,
  normalizeLink,
  validateAndNormalizeState,
} from '../utils/storage';

describe('Asia Karachi date utilities', () => {
  it('computes today in Asia/Karachi correctly across UTC midnight boundaries', () => {
    // 2026-12-22 20:30:00Z is already 2026-12-23 01:30:00 in Asia/Karachi (+05:00)
    const utcNight = new Date('2026-12-22T20:30:00Z');
    expect(getTodayKarachi(utcNight)).toBe('2026-12-23');
    expect(getGreetingKarachi(utcNight)).toBe('Good night');
    expect(getGreetingKarachi(new Date('2026-12-22T04:00:00Z'))).toBe('Good morning');
    expect(getGreetingKarachi(new Date('2026-12-22T09:00:00Z'))).toBe('Good afternoon');
    expect(getGreetingKarachi(new Date('2026-12-22T14:00:00Z'))).toBe('Good evening');
  });

  it('adds days cleanly and formats dates without dashes commas or quotes', () => {
    const start = '2026-12-22';
    const twoDays = addDaysYmd(start, 2);
    expect(twoDays).toBe('2026-12-24');
    expect(diffDaysYmd(start, twoDays)).toBe(2);

    const formatted = [
      formatDisplayDate(start),
      formatShortDate(start),
      formatFullDayDate(start),
      formatDaysPassed(start, twoDays),
      formatDueStatus('2026-12-21', start),
      formatDueStatus(start, start),
      formatDueStatus(twoDays, start),
    ];

    for (const str of formatted) {
      expect(str).not.toMatch(/[-–—,"'‘’“”]/);
    }
    expect(formatDisplayDate('2026-12-22')).toBe('22 December 2026');
    expect(formatFullDayDate('2026-12-22')).toBe('Tuesday 22 December 2026');
  });
});

describe('Today summary and reminder lifecycle', () => {
  it('places 2 days later in Coming Next and yesterday in Overdue', () => {
    const state = createEmptyState();
    const today = '2026-12-22';

    state.followups.push(
      {
        id: 'p1',
        name: 'Ali Raza',
        link: 'https://www.linkedin.com/in/aliraza/',
        dateMessaged: today,
        lastMessage: 'Hi Ali, let us connect.',
        nextFollowupDate: addDaysYmd(today, 2),
        notes: '',
        status: 'Waiting',
        history: [{ id: 'h1', date: today, message: 'Hi Ali, let us connect.' }],
        createdAt: '2026-12-22T08:00:00Z',
        updatedAt: '2026-12-22T08:00:00Z',
      },
      {
        id: 'p2',
        name: 'Sara Khan',
        link: 'https://linkedin.com/in/sarakhan',
        dateMessaged: '2026-12-19',
        lastMessage: 'Following up on our chat',
        nextFollowupDate: '2026-12-21',
        notes: '',
        status: 'Waiting',
        history: [{ id: 'h2', date: '2026-12-19', message: 'Following up on our chat' }],
        createdAt: '2026-12-19T08:00:00Z',
        updatedAt: '2026-12-19T08:00:00Z',
      }
    );

    const summary = buildTodaySummary(state, today);
    expect(summary.overdue).toHaveLength(1);
    expect(summary.overdue[0].id).toBe('p2');
    expect(summary.dueToday).toHaveLength(0);
    expect(summary.comingNext).toHaveLength(1);
    expect(summary.comingNext[0].id).toBe('p1');
    expect(summary.totalDueCount).toBe(1);
    expect(summary.followupDueCount).toBe(1);
  });

  it('stops reminders when status becomes Replied Call Booked or Closed', () => {
    const state = createEmptyState();
    const today = '2026-12-22';

    state.followups.push(
      {
        id: 'p1',
        name: 'One',
        link: '',
        dateMessaged: '2026-12-20',
        lastMessage: 'Hi',
        nextFollowupDate: '2026-12-21',
        notes: '',
        status: 'Replied',
        history: [],
        createdAt: '2026-12-20T00:00:00Z',
        updatedAt: '2026-12-20T00:00:00Z',
      },
      {
        id: 'p2',
        name: 'Two',
        link: '',
        dateMessaged: '2026-12-20',
        lastMessage: 'Hi',
        nextFollowupDate: '2026-12-22',
        notes: '',
        status: 'Call Booked',
        history: [],
        createdAt: '2026-12-20T00:00:00Z',
        updatedAt: '2026-12-20T00:00:00Z',
      },
      {
        id: 'p3',
        name: 'Three',
        link: '',
        dateMessaged: '2026-12-20',
        lastMessage: 'Hi',
        nextFollowupDate: '2026-12-21',
        notes: '',
        status: 'Closed',
        history: [],
        createdAt: '2026-12-20T00:00:00Z',
        updatedAt: '2026-12-20T00:00:00Z',
      }
    );

    const summary = buildTodaySummary(state, today);
    expect(summary.overdue).toHaveLength(0);
    expect(summary.dueToday).toHaveLength(0);
    expect(summary.comingNext).toHaveLength(0);
    expect(summary.totalDueCount).toBe(0);
  });

  it('includes board reminders on Today and hides them when marked done', () => {
    const state = createEmptyState();
    const today = '2026-12-22';

    state.boards.push({
      id: 'b1',
      name: 'Outreach Sprint',
      items: [
        {
          id: 'bi1',
          type: 'task',
          title: 'Send case study link',
          details: '',
          url: '',
          reminderDate: today,
          done: false,
          createdAt: '2026-12-22T08:00:00Z',
          updatedAt: '2026-12-22T08:00:00Z',
        },
      ],
      createdAt: '2026-12-22T08:00:00Z',
      updatedAt: '2026-12-22T08:00:00Z',
    });

    const beforeDone = buildTodaySummary(state, today);
    expect(beforeDone.dueToday).toHaveLength(1);
    expect(beforeDone.totalDueCount).toBe(1);
    expect(beforeDone.followupDueCount).toBe(0);

    state.boards[0].items[0].done = true;
    const afterDone = buildTodaySummary(state, today);
    expect(afterDone.dueToday).toHaveLength(0);
    expect(afterDone.totalDueCount).toBe(0);
  });
});

describe('Link normalization global search and backup validation', () => {
  it('normalizes LinkedIn links accurately for duplicate checks', () => {
    expect(normalizeLink('https://www.linkedin.com/in/haseeb/?trk=nav_type')).toBe(
      'linkedin.com/in/haseeb'
    );
    expect(normalizeLink('http://linkedin.com/in/haseeb')).toBe('linkedin.com/in/haseeb');
  });

  it('preserves user exact saved text with punctuation during backup roundtrip', () => {
    const state = createEmptyState();
    const userPrompt = 'Hey - write a "punchy", 2-line hook! Don\'t change anything.';
    state.prompts.push({
      id: 'pr1',
      kind: 'prompts',
      title: 'Cold DM Hook',
      content: userPrompt,
      date: '2026-12-22',
      pinned: true,
      createdAt: '2026-12-22T08:00:00Z',
      updatedAt: '2026-12-22T08:00:00Z',
    });

    const restored = validateAndNormalizeState(JSON.parse(JSON.stringify(state)));
    expect(restored).not.toBeNull();
    expect(restored?.prompts[0].content).toBe(userPrompt);
    expect(searchApp(restored!, 'punchy')).toHaveLength(1);
  });
});
