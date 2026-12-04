# Validation

`seo-projects-check.cjs` is the current acceptance check for the site. Run against
any served build (local dev server or production) with Playwright's Chromium:

```powershell
node validation/seo-projects-check.cjs http://127.0.0.1:4200/
```

`CHROME_PATH` can point to a specific Chromium/Chrome executable.

It verifies:

- the static no-JS fallback content in `index.html` (headings, links, CVs),
- machine-readable assets: `llms.txt`, `portfolio.json`, `sitemap.xml`, `robots.txt`, `shots/`,
- the five project steps in order, GitHub and live-demo links,
- clickable demo screenshots with their hover hint and live indicators,
- the company naming and the EN/ES copy.

Historical experiment scripts and screenshots were removed before the repository
went public; they remain in the git history.
