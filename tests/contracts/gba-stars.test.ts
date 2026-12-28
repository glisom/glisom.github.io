import { describe, expect, it } from 'vitest';
import {
  latestDay,
  parseCsv,
  seriesKey,
  splitTitle,
  toBooks,
  toReading,
} from '../../scripts/import-goodreads.mjs';
import reading from '../../src/data/reading.json';
import {
  SKY,
  buildSky,
  isFinished,
  monthAt,
  nextGroup,
  nextYear,
  reachOf,
  shortDay,
  sizeOf,
  starAt,
  toneOf,
} from '../../src/gba/stars/sky';
import type { BookEntry, CurrentBook } from '../../src/gba/types';

const book = (over: Partial<BookEntry>): BookEntry => ({
  id: '1',
  title: 'A Book',
  author: 'Someone',
  pages: 300,
  rating: 4,
  read: '2025-06-15',
  published: 2020,
  ...over,
});

const current = (over: Partial<CurrentBook>): CurrentBook => ({
  id: '9',
  title: 'Half Read',
  author: 'Someone',
  pages: 300,
  published: 2020,
  asOf: '2025-06-20',
  ...over,
});

const HEADER =
  'Book Id,Title,Author,My Rating,Number of Pages,Year Published,Original Publication Year,Date Read,Exclusive Shelf,My Review,Private Notes';
const row = (
  id: string,
  title: string,
  read: string,
  shelf = 'read',
  extra = '',
) => `${id},"${title}",An Author,5,320,2021,2019,${read},${shelf},${extra},`;

describe('the Goodreads import', () => {
  it('reads quoted fields with commas, doubled quotes and line breaks', () => {
    const records = parseCsv(
      'Title,My Review\r\n"Lost, Found","She said ""go""\nand left"\r\nPlain,\r\n',
    );

    expect(records).toEqual([
      { Title: 'Lost, Found', 'My Review': 'She said "go"\nand left' },
      { Title: 'Plain', 'My Review': '' },
    ]);
  });

  it('splits a series and its number out of the title', () => {
    expect(splitTitle('The Waste Lands (The Dark Tower, #3)')).toEqual({
      title: 'The Waste Lands',
      series: 'The Dark Tower',
      number: 3,
    });
    expect(
      splitTitle('The Butcher of Anderson Station (The Expanse, #0.5)'),
    ).toMatchObject({ series: 'The Expanse', number: 0.5 });
    expect(splitTitle('Mastery')).toEqual({ title: 'Mastery' });
  });

  it('drops a long subtitle and keeps a short one', () => {
    expect(
      splitTitle(
        'Expecting Better: Why the Conventional Pregnancy Wisdom Is Wrong',
      ).title,
    ).toBe('Expecting Better');
    expect(splitTitle('Dune: Messiah').title).toBe('Dune: Messiah');
  });

  it('treats two spellings of a series as one', () => {
    expect(seriesKey('The Dark Tower')).toBe(seriesKey('Dark Tower'));
    expect(seriesKey('The Mistborn Saga')).toBe(seriesKey('Mistborn'));
  });

  it('keeps only finished books from the last few years, oldest first', () => {
    const records = parseCsv(
      [
        HEADER,
        row('1', 'Too Old', '2021/05/01'),
        row('2', 'Second (Saga, #2)', '2024/03/02'),
        row('3', 'First (The Saga, #1)', '2023/11/20'),
        row('4', 'Still Reading', '', 'currently-reading'),
        row('5', 'On The List', '', 'to-read'),
        row('6', 'No Date', ''),
        row('7', 'Latest', '2025/01/09', 'read', 'a private thought'),
      ].join('\n'),
    );

    const books = toBooks(records, { years: 3 });

    expect(books.map(({ title }) => title)).toEqual([
      'First',
      'Second',
      'Latest',
    ]);
    expect(books[0]).toEqual({
      id: '3',
      title: 'First',
      series: 'The Saga',
      number: 1,
      author: 'An Author',
      pages: 320,
      rating: 5,
      read: '2023-11-20',
      published: 2019,
    });
    // One series, whichever way it was spelt.
    expect(books[1]?.series).toBe('The Saga');
    // Reviews and notes are never copied.
    expect(JSON.stringify(books)).not.toContain('private thought');
  });

  it('leaves out any book on the exclude list', () => {
    const records = parseCsv(
      [
        HEADER,
        row('1', 'Keep', '2025/01/01'),
        row('2', 'Skip', '2025/02/01'),
      ].join('\n'),
    );

    expect(toBooks(records, { exclude: ['2'] }).map(({ id }) => id)).toEqual([
      '1',
    ]);
  });
});

