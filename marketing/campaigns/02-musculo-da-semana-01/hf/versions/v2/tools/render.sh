#!/usr/bin/env bash
# Render de entrega do episódio: H.264 yuv420p 1080x1920 30 fps +faststart, versão sem áudio e versão só com SFX.
#   bash tools/render.sh <pasta_saida> [ganho_sfx_dB]        (corre em hf/; a saída fica fora do git, em tmp/marketing/<id>/)
set -euo pipefail
OUT="$1"; GAIN="${2:-0}"
HF_CLI="${HF_CLI:-node $HOME/.claude/skills/hyperframes/scripts/plugin-cli.mjs}"
mkdir -p "$OUT"
node tools/build.mjs
$HF_CLI render . -o "$OUT/raw.mp4" --quality delivery --fps 30 --quiet
ffmpeg -v error -y -i "$OUT/raw.mp4" -map 0:v:0 -c:v libx264 -preset slow -crf 14 -pix_fmt yuv420p -r 30 -an -movflags +faststart "$OUT/reel-sem-audio.mp4"
node tools/sfx-mix.mjs "$OUT/sfx.m4a" "$GAIN"
ffmpeg -v error -y -i "$OUT/reel-sem-audio.mp4" -i "$OUT/sfx.m4a" -map 0:v:0 -map 1:a:0 -c:v copy -c:a aac -b:a 192k -shortest -movflags +faststart "$OUT/reel-sfx.mp4"
ffmpeg -v error -y -i "$OUT/reel-sem-audio.mp4" -vf "fps=1,scale=270:-1,tile=7x2:padding=6:color=black" -frames:v 1 -q:v 3 "$OUT/contact-1fps.jpg"
rm -f "$OUT/raw.mp4" "$OUT/sfx.m4a"
echo "ok: $OUT/reel-sem-audio.mp4 $OUT/reel-sfx.mp4 $OUT/contact-1fps.jpg"
