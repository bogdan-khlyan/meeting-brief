import { existsSync } from 'node:fs'

import { buildApp } from './app.js'
import { settings } from './config.js'

const envFile = new URL('../../../.env', import.meta.url)

if (existsSync(envFile)) {
  process.loadEnvFile(envFile)
}

const config = settings.parse(process.env)
const app = buildApp(config)
const address = await app.listen({ port: config.PORT, host: config.HOST })

console.log(`Meeting Brief API listening at ${address}`)
