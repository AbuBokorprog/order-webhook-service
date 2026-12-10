import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    globalSetup: './tests/globalSetup.ts',
    setupFiles: ['./tests/setup.ts'],
    // All test files share one database
    fileParallelism: false,
  },
})
