/*
 * Turn a Goodreads library export into the small list the Star Shelf
 * cartridge draws.
 *
 *   npm run reading:import -- path/to/goodreads_library_export.csv [--years 3]
 *
 * It keeps the books on the "read" shelf that have a finish date in the last
 * few calendar years, plus whatever is on the "currently-reading" shelf, and
 * writes src/data/reading.json. Reviews and private notes are never copied.
 * To leave a book out, add its Goodreads id to the "exclude" list in that
 * file; the list survives the next import.
 */
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const OUTPUT = path.join(
  path.dirname(fileURLToPath(import.meta.url)),
  '../src/data/reading.json',
);

/** A date the way Goodreads writes it: 2026/12/02. */
const DATE = /^\d{4}\/\d{2}\/\d{2}$/;

/**
 * @typedef {object} Book
 * @property {string} id Its Goodreads id.
 * @property {string} title
 * @property {string} [series]
 * @property {number} [number] Its place in the series.
 * @property {string} author
 * @property {number} pages
 * @property {number} rating Out of 5; 0 means not rated.
 * @property {string} read The day it was finished, as YYYY-MM-DD.
 * @property {number} published The year it first came out.
 */

/**
 * A book on the "currently-reading" shelf: no finish date and no rating yet.
 * @typedef {object} CurrentBook
 * @property {string} id Its Goodreads id.
 * @property {string} title
 * @property {string} [series]
 * @property {number} [number] Its place in the series.
 * @property {string} author
 * @property {number} pages
 * @property {number} published The year it first came out.
 * @property {string} asOf The day the list was made, as YYYY-MM-DD.
 */

/**
 * Parse CSV with quoted fields, doubled quotes and line breaks inside quotes.
 * @param {string} text
 * @returns {Record<string, string>[]} One object per row, keyed by the header.
 */
export function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (char === '"') quoted = false;
      else field += char;
    } else if (char === '"') quoted = true;
    else if (char === ',') {
      row.push(field);
      field = '';
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && text[i + 1] === '\n') i++;
      row.push(field);
      field = '';
      if (row.length > 1 || row[0] !== '') rows.push(row);
      row = [];
    } else field += char;
  }
  if (field !== '' || row.length) {
    row.push(field);
    rows.push(row);
  }
  const [header = [], ...records] = rows;
  return records.map((record) =>
    Object.fromEntries(header.map((name, i) => [name, record[i] ?? ''])),
  );
}

/** @param {string} text */
const tidy = (text) => text.replace(/\s+/g, ' ').trim();

/**
 * "The Waste Lands (Dark Tower, #3)" is a title, a series and a number.
 * @param {string} raw
 * @returns {{ title: string, series?: string, number?: number }}
 */
