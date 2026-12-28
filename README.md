# grantisom.com

The site is a static Astro build. Use Node 24.20.0 and npm 11.19.0; both
versions are enforced by the repository.

## Local operation

From the repository root:

```sh
npm ci
npm run dev
npm run build
npm run test:all
```

`npm run dev` serves the Astro implementation from the repository root on port
4321. `npm run test:all` builds the site, runs the contract tests in
`tests/contracts/` against `dist/`, then runs the Playwright suite in
`tests/e2e/` against `npm run preview` on the same port. The first Playwright
run on a machine needs `npx playwright install chromium`.

## How the site works

The home page is the Grant Boy Advance: a handheld drawn in SVG and CSS
(`src/components/gba/`, `src/styles/gba/`) whose screen runs small TypeScript
cartridges (`src/gba/carts/`). Each cartridge is one part of the site: About,
Blog, Apps, Skills, a tennis game, a night sky of the books I read, and
Contact. `/about/`, `/blog/`,
`/projects/` and `/skills/` serve the same console with that cartridge already
in, and `/404.html` serves it on the Game Over screen.

Blog posts, `/listwithme/` and its legal pages are ordinary full pages. The
Instruction booklet under the console lists everything as plain links, and it
is what works when scripts are off.

Every cartridge label wears a painted picture from `src/assets/carts/`, named
after the cartridge: `quest`, `devlog`, `arcade`, `skills`, `tennis`, `stars` or
`link`, as `.png`, `.jpg` or `.webp`. The title sits on a solid tab so it reads
over any picture, and a cartridge with no picture falls back to a small pixel
icon. The Instruction booklet's cover is `src/assets/booklet/cover.webp`, and a
post's header drawing is the `featuredArt` in its frontmatter, kept in
`src/assets/evidence/`.

`npm run art:prepare` turns a new picture into one of the three. It crops and
resizes it, drops whatever the tool that made it wrote into the file, and
reprints a post drawing in white paper and one ink, so the page's own paper
shows through it by day and the print turns round cleanly at night:

```sh
npm run art:prepare -- label path/to/picture.png quest
npm run art:prepare -- cover path/to/picture.png
npm run art:prepare -- ink path/to/picture.png drawing-name
```

Add `--crop=left,top,width,height` to choose the part to keep. A post drawing
also goes in `scripts/data/blog-enrichments.ts`, so regenerating the posts
keeps it.

Math Run's landing, support and privacy pages are plain files in
`public/math-run/`. They are not part of the console and ship byte for byte;
the App Store listing links to them. `npm run dev` opens them at `/math-run/`
the way the live site does through `src/lib/dev/public-directory-indexes.ts`.

On a phone held upright the console is the folding Grant Boy Advance XP: a lid
and a base of the same size joined by a barrel hinge. Its measurements are at
the top of the phone block in `scene.css`.

On a computer, the two magnifier buttons beside the sound toggle (or the `+`
and `-` keys) zoom in on the console in three steps: the whole console, a
close-up of the lens, then the screen filling the window. Each step is one
`[data-zoom]` rule in `scene.css` that sets `--console-w`.

Star Shelf draws the books in `src/data/reading.json`. To refresh it, export
your library from Goodreads and run
`npm run reading:import -- path/to/export.csv`. It keeps the finished books of
the last three calendar years, plus whatever is on the currently-reading
shelf, and never copies reviews or notes. A book being read is drawn as a ring
at the day the export was made: the date at the start of the file's name, or
the newest date inside it. To leave a book out, add its Goodreads id to
`exclude` in that file and run the import again.

The tab icon and the iPhone home-screen icon are pixel drawings in
`scripts/build-icons.mjs`, rows of letters like the game's sprites. After
changing one, run `npm run icons:build`: it writes `favicon.svg`,
`favicon-32.png` and `apple-touch-icon.png` to `public/`. Every page links to
those three. The old `favicon.ico` is one of the kept legacy files described
under Deployment: it still answers at its address, but no page uses it.

The console is laid out in one 1000 by 600 space. The shell drawing in
`Console.astro` uses those units and the buttons in `scene.css` use the same
numbers as percentages, so a change to the outline means re-seating both.

## Content and routes

The console reads the `blog`, `projects` and `skills` collections. The
`app-library` and `skill-library` records are kept but have no pages.

Astro content collections live in:

- `src/content/blog/`
- `src/content/app-library/`
- `src/content/projects/`
- `src/content/skill-library/`
- `src/content/skills/`

Every blog record declares its exact dated canonical route as
`/YYYY/MM/DD/slug.html`. Preserve that `.html` route exactly; the build uses
the authored `canonicalPath`, not a directory-style replacement.

## Deployment and rollback

After the approved cutover, a push to `master` builds the reviewed lockfile and
deploys `dist/` through the GitHub Pages workflow. The pre-cutover Jekyll state
is preserved on the `legacy-jekyll` rollback branch; Jekyll remains historical
rollback context, not the active post-cutover implementation.

The site has a day look and a night look, and the browser's light or dark
setting picks one (`prefers-color-scheme`); there is no switch on the page.
`src/styles/tokens.css` holds both sets of colors. By day the desk is yellow.
At night the desk and the paper go dark, the console dims with the room, and
its screen, which keeps its day colors, throws a glow that goes out when the
console is switched off. `tests/contracts/night-mode.test.ts` checks both sets
for contrast. Math Run's pages have their own styles and do not follow this.

Legacy CSS, images, scripts (the old `darkmode.js` among them), and
compatibility aliases remain dormant, byte-stable output for old URLs and
rollback safety. Do not activate, rewrite, or remove those assets until
post-production cleanup is separately approved.
