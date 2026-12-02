# Roteiro: Campanha 01 "Entrar dentro do app"

- **Autor:** script-director · **Data:** 2026-12-01
- **Peça:** Reel 9:16, 1080x1920, PT-BR, música + texto na batida, sem voz. Duração 42 s.
- **CTA:** lista de acesso antecipado (link na bio). Nada de "baixe".
- **Tempos em segundos.** Os cortes principais caem em 3.0, 9.0, 15.0, 21.0, 28.0 e 36.0; ajustar ao compasso inteiro mais próximo quando houver `beats.json`.

## 0. O que foi conferido antes de escrever

| Fonte | O que aparece de facto |
| --- | --- |
| `ios/App/RestTimerWidget/RestTimerLiveActivity.swift` | Ecrã bloqueado: fundo preto, selo marinho com logo AB branco, rótulo "A SEGUIR", nome do exercício, linha "Série X de Y · N kg × R", contagem grande à direita, barra de progresso branca, botões "+15s" (cápsula translúcida) e "Saltar" (cápsula branca, texto preto). No fim: rótulo "DESCANSO CONCLUÍDO", "Hora da série X · Exercício" e "Pronto" com visto. Dynamic Island compacta: logo AB à esquerda, anel + contagem à direita ("Pronto" no fim). Mínima: anel com o logo dentro. Expandida: selo, "A SEGUIR", exercício, contagem, barra e os dois botões. Botões só a partir do iOS 17. |
| `ios/App/Shared/RestTimerIntents.swift` | "+15s" soma 15 s ao descanso e reagenda o aviso; "Saltar" termina o descanso. Os dois correm sem abrir o app. |
| `src/utils/activeWorkoutHelpers.js` (`computeNextUpForRest`) | Formato real da linha da Live Activity: `Série 3 de 4 · 65 kg × 8`. |
| `src/components/workout/SetInputToolbar.jsx` | Barra marinho (`bg-surface-2`) por cima do teclado. No campo carga: "-2,5", "+2,5", "Repetições", "OK". No campo repetições: "-1", "+1", "Concluir série" (cápsula branca com visto), "OK". |
| `src/components/SetRow.jsx` | Campo carga com a carga anterior como placeholder; atalho "Ant. 60×8" que copia a série anterior; tocar no visto com campos vazios herda a série anterior (conclusão em 1 toque); série concluída fica marinho. PR dispara confete (proibido em peça). |
| `src/components/workout/WorkoutHeader.jsx` | Cabeçalho preto translúcido: "Pausar", título do treino, cronómetro, "2/4 séries"; durante o descanso a contagem vira uma pílula compacta com anel branco ("1:30") e, no fim, sino + "Pronto". |
| `src/components/workout/FocusExerciseCard.jsx` | "Série 2 de 4", "Meta de hoje: Subir carga", botão "Vídeo" que abre a execução. |
| `public/exercise-videos/barbell-bench-press.mp4` (frame visto) | Supino com barra, avatar cinza, fundo branco, peitoral e deltoide anterior em vermelho/laranja. 2,88 s. Exige `grade-3d.mjs` e recolor do realce. Fonte: Open Exercises Dataset, CC BY 4.0. |
| `marketing/assets/clips/00-phone-tap.mp4` (grelha vista) | 0 a ~2,4 s: ginásio escuro, rack ao fundo, braço nu ergue o telemóvel com ecrã apagado. ~2,5 s: ecrã acende cinza-azulado. ~3,3 s até ao fim: ecrã **branco puro** e polegar direito a tocar. O telemóvel tem câmara furada ao centro (não é iPhone com Dynamic Island). |
| `marketing/assets/clips/01-chalk-grip.mp4` (grelha vista) | Palmas com magnésio em contraluz, depois as duas mãos fecham na barra. |
| `marketing/assets/clips/05-lockout-silhouette.mp4` (grelha vista) | Silhueta de costas com a barra nos ombros, contraluz azulada, câmara aproxima. |
| `marketing/reel-lancamento/compositions/recuperacao.html` | Precedente aprovado (Reel v5): mapa de recuperação recolorido em escala marinho/branco, sem âmbar. |

