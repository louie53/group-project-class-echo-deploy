// Global test setup. Loaded before each test file.
// 1. Extends Vitest's `expect` with @testing-library/jest-dom matchers
//    (e.g. toBeInTheDocument, toHaveTextContent).
// 2. Auto-cleans React Testing Library mounts after each test. RTL only
//    auto-cleans under Jest; under Vitest we wire it up explicitly so that
//    state from one test (e.g. open modals attached to window listeners)
//    doesn't leak into the next.
import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

afterEach(() => {
  cleanup();
});
