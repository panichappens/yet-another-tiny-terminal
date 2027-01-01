# Contributing to yatt

For interface work, see the [yatt design guide in Russian](DESIGN.md) for color roles, terminal alignment, interaction states and motion.

## Develop

Use an Apple silicon Mac running macOS 14.2 or newer with Xcode Command Line Tools. The checks also need Python 3 and Node.js. The first build downloads Sparkle from its official GitHub release. [scripts/sparkle.sh](scripts/sparkle.sh) verifies the pinned SHA-256 on every build and caches the archive under `check.noindex/`. The remaining dependencies are in [vendor](vendor/).

1. Update `main` and branch with `git switch -c feature/short-description`.
2. Run `bash build.sh`. The app appears in `release.noindex/yatt.app`.
3. Add a short user-facing entry under **Unreleased** in [CHANGELOG.md](CHANGELOG.md) for a visible change. Keep [README.md](README.md) and [README-RU.md](README-RU.md) in sync.
4. Push your branch and open a pull request into `main`. Include the relevant checks and screenshots for UI changes. Remove personal data from transcripts and images.

### Checks

| Command | What it exercises |
| --- | --- |
| `bash scripts/check.sh` | CLI installation and project task discovery in temporary folders, bundle metadata, shell and JavaScript syntax, translations, documentation links and changelog |
| `bash test.sh` | First-launch setup, Skip, Homebrew detection and two launches with WKWebView, PTYs, a disposable Git repository and isolated home folders |
| `python3 scripts/update-test/run.py` | A temporary signed feed on localhost, a disposable key and real installs with automatic restart, deferred installation and cancelled restart |
| `bash build.sh` | Apple silicon build of the app and yattfetch |
| `bash scripts/package.sh` | Disk image, read-only mount, signatures, arm64-only binaries, minimum macOS version, release version and SHA-256 |

Run the UI tests in a logged-in macOS desktop session. Test data and screenshots stay in `check.noindex/`. The GitHub Actions workflow runs checks for feature branches, release branches, main, pull requests and version tags. Each successful run retains its DMG and checksum for 14 days.

Automatic jobs cross-compile on a macOS 26 Intel host. The installer contains only arm64 code. CI checks the architecture, signatures and minimum macOS version of both executables in the mounted image. It also checks the app version and the Applications shortcut.

Before tagging, run `bash test.sh`, `python3 scripts/update-test/run.py` and `bash scripts/package.sh` on Apple silicon. Alternatively, open **Actions → Build and release → Run workflow**, select the release branch and choose `macos-26` or `macos-15`. These native hosts run the two app launches, test Sparkle and execute yattfetch inside the DMG. The job summary records which tests ran.

## Preview the website

The [website](https://panichappens.github.io/yet-another-tiny-terminal/) uses the public Sparkle feed for the current version, macOS minimum, download URL and release notes. The release history also includes the three previous bilingual entries from [CHANGELOG.md](CHANGELOG.md). Add optional bilingual titles, keyboard shortcuts and command examples to [site/highlights.json](site/highlights.json). Without a matching entry the site displays the plain release notes.

The [roadmap](ROADMAP.md) and its [Russian translation](ROADMAP-RU.md) supply the timeline at `#roadmap`. Give each future version a status table row, a `## 1.5.0 · Title` heading and list entries starting with `**Feature name.**`. Keep the versions and the number of items in sync. Add a matching `data-sketch` preview to `site/page.html` and update the roadmap fixtures in `site/test_build.py`. The build filters out versions already shipped according to the public feed.

The demo handles a small list of commands in the browser. It never connects to a shell.

```sh
mkdir -p dist
curl -fLsS https://github.com/panichappens/yet-another-tiny-terminal/releases/latest/download/appcast.xml -o dist/appcast.xml
python3 site/build.py --feed dist/appcast.xml
python3 -m http.server 8000 --bind 127.0.0.1 --directory dist/site
```

Open `http://127.0.0.1:8000/`. Check both languages, both themes, the demo and narrow screens. Run `bash scripts/check.sh` before opening a PR. The Pages workflow builds from main after a successful main or version tag run. Its manual trigger can refresh the site from main without publishing an app release.

## Cut a release

Use `release/MAJOR.MINOR.PATCH` for stabilization. The release tag must point to a commit on both the corresponding release branch and main.

1. Branch from the tested main commit, for example `git switch -c release/1.1.0`.
2. Set `CFBundleShortVersionString` in `Info.plist` to `1.1.0` and increase `CFBundleVersion`. The build reads the version from the plist. Update download examples in both guides.
3. Move the relevant Unreleased notes under `## [1.1.0] - YYYY-MM-DD`. Add plain-text bullet lists under `### English` and `### Русский` for Sparkle, at most 500 characters each. Use a separate heading for longer installation notes and limitations. Update the comparison links. Preview the exact GitHub notes with `python3 scripts/release_notes.py --tag v1.1.0`.
4. Push the release branch and open a PR into main. Test the DMG from the run on a second Mac when possible. Put fixes on short-lived feature branches targeting the release branch.
5. Merge the PR with a merge commit after **Checks and arm64 DMG** passes. Keep the release branch for the tag check. A squash merge creates a different commit.
6. Tag the tested release commit and push the tag. Replace the example version with the one being shipped.

```sh
git fetch origin
git merge-base --is-ancestor origin/release/1.1.0 origin/main
git tag -a v1.1.0 origin/release/1.1.0 -m "yatt 1.1.0"
git push origin refs/tags/v1.1.0
```

The [workflow](.github/workflows/ci.yml) checks the tag and both branch histories, builds and mounts the DMG and uploads it. The release job downloads that exact artifact, checks its checksum and signs both the DMG and `appcast.xml` using Sparkle. It verifies the DMG signature against the public key in `Info.plist` and checks the signed feed before publishing. The latest release must always include the feed. A normal branch push or manual check never publishes a release.

The production key lives in the maintainer’s macOS Keychain and in the `SPARKLE_PRIVATE_KEY` secret of the `yatt-release` environment, restricted to tags matching `v*.*.*`. Keep a secure backup and never commit or log the private key. Changing the public key can strand existing installations. A fork needs its own key pair, bundle identifier, release URL and feed configuration before distributing builds.

If a workflow fails, inspect the failing step before retrying. Keep published tags immutable. Ship a new patch version for changes to a published build.
