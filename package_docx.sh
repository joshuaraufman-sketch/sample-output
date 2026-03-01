#!/usr/bin/env bash
set -euo pipefail

DOCX_NAME="CYPnosis_PKPD_Marketing_Sample.docx"

if [[ ! -f "word/media/logo.png" ]]; then
  echo "ERROR: missing required file word/media/logo.png" >&2
  echo "Add your logo PNG at word/media/logo.png, then rerun this script." >&2
  exit 1
fi

rm -f "$DOCX_NAME"
zip -r "$DOCX_NAME" '[Content_Types].xml' _rels word >/dev/null

echo "Created $DOCX_NAME"
