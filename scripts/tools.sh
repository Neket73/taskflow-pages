#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p .tools
cd .tools
fetch() {
  local url="$1" digest="$2" file="${1##*/}"
  if [[ ! -f "$file" ]]; then
    curl -fsSL --retry 3 "$url" -o "$file"
  fi
  echo "$digest  $file" | sha256sum --check
  tar xf "$file"
}
fetch https://github.com/supabase/auth/releases/download/v2.200.0/auth-v2.200.0-amd64.tar.xz 99584134a45538a950f880ed53edc2a08164e08b1d5fd8c61afde968c856bb3f
fetch https://github.com/PostgREST/postgrest/releases/download/v16.8/postgrest-v16.8-linux-static-x86-64.tar.xz b71a3d14938c9539d04080d14ecfb21bf2ee010feb8f20261abd38eabcaf2fac
