import './env.mjs'
import { createServer } from 'vite'
import { createApp } from './app.mjs'
const { app, ledger } = createApp({ serveBuilt: false })
const host = process.env.HOST || '127.0.0.1',
  port = Number(process.env.PORT || 3000)
const server = app.listen(port, host, () =>
  console.log('VyaparVoice AI ready at http://' + host + ':' + port)
)
const vite = await createServer({
  server: { middlewareMode: true, hmr: { server } },
  appType: 'spa',
})
app.use(vite.middlewares)
for (const signal of ['SIGINT', 'SIGTERM'])
  process.on(signal, async () => {
    await vite.close()
    server.close(() => {
      ledger.close()
      process.exit(0)
    })
  })
