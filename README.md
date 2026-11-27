<p align="center">
	<img src="frontend/src/assets/logo-cgear.png" alt="Cadence" width="160"/>
</p>

[![License: AGPL-3.0-or-later](https://img.shields.io/badge/License-AGPL--3.0--or--later-blue.svg)](LICENSE)

# Cadence

> The task manager you actually own.

Cadence is a self-hosted to-do and project management app. It comes with a web app, a desktop app,
CalDAV sync, an API and an MCP server for AI agents.

Cadence is based on [Vikunja](https://vikunja.io), an open source to-do app developed by Vikunja and contributors.

## Table of contents

- [Running locally](#running-locally)
- [Documentation](#documentation)
- [Security reports](#security-reports)
- [License](#license)
	- [Unsplash Images](#unsplash-images)

## Running locally

With Docker installed, build and start Cadence from the repository root:

```shell
docker compose up -d --build
```

Then open <http://localhost:3456>.

## Documentation

Cadence shares its codebase with Vikunja, so the Vikunja documentation applies to it:

* [Installing](https://vikunja.io/docs/installing/)
* [Build from source](https://vikunja.io/docs/build-from-sources/)
* [Development setup](https://vikunja.io/docs/development/)
* [Magefile](https://vikunja.io/docs/magefile/)
* [Testing](https://vikunja.io/docs/testing/)

Configuration keys and environment variables keep their original names (for example `VIKUNJA_SERVICE_PUBLICURL`).

## Security reports

If you find a security-related issue you don't want to disclose publicly, please report it privately to the
maintainers of this repository instead of opening a public issue.

## License

Cadence is a modified version of Vikunja, copyright 2018-present Vikunja and contributors.
MaquinaCode has modified it since November 2026; the git history records every change.

Most of this repository is licensed under [AGPL‑3.0‑or‑later](LICENSE).
The contents of [`desktop/`](desktop/) are licensed under
[GPL‑3.0‑or‑later](desktop/LICENSE).

### Unsplash Images

Background images from Unsplash are distributed under the [Unsplash License](https://unsplash.com/license). The license requires giving credit to the photographer and Unsplash. See [Unsplash’s terms](https://unsplash.com/terms) for more information.
