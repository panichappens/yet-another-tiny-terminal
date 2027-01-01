"""Exercise install on quit and relaunch with a throwaway key and a loopback feed."""
import base64
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
import plistlib
import secrets
import subprocess as sp
import sys
import tempfile
import threading
import time
import uuid

root = Path(__file__).resolve().parents[2]
os.chdir(root)
sys.dont_write_bytecode = True
sys.path.insert(0, str(root / "scripts"))
import appcast


def run(*args, **kwargs):
    sp.run(args, check=True, **kwargs)


def test(folder, mode):
    tools = folder / "sparkle"
    run("bash", "scripts/sparkle.sh", tools)
    site = folder / "site"
    site.mkdir()
    host = folder / "Probe.app"
    contents = host / "Contents"
    framework = contents / "Frameworks"
    executable = contents / "MacOS/Probe"
    executable.parent.mkdir(parents=True)
    (contents / "Resources").mkdir()
    run("ditto", "--arch", "arm64", tools / "Sparkle.framework", framework / "Sparkle.framework")
    run("swiftc", "-module-cache-path", root / "check.noindex/cache", "-F", framework,
        "-framework", "Sparkle", "-Xlinker", "-rpath", "-Xlinker", "@executable_path/../Frameworks",
        "scripts/update-test/main.swift", "Updates.swift", "-o", executable)
    key = secrets.token_bytes(32)
    public = sp.check_output(["swift", "-e", """
import CryptoKit
import Foundation
let key = try Curve25519.Signing.PrivateKey(rawRepresentation: FileHandle.standardInput.readDataToEndOfFile())
print(key.publicKey.rawRepresentation.base64EncodedString())
"""], input=key).decode().strip()

    def sign(*args):
        return sp.check_output([tools / "bin/sign_update", "--ed-key-file", "-", *args],
                               input=base64.b64encode(key)).decode().strip()

    with ThreadingHTTPServer(("127.0.0.1", 0), partial(SimpleHTTPRequestHandler, directory=str(site))) as server:
        appcast.RELEASES = f"http://127.0.0.1:{server.server_port}"
        info = plistlib.loads((root / "Info.plist").read_bytes())
        info.update(CFBundleName="Probe", CFBundleExecutable="Probe", SUPublicEDKey=public,
                    CFBundleIdentifier="local.yatt.fixture." + uuid.uuid4().hex,
                    SUFeedURL=appcast.RELEASES + "/appcast.xml", SUEnableAutomaticChecks=False)
        version = info["CFBundleShortVersionString"]
        plist = contents / "Info.plist"

        def stamp(build, short):
            settings = dict(info, CFBundleVersion=str(build), CFBundleShortVersionString=short)
            plist.write_bytes(plistlib.dumps(settings))
            run("codesign", "--force", "--sign", "-", host)

        stamp(info["CFBundleVersion"], version)
        run(executable, "--preview", timeout=15)
        dmg = site / f"download/v{version}/yatt-{version}-arm64.dmg"
        dmg.parent.mkdir(parents=True)
        run("hdiutil", "create", "-quiet", "-srcfolder", host, "-volname", "yatt probe", "-format", "UDZO", dmg)
        signature = sign("-p", dmg)
        run("swift", "scripts/verify-update.swift", plist, dmg, signature)
        notes = appcast.localized_notes("### English\n- Update test\n\n### Русский\n- Тест обновления\n")
        feed = site / "appcast.xml"
        appcast.make_feed(info, notes, dmg.stat().st_size, signature).write(
            feed, encoding="utf-8", xml_declaration=True)
        sign(feed)
        sign("--verify", feed)
        # A feed changed after signing must not pass verification.
        bad = folder / "appcast.xml"
        bad.write_bytes(feed.read_bytes().replace(b"Update test", b"Unexpected change"))
        try:
            sign("--verify", bad)
        except sp.CalledProcessError:
            print("PASS rejected an altered feed")
        else:
            raise RuntimeError("Accepted modified release notes")
        stamp(1, "0.1.0")
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            run(executable, mode, timeout=60)
            for _ in range(400):
                if plist.exists() and plistlib.loads(plist.read_bytes())["CFBundleVersion"] == info["CFBundleVersion"]:
                    run("codesign", "--verify", "--deep", "--strict", host)
                    print("PASS Sparkle replaced the isolated app after it quit")
                    break
                time.sleep(0.25)
            else:
                raise RuntimeError("The update was not installed")
            marker = host.parent / "reopened"
            if mode == "--restart":
                for _ in range(80):
                    if marker.is_file() and marker.read_text() == info["CFBundleVersion"]:
                        print("PASS Sparkle reopened the updated app")
                        break
                    time.sleep(0.25)
                else:
                    raise RuntimeError("Missing new app launch")
            elif marker.exists():
                raise RuntimeError("Unexpected relaunch")
        finally:
            server.shutdown()


if __name__ == "__main__":
    Path("check.noindex").mkdir(exist_ok=True)
    for mode in ("--restart", "--defer", "--busy"):
        with tempfile.TemporaryDirectory(dir=root / "check.noindex") as tmp:
            test(Path(tmp), mode)
