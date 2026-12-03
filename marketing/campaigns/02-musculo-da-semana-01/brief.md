# Campanha 02: Músculo da semana #1 (supino)

- **Data de publicação prevista:** quarta 2026-12-09 (calendário `marketing/planos/2026-12-07-calendario-2-semanas.md`).
- **Formato:** Reel 9:16 1080x1920, **14 s** (7 compassos de 2 s a 120 BPM), 30 fps.
- **Pilar:** A (Exercícios 3D / Biomecânica). Primeira peça de uma série repetível: o template tem de aceitar outro exercício trocando só o vídeo, o tracking e os textos.
- **Áudio:** sem trilha. O utilizador escolhe a música no Instagram (publicação manual). Entregar versão sem áudio e versão só com SFX baixos (≤ -20 LUFS).
- **Mercados:** Brasil e Portugal. Texto no ecrã neutro (palavras iguais nas duas variantes). Legenda PT-BR.

## Conteúdo (tudo da ficha do app, `src/data/biomechanics/chest.js`, slug `supino-reto-barra`)
- Músculo-alvo: Peitoral maior (fibras esternais e médias).
- Sinergistas: Tríceps braquial e Deltoide anterior.
- Descida controlada em 2 a 3 segundos.
- Cotovelos a 45°-60° do tronco (o erro comum é abrir a 90°).
- Vídeo 3D: `public/exercise-videos/barbell-bench-press.mp4` (Open Exercises Dataset, CC BY 4.0, crédito obrigatório). O realce do dataset cobre peito, deltoide anterior e tríceps, o que bate com a ficha.

## Estrutura (grelha de 2 s)
| Tempo | Cena | Texto no ecrã |
| --- | --- | --- |
| 0-2 | Gancho: preto, o 3D tratado acende por trás do texto a partir de ~1,0 s | "Que músculo o supino trabalha?" |
| 2-8 | Supino 3D com o tratamento da v7 (corpo marinho, músculo branco com gradação, trajeto da barra pelo centro). Etiquetas por downbeat: "Peitoral maior" (2,0) com selo "alvo"; "Deltoide anterior" (4,0) e "Tríceps" (5,0) com selo "apoio". Marcador da descida "Descida: 2 a 3 s" sincronizado com a descida real medida no vídeo | Etiquetas + marcador |
| 8-11 | Silhueta oficial (bodyPaths, frente e costas, gerador da campanha 01) com peito em branco, deltoide anterior e tríceps em marinho claro. Linha de texto com a dica | "Cotovelos a 45°-60° do tronco" |
| 11-14 | Fecho: logo vetorial com push contínuo até ao último frame | "Músculo da semana #1" / "Comenta o próximo músculo" |

Crédito na tela durante o 3D: "Animação 3D: Open Exercises Dataset, CC BY 4.0" (28 px, branco 45%).

## Regras
- Reaproveitar o projeto `marketing/campaigns/01-apple-entry-video/hf/` (tools/supino.mjs, body-map.mjs, build.mjs) como fonte; criar projeto novo em `marketing/campaigns/02-musculo-da-semana-01/hf/` sem alterar o da campanha 01.
- Trava visual de `.claude/product-marketing.md`, `marketing/BRAND_VIDEO_KIT.md` e `marketing/VIDEO_LEARNINGS.md` (área segura x 90-920 / y 250-1500, zero laranja/âmbar/ciano, nada a tocar a borda).
- QA estrito antes de entregar (VIDEO_LEARNINGS 2026-12-02): blackdetect d=0.1 pix_th=0.06 e freezedetect n=0.003 d=0.6 (só o gancho pode acusar), pixels claros nos 3 px das bordas a 10 fps = zero, frames com a caixa da área segura.
- Renders em `tmp/marketing/02-musculo-da-semana-01/`.