## 1. Ângulo estratégico

Quem treina sozinho faz de atleta, treinador e cronometrista ao mesmo tempo, e o celular entre séries é onde o fio se perde: desbloquear, achar a carga anterior, vigiar o descanso. O vídeo mostra esse atrito a desaparecer no aparelho que a pessoa já tem na mão: a carga anterior já está na tela, a série entra com o polegar, o descanso corre na tela bloqueada. O desejo vem de se reconhecer no gesto (similaridade) e de ver o ganho imediato (custo de ativação quase zero).

## 2. Hooks (0 a 3 s)

| # | Ângulo | Texto na tela (PT-BR) | Visual | Princípio |
| --- | --- | --- | --- | --- |
| H1 | Frustração | Qual era a carga mesmo? | `01-chalk-grip` (mãos fecham na barra) 0 a 1,5 s; corte na batida para macro da UI: campo "kg" vazio com cursor a piscar, polegar parado por cima. | Reconhecimento da dor (similaridade) + aversão à perda: perder o fio pesa mais do que ganhar tempo. |
| H2 | Curiosidade | Ele nem desbloqueou o celular. | `00-phone-tap` 2,4 a 5,0 s com o ecrã substituído pela tela bloqueada com a Live Activity; o toque do clipe cai em "+15s" e a contagem salta. | Lacuna de informação (Loewenstein): o gesto tem efeito e o espectador não sabe como. |
| **H3 (recomendado)** | Quebra de padrão | Seu descanso termina em | Preto absoluto. Só a Dynamic Island compacta no centro, ampliada: logo AB à esquerda, anel branco e "0:03" à direita. Conta 0:03, 0:02, 0:01; o anel fecha e aparece "Pronto" no primeiro tempo forte (3,0 s). A frase fica por cima da pílula e a pílula completa a frase. | Efeito de isolamento (Von Restorff): um objeto nativo do iPhone sozinho no preto destoa do feed de ginásio. A contagem prende os 3 s (gradiente de meta). |
| H4 | Resultado imediato | Repetiu a carga? Um toque. | Macro da linha de série vazia; o polegar toca só no visto; os campos enchem com a série anterior (60 × 8), a linha fica marinho e a pílula de descanso aparece no cabeçalho. | Custo de ativação mínimo + preferência pelo imediato: a recompensa chega no mesmo toque. |
| H5 | Segredo | O atalho da tela bloqueada. | Macro do botão lateral a ser premido, ecrã apaga e acende só com a Live Activity; polegar em "+15s", contagem salta de 1:27 para 1:42. | Conhecimento de insider (unidade, "quem sabe usa") + lacuna de curiosidade. |

**Recomendado: H3.** Cumpre o bloco 1 do brief (quebra de padrão), não mostra "Saltar" (PT-PT) no gancho, funciona sem som porque a contagem é visual, e a pílula que diz "Pronto" é o mesmo objeto que entra no telemóvel no bloco 2, o que dá continuidade sem corte seco. Segundo teste A/B: H4. Hipótese: H3 tem retenção aos 3 s superior a H4 no mesmo público; se perder, o público responde mais a ganho prático do que a estranheza visual.

## 3. Storyboard (42 s)

Tipografia: Plus Jakarta Sans, branco, centrada, uma camada por cena, dentro de x 90 a 920 e y 250 a 1500. UI sempre com dados fictícios (Supino Reto com Barra, 60 kg × 8 na série anterior, 65 kg na seguinte, descanso de 1:30). SFX de `marketing/reel-lancamento/assets/sfx/` (`click-soft`, `click`, `pop`, `whoosh-short`, `whoosh`).

### Bloco 1 · Gancho (0 a 3 s)

| Tempo | Visual | Texto na tela | Música/SFX | Emoção/Objetivo |
| --- | --- | --- | --- | --- |
| 0.0 a 3.0 | Preto absoluto. Dynamic Island compacta ampliada ao centro (logo AB, anel branco, "0:03" a contar). A 2,7 s o anel fecha e a contagem vira "Pronto". | Seu descanso termina em | Trilha entra em filtro baixo, tique suave a cada segundo (`click-soft` baixo); "Pronto" cai no primeiro tempo forte. | Estranheza e antecipação: travar o scroll. |

