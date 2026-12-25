# High-definition assets

The galleries read fixed file names ("slots"). A temporary asset made in this project
(procedural Blender texture or model, labelled reconstruction) can be replaced by a licensed
file without changing code:

    node scripts/import-assets.mjs <slot> <downloaded file> --source <url> --license <id> --author <name>

Each import is recorded in `ASSET_CREDITS.json`. Check every licence on the source page before
importing: a free download is not always free to reuse, and CC BY-NC assets cannot be used in a
competition entry that may be commercial. Status words below: **verified** = the page was found
and read for this list; **to check** = find and confirm before downloading.
