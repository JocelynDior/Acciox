// api/vitest.config.js (Phase 20)
// Without this file Vitest would pick up the website's vite.config.js one folder up and find no server tests.
export default {
  test: {
    environment: 'node',
    include: ['tests/**/*.test.js'],
  },
}
