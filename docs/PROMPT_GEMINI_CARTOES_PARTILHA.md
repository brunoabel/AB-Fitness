# Cartões de partilha do AB Fitness: terminar a uniformização (para um agente de código)

Repositório: `/Users/brunoaraujo/Downloads/AB-Fitness-main` ("AB Fitness"). Os cartões de partilha da corrida, do treino, da sequência e das conquistas já foram refeitos com uma linguagem única. Falta levar o mesmo nível aos restantes. As regras de `CLAUDE.md` e `STYLESEED.md` aplicam-se (JavaScript, sem bibliotecas novas, pt-PT, sem emojis nem travessões, edições mínimas, zero ciano e zero laranja).

## 1. Referência (lê primeiro, não alteres sem necessidade)

- `src/utils/shareCardKit.js`: base comum (`createShareCard`, `paintBackground`, `drawHeader`, `drawFooter`, `drawStatRow`, `text`, `wrapText`, `formatVolume`, `shortDatePt`, `canvasToBlob`, `shareImageBlob`). Story 1080x1920.
- Exemplos já feitos com a base: `src/utils/workoutResultCard.js` (função `drawHeroCard`), `src/utils/streakResultCard.js`, `src/utils/badgeResultCard.js`.
- Cartão da corrida (estilos Foto, Percurso e Cartão, Story e Feed): `src/components/share/runShareCanvas.js` e `src/components/RunningShareModal.jsx`.

Linguagem visual: fundo preto com brilho navy (`paintBackground`), logo AB + "AB Fitness" + data no topo (`drawHeader`), **um número grande como herói**, rótulos pequenos em `MUTED`, `abfitness.app` no fundo (`drawFooter`), tipo de letra `FONT`. Nada de rodapés de slogan ("Sobrecarga progressiva · Consistência"), nada de selos tipo "GPS ao vivo".

## 2. Tarefas

1. **Cartão de evolução** (`src/utils/milestoneCard.js`, `buildMilestoneCard({ before, after, deltas, lifts, days })`, usado em `src/components/BodyPortfolio.jsx`): refazer com a base. Herói: a maior mudança (por exemplo `-4,2 kg` ou `+18%` de força) com o rótulo do que mudou; por baixo antes e depois lado a lado e os `lifts` principais. Manter a assinatura e o retorno (Blob); `shareMilestoneCard` passa a usar `shareImageBlob`.
2. **Relatório de bloco** (`src/utils/blockReportCard.js`, `buildBlockReportCard(report, variant)`, usado em `src/components/blocks/TrainingBlockModal.jsx`): refazer a variante `card` com a base (manter a função pura `buildBlockReportCardContent` e os seus testes). Herói: o ganho principal do bloco; por baixo semanas, sessões e volume com `drawStatRow`. `shareBlockReportCard` passa a usar `shareImageBlob`.
3. **Stickers do treino** (`drawTransparentSticker` em `workoutResultCard.js`, variantes `sticker-white` e `sticker-dark`, escolhidas em `src/components/CelebrationModal.jsx`): alinhar com o estilo "Percurso" da corrida: fundo transparente, a mesma hierarquia do `drawHeroCard` (título, herói, linha de números), tipo de letra `FONT`, sombra suave para legibilidade. Sem caixas nem cartões de fundo.
4. **Formato Feed 1:1** opcional nos cartões de treino, sequência e conquista: acrescentar um parâmetro `aspectRatio` (`'story'` por omissão) à base e aos três geradores, com um layout compacto (como `runShareCanvas.js` faz). Só acrescentar o seletor Story/Feed na interface se couber sem poluir o ecrã (um controlo segmentado como o do `RunningShareModal`).
5. **Partilha de outros cartões ainda antigos**: procura com `grep -rn "navigator.share\|toBlob" src/utils src/components` cartões de partilha que não usam a base (por exemplo `src/utils/shareCard.js` do AB Coach e `src/utils/athletePassCard.js`). Para cada um, apenas uniformiza a partilha para `shareImageBlob` e um único botão "Partilhar" na interface. **Não redesenhes o Athlete Pass** (tem desenho próprio aprovado pelo dono).
6. Em todos os ecrãs que mostram estes cartões: um único botão "Partilhar" (abre a folha do sistema; no computador descarrega), sem botões extra de WhatsApp, Descarregar ou Copiar.

## 3. Verificação

```
npm test         # tudo a passar
npx oxlint       # 0 erros
npm run build
```

Vê os cartões a sério antes de dar como feito: arranca `npx vite --port 5199`, abre `http://localhost:5199/` num browser headless (há `puppeteer-core` nas devDependencies e o Chrome está em `/Applications/Google Chrome.app/Contents/MacOS/Google Chrome`), faz `await import('/src/utils/<cartao>.js')` dentro da página, gera o Blob com dados de exemplo realistas e guarda o PNG fora do repositório. Confirma: nada cortado, sem espaços vazios grandes, texto legível, nenhum número repetido.

Lógica pura nova (formatação de valores, escolha do herói) vai para funções exportadas com testes `*.test.js`, acrescentados ao script `test` do `package.json`.

## 4. Entrega

Um commit no fim (`feat(partilha): cartões de evolução, bloco e stickers na linguagem nova`), sem `git push`. Relatório curto: o que mudou por cartão, onde ver cada um na app, e o que ficou por fazer.
