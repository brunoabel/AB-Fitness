# Video Learnings (memória viva)

Registar aqui cada ajuste de gosto, ritmo, áudio ou copy pedido pelo utilizador. Todos os agentes leem este ficheiro antes de começar um vídeo. Mais recente primeiro.

## Regras calibradas
| Data | Regra | Origem |
| --- | --- | --- |
| 2026-12-02 | Antes de entregar, além do frame-qa, correr os testes estritos: blackdetect d=0.1 pix_th=0.06, freezedetect n=0.003 d=0.6 (só o gancho pode acusar), pixels claros (>150) nos 3 px de cada borda a 10 fps (zero) e frames com a caixa x 90-920 / y 250-1500 desenhada. Zooms em UI nunca passam a largura útil. | Verificação do Reel de teste v5-v7 |
| 2026-12-01 | Vídeo 3D do catálogo pequeno e azul-escuro sobre preto ficou fraco. Usar enquadramento fechado no músculo, corpo quase silhueta, músculo em branco e grafismo por cima (trajeto, etiqueta, tempo). Nunca trocar por corpo desenhado. | Feedback do utilizador ao Reel de teste v2 |
| 2026-12-01 | Botão do momento principal (ex.: +15s) e teclado de séries têm de ler-se no telemóvel: zoom até o elemento ocupar a largura. Nenhum texto pode tocar a borda nos frames de transição. | Revisão do Reel de teste v2 |
| 2026-12-01 | Reels de teste podem sair sem trilha: o utilizador escolhe a música no Instagram ao publicar (publicação manual, não pela API). Entregar versão sem áudio + versão só com SFX baixos; cortes numa grelha regular, sem depender de drop. | Missão #1, pedido do utilizador |
| 2026-12-01 | Base de áudio = música + texto na batida, sem voz. Voz só se o utilizador gravar a própria. | Escolha do utilizador no setup da equipa |
| 2026-11-23 | Aprovado e publicado: Reel v5 (abertura `05-lockout-silhouette` a escurecer até ao boom, flash, logo vetorial com push contínuo, sem frame preto antes do card, "Seu coach." no fecho). Usar como referência de acabamento. | Reel de lançamento, post 18197184703401675 |
| 2026-11-23 | Logo em zoom grande: usar o SVG suavizado, o `pwa-icon.svg` serrilha. | Reel v4 |
| 2026-12-01 | Mapa corporal em vídeo = modelo anatómico atual de `src/components/recovery/bodyPaths.js` (frente/costas, ~160 formas, desde 3c99e6f), gerado do ficheiro, nunca a silhueta antiga do Reel v5. Cores em marinho/branco, não a rampa do app (tem âmbar). Não inventar anatomia. | Feedback do utilizador ao Reel de teste v4 |
| 2026-12-01 | Evitar compor UI sobre clipes com telemóvel real (rebordo com brilho, franja nos dedos, toque encenado). Preferir telemóvel genérico renderizado, sem marca. | Reel de teste v4 |
| 2026-11-23 | O blackdetect do `frame-qa.mjs` dá falso positivo com tipografia branca sobre `#000` (menos de 2% de pixels claros). Confirmar a olho. | Reel v3 |
| 2026-11-22 | Rejeitados: stick figure, cartão branco à volta do vídeo 3D, realce laranja, headline que repete a legenda, caixa escura de legenda, cortes secos, end card estático, TTS robótico. | 3 rondas rejeitadas do Reel da puxada |
| 2026-11-14 | Zero ciano e zero laranja, sem exceção. | Redesign |
| 2026-11-11 | Nunca descrever um vídeo pelo nome do ficheiro: extrair frame com `ffmpeg` e olhar antes. | Auditoria do catálogo 3D |
