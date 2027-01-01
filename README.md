# Notebook

![Notebooks: make printable pocket notebooks. A notebook cover next to lined, weekly and habit-tracking pages.](public/banner.png)

Make printable notebooks in the browser.

You can play with it online at <https://notebook.elentok.com/>.

## Install

You need Node 24 and pnpm.

```sh
pnpm install
pnpm exec playwright install chromium
```

## Start

```sh
pnpm run start
```

This builds the page and serves it at <http://127.0.0.1:4178>. It fails if the port is taken.

## Test

```sh
pnpm run test   # unit tests (Vitest)
pnpm run e2e    # browser tests (Playwright), starts its own server
```

Stop `pnpm run start` before `pnpm run e2e`, because both use port 4178.

## Check

```sh
pnpm exec biome format   # formatting (fix with: pnpm run format)
pnpm run lint
pnpm exec tsc --noEmit   # type check
pnpm run test
```

## Deploy

```sh
pnpm run deploy
```

This builds the page and uploads it to the Cloudflare Pages project `notebook`. It needs your
Cloudflare login.

## License

The code is under the [MIT License](LICENSE).

The fonts in `src/fonts/` are not. They use the SIL Open Font License 1.1:
[Arimo](src/fonts/OFL.txt) and [Saira](src/fonts/Saira-OFL.txt).

---

Built using [GX](https://gx.elentok.com).
