#!/usr/bin/env bash
# Faixa de SFX de interface (sem música) para a versão "áudio original" do Reel de teste.
# Cada SFX cai 1 frame depois do gesto na imagem. Alvo: <= -20 LUFS integrado, pico verdadeiro <= -1 dBTP.
#   bash tools/sfx-mix.sh <saida.m4a> [ganho_dB]
set -euo pipefail
OUT="$1"; GAIN="${2:-0}"
C=assets/sfx/click-soft.mp3; W=assets/sfx/whoosh-short.mp3
# tempo(s) ficheiro volume
EVENTS="1.033 $C 0.45
2.033 $C 0.45
3.033 $C 0.8
4.6 $W 0.55
7.033 $C 1
7.9 $W 0.5
9.533 $C 0.9
10.0 $W 0.55
15.6 $W 0.4
16.533 $C 0.9
17.033 $C 0.8
17.533 $C 0.8
18.533 $C 0.85
20.033 $C 1
21.8 $W 0.5
24.033 $C 1
25.75 $W 0.45
27.633 $C 0.9
32.233 $C 0.8
33.45 $W 0.5
34.05 $W 0.6"
args=(); fc=""; n=0
while read -r t f v; do
  args+=(-i "$f")
  ms=$(python3 -c "print(int(round($t*1000)))")
  fc+="[$n:a]aresample=48000,aformat=channel_layouts=stereo,volume=$v,adelay=${ms}|${ms}[a$n];"
  n=$((n+1))
done <<< "$EVENTS"
mix=""; for ((i=0;i<n;i++)); do mix+="[a$i]"; done
fc+="${mix}amix=inputs=$n:normalize=0:dropout_transition=0,apad=whole_dur=40,atrim=0:40,volume=${GAIN}dB,alimiter=limit=0.85:level=false[out]"
ffmpeg -v error -y "${args[@]}" -filter_complex "$fc" -map "[out]" -c:a aac -b:a 192k -ar 48000 "$OUT"
