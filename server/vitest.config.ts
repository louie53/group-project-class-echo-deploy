import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    setupFiles: './vitest.setup.ts',
    // mongoose's global connection state is incompatible with parallel test
    // files — every file would race for the same default connection. Required
    // when using mongodb-memory-server across multiple suites.
    fileParallelism: false,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'html', 'lcov'],
      include: ['src/**/*.ts'],
      exclude: [
        'src/**/*.test.ts',
        'src/**/__tests__/**',
        'src/index.ts',
        'src/seed.ts',
        'src/scripts/**',
        'src/types/**',
        'src/mocks/**',
      ],
    },
  },
});
