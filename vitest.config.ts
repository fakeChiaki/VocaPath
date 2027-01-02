import { defineConfig, mergeConfig } from 'vitest/config'
import viteConfig from './vite.config.ts'

export default mergeConfig(
  viteConfig,
  defineConfig({
    test: { environment: 'jsdom', include: ['src/**/*.spec.ts'], restoreMocks: true,
      coverage: {
        provider: 'v8',
        reporter: ['text', 'lcov', 'html'],
        include: ['src/**/*.{ts,vue}'],
        exclude: ['src/**/*.spec.ts', 'src/test/**', 'src/**/*.d.ts'],
        thresholds: { statements: 70, branches: 70, functions: 70, lines: 70 },
      },
    },
  }),
)