### Bloco 2 · Entrada no ecrã (3 a 9 s)

| Tempo | Visual | Texto na tela | Música/SFX | Emoção/Objetivo |
| --- | --- | --- | --- | --- |
| 3.0 a 4.6 | Match cut: a pílula encolhe e desce para o topo do telemóvel de `00-phone-tap` (clipe a partir de ~0,8 s): ginásio escuro, braço ergue o telemóvel. Ecrã substituído por um render de tela bloqueada de iPhone, com a Live Activity no estado final ("DESCANSO CONCLUÍDO", "Hora da série 2 · Supino Reto com Barra", "Pronto"). A substituição cobre o vidro inteiro, incluindo a câmara furada. | (sem texto) | Trilha abre o filtro; `whoosh-short` no match cut. | Continuidade: o objeto do gancho ganha dono. |
| 4.6 a 6.4 | Clipe ~2,4 a 4,2 s: polegar toca no ecrã; a tela bloqueada dá lugar ao treino ativo (cabeçalho "Pausar · Supino… · 1/4 séries", cartão "Série 2 de 4", "Meta de hoje: Subir carga"). O branco do clipe nunca aparece. | Toque. Você está dentro. | `click` no toque do polegar, alinhado ao tempo. | Ação simples, sensação de entrada. |
| 6.4 a 9.0 | Zoom contínuo pelo vidro (ease-out): mão e ginásio saem do quadro, a UI enche 1080x1920 e assenta no cartão em foco. Sem moldura de telemóvel no fim. | (texto anterior sai a 7,0) | Subida da trilha até ao corte de 9,0. | Imersão: agora o espectador está dentro do app. |

### Bloco 3 · Três momentos uau (9 a 28 s)

| Tempo | Visual | Texto na tela | Música/SFX | Emoção/Objetivo |
| --- | --- | --- | --- | --- |
| 9.0 a 10.6 | **Técnica 3D.** Polegar toca no botão "Vídeo" do cartão em foco; o botão fica marinho. | (sem texto) | `click-soft` no toque. | Preparar a revelação. |
| 10.6 a 15.0 | Vídeo 3D do supino com barra depois do `grade-3d.mjs`: fundo preto, corpo marinho, realce do peitoral recolorido (nunca laranja), sem cartão nem moldura, em loop (clipe tem 2,88 s), câmara com push lento. | Veja o músculo que trabalha. | `whoosh-short` na entrada; trilha em groove. | Confiança na execução. |
| 15.0 a 18.0 | **Registro com uma mão.** Corte para a linha da série 2: polegar toca no campo carga; teclado sobe com a barra marinho "-2,5 · +2,5 · Repetições · OK". Placeholder mostra a carga anterior e o atalho "Ant. 60×8" está visível. Dois toques em "+2,5": 60 → 62,5 → 65. | Sua última carga já está aqui. | `click` em cada toque, na colcheia. | Alívio: nada para lembrar. |
| 18.0 a 21.0 | Toque em "Repetições": a barra muda para "-1 · +1 · Concluir série". Toque em "Concluir série" (cápsula branca): a linha fica marinho com visto e, no cabeçalho, nasce a pílula de descanso com anel e "1:30". | Registre a série com o polegar. | `pop` no "Concluir série", no tempo forte. | Satisfação tátil, rapidez. |
| 21.0 a 23.4 | **Descanso fora do app.** Botão lateral: ecrã apaga e acende na tela bloqueada com a Live Activity: selo AB, "A SEGUIR", "Supino Reto com Barra", "Série 3 de 4 · 65 kg × 8", contagem "1:27", barra branca a encher. | Descanso na tela bloqueada. | Corte seco de áudio de 1 colcheia ao bloquear, depois a trilha volta. | Surpresa: o treino continua com o app fechado. |
| 23.4 a 25.6 | Macro no polegar a tocar "+15s": a contagem salta de 1:27 para 1:42. "Saltar" fica fora de foco (ver ponto em aberto 1). | +15s sem abrir o app. | `click` no toque; acento na trilha. | Controle, conveniência. |
| 25.6 a 28.0 | Corte para o topo do ecrã: Dynamic Island compacta (logo AB, anel, "1:40") expande para a vista alargada; speed ramp da contagem até 0 e "Pronto" com visto, igual ao gancho (o círculo fecha). | (sem texto) | Ramp de tensão; impacto em 28,0. | Fecho do arco iniciado no gancho (pico da peça). |

