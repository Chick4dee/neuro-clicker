// Локальный сервер предпросмотра; с --watch пересобирает игру при изменениях.
import { createServer } from 'node:http';
import { watch } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build } from './build.mjs';

const PORT = Number(process.env.PORT) || 4173;
const page = new URL('../dist/index.html', import.meta.url);

await build();

if (process.argv.includes('--watch')) {
  let timer;
  const rebuild = () => {
    clearTimeout(timer);
    timer = setTimeout(() => build().then(
      () => console.log('пересобрано'),
      (error) => console.error(error.message),
    ), 100);
  };
  watch(fileURLToPath(new URL('../src', import.meta.url)), { recursive: true }, rebuild);
  watch(fileURLToPath(new URL('./shell.html', import.meta.url)), rebuild);
}

createServer(async (request, response) => {
  if (new URL(request.url, 'http://localhost').pathname !== '/') {
    response.writeHead(404).end();
    return;
  }
  response.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
  response.end(await readFile(page));
}).listen(PORT, '127.0.0.1', () => console.log(`http://localhost:${PORT}`));
