# Windows XP GIFs

[Open the gallery](https://xp.rudiemeant.com/) · [Meet the apple tree](https://xp.rudiemeant.com/?gif=apple-tree-eating-its-own-kind) · [Browse new finds](https://xp.rudiemeant.com/#new)

A collection of 619 animated GIFs from the days of the family computer. Search for an Office assistant, browse a folder or let **I'm Feeling Lucky** pick a GIF from your current results.

[![Windows XP GIFs](public/badge.svg)](https://xp.rudiemeant.com/)

Click the 88 × 31 button in the gallery to get the HTML for your own website.

## Browsing

- Open a GIF for its source, date evidence, download and permanent link. The arrow keys move through the results. Esc returns to the grid.
- **Copy GIF** provides HTML and a direct URL, plus GIF data in browsers that support it. The receiving app chooses the format. **Download** saves the GIF from the public collection.
- **Pause GIFs** also pauses the little disc. The gallery starts paused if your device requests reduced motion.

## Collection

[The source list](public/sources.csv) records the source, dimensions, frame count, archive paths and SHA-256 for each file. [The catalog](public/gallery.json) supplies the gallery labels and stable IDs. The public files omit non-rendering metadata and trailing data that can contain old contact information. The checksums cover these public copies. A disc timestamp or archive capture shows when that copy existed. Some classic characters were converted to GIF years later.

The images and trademarks belong to their respective owners. Check the original terms before reusing individual works. This independent archive has no affiliation with Microsoft.

## Local preview

With Node.js 22.12+ and Wrangler 4 installed, run the following from the repository root.

```sh
node --test test/site.test.mjs
wrangler pages dev public
```

The static gallery also works with any HTTP server rooted at `public/`. There is no build step.

## Visits

Each page load or reload adds one visit. The gallery reads the shared total every 30 seconds while visible and when you return to the tab. These checks and browsing individual GIFs add no visits. The total includes repeat visitors.

The Pages function at `/api/visits` sends a fixed counter name to [Count API](https://countapi.mileshilliard.com/) without forwarding visitor identifiers. Outside the production domain or when the service is unavailable on load, **Your visits** shows a local browser count.

## Deployment

The maintainer publishes to Cloudflare Pages with `node scripts/publish.mjs`. This is a production command tied to xp.rudiemeant.com. A fork can serve `public/` separately.

The publishing script reads `CLOUDFLARE_API_TOKEN` from the environment or a local, ignored `.env` in the project root. See [.env.example](.env.example). Keep credentials outside `public/`. The gallery itself needs no secrets.

Made by [rudiemeant](https://rudiemeant.com/).