describe('the books being read now', () => {
  const records = parseCsv(
    [
      'Book Id,Title,Author,My Rating,Number of Pages,Year Published,Original Publication Year,Date Read,Date Added,Exclusive Shelf,My Review,Private Notes',
      '1,"One (The Saga, #1)",An Author,5,320,2021,2019,2025/03/02,2025/02/01,read,,',
      '2,"Three (Saga, #3)",An Author,0,410,2023,,,2025/11/20,currently-reading,,a private thought',
      '3,"Picked Up First",Other Author,0,,2001,1949,,2025/10/05,currently-reading,,',
      '4,"Hidden",An Author,0,100,2020,2020,,2025/12/01,currently-reading,,',
      '5,"Later",An Author,0,100,2020,2020,,2025/12/09,to-read,,',
    ].join('\n'),
  );

  it('keeps the currently-reading shelf, in the order the books were picked up', () => {
    const books = toBooks(records);
    const now = toReading(records, {
      asOf: '2025-12-10',
      exclude: ['4'],
      books,
    });

    expect(now).toEqual([
      {
        id: '3',
        title: 'Picked Up First',
        author: 'Other Author',
        pages: 0,
        published: 1949,
        asOf: '2025-12-10',
      },
      {
        id: '2',
        title: 'Three',
        // Spelt the way the finished book of the series spells it.
        series: 'The Saga',
        number: 3,
        author: 'An Author',
        pages: 410,
        published: 2023,
        asOf: '2025-12-10',
      },
    ]);
    expect(JSON.stringify(now)).not.toContain('private thought');
    // Finished books are a separate list, and stay one.
    expect(books.map(({ id }) => id)).toEqual(['1']);
  });

  it('dates an export by the last thing added or finished', () => {
    expect(latestDay(records)).toBe('2025-12-09');
    expect(latestDay([])).toBe('');
  });
});

describe('the committed reading list', () => {
  const { books, exclude } = reading;

  it('lists what is being read now apart from what is finished', () => {
    const finished = new Set(books.map(({ id }) => id));
    for (const entry of reading.reading) {
      expect(
        Object.keys(entry).filter(
          (key) =>
            ![
              'id',
              'title',
              'series',
              'number',
              'author',
              'pages',
              'published',
              'asOf',
            ].includes(key),
        ),
        entry.title,
      ).toEqual([]);
      expect(entry.id, entry.title).toMatch(/^\d+$/);
      expect(entry.asOf, entry.title).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(finished.has(entry.id), entry.title).toBe(false);
      expect(exclude, entry.title).not.toContain(entry.id);
      // The list was made after the last book in it was finished.
      expect(entry.asOf >= books.at(-1)!.read, entry.title).toBe(true);
    }
  });

  it('holds only what the Star Shelf draws', () => {
    expect(books.length).toBeGreaterThan(0);
    for (const entry of books) {
      expect(
        Object.keys(entry).filter(
          (key) =>
            ![
              'id',
              'title',
              'series',
              'number',
              'author',
              'pages',
              'rating',
              'read',
              'published',
            ].includes(key),
        ),
        entry.title,
      ).toEqual([]);
      expect(entry.id, entry.title).toMatch(/^\d+$/);
      expect(entry.read, entry.title).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(entry.rating, entry.title).toBeGreaterThanOrEqual(0);
      expect(entry.rating, entry.title).toBeLessThanOrEqual(5);
    }
  });

  it('is in reading order, spans at most three years, and honours the exclude list', () => {
    const dates = books.map(({ read }) => read);
    expect(dates).toEqual(dates.toSorted());
    const years = new Set(dates.map((date) => date.slice(0, 4)));
    expect(years.size).toBeLessThanOrEqual(3);
    expect(new Set(books.map(({ id }) => id)).size).toBe(books.length);
    for (const id of exclude) {
      expect(books.find((entry) => entry.id === id)).toBeUndefined();
    }
  });
});

