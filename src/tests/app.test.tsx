// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import { addDaysYmd, getGreetingKarachi, getTodayKarachi } from '../utils/date';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const FORBIDDEN_UI_CHARS = /[-–—,"'‘’“”]/;

function assertNoForbiddenCharsInElement(rootEl: HTMLElement) {
  const text = rootEl.textContent ?? '';
  expect(text, `Forbidden char in textContent: ${text}`).not.toMatch(FORBIDDEN_UI_CHARS);

  const inputs = rootEl.querySelectorAll('input, textarea');
  inputs.forEach((el) => {
    const placeholder = el.getAttribute('placeholder') ?? '';
    expect(placeholder, `Forbidden char in placeholder: ${placeholder}`).not.toMatch(
      FORBIDDEN_UI_CHARS
    );
  });
}

function setNativeValue(el: HTMLInputElement | HTMLTextAreaElement, value: string) {
  const proto =
    el instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype;
  const descriptor = Object.getOwnPropertyDescriptor(proto, 'value');
  descriptor?.set?.call(el, value);
  el.dispatchEvent(new Event('input', { bubbles: true }));
  el.dispatchEvent(new Event('change', { bubbles: true }));
}

function findButtonByText(container: HTMLElement, text: string): HTMLButtonElement {
  const btns = Array.from(container.querySelectorAll('button'));
  const exact = btns.find((b) => b.textContent?.trim() === text);
  if (exact) return exact;
  const startsWith = btns.find(
    (b) => b.classList.contains('wd-nav-btn') && b.textContent?.trim().startsWith(text)
  );
  if (startsWith) return startsWith;
  throw new Error(
    `Button "${text}" not found. Available: ${btns.map((b) => b.textContent?.trim()).join(' | ')}`
  );
}

