# Local development

Install Node 22 and pnpm 10, then run `pnpm install`. `pnpm dev` starts Expo. Use `pnpm android` or
`pnpm ios` to use an installed simulator/device, or `pnpm web` to test in a browser. All package
builds and tests can run without a mobile emulator.

Useful focused commands:

```text
pnpm --filter @expense/ledger test
pnpm --filter @expense/database test
pnpm --filter @expense/mobile typecheck
pnpm test:accounting
```

To build a release APK without a local Windows Android toolchain, install Docker and run:

```text
pnpm build:apk
```

The build runs in the React Native Android Linux container and copies each APK to
`.docker-output/app-release-<UTC-ISO-timestamp>.apk`. The timestamp prevents successful builds
from overwriting earlier APKs.

Migrations target a local, disposable test database in automated tests. Never point a destructive
development script at a copied personal database. For a migration change, test both a fresh database
and upgrade from the previous schema fixture.
