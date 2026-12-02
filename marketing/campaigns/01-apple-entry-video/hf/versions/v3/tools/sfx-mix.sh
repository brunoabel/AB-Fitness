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
4.4 $W 0.5
5.533 $C 0.9
6.2 $W 0.45
7.533 $C 0.9
8.0 $W 0.55
13.6 $W 0.4
14.533 $C 0.9
15.033 $C 0.8
15.533 $C 0.8
16.533 $C 0.85
18.033 $C 1
19.8 $W 0.5
20.9 $W 0.35
21.533 $C 1
23.35 $W 0.45
25.583 $C 0.9
28.733 $C 0.8
29.42 $W 0.5
30.05 $W 0.6"
args=(); fc=""; n=0
while read -r t f v; do
  args+=(-i "$f")
  ms=$(python3 -c "print(int(round($t*1000)))")
  fc+="[$n:a]aresample=48000,aformat=channel_layouts=stereo,volume=$v,adelay=${ms}|${ms}[a$n];"
  n=$((n+1))
done <<< "$EVENTS"
mix=""; for ((i=0;i<n;i++)); do mix+="[a$i]"; done
fc+="${mix}amix=inputs=$n:normalize=0:dropout_transition=0,apad=whole_dur=34,atrim=0:34,volume=${GAIN}dB,alimiter=limit=0.85:level=false[out]"
ffmpeg -v error -y "${args[@]}" -filter_complex "$fc" -map "[out]" -c:a aac -b:a 192k -ar 48000 "$OUT"
