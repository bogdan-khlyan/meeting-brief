import { join } from 'node:path'

export default {
  output: 'standalone',
  outputFileTracingRoot: join(import.meta.dirname, '../..'),
  devIndicators: false,
  sassOptions: {
    loadPaths: [join(import.meta.dirname, 'src/styles')],
  },
}
