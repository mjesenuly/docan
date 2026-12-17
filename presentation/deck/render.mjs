// node presentation/deck/render.mjs → presentation/final_presentation.pdf (needs puppeteer-core + Chrome)
import puppeteer from 'puppeteer-core';
import { fileURLToPath } from 'node:url';
const dir = fileURLToPath(new URL('.', import.meta.url));
const b = await puppeteer.launch({ executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage();
await p.setViewport({ width: 1920, height: 1080 });
await p.goto(`file://${dir}index.html`, { waitUntil: 'networkidle0' });
await p.evaluate(() => document.fonts.ready);
await p.pdf({ path: `${dir}../final_presentation.pdf`, width: '1920px', height: '1080px', printBackground: true, preferCSSPageSize: true });
for (const [i, el] of (await p.$$('section')).entries()) if (i < 99) await el.screenshot({ path: `/tmp/deck-${String(i + 1).padStart(2, '0')}.png` });
await b.close();