### Bloco 4 · Loop de curiosidade (28 a 36 s)

| Tempo | Visual | Texto na tela | Música/SFX | Emoção/Objetivo |
| --- | --- | --- | --- | --- |
| 28.0 a 30.4 | Preto. Só a frase. | E amanhã, treina o quê? | Trilha cai para pad e batida leve. | Abrir a pergunta que todo atleta sozinho faz. |
| 30.4 a 34.6 | Mapa de recuperação (silhueta de `bodyPaths.js`) recolorido em escala marinho/branco como no Reel v5: as regiões acendem em sequência, o peitoral (treinado hoje) fica no tom mais intenso. Uma folha começa a subir com o título "Peito"… | A resposta está no mapa. | `whoosh` suave quando a folha sobe. | Curiosidade. |
| 34.6 a 36.0 | …e a imagem corta para preto antes de a estimativa ficar legível. | (sem texto) | Silêncio de meia batida, depois respiração para o fecho. | Tensão sem resolução (Zeigarnik). |

### Bloco 5 · Fecho Keynote (36 a 42 s)

| Tempo | Visual | Texto na tela | Música/SFX | Emoção/Objetivo |
| --- | --- | --- | --- | --- |
| 36.0 a 37.6 | Flash curto e logo AB (`ab-logo-suave.svg`) em push contínuo sobre preto, como no Reel v5. | (só o logo) | Impacto final no tempo forte. | Assinatura. |
| 37.6 a 39.6 | Logo sobe e abre espaço para a linha. | Feito para quem treina sozinho. | Trilha sustenta. | Identidade (unidade). |
| 39.6 a 42.0 | Linha troca pelo CTA; push continua até ao último frame, sem end card parado. | Acesso antecipado. Link na bio. | Cauda da trilha, fade nos últimos 0,5 s. | Ação única e clara. |

## 4. Loop de curiosidade escolhido

**Mapa de recuperação.** Justificação:
- Responde à dor declarada da persona "atleta autónomo" em `.claude/product-marketing.md` ("escolher carga e gerir recuperação sozinho"); o vídeo cobriu a carga, e o loop abre a outra metade.
- A pergunta "E amanhã, treina o quê?" é a continuação natural do fim do treino que o bloco 3 acabou de mostrar, por isso o loop sai da história e não parece anúncio colado.
- Não promete nada que o app não faz: a folha da região mostra de facto "Fresco em cerca de N h" ou "Pronto para treinar" (`RecoverySheet.jsx`, linha 73). Cortamos antes de ler, o espectador fica com a pergunta aberta e o CTA dá o caminho.
- Já existe tratamento de cor aprovado (Reel v5, `recuperacao.html`, escala marinho/branco), o que elimina o âmbar da rampa do app.
- Descartados: AB Coach fechou o Reel v5 ("Seu coach.") e repetiria o final anterior; o mesociclo PRO não tem um ecrã único legível em 2 s (aparece em rótulos como "Semana de deload: carga a 90%") e puxaria o tema para o plano pago.

## 5. Provas por cena

