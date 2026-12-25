# High-definition assets

The galleries read fixed file names ("slots"). A temporary asset made in this project
(procedural Blender texture or model, labelled reconstruction) can be replaced by a licensed
file without changing code:

    node scripts/import-assets.mjs <slot> <downloaded file> --source <url> --license <id> --author <name>

Each import is recorded in `ASSET_CREDITS.json`.

To fetch everything listed in `hd-assets.json` in one go (Poly Haven through its API, Wikimedia Commons
through its API with the file's licence and author read automatically; NC/ND licences refused):

    node scripts/fetch-hd-assets.mjs            # dry run: sources, sizes, licences
    node scripts/fetch-hd-assets.mjs --go       # download to assets/downloads/ and import

On Windows: `powershell -ExecutionPolicy Bypass -File scripts\fetch-hd-assets.ps1 -Go`
(installs `sharp` without changing package.json; KTX2 needs the free `toktx`, otherwise WebP is used). Check every licence on the source page before
importing: a free download is not always free to reuse, and CC BY-NC assets cannot be used in a
competition entry that may be commercial. Status words below: **verified** = the page was found
and read for this list; **to check** = find and confirm before downloading.
