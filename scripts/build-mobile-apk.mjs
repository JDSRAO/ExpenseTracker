import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const outputDirectory = resolve(repositoryRoot, ".docker-output");
const image = "reactnativecommunity/react-native-android:latest";
const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
const apkName = `app-release-${timestamp}.apk`;

function run(command, argumentsList, options = {}) {
  const result = spawnSync(command, argumentsList, {
    cwd: repositoryRoot,
    stdio: "inherit",
    ...options,
  });

  if (result.error) {
    throw result.error;
  }

  return result.status ?? 1;
}

function dockerAvailable() {
  const result = spawnSync("docker", ["info", "--format", "{{.ServerVersion}}"], {
    cwd: repositoryRoot,
    encoding: "utf8",
  });
  return !result.error && result.status === 0;
}

mkdirSync(outputDirectory, { recursive: true });

console.log("Starting Android release APK build.");
console.log(`Expected output: ${resolve(outputDirectory, apkName)}`);

if (!dockerAvailable()) {
  console.error("Docker is not available or its daemon is not running.");
  process.exit(1);
}

const buildScript = String.raw`
set -e
mkdir -p /workspace
tar -C /source \
  --exclude=./.git \
  --exclude=./node_modules \
  --exclude=./apps/mobile/node_modules \
  --exclude=./apps/mobile/android/.gradle \
  --exclude=./apps/mobile/android/app/.cxx \
  --exclude=./apps/mobile/android/app/build \
  --exclude=./apps/mobile/android/build \
  --exclude=./.docker-output \
  --exclude=./apps/mobile/android/local.properties \
  -cf - . | tar -C /workspace -xf -
cd /workspace
printf 'sdk.dir=/opt/android\n' > apps/mobile/android/local.properties
corepack enable
corepack prepare pnpm@10.14.0 --activate
pnpm install --no-frozen-lockfile
pnpm run build:mobile-dependencies
cd apps/mobile/android
./gradlew clean assembleRelease --console=plain
apk="$(find app/build/outputs/apk/release -maxdepth 1 -type f -name '*.apk' -print -quit)"
if [ -z "$apk" ]; then
  echo "Release APK was not produced." >&2
  exit 1
fi
cp "$apk" "/output/${apkName}"
`;

const sourceMount = `${repositoryRoot}:/source:ro`;
const outputMount = `${outputDirectory}:/output`;
const status = run("docker", [
  "run",
  "--rm",
  "-v",
  sourceMount,
  "-v",
  outputMount,
  "-w",
  "/workspace",
  image,
  "bash",
  "-lc",
  buildScript,
]);

if (status !== 0) {
  console.error(`Android release APK build failed (Docker exit code ${status}).`);
  process.exit(status);
}

console.log("Android release APK build completed successfully.");
console.log(`APK created at: ${resolve(outputDirectory, apkName)}`);
