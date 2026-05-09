import { render, screen } from '@testing-library/react';

// Smoke test to verify the vitest + jsdom + RTL + jest-dom toolchain is wired
// up correctly. Safe to delete once real component tests exist.
describe('test environment smoke check', () => {
  test('renders a component and finds it via Testing Library', () => {
    render(<div>hello vitest</div>);
    expect(screen.getByText('hello vitest')).toBeInTheDocument();
  });

  test('jest-dom matchers are available', () => {
    render(
      <button type="button" disabled>
        Click me
      </button>
    );
    expect(screen.getByRole('button')).toBeDisabled();
  });
});
