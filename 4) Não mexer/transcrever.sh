#!/bin/zsh
# Transcreve um video longo. Uso: ./transcrever.sh "/caminho/video.mp4"
# Gera <pasta do video>/transcricao/<nome>.srt (texto com horarios, para escolher os cortes)
set -e
VIDEO="$1"
PASTA="$(dirname "$VIDEO")/transcricao"
NOME="$(basename "${VIDEO%.*}")"
mkdir -p "$PASTA"
ffmpeg -v error -y -i "$VIDEO" -vn -ac 1 -ar 16000 -c:a pcm_s16le "$PASTA/$NOME.wav"
whisper-cli -m "$(dirname "$0")/modelos/ggml-large-v3-turbo.bin" -f "$PASTA/$NOME.wav" -l pt -osrt \
  -of "$PASTA/$NOME" -t 8 -np
rm "$PASTA/$NOME.wav"
echo "$PASTA/$NOME.srt"
