# Brand Video Kit — AB Fitness

Especificações de vídeo para o `/marketing-man` e os agentes `script-director`, `video-editor` e `motion-engineer`. Marca, voz, idioma e proibições completas vivem em `.claude/product-marketing.md` (fonte de verdade); este ficheiro só fixa o que é específico de vídeo.

## Identidade visual
- **App:** AB Fitness (`app.abfitness`), Instagram `@abfitness_app`.
- **Paleta (tokens de `src/index.css`):**
  - Canvas `#000000` (`--color-app`)
  - Superfície `#070709` (`--color-surface`)
  - Marinho `#0A1128` (`--color-surface-2`), `#0F172A` (`--color-surface-3`)
  - Accent marinho `#1D3557`, hover `#2B4A7A`
  - Texto, CTA, progresso e PR: `#FFFFFF`
  - Só com significado: violeta = drop-set, emerald = sucesso, vermelho = dor/perigo
- **Proibido:** laranja, âmbar, ciano, cartão branco solto, cartão branco que cresce e vira fundo, gradiente genérico, mesh, aurora, grain colorido, vinheta, partículas, confete, sombra colorida, stick figures, dados reais de utilizadores.
- **Tipografia:** Plus Jakarta Sans (títulos, métricas) e Inter (corpo), das `.woff2` em `public/fonts/`. Nada de fontes externas sem aprovação.
- **Logo:** `public/ab-logo.png` ou `public/pwa-icon.svg`. Para zoom grande usar `marketing/reel-lancamento/assets/ab-logo-suave.svg` (o `pwa-icon.svg` serrilha no zoom).

## Especificações técnicas (Reels / TikTok / Shorts)
- **Formato:** 9:16, 1080x1920, 60 fps (30 fps aceitável). 16:9 1920x1080 só se pedido.
- **Entrega:** H.264, `yuv420p`, AAC, `-movflags +faststart`, nome sem acento nem espaço.
- **Áudio:** música a **-14 LUFS integrado** (aceitável até -16), pico verdadeiro ≤ -1 dBTP, `loudnorm` em duas passadas. Com voz real: voz a -14 LUFS e música com ducking de -18 a -22 dB.
- **Área segura (texto e elementos importantes):** x **90 a 920**, y **250 a 1500**.
  - Topo: 250 px livres (barra de perfil).
  - Base: 420 px livres (legenda e descrição).
  - Direita: 160 px livres (likes, comentários, partilha).
  - Esquerda: 90 px de respiro.

## Tom e ritmo
- **Estética:** minimalista, confiante, cinematográfica, estilo Keynote. Interface real do app reconstruída, um benefício por cena.
- **Ritmo:** cortes a cada 2 a 4 s, sempre em compassos inteiros da trilha; zero tempo morto; câmara lisa (ease-out, springs com clamp).
- **Texto no ecrã:** curto, centrado, uma camada por cena; nunca repetir a legenda do post.
- **Palavras proibidas:** "revolucionário", "incrível", "game-changer", "olá", "neste vídeo vou mostrar", "transforme sua vida", "seja sua melhor versão", "IA"/"inteligência artificial".
- **Idioma:** PT-BR para `@abfitness_app`, EN para peças globais, nunca misturar.

## Assets prontos
- Clipes (Higgsfield, já gerados): `marketing/assets/clips/` (`00-phone-tap`, `01-chalk-grip`, `02-plate-load`, `03-mobility-drill`, `04-night-run`, `05-lockout-silhouette`). Ver frame antes de descrever qualquer um.
- Trilha anterior: `marketing/assets/audio/trilha.mp3`.
- Projeto de referência aprovado: `marketing/reel-lancamento/` (Reel v5, publicado em 2026-11-23).
