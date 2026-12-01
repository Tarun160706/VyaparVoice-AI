import { loadEnvFile } from 'node:process'
import { fileURLToPath } from 'node:url'

// Load before the server imports providers, even when launched outside npm.
try {
  loadEnvFile(fileURLToPath(new URL('../.env', import.meta.url)))
} catch (error) {
  if (error.code !== 'ENOENT') throw error
}
