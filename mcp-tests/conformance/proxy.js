import http from 'node:http'

/** The official tests cannot log in, so this adds the token to their requests. */
export async function startProxy(target, token) {
  const { hostname, port } = new URL(target)
  const server = http.createServer((request, response) => {
    const headers = { ...request.headers, authorization: `Bearer ${token}` }
    const forward = http.request(
      { hostname, port, path: request.url, method: request.method, headers },
      (answer) => {
        response.writeHead(answer.statusCode, answer.headers)
        answer.pipe(response)
      },
    )
    forward.on('error', (error) => response.destroy(error))
    request.pipe(forward)
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  return { url: `http://localhost:${server.address().port}`, stop: () => server.close() }
}
