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

Repeated builds reuse persistent Docker volumes for Gradle, pnpm, and Turbo caches. Unchanged
workspace packages are restored from the Turbo cache instead of rebuilt. To clear that cache, run
`docker volume rm expense-tracker-turbo-cache`. To keep only one Android
architecture in a development APK, set `ANDROID_ARCHITECTURES` before running the build:

```text
ANDROID_ARCHITECTURES=arm64-v8a pnpm build:apk
```

PowerShell users can set the variable for the current session with:

```powershell
$env:ANDROID_ARCHITECTURES = "arm64-v8a"
pnpm build:apk
```

## Native Android project and app icon

`apps/mobile/android/` is a generated native project that is committed to git. Android resources
there, including the launcher icons under `res/mipmap-*`, override values in
`apps/mobile/app.json`. Changing `app.json` alone does not update the installed app's icon.

Regenerate the native project after changing any setting in `apps/mobile/app.json`, such as the
app icon, adaptive icon, splash screen, app name, Android package, permissions, or an Expo config
plugin, and after upgrading the Expo SDK:

```powershell
pnpm --filter @expense/mobile exec expo prebuild --platform android --clean
```

JavaScript or TypeScript changes under `apps/mobile/src/` do not need prebuild. If you pull a commit
that changed `apps/mobile/android/`, rebuild the app instead of regenerating the folder.

Before running it, check `git status apps/mobile/android` and `git diff apps/mobile/android`.
`--clean` overwrites the folder, so keep hand-made native changes in a config plugin instead. After
prebuild, rebuild with `pnpm android`. If the old icon still appears, uninstall the app from the
device first because Android can cache launcher icons.

Use `pnpm --filter @expense/mobile exec expo ...` for Expo CLI commands. Running `npx expo` from
`apps/mobile` can fail to resolve the CLI path in this workspace.

Migrations target a local, disposable test database in automated tests. Never point a destructive
development script at a copied personal database. For a migration change, test both a fresh database
and upgrade from the previous schema fixture.
