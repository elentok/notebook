# `gx brief playwright` runs `make web-build` when dist/ is missing.
.PHONY: web-build
web-build:
	pnpm run build
