import './env.mjs'
import { createApp } from './app.mjs'
const { app, ledger } = createApp()
const port = Number(process.env.PORT || 3000)
const server = app.listen(port, process.env.HOST || '127.0.0.1', () =>
  console.log('VyaparVoice AI listening on port ' + port)
)
for (const signal of ['SIGINT', 'SIGTERM'])
  process.on(signal, () =>
    server.close(() => {
      ledger.close()
      process.exit(0)
    })
  )
