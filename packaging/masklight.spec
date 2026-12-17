# MaskLight: the PyInstaller build of the desktop app.
#
# Run from the repository root, after "npm run build:desktop" and installing ./python[build]:
#
#     pyinstaller packaging/masklight.spec
#
# It makes dist/MaskLight/ (Windows, a folder with MaskLight.exe) or dist/MaskLight.app
# (macOS). The editor's built files and OpenCV's Haar cascades are data files, so they are
# listed here by hand: PyInstaller only follows Python imports. The release workflow then runs
# the build with --self-test, which fails if either is missing.

import os
import sys

from PyInstaller.utils.hooks import collect_data_files

from masklight import __version__

MAC = sys.platform == "darwin"
# Paths in a spec file are read from the folder it runs in, so these start from the spec's own
ICONS = os.path.join(SPECPATH, "icons")

datas = collect_data_files("masklight") + collect_data_files("cv2", subdir="data")

a = Analysis(
    [os.path.join(SPECPATH, "launch.py")],
    datas=datas,
    # Never used by MaskLight, and large
    excludes=["tkinter", "matplotlib", "IPython", "pytest"],
)
pyz = PYZ(a.pure)

exe = EXE(
    pyz,
    a.scripts,
    [],
    exclude_binaries=True,
    name="MaskLight",
    console=False,
    icon=os.path.join(ICONS, "masklight.icns" if MAC else "masklight.ico"),
    # macOS hands a double-clicked file to an app as an event, not as an argument. This turns
    # it into sys.argv, so masklight-desktop's path argument works the same on both systems
    argv_emulation=MAC,
)

coll = COLLECT(exe, a.binaries, a.datas, name="MaskLight")

if MAC:
    app = BUNDLE(
        coll,
        name="MaskLight.app",
        icon=os.path.join(ICONS, "masklight.icns"),
        bundle_identifier="com.nm-dev.masklight",
        version=__version__,
        info_plist={
            "CFBundleDisplayName": "MaskLight",
            "CFBundleShortVersionString": __version__,
            "NSHighResolutionCapable": True,
            "LSMinimumSystemVersion": "14.0",
            "CFBundleDocumentTypes": [
                {
                    "CFBundleTypeName": "MaskLight project",
                    "CFBundleTypeRole": "Editor",
                    "LSHandlerRank": "Owner",
                    "LSItemContentTypes": ["com.nm-dev.masklight.project"],
                },
                {
                    "CFBundleTypeName": "Image",
                    "CFBundleTypeRole": "Editor",
                    "LSHandlerRank": "Alternate",
                    "LSItemContentTypes": ["public.jpeg", "public.png", "org.webmproject.webp"],
                },
            ],
            "UTExportedTypeDeclarations": [
                {
                    "UTTypeIdentifier": "com.nm-dev.masklight.project",
                    "UTTypeDescription": "MaskLight project",
                    "UTTypeConformsTo": ["public.data", "public.zip-archive"],
                    "UTTypeTagSpecification": {"public.filename-extension": ["masklight"]},
                }
            ],
        },
    )
