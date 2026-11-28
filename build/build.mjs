// Собирает всё в один dist/index.html.
import { build as esbuild } from 'esbuild';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const at = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));

const FONTS = [
  { family: 'Golos Text', pkg: 'golos-text', weights: [400, 600] },
  { family: 'Unbounded', pkg: 'unbounded', weights: [500, 700] },
];
const SUBSETS = {
  cyrillic: 'U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116',
  latin: 'U+0000-00FF,U+0131,U+0152-0153,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2212,U+221E',
};

async function fontFaces() {
  const faces = [];
  for (const font of FONTS) {
    for (const weight of font.weights) {
      for (const [subset, range] of Object.entries(SUBSETS)) {
        const file = `node_modules/@fontsource/${font.pkg}/files/${font.pkg}-${subset}-${weight}-normal.woff2`;
        const data = (await readFile(at(file))).toString('base64');
        faces.push(`@font-face{font-family:'${font.family}';font-weight:${weight};font-display:swap;` +
          `src:url(data:font/woff2;base64,${data}) format('woff2');unicode-range:${range}}`);
      }
    }
  }
  return faces.join('\n');
}

export async function build() {
  const bundle = await esbuild({
    entryPoints: [at('src/main.js')],
    bundle: true,
    format: 'iife',
    target: 'es2022',
    charset: 'utf8',
    minify: true,
    write: false,
  });
  const script = bundle.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
  const styles = `${await fontFaces()}\n${await readFile(at('src/styles.css'), 'utf8')}`;
  const shell = await readFile(at('build/shell.html'), 'utf8');
  // Замена через функцию: в коде могут встречаться последовательности вида $&.
  const html = shell.replace('/*STYLES*/', () => styles).replace('/*SCRIPT*/', () => script);
  await mkdir(at('dist'), { recursive: true });
  await writeFile(at('dist/index.html'), html);
  return html.length;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const size = await build();
  console.log(`dist/index.html: ${Math.round(size / 1024)} КБ`);
}