describe('the night sky', () => {
  it('sizes a star by length and tones it by rating', () => {
    expect([40, 200, 450, 700, 1200].map(sizeOf)).toEqual([0, 1, 2, 3, 4]);
    expect([0, 2, 3, 3.5, 4, 4.5, 5].map(toneOf)).toEqual([
      0, 1, 2, 2, 3, 3, 4,
    ]);
  });

  it('runs time left to right and puts older books nearer the horizon', () => {
    const sky = buildSky([
      book({ id: 'new', read: '2025-11-01', published: 2025 }),
      book({ id: 'old', read: '2024-02-01', published: 1954 }),
    ]);
    const [first, second] = sky.stars;

    expect(first?.book.id).toBe('old');
    expect(first!.x).toBeLessThan(second!.x);
    expect(first!.y).toBeGreaterThan(second!.y);
    expect(sky.years).toEqual([
      { year: 2024, x: SKY.left },
      { year: 2025, x: Math.round((SKY.left + SKY.right) / 2) },
    ]);
    expect(sky.pages).toBe(600);
  });

  it('keeps every star of the real list inside the sky and apart from the others', () => {
    const sky = buildSky(reading.books, reading.reading);

    expect(sky.stars).toHaveLength(
      reading.books.length + reading.reading.length,
    );
    for (const star of sky.stars) {
      expect(star.x, star.book.title).toBeGreaterThanOrEqual(SKY.left);
      expect(star.x, star.book.title).toBeLessThanOrEqual(SKY.right);
      expect(star.y, star.book.title).toBeGreaterThanOrEqual(SKY.top);
      expect(star.y, star.book.title).toBeLessThanOrEqual(SKY.bottom);
    }
    const centres = new Set(sky.stars.map(({ x, y }) => `${x},${y}`));
    expect(centres.size).toBe(sky.stars.length);
  });

  it('draws a book being read as a ring where the list ends, and counts no pages for it', () => {
    const finished = [
      book({ id: 'a', read: '2025-03-01', pages: 400 }),
      book({ id: 'b', read: '2025-06-15', pages: 200, published: 2020 }),
    ];
    const without = buildSky(finished);
    const sky = buildSky(finished, [
      current({ id: 'now', asOf: '2025-06-20', pages: 1000, published: 2020 }),
    ]);
    const [, last, ring] = sky.stars;

    expect(sky.stars.map(({ reading }) => reading)).toEqual([
      false,
      false,
      true,
    ]);
    expect(isFinished(ring!.book)).toBe(false);
    expect(isFinished(last!.book)).toBe(true);
    // Five days after the last finished book: next to it, never before it.
    expect(ring!.day).toBe(last!.day + 5);
    expect(ring!.x).toBeGreaterThanOrEqual(last!.x);
    // A ring is wider than the star of a book that long, and keeps clear.
    expect(reachOf(ring!)).toBe(ring!.size + 1);
    expect(
      Math.abs(ring!.x - last!.x) >= reachOf(ring!) + reachOf(last!) + 3 ||
        Math.abs(ring!.y - last!.y) >= reachOf(ring!) + reachOf(last!) + 3,
    ).toBe(true);
    // Nothing that was finished moves, and no hill rises for an unread page.
    expect(sky.stars.slice(0, 2)).toEqual(without.stars);
    expect(sky.ridge).toEqual(without.ridge);
    expect(sky.pages).toBe(600);
  });

  it('keeps a ring inside the sky when the list is older or newer than it', () => {
    const finished = [book({ read: '2025-06-15' })];
    const early = buildSky(finished, [current({ asOf: '2025-01-01' })]);
    const late = buildSky(finished, [current({ asOf: '2026-02-01' })]);

    expect(early.stars[1]!.day).toBe(early.stars[0]!.day);
    expect(late.stars[1]!.day).toBe(late.days - 1);
    expect(late.stars[1]!.x).toBeLessThanOrEqual(SKY.right);
    expect(late.years).toEqual([{ year: 2025, x: SKY.left }]);
  });

  it('joins a ring to the series it belongs to, and gives it its own stop after the last year', () => {
    const sky = buildSky(
      [
        book({ id: 'a', read: '2024-05-05', series: 'Saga', number: 1 }),
        book({ id: 'b', read: '2025-03-05', series: 'Saga', number: 2 }),
      ],
      [
        current({ id: 'c', asOf: '2025-04-01', series: 'Saga', number: 3 }),
        current({ id: 'd', asOf: '2025-04-01' }),
      ],
    );

    expect(sky.groups).toEqual([{ name: 'Saga', stars: [0, 1, 2] }]);
    expect(nextYear(sky, 0, 1)).toBe(1);
    expect(nextYear(sky, 1, 1)).toBe(2);
    expect(nextYear(sky, 3, 1)).toBe(0);
    expect(nextYear(sky, 0, -1)).toBe(2);
  });

  it('joins a series into a constellation in reading order, and leaves a lone book out', () => {
    const sky = buildSky([
      book({ id: 'a', read: '2025-01-05', series: 'Saga', number: 1 }),
      book({ id: 'solo', read: '2025-02-05', series: 'One Off', number: 1 }),
      book({ id: 'b', read: '2025-03-05', series: 'Saga', number: 2 }),
      book({ id: 'plain', read: '2025-04-05' }),
    ]);

    expect(sky.groups).toEqual([{ name: 'Saga', stars: [0, 2] }]);
    expect(sky.stars.map(({ group }) => group)).toEqual([0, -1, 0, -1]);
  });

  it('raises the hills where the pages were read', () => {
    const sky = buildSky([
      book({ read: '2025-03-01', pages: 1000 }),
      book({ read: '2025-10-01', pages: 100 }),
    ]);
    const [big, small] = sky.stars;

    expect(sky.ridge).toHaveLength(SKY.width);
    expect(sky.ridge[big!.x]).toBe(SKY.hill);
    expect(sky.ridge[small!.x]).toBeLessThan(SKY.hill);
    expect(sky.ridge[small!.x]).toBeGreaterThan(0);
    expect(sky.ridge[Math.round((big!.x + small!.x) / 2)]).toBe(0);
  });

  it('finds the star under a tap, and nothing in empty sky', () => {
    const sky = buildSky([
      book({ read: '2025-02-01' }),
      book({ read: '2025-11-01' }),
    ]);
    const [first, second] = sky.stars;

    expect(starAt(sky, first!.x + 3, first!.y - 2)).toBe(0);
    expect(starAt(sky, second!.x - 1, second!.y + 4)).toBe(1);
    expect(starAt(sky, (first!.x + second!.x) / 2, first!.y)).toBe(-1);
  });

  it('steps from one constellation to the next and wraps at the ends', () => {
    const sky = buildSky([
      book({ read: '2025-01-01', series: 'A', number: 1 }),
      book({ read: '2025-02-01', series: 'A', number: 2 }),
      book({ read: '2025-03-01' }),
      book({ read: '2025-04-01', series: 'B', number: 1 }),
      book({ read: '2025-05-01', series: 'B', number: 2 }),
    ]);

    expect(nextGroup(sky, 0, 1)).toBe(3);
    expect(nextGroup(sky, 2, 1)).toBe(3);
    expect(nextGroup(sky, 4, 1)).toBe(0);
    expect(nextGroup(sky, 4, -1)).toBe(3);
    expect(nextGroup(sky, 3, -1)).toBe(0);
    expect(nextGroup(sky, 0, -1)).toBe(3);
  });

  it('steps to the first book of the next year and wraps at the ends', () => {
    const sky = buildSky([
      book({ read: '2024-03-01' }),
      book({ read: '2024-09-01' }),
      book({ read: '2025-01-20' }),
      book({ read: '2025-06-01' }),
      book({ read: '2026-02-01' }),
    ]);

    expect(nextYear(sky, 0, 1)).toBe(2);
    expect(nextYear(sky, 3, 1)).toBe(4);
    expect(nextYear(sky, 4, 1)).toBe(0);
    expect(nextYear(sky, 3, -1)).toBe(2);
    expect(nextYear(sky, 2, -1)).toBe(0);
    expect(nextYear(sky, 0, -1)).toBe(4);
  });

  it('names the month for a day of the sky and a day for a date', () => {
    const sky = buildSky([
      book({ read: '2024-02-10' }),
      book({ read: '2025-12-30' }),
    ]);

    expect(monthAt(sky, 0)).toBe('January 2024');
    expect(monthAt(sky, 59)).toBe('February 2024');
    expect(monthAt(sky, 60)).toBe('March 2024');
    expect(monthAt(sky, 99999)).toBe('December 2025');
    expect(shortDay('2026-12-02')).toBe('2 Dec 2026');
  });

  it('is an empty sky when there are no books', () => {
    const sky = buildSky([]);

    expect(sky.stars).toEqual([]);
    expect(monthAt(sky, 10)).toBe('');
    expect(nextGroup(sky, 0, 1)).toBe(0);
  });
});
