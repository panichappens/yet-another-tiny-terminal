import subprocess

# Let macOS encode the small icon representations as well as the Retina sizes.
subprocess.run(
    ["/usr/bin/iconutil", "-c", "icns", "AppIcon.iconset", "-o", "AppIcon.icns"],
    check=True,
)