| Cena | Prova |
| --- | --- |
| Gancho (pílula, "0:03", "Pronto") | `RestTimerLiveActivity.swift` linhas 341 a 382 (compactLeading com logo, compactTrailing com anel, contagem e "Pronto" no estado final). Render reconstruído. |
| Entrada no ecrã | Clipe `00-phone-tap.mp4` (grelha vista) + render da tela bloqueada (`RestTimerLockScreenView`, estado final linhas 84 a 129) + treino ativo (`WorkoutHeader.jsx`, `FocusExerciseCard.jsx` linhas 44 a 49 e 596 a 599). |
| Botão "Vídeo" | `FocusExerciseCard.jsx` linhas 466 a 481. |
| Vídeo 3D do supino | `public/exercise-videos/barbell-bench-press.mp4` (frame visto), mapeado em `src/data/exerciseAnimations.js` linha 21; tratado com `tools/marketing/grade-3d.mjs`. |
| Carga anterior visível | `SetRow.jsx` linhas 333 a 337 ("Ant." e "60×8"), 459 (placeholder com a carga anterior), 651 a 661. |
| Barra do teclado | `SetInputToolbar.jsx` linhas 45 a 139 ("-2,5", "+2,5", "Repetições", "-1", "+1", "Concluir série", "OK"). |
| Série concluída e descanso no cabeçalho | `SetRow.jsx` linhas 631 a 644 (visto marinho, "Concluir série e iniciar descanso"); `WorkoutHeader.jsx` linhas 99 a 140 (pílula com anel e "Pronto"). |
| Live Activity no ecrã bloqueado | `RestTimerLiveActivity.swift` linhas 77 a 190; formato "Série 3 de 4 · 65 kg × 8" em `activeWorkoutHelpers.js` linhas 310 a 343. |
| "+15s" sem abrir o app | `RestTimerIntents.swift` linhas 37 a 121 (`AddRestTimeIntent`, `LiveActivityIntent`). |
| Dynamic Island expandida | `RestTimerLiveActivity.swift` linhas 245 a 340. |
| Mapa de recuperação | `src/components/recovery/bodyPaths.js`, `RecoverySheet.jsx` linha 73; tratamento de cor de `marketing/reel-lancamento/compositions/recuperacao.html`. |
| Fecho | `marketing/reel-lancamento/assets/ab-logo-suave.svg`; CTA conforme `PRIVATE_LAUNCH_MODE`. |

## 6. Pontos em aberto para o utilizador decidir

1. **"Saltar" na Live Activity** (PT-PT; em PT-BR seria "Pular"). Proposta do roteiro: manter o ecrã real e deixar "Saltar" fora de foco, com destaque em "+15s". Alternativas: mostrar como está, ou localizar o botão no app antes de gravar (alteração em `ios/`, fora desta campanha). "Pronto", "A SEGUIR" e "DESCANSO CONCLUÍDO" leem bem em PT-BR.
2. **`00-phone-tap` diverge do brief.** O ecrã só está escuro até ~2,4 s; depois fica branco puro (risco de "cartão branco") e o telemóvel tem câmara furada ao centro, sem Dynamic Island. O roteiro substitui o vidro inteiro a partir de ~2,4 s e mostra a Dynamic Island só em render. Confirmar se aceita o clipe assim ou se gera um novo com iPhone.
3. **Crédito do vídeo 3D.** O supino vem do Open Exercises Dataset (CC BY 4.0) e o crédito é obrigatório. Decidir: crédito na legenda do post, crédito pequeno na tela durante a cena 3D, ou os dois.
4. **Realce do músculo no 3D.** O original é vermelho/laranja; qual cor de realce depois do `grade-3d.mjs` (branco, como progresso/PR, ou marinho claro)?
5. **Contagens de catálogo desatualizadas.** `.claude/product-marketing.md` diz 375 exercícios e 170 com vídeo; a memória do projeto regista catálogo de 508 e novo mapeamento de animações. O roteiro não usa números; convém atualizar o ficheiro de contexto antes de qualquer peça que os cite.
6. **Botões da Live Activity exigem iOS 17** (a Live Activity em si existe desde o iOS 16.2). Decidir se a legenda menciona isto.
7. **Dados fictícios** (Supino Reto com Barra, 60 kg × 8, 65 kg, descanso 1:30). Aprovar ou trocar. Gravar a UI com "reduzir movimento" ativo ou com dados que não batam PR, para o confete do PR não aparecer.
8. **Linha de posicionamento.** Proposta: "Feito para quem treina sozinho." Alternativas: "Treino, técnica e descanso no mesmo app." ou "Seu treino inteiro na palma da mão."
9. **Trilha.** Por definir. Precisa de tempos fortes perto de 3, 9, 15, 21, 28 e 36 s e de uma quebra (pad) entre 28 e 36 s.
10. **"Fresco em cerca de N h"** na folha de recuperação é PT-PT. O corte em 34,6 s acontece antes de ficar legível; se a folha ficar mais tempo, assinalar.

