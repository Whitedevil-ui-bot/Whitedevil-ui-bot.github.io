# Lakshmi Kanth — Portfolio

A responsive personal portfolio hosted with GitHub Pages. The projects section is
an interactive explorer: search by project details or technologies, filter by
category, save a shortlist in the browser, and open accessible project summaries.
Explorer filters are reflected in the URL, and the light/dark theme preference
and saved projects persist in local storage.

## Run locally

Serve this directory with Python's built-in HTTP server, then open
`http://localhost:8000`:

```sh
python -m http.server 8000
```

## Tests

Run the dependency-free filter logic tests with:

```sh
node --test app.test.mjs
```