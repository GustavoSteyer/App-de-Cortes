#!/bin/zsh
# Dois cliques neste arquivo: liga o Cortes PRO e abre no navegador.
cd "$(dirname "$0")"
(sleep 2 && open "http://127.0.0.1:5050") &
.venv/bin/python app.py