## Decisões do orquestrador (2026-12-01, delegadas pelo utilizador)
1. **Hook:** H3 "Seu descanso termina em" (quebra de padrão). H4 fica como variante A/B futura.
2. **"Saltar":** fora de foco, destaque no "+15s". UI mostrada como está no código.
3. **Clipe 00:** usar como está, com a UI reconstruída a cobrir o vidro inteiro desde o primeiro frame do ecrã aceso (antes de 2,4 s), para o branco do clipe nunca aparecer. Sem gerar clipe novo (zero créditos). A Dynamic Island existe só no render da UI, nunca colada sobre a câmara do telemóvel do clipe.
4. **Crédito CC BY:** nos dois sítios. Na tela, linha pequena durante a cena 3D ("Animação 3D: Open Exercises Dataset, CC BY 4.0"), dentro da área segura, branco a ~45% de opacidade. Na legenda, linha final igual.
5. **Realce do músculo:** branco (o `grade-3d.mjs` recolore o avatar; o laranja do dataset não pode sobreviver ao grade, verificar por frame).
6. **iOS 17:** não mencionar.
7. **Dados fictícios:** aprovados (supino, 60 kg × 8, 65 kg, descanso 1:30). Sem confete em nenhuma cena.
8. **Posicionamento:** "Feito para quem treina sozinho."
9. **Trilha:** a cargo do `video-editor` (`audio-plan.md`, `beats.json`); os tempos do storyboard ajustam-se às `sections`.
10. **Folha de recuperação:** corte antes do texto "Fresco em cerca de N h" ficar legível.

## v3 (2026-12-01, aprovada pelo utilizador)
Grelha de 120 BPM (compasso 2,0 s), total 34 s. `beats.json` atualizado.

| Tempo | Secção | Mudança face à v2 |
| --- | --- | --- |
| 0-4 | Gancho | Dynamic Island maior nos primeiros 2 s (a maior escala que cabe na área segura), encolhe para o tamanho anterior e sobe para o ecrã bloqueado. Frame 0 legível no feed. |
| 4-8 | Entrada | Clipe 00-phone-tap cortado para ~3 s: recuo do ecrã bloqueado para o vidro, troca para o treino e mergulho; menos tempo com o rebordo azulado e o toque encenado. |
| 8-14 | Supino 3D | Motion graphics por cima do vídeo 3D real: enquadramento fechado em peito e barra com push lento; corpo marinho fundo, realce original (máscara do laranja antes do tratamento) pintado de branco com brilho suave; linha branca do trajeto da barra por repetição (seguimento do disco por frame); etiqueta "Peitoral maior" com traço fino (entra no downbeat 10,0); marcador Descida/Subida; silhueta oficial de `bodyPaths.js` num canto com o peito aceso. Mantém "Veja o músculo que trabalha." e o crédito CC BY. |
| 14-20 | Registo | A câmara aproxima-se da barra de séries a cada toque (+2,5, +2,5, Repetições, Concluir série). Pílula de descanso isolada no zoom final. |
| 20-26 | Live Activity | Zoom até o "+15s" ocupar a largura útil, aro de toque, depois a contagem em grande salta de 1:28 para 1:43. "Saltar" desfocado. Ilha expande e chega a "Pronto". |
| 26-30 | Loop | "E amanhã, treina o quê?" e mapa de recuperação, folha "Peito" enche o quadro. |
| 30-34 | Fecho | Logo, "Feito para quem treina sozinho.", "Acesso antecipado. Link na bio." |

Regra nova: nenhum texto toca ou sai da borda em nenhum frame (inclui transições); zooms de UI isolam o elemento em foco e escondem o resto.