describe('Webixus Desk full UI flows', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    localStorage.clear();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);

    Object.assign(navigator, {
      clipboard: {
        writeText: vi.fn().mockResolvedValue(undefined),
      },
    });
  });

  afterEach(async () => {
    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it('starts empty on Today without fake data and passes UI copy character rules across all sections', async () => {
    await act(async () => {
      root.render(<App />);
    });

    expect(container.textContent).toContain(getGreetingKarachi());
    expect(container.textContent).not.toContain('Haseeb');
    expect(container.textContent).toContain('You are all clear today');
    expect(container.textContent).toContain('Overdue');
    expect(container.textContent).toContain('Due Today');
    expect(container.textContent).toContain('Coming Next');
    assertNoForbiddenCharsInElement(container);

    const tabs = ['Followups', 'Prompts', 'Comment Strategies', 'Ideas', 'Open Boards', 'Settings'];
    for (const label of tabs) {
      await act(async () => {
        findButtonByText(container, label).click();
      });
      assertNoForbiddenCharsInElement(container);
    }
  });

  it('completes all 5 user verification flows plus duplicate link done undo and search', async () => {
    const today = getTodayKarachi();
    const twoDaysLater = addDaysYmd(today, 2);
    const yesterday = addDaysYmd(today, -1);

    await act(async () => {
      root.render(<App />);
    });

    // 1. Add a person today and confirm reminder defaults to two days later
    await act(async () => {
      findButtonByText(container, 'Followups').click();
    });
    await act(async () => {
      findButtonByText(container, 'Add Person').click();
    });

    const nameInput = container.querySelector('#person-name') as HTMLInputElement;
    const linkInput = container.querySelector('#person-link') as HTMLInputElement;
    const dateMessagedInput = container.querySelector('#person-date-messaged') as HTMLInputElement;
    const nextDateInput = container.querySelector('#person-next-date') as HTMLInputElement;
    const msgInput = container.querySelector('#person-message') as HTMLTextAreaElement;

    expect(dateMessagedInput.value).toBe(today);
    expect(nextDateInput.value).toBe(twoDaysLater);

    await act(async () => {
      setNativeValue(nameInput, 'Zain Malik');
      setNativeValue(linkInput, 'https://www.linkedin.com/in/zainmalik/');
      setNativeValue(msgInput, 'Hi Zain, loved your post.');
    });
    await act(async () => {
      findButtonByText(container, 'Save Person').click();
    });

    // Check duplicate link guard warns and opens old record
    await act(async () => {
      findButtonByText(container, 'Add Person').click();
    });
    await act(async () => {
      setNativeValue(container.querySelector('#person-name') as HTMLInputElement, 'Duplicate Zain');
      setNativeValue(
        container.querySelector('#person-link') as HTMLInputElement,
        'https://linkedin.com/in/zainmalik?trk=feed'
      );
    });
    expect(container.textContent).toContain('This link is already saved for Zain Malik');
    await act(async () => {
      findButtonByText(container, 'Save Person').click();
    });
    expect(container.textContent).toContain('This link is already saved so the existing record was opened');
    expect(container.textContent).toContain('Zain Malik');
    await act(async () => {
      (container.querySelector('button[aria-label="Close record"]') as HTMLButtonElement).click();
    });

    // 2. Add another person with followup date yesterday and confirm Overdue on Today
    await act(async () => {
      findButtonByText(container, 'Add Person').click();
    });
    await act(async () => {
      setNativeValue(container.querySelector('#person-name') as HTMLInputElement, 'Bilal Ahmed');
      setNativeValue(container.querySelector('#person-next-date') as HTMLInputElement, yesterday);
    });
    await act(async () => {
      findButtonByText(container, 'Save Person').click();
    });

    await act(async () => {
      findButtonByText(container, 'Today').click();
    });
    expect(container.textContent).toContain('Bilal Ahmed');
    expect(container.textContent).toContain('1 day overdue');
    expect(container.textContent).toContain('Zain Malik');
    expect(container.textContent).toContain('In 2 days');

    // Press Done on Bilal Ahmed and confirm full history + next date update
    const bilalCard = Array.from(container.querySelectorAll('article')).find((a) =>
      a.textContent?.includes('Bilal Ahmed')
    )!;
    await act(async () => {
      findButtonByText(bilalCard, 'Done').click();
    });
    await act(async () => {
      setNativeValue(
        container.querySelector('#done-sent-msg') as HTMLTextAreaElement,
        'Quick nudge here'
      );
    });
    await act(async () => {
      findButtonByText(container, 'Save Followup').click();
    });
    expect(container.textContent).toContain('You are all clear today');

    // 3. Save a prompt, refresh (remount), confirm still there and copies correctly
    await act(async () => {
      findButtonByText(container, 'Prompts').click();
    });
    await act(async () => {
      findButtonByText(container, 'New Prompt').click();
    });
    const promptBody = 'Write a crisp hook - use "real" numbers, please.';
    await act(async () => {
      setNativeValue(container.querySelector('#compose-text') as HTMLTextAreaElement, promptBody);
      setNativeValue(container.querySelector('#compose-name') as HTMLInputElement, 'Hook Writer');
    });
    await act(async () => {
      findButtonByText(container, 'Save').click();
    });

    // Simulate page refresh by unmounting and mounting fresh App
    await act(async () => {
      root.unmount();
    });
    root = createRoot(container);
    await act(async () => {
      root.render(<App />);
    });

    // Opens Today first on every load!
    expect(container.textContent).toContain(getGreetingKarachi());
    expect(container.textContent).not.toContain('Haseeb');

    await act(async () => {
      findButtonByText(container, 'Prompts').click();
    });
    expect(container.textContent).toContain('Hook Writer');

    await act(async () => {
      container.querySelector('article')?.click();
    });
    await act(async () => {
      findButtonByText(container, 'Copy').click();
    });
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(promptBody);
    expect(container.textContent).toContain('Copied');

    // Test Delete confirmation + Undo on the prompt
    await act(async () => {
      findButtonByText(container, 'Delete').click();
    });
    expect(container.textContent).toContain('Delete Item');
    await act(async () => {
      const dialog = container.querySelector('[data-confirm-dialog="true"]') as HTMLElement;
      findButtonByText(dialog, 'Delete').click();
    });
    expect(container.querySelector('.wd-grid')).toBeNull();
    expect(container.textContent).toContain('Deleted Hook Writer');
    await act(async () => {
      findButtonByText(container, 'Undo').click();
    });
    expect(container.textContent).toContain('Hook Writer');

    // 4. Create a board with a reminder and confirm it shows on Today
    await act(async () => {
      findButtonByText(container, 'New Board').click();
    });
    await act(async () => {
      setNativeValue(
        container.querySelector('#board-name-input') as HTMLInputElement,
        'Weekly Pipeline'
      );
    });
    await act(async () => {
      findButtonByText(container, 'Create Board').click();
    });

    await act(async () => {
      setNativeValue(
        container.querySelector('#board-item-title') as HTMLInputElement,
        'Send LinkedIn deck'
      );
      setNativeValue(container.querySelector('#board-item-reminder') as HTMLInputElement, today);
    });
    await act(async () => {
      findButtonByText(container, 'Add to Board').click();
    });

    await act(async () => {
      findButtonByText(container, 'Today').click();
    });
    expect(container.textContent).toContain('Send LinkedIn deck');
    expect(container.textContent).toContain('Weekly Pipeline');

    // Test Global Search finds saved prompt and opens it
    const searchInput = container.querySelector('input[aria-label="Search the whole app"]') as HTMLInputElement;
    await act(async () => {
      setNativeValue(searchInput, 'Hook Writer');
    });
    expect(container.textContent).toContain('Prompts');
    await act(async () => {
      (container.querySelector('.wd-search-result') as HTMLButtonElement).click();
    });
    expect(container.textContent).toContain(promptBody);
    await act(async () => {
      (container.querySelector('button[aria-label="Close item"]') as HTMLButtonElement).click();
    });

    // 5. Switch dark and light mode and verify document theme updates
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    await act(async () => {
      findButtonByText(container, 'Dark').click();
    });
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    await act(async () => {
      findButtonByText(container, 'Light').click();
    });
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
  });
});