export function splitTitle(raw) {
  const full = tidy(raw);
  const match = /^(.*?)\s*\(([^()]+?),?\s+#(\d+(?:\.\d+)?)\)$/.exec(full);
  let title = match ? match[1] : full;
  // A long subtitle is dropped; a short one is part of the name.
  for (const mark of [': ', ' - '])
    if (title.length > 44 && title.includes(mark))
      title = title.slice(0, title.indexOf(mark));
  return match
    ? { title, series: match[2].trim(), number: Number(match[3]) }
    : { title };
}

/**
 * Two spellings of one series ("Dark Tower", "The Dark Tower") share a key.
 * @param {string} name
 */
export function seriesKey(name) {
  return name
    .toLowerCase()
    .replace(/^the /, '')
    .replace(/^star wars: /, '')
    .replace(/ (saga|series|trilogy)$/, '');
}

/**
 * The finished books of the last few calendar years, oldest first.
 * @param {Record<string, string>[]} records Rows of the export.
 * @param {{ years?: number, exclude?: string[] }} [options]
 * @returns {Book[]}
 */
export function toBooks(records, { years = 3, exclude = [] } = {}) {
  const read = records
    .filter((record) => record['Exclusive Shelf'] === 'read')
    .filter((record) => DATE.test(record['Date Read']))
    .filter((record) => !exclude.includes(record['Book Id']));
  if (!read.length) return [];
  const lastYear = Math.max(
    ...read.map((record) => Number(record['Date Read'].slice(0, 4))),
  );
  const firstYear = lastYear - years + 1;

  const books = read
    .filter((record) => Number(record['Date Read'].slice(0, 4)) >= firstYear)
    .map((record) => ({
      id: record['Book Id'],
      ...splitTitle(record.Title),
      author: tidy(record.Author),
      pages: Number(record['Number of Pages']) || 0,
      rating: Number(record['My Rating']) || 0,
      read: record['Date Read'].replaceAll('/', '-'),
      published:
        Number(record['Original Publication Year']) ||
        Number(record['Year Published']) ||
        Number(record['Date Read'].slice(0, 4)),
    }))
    .sort(
      (a, b) =>
        a.read.localeCompare(b.read) ||
        (a.number ?? 0) - (b.number ?? 0) ||
        a.title.localeCompare(b.title),
    );

  // Every book in a series carries the same name: the fullest one in use.
  const names = new Map();
  for (const { series } of books) {
    if (!series) continue;
    const key = seriesKey(series);
    if ((names.get(key)?.length ?? 0) < series.length) names.set(key, series);
  }
  return books.map(({ id, title, series, number, ...rest }) => ({
    id,
    title,
    ...(series ? { series: names.get(seriesKey(series)), number } : {}),
    ...rest,
  }));
}

/**
 * The last day anything was added or finished, as YYYY-MM-DD: the nearest an
 * export comes to saying when it was made.
 * @param {Record<string, string>[]} records Rows of the export.
 */
export function latestDay(records) {
  const days = records
    .flatMap((record) => [record['Date Added'], record['Date Read']])
    .filter((day) => DATE.test(day ?? ''));
  return days.sort().at(-1)?.replaceAll('/', '-') ?? '';
}

/**
 * The books being read now, in the order they were started on.
 * @param {Record<string, string>[]} records Rows of the export.
 * @param {{ asOf: string, exclude?: string[], books?: Book[] }} options
 *   `asOf` is the day the list was made. `books` are the finished ones, so a
 *   series is spelt the way they spell it.
 * @returns {CurrentBook[]}
 */
export function toReading(records, { asOf, exclude = [], books = [] }) {
  const names = new Map(
    books
      .filter(({ series }) => series)
      .map(({ series }) => [seriesKey(series), series]),
  );
  return records
    .filter((record) => record['Exclusive Shelf'] === 'currently-reading')
    .filter((record) => !exclude.includes(record['Book Id']))
    .sort(
      (a, b) =>
        (a['Date Added'] ?? '').localeCompare(b['Date Added'] ?? '') ||
        a.Title.localeCompare(b.Title),
    )
    .map((record) => {
      const { title, series, number } = splitTitle(record.Title);
      return {
        id: record['Book Id'],
        title,
        ...(series
          ? { series: names.get(seriesKey(series)) ?? series, number }
          : {}),
        author: tidy(record.Author),
        pages: Number(record['Number of Pages']) || 0,
        published:
          Number(record['Original Publication Year']) ||
          Number(record['Year Published']) ||
          Number(asOf.slice(0, 4)),
        asOf,
      };
    });
}

async function main() {
  const args = process.argv.slice(2);
  const source = args.find((arg) => !arg.startsWith('--'));
  if (!source) {
    console.error(
      'Usage: npm run reading:import -- <goodreads export.csv> [--years 3]',
    );
    process.exit(1);
  }
  const yearsAt = args.indexOf('--years');
  const years = yearsAt >= 0 ? Number(args[yearsAt + 1]) : 3;
  if (!Number.isInteger(years) || years < 1) {
    console.error('--years needs a whole number of 1 or more');
    process.exit(1);
  }

  let exclude = [];
  try {
    exclude = JSON.parse(await readFile(OUTPUT, 'utf8')).exclude ?? [];
  } catch {
    // First import: there is no list to keep.
  }
  const csv = (await readFile(source, 'utf8')).replace(/^\uFEFF/, '');
  const records = parseCsv(csv);
  const books = toBooks(records, { years, exclude });
  if (!books.length) {
    console.error(`No read books with a finish date in ${source}`);
    process.exit(1);
  }
  // A dated file name ("2026-12-23-goodreads-library-export.csv") says when
  // the export was made; otherwise its newest entry is the best guess.
  const named = /^\d{4}-\d{2}-\d{2}/.exec(path.basename(source))?.[0] ?? '';
  const asOf = [named, latestDay(records)].sort().at(-1);
  const reading = toReading(records, { asOf, exclude, books });
  await writeFile(
    OUTPUT,
    `${JSON.stringify({ exclude, books, reading }, null, 2)}\n`,
  );
  const pages = books.reduce((sum, book) => sum + book.pages, 0);
  console.log(
    `Wrote ${books.length} books (${pages.toLocaleString('en-US')} pages), ` +
      `${books[0].read} to ${books.at(-1).read}, and ${reading.length} being ` +
      `read as of ${asOf}, to src/data/reading.json`,
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
