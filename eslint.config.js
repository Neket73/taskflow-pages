import js from '@eslint/js'
import globals from 'globals'
export default [
  js.configs.recommended,
  { files: ['app.js', 'src/**/*.js'], languageOptions: { globals: globals.browser } },
  { files: ['scripts/**/*.js', 'tests/**/*.js', 'playwright.config.js'], languageOptions: { globals: globals.node } }
]
