// Serve the bundled production build locally, without installing packages.
import { createServer } from 'node:http'
import { createReadStream, statSync } from 'node:fs'
import { extname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('./dist/', import.meta.url))
const types = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css',
  '.svg': 'image/svg+xml', '.glb': 'model/gltf-binary', '.webp': 'image/webp',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.txt': 'text/plain; charset=utf-8'
}
const port = Number(process.env.PORT || 3000)
const server = createServer((req,res) => {
  try {
    if(!['GET','HEAD'].includes(req.method)) throw Error()
    const name = new URL(req.url,'http://localhost').pathname
    const file = name==='/' ? 'index.html' : name.slice(1)
    if(!/^(?:(?:assets|stills|licenses)\/)?[\w.-]+$/.test(file)) throw Error()
    const path=join(root,file)
    const meta=statSync(path)
    if(!meta.isFile())throw Error()
    res.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream','Content-Length':meta.size})
    if(req.method==='HEAD') res.end()
    else createReadStream(path).pipe(res)
  } catch {
    res.writeHead(404)
    res.end('File unavailable')
  }
})
server.listen(port,'127.0.0.1',()=>console.log('The Wealth Effect at http://127.0.0.1:'+port+'/'))
