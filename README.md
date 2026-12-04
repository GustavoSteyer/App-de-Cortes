<div align="center">

<img src="docs/icone.png" alt="Ícone do Cortes PRO" width="140">

# Cortes PRO

**Aplicativo que transforma um podcast longo em vários vídeos curtos verticais, prontos para postar nas plataformas.**

![Python](https://img.shields.io/badge/Python-3776AB?style=for-the-badge&logo=python&logoColor=white) ![Flask](https://img.shields.io/badge/Flask-000000?style=for-the-badge&logo=flask&logoColor=white) ![FFmpeg](https://img.shields.io/badge/FFmpeg-007808?style=for-the-badge&logo=ffmpeg&logoColor=white) ![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=white) ![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white) ![Claude Code](https://img.shields.io/badge/Claude%20Code-D97757?style=for-the-badge&logo=claude&logoColor=white)

</div>

---

## 🎯 O problema

Eu fazia cortes de podcasts automotivos e de finanças à mão. Precisava achar os trechos com mais potencial de viralizar, legendar, enquadrar quem fala, colocar imagens sobre o assunto do vídeo e fazer alguns efeitos. Com o aplicativo Cortes PRO, que criei, esse trabalho passou a levar apenas horas em vez de dias.

## 🛠️ Como foi feito

O código deste projeto foi **escrito com Claude Code**. Meu papel foi definir o problema e as regras de cada etapa, testar os resultados, apontar os erros até serem corrigidos e usar o aplicativo na produção do dia a dia. Também expliquei ao Claude como eu queria a interface gráfica, para fazer os cortes com mais produtividade e clareza.

## 🖥️ O aplicativo

### 1. Carregar o vídeo

O vídeo longo é carregado e o perfil é escolhido: Carros ou Finanças.

![1. Carregar o vídeo](docs/tela-0-carregar-video.png)

### 2. Andamento

O app mostra o andamento de cada etapa.

![2. Andamento](docs/tela-1-video-longo.jpg)

### 3. Revisar cortes

Cada corte pode ser assistido, aprovado ou devolvido com um pedido de ajuste.

![3. Revisar cortes](docs/tela-2-revisar-cortes.jpg)

### 4. Cortes prontos

Os vídeos aprovados vão para a pasta de postagem, com título e hashtags.

![4. Cortes prontos](docs/tela-3-cortes-prontos.jpg)

## 🔄 O caminho de um vídeo

```mermaid
flowchart TD
    A([Podcast longo]) --> B[Transcrição<br>Whisper]
    B --> C[Escolha dos trechos<br>Claude]
    C --> D[Legenda sincronizada]
    D --> E[Câmera em quem fala<br>MediaPipe, OpenCV, SpeechBrain]
    E --> F[Imagens e efeitos<br>Claude e Remotion]
    F --> G{Passou na<br>conferência?}
    G -- não --> F
    G -- sim --> H[Geração do vídeo]
    H --> I{Revisão<br>no painel}
    I -- pedir ajuste --> F
    I -- aprovado --> J([Vídeo curto pronto])
```

1. **Transcrição:** o Whisper gera o texto do vídeo longo, com os horários.
2. **Escolha dos trechos:** o Claude lê a transcrição e monta o plano dos cortes, com gancho, título e hashtags.
3. **Legenda:** é gerada, revisada e sincronizada palavra por palavra.
4. **Câmera:** o app detecta os rostos, identifica quem está falando pela voz e enquadra essa pessoa.
5. **Imagens e efeitos:** fotos de licença livre e animações entram na palavra em que o assunto é dito.
6. **Conferência:** regras automáticas barram erros conhecidos (duração, foto repetida, gancho fraco, efeito curto).
7. **Geração:** o vídeo final é montado em fila.
8. **Revisão:** no painel web, eu assisto, aprovo ou peço ajuste.

As etapas de decisão (trechos, fotos, efeitos) são feitas pelo Claude; o restante é automático.

## ⚙️ Tecnologias

| Parte | Ferramentas |
|---|---|
| Painel web | Python, Flask, HTML, CSS, JavaScript |
| Áudio e vídeo | FFmpeg |
| Transcrição | Whisper (whisper.cpp) |
| Rostos e enquadramento | MediaPipe, OpenCV |
| Quem está falando | SpeechBrain, PyTorch |
| Efeitos e legenda na tela | Remotion (React, TypeScript) |
| Imagens | Pillow, Wikimedia Commons, Pixabay |
| IA | Claude Code |

## 📁 Organização das pastas

| Caminho | O que tem |
|---|---|
| `app.py` | painel web e automação das etapas |
| `episodios.py`, `tarefas.py` | dados de cada episódio e fila em segundo plano |
| `preparar_motion.py`, `quem_fala.py` | câmera e preparação de cada corte |
| `conferir_*.py`, `selo.py` | conferências antes de gerar um vídeo |
| `4) Não mexer/` | editor de base: transcrição, legenda e cortes |
| `motion/src/` | efeitos animados em Remotion |
| `templates/`, `static/` | telas do painel |

## ℹ️ Sobre rodar este projeto

Este repositório é um **portfólio**: mostra o código, mas não é um instalador. O app foi feito para o meu Mac e para as minhas pastas.

Não estão aqui os vídeos, episódios, fotos, sons, fontes e modelos de IA, por causa do tamanho e dos direitos de uso. As bibliotecas estão listadas em `requirements.txt`, `requirements-editor.txt` e `motion/package.json`; também são usados `ffmpeg` e `whisper-cli`.

---

## 👤 Autor

Gustavo Baccin Steyer, estudante de Análise e Desenvolvimento de Sistemas (Unisinos).
[LinkedIn](https://www.linkedin.com/in/gustavo-steyer) · [GitHub](https://github.com/GustavoSteyer)
