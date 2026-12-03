import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts', 'src/**/*.test.ts'],
    testTimeout: process.env.GOLDEN === 'full' ? 600_000 : 60_000,
  },
});
