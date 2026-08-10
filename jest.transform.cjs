/* eslint-env node */
const { transformSync } = require('esbuild')

module.exports = {
  process(sourceText) {
    return transformSync(sourceText, {
      format: 'cjs',
      loader: 'jsx',
      jsx: 'automatic',
      sourcemap: 'inline',
      target: 'node18',
    })
  },
}
