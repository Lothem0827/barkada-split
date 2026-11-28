/**
 * https://nextjs.org/docs/pages/building-your-application/configuring/custom-server
 * Custom server so launchEditorMiddleware can open IDE (Edge middleware cannot).
 */
import { createServer } from "node:http"
import { networkInterfaces } from "node:os"
import next from "next"
import { launchEditorMiddleware } from "@react-dev-inspector/middleware"

// Middleware defaults to `code` (VS Code). This machine has Cursor CLI only.
process.env.REACT_EDITOR ??= "cursor"

const dev = process.env.NODE_ENV !== "production"
const hostname = process.env.HOST || "0.0.0.0"
const port = process.env.PORT ? Number(process.env.PORT) : 3000
const app = next({
  dev,
  hostname,
  port,
})
const handle = app.getRequestHandler()

function lanIPv4() {
  for (const list of Object.values(networkInterfaces())) {
    for (const net of list ?? []) {
      if (net.family === "IPv4" && !net.internal) return net.address
    }
  }
  return null
}

app.prepare().then(() => {
  createServer((req, res) => {
    const middlewares = [
      launchEditorMiddleware,
      (req, res) => handle(req, res),
    ]

    const middlewarePipeline = middlewares.reduceRight(
      (next, middleware) => () => {
        middleware(req, res, next)
      },
      () => {}
    )

    try {
      middlewarePipeline()
    } catch (err) {
      console.error("Error occurred handling", req.url, err)
      res.statusCode = 500
      res.end("internal server error")
    }
  })
    .once("error", (err) => {
      console.error(err)
      process.exit(1)
    })
    .listen(port, hostname, () => {
      const lan = lanIPv4()
      console.debug(`\n > Local:   http://localhost:${port}`)
      if (lan) console.debug(` > Network: http://${lan}:${port}\n`)
      else console.debug("")
    })
})
