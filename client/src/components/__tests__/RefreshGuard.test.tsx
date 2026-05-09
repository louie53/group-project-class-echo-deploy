// Component tests for RefreshGuard. Pins down the keyboard-shortcut →
// modal-open contract and the confirm-vs-cancel branch. The actual
// `location.reload()` call is verified via a stubbed location because
// jsdom 29 marks reload as non-configurable, so vi.spyOn doesn't work.
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import RefreshGuard from '../RefreshGuard';

// The listener is on `window`, not on the rendered DOM, so RTL's fireEvent
// wrappers don't help. We dispatch a real KeyboardEvent and wrap in act()
// so React flushes the state update before our next assertion.
const dispatchKeydown = (init: KeyboardEventInit): void => {
  act(() => {
    window.dispatchEvent(new KeyboardEvent('keydown', { ...init, bubbles: true }));
  });
};

// Replace the entire window.location object so we can intercept reload().
// jsdom locks `reload` as non-configurable on the real Location, but
// `window.location` itself is configurable on `window`.
const stubLocationReload = (): { reload: ReturnType<typeof vi.fn>; restore: () => void } => {
  const original = window.location;
  const reload = vi.fn();
  Object.defineProperty(window, 'location', {
    configurable: true,
    writable: true,
    value: { ...original, reload },
  });
  return {
    reload,
    restore: () => {
      Object.defineProperty(window, 'location', {
        configurable: true,
        writable: true,
        value: original,
      });
    },
  };
};

describe('RefreshGuard', () => {
  test('renders nothing until a refresh shortcut is pressed', () => {
    const { container } = render(<RefreshGuard />);
    expect(container).toBeEmptyDOMElement();
  });

  test('F5 opens the confirmation dialog', () => {
    render(<RefreshGuard />);

    dispatchKeydown({ key: 'F5' });

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText(/Refresh the page\?/)).toBeInTheDocument();
  });

  test.each([
    ['Cmd+R (mac)', { key: 'r', metaKey: true }],
    ['Cmd+Shift+R', { key: 'R', metaKey: true, shiftKey: true }],
    ['Ctrl+R (win/linux)', { key: 'r', ctrlKey: true }],
  ])('%s opens the confirmation dialog', (_label, init) => {
    render(<RefreshGuard />);

    dispatchKeydown(init);

    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  test('plain "r" with no modifier does not open the dialog', () => {
    render(<RefreshGuard />);

    dispatchKeydown({ key: 'r' });

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  test('Escape closes an open dialog', () => {
    render(<RefreshGuard />);
    dispatchKeydown({ key: 'F5' });
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    dispatchKeydown({ key: 'Escape' });

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  test('clicking "Stay" closes the dialog without reloading', async () => {
    const user = userEvent.setup();
    const { reload, restore } = stubLocationReload();

    render(<RefreshGuard />);
    dispatchKeydown({ key: 'F5' });

    await user.click(screen.getByRole('button', { name: /stay/i }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(reload).not.toHaveBeenCalled();

    restore();
  });

  test('clicking "Refresh anyway" calls window.location.reload', async () => {
    const user = userEvent.setup();
    const { reload, restore } = stubLocationReload();

    render(<RefreshGuard />);
    dispatchKeydown({ key: 'F5' });

    await user.click(screen.getByRole('button', { name: /refresh anyway/i }));

    expect(reload).toHaveBeenCalledTimes(1);

    restore();
  });
});
