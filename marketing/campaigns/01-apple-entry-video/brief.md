# Campanha 01 — "Entrar dentro do app" (estética Keynote)

- **Data:** 2026-12-01
- **Canal:** Instagram Reels `@abfitness_app` (9:16, 1080x1920). Idioma **PT-BR**.
- **Duração alvo:** 35 a 45 s (exceção à regra de 15-35 s da Rota B: pedido explícito da missão).
- **Objetivo:** desejo e curiosidade, não tutorial. CTA: lista de acesso antecipado (link na bio). O app está em lançamento privado e o iOS ainda não está na App Store: proibido "baixe agora".
- **Áudio:** música + texto na batida, sem voz (decisão do utilizador). Trilha a definir com o utilizador.

## Público e dor
- Atleta de musculação que treina sozinho, telemóvel na mão entre séries.
- Dor real (sem números): perder o fio do treino entre séries. Desbloquear o telemóvel, procurar o app, esquecer a carga da série anterior, o descanso que passa do tempo.

## 3 "Momentos Uau" (confirmados no código em 2026-12-01)
1. **Descanso fora do app (iOS).** Live Activity no ecrã bloqueado e Dynamic Island com o tempo de descanso, logo AB, próximo exercício e botões **"+15s"** e **"Saltar"** que funcionam sem abrir o app; no fim aparece **"Pronto"**. Fonte: `ios/App/RestTimerWidget/RestTimerLiveActivity.swift`, `ios/App/Shared/RestTimerIntents.swift`.
2. **Registar a série com uma mão.** Teclado ergonómico com barra de séries por cima (`src/components/workout/SetInputToolbar.jsx`, `SetRow.jsx`, `FocusExerciseCard.jsx`), descanso compacto no cabeçalho (`WorkoutHeader.jsx`).
3. **Técnica em 3D.** Vídeo anatómico do exercício com o músculo trabalhado destacado (375 exercícios, 170 com vídeo 3D auditado). Só depois do `grade-3d.mjs`, sem moldura; ver frame antes de descrever.

## Candidatos ao loop de curiosidade (escolher 1, relance de ~2 s)
- Mapa de recuperação (13 regiões). Atenção: a rampa âmbar do app é proibida em peças; mostrar só estados sem âmbar ou recolorir.
- Mesociclo PRO de 5 semanas com RIR alvo e deload planeado.
- AB Coach ("Seu coach." fechou o Reel v5 aprovado).

## Assets confirmados por frame
- `marketing/assets/clips/00-phone-tap.mp4` (5,05 s): ginásio escuro com rack, homem de tronco nu de perfil, telemóvel com ecrã escuro na mão esquerda, toca com a direita. Ecrã escuro serve para compor a UI e fazer a "entrada" pelo vidro.
- `marketing/assets/clips/05-lockout-silhouette.mp4` (5,05 s): usado na abertura do Reel v5.

## Estrutura pedida (5 blocos)
1. 0-3 s: gancho, quebra de padrão.
2. 3-9 s: entrada no ecrã (zoom contínuo pelo vidro do `00-phone-tap`).
3. 9-28 s: os 3 momentos uau, um benefício por cena, SFX táctil na batida.
4. 28-36 s: loop de curiosidade.
5. 36-42 s: fecho Keynote: logo, uma linha de posicionamento, um CTA.

## Ecrãs com PT-PT visível (assinalar)
"Saltar" (PT-BR seria "Pular") e "Pronto" na Live Activity.

**Decisão (2026-12-01, delegada pelo utilizador):** a UI mostra-se como está no código, sem tradução silenciosa. O momento destaca o toque em **"+15s"** e o tempo a contar; "Saltar" aparece só pequeno, sem zoom nem texto de apoio que o repita. "Pronto" não entra em destaque. O texto de marketing por cima é PT-BR.
