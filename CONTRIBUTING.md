# Contributing to yatt

## Develop

Use an Apple silicon Mac running macOS 14.2 or newer with Xcode Command Line Tools. The checks also need Python 3 and Node.js. The app builds offline using the files in [vendor](vendor/).

1. Update `main` and branch with `git switch -c feature/short-description`.
2. Run `bash build.sh`. The app appears in `release.noindex/yatt.app`.
3. Add a short user-facing entry under **Unreleased** in [CHANGELOG.md](CHANGELOG.md) for a visible change. Keep [README.md](README.md) and [README-RU.md](README-RU.md) in sync.
4. Push your branch and open a pull request into `main`. Include the relevant checks and screenshots for UI changes. Remove personal data from transcripts and images.

### Checks

| Command | What it exercises |
| --- | --- |
| `bash scripts/check.sh` | Bundle metadata, shell and JavaScript syntax, translations, documentation links and changelog |
| `bash test.sh` | A real WKWebView with PTYs, two launches, a disposable Git repository and a separate home folder |
| `bash build.sh` | Apple silicon build of the app and yattfetch |
| `bash scripts/package.sh` | Disk image, read-only mount, signatures, arm64-only binaries, minimum macOS version, release version and SHA-256 |

Run the UI tests in a logged-in macOS desktop session. Test data and screenshots stay in `check.noindex/`. The GitHub Actions workflow runs checks for feature branches, release branches, main, pull requests and version tags. Each successful run retains its DMG and checksum for 14 days.

Automatic jobs cross-compile on a macOS 26 Intel host. The installer contains only arm64 code. CI checks the architecture, signatures and minimum macOS version of both executables in the mounted image. It also checks the app version and the Applications shortcut.

Before tagging, run `bash test.sh` and `bash scripts/package.sh` on Apple silicon. Alternatively, open **Actions → Build and release → Run workflow**, select the release branch and choose `macos-26` or `macos-15`. These native hosts also run the two app launches and execute yattfetch inside the DMG. The job summary records which tests ran.

## Cut a release

Use `release/MAJOR.MINOR.PATCH` for stabilization. The release tag must point to a commit on both the corresponding release branch and main.

1. Branch from the tested main commit, for example `git switch -c release/1.1.0`.
2. Set `CFBundleShortVersionString` in `Info.plist` to `1.1.0` and increase `CFBundleVersion`. The build reads the version from the plist. Update download examples in both guides.
3. Move the relevant Unreleased notes under `## [1.1.0] - YYYY-MM-DD`. Include installation requirements and known limitations. Update the comparison links. Preview the exact GitHub notes with `python3 scripts/release_notes.py --tag v1.1.0`.
4. Push the release branch and open a PR into main. Test the DMG from the run on a second Mac when possible. Put fixes on short-lived feature branches targeting the release branch.
5. Merge with a merge commit or fast-forward so the release commit stays in both histories. Keep the release branch for the tag check. A squash merge creates a different commit.
6. Tag the tested release commit and push the tag. Replace the example version with the one being shipped.

```sh
git fetch origin
git merge-base --is-ancestor origin/release/1.1.0 origin/main
git tag -a v1.1.0 origin/release/1.1.0 -m "yatt 1.1.0"
git push origin refs/tags/v1.1.0
```

The [workflow](.github/workflows/ci.yml) checks the tag and both branch histories, runs the test suite, mounts the DMG and uploads it. A separate job with release write access downloads that exact artifact, verifies the checksum and publishes the matching changelog entry. A normal branch push or manual check never publishes a release.

If a workflow fails, inspect the failing step before retrying. Keep published tags immutable. Ship a new patch version for changes to a published build.
