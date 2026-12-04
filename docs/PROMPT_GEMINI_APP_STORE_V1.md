# Polimento de interface para a 1.0 na App Store (para o Gemini no Antigravity)

Estás no repositório `/Users/brunoaraujo/Downloads/AB-Fitness-main`: o AB Fitness, app de treino (força, corrida, futebol, Clube social, Personal Trainer, AB Coach com IA) em Vite + React 19 + Tailwind 4, embrulhada em iOS com Capacitor 8 (`ios/`). A primeira versão vai ser submetida à Apple nos próximos dias. Testes (453), lint e build estão verdes.

Estás a trabalhar **em simultâneo com o Claude Code** no mesmo working tree. Ele fica com a parte nativa, build, privacidade e backend. Tu ficas com a **camada de interface**. Os ficheiros estão divididos para não haver colisões (secção 2).

## 1. Regras do projeto (obrigatórias)

- Lê primeiro `CLAUDE.md`, `STYLESEED.md` e `.agents/rules/apple-studio-ui.md`. Usa as tuas skills `ui-ux-pro-max` e `frontend-design` como referência de critério, sem mudar o design system.
- JavaScript, sem TypeScript, sem Next.js, sem bibliotecas novas (o projeto já usa `motion/react`).
- Design: só tokens de `src/index.css` (`bg-app`, `bg-surface`, `bg-surface-2`, `border-white/[0.08]`, `bg-primary text-app`, `bg-accent/70`). Nunca hex solto. Zero ciano, zero laranja (exceção: rampa verde/âmbar/vermelho do mapa de recuperação). Drop-set violeta, sucesso emerald.
- Textos em português de Portugal, exceto o Trainer Hub, que usa `L('PT-PT','PT-BR')` de `src/utils/hubLocale.js`, e os cartões Pix, que são sempre PT-BR. Sem emojis, sem travessões (em-dash).
- Edita só as linhas necessárias. Não reescrevas ficheiros nem mudes layout que não esteja na lista. Não removas funcionalidades.
- Tudo o que depende da plataforma passa por `isNativeApp()` de `src/platform/native.js`. Não edites esse ficheiro (é do Claude).
- **Não faças `git commit`, `git push`, `git stash`, `git checkout` nem `git reset`.** O Claude consolida e faz o commit no fim. Não instales pacotes.

## 2. Divisão de ficheiros

**Teus:** `src/components/**`, `src/index.css`, `src/App.jsx` (só se for preciso para safe area).

**Do Claude (não edites):** `ios/**`, `src/platform/**`, `src/hooks/useRunGpsWatch.js`, `src/services/**`, `src/utils/**`, `api/**`, `supabase/**`, `scripts/**`, `package.json`, `capacitor.config.json`, `vite.config.js`.

**De outra sessão (não edites):** `docs/APP_STORE_FICHA.md` (metadados da loja).

Se uma correção tua precisar de mudar um ficheiro do Claude, não mudes: escreve no relatório o ficheiro, a linha e a alteração proposta.

## 3. Tarefas, por ordem de prioridade

O revisor da Apple entra com a conta demo (PRO ativo, treinos, corridas e amigos) num iPhone de ecrã grande e percorre: início, treino ativo com descanso, corrida, Clube, AB Coach, Perfil, wearables, paywall, eliminar conta. É esse o percurso a blindar.

### 3.1 Safe areas e teclado no iPhone (Dynamic Island e indicador inicial)
- Percorre todos os ecrãs inteiros, folhas (sheets), modais e barras fixas (`fixed`, `sticky`, `inset-0`, `bottom-0`). Tudo o que encosta ao topo usa `env(safe-area-inset-top)` e tudo o que encosta ao fundo usa `env(safe-area-inset-bottom)` (ver como os componentes já existentes o fazem e segue o mesmo padrão).
- Botões de fechar, voltar e CTAs nunca podem ficar debaixo da Dynamic Island nem do indicador inicial.
- Campos de texto com `font-size` mínimo de 16px (o iOS faz zoom abaixo disso). Inputs dentro de folhas não podem ficar tapados pelo teclado (o Capacitor usa `Keyboard.resize: native`).
- Aceitação: lista no relatório cada componente verificado e o que mudou.

### 3.2 VoiceOver e alvos de toque (Guideline 2.5 / acessibilidade)
- Todo o botão só com ícone (lucide) precisa de `aria-label` em português. Ícones decorativos com `aria-hidden="true"`.
- Alvos de toque com pelo menos 44x44px nos controlos do treino ativo, descanso, corrida e barra de navegação.
- Toggles e seletores com `role`/`aria-pressed`/`aria-checked` corretos. Modais com `role="dialog"` e `aria-modal="true"`.
- Texto secundário em `text-zinc-500` ou mais escuro sobre `bg-app` em tamanhos pequenos: confirma contraste AA (4.5:1) e sobe para o token de texto secundário do STYLESEED se falhar.
- Prioridade: `ActiveWorkout*`, `RestTimer*`, `RunningHub` e `components/running/**`, `components/social/**`, `components/pro/ProUpgradeSheet.jsx`, `components/legal/DeleteAccountSheet.jsx`, `SidebarDrawer.jsx`, `components/wearables/**`.

### 3.3 Conteúdo provisório (Guideline 2.1: a Apple rejeita placeholders)
- Procura textos tipo "em breve", "brevemente", "coming soon", "beta", "teste", "TODO", "lorem", valores fixos de exemplo e botões que não fazem nada. Exemplo já conhecido: `src/components/recovery/RecoverySheet.jsx:40` mostra "Vídeo em breve". Na app iOS, esconde o elemento em vez de anunciar algo que não existe.
- Confirma que nada da instalação PWA ("adicionar ao ecrã principal", partilhar do Safari) aparece com `isNativeApp()` verdadeiro. `InstallPrompt` já está protegido em `App.jsx:850`; verifica os outros.
- Na app iOS não pode existir nenhum botão, link ou texto que leve a comprar fora da Apple (preços do site, "assina no site", código VIP). Se encontrares, reporta e protege com `isNativeApp()`.

### 3.4 Estados vazios, de erro e sem rede no percurso do revisor
- Para cada ecrã do percurso acima, verifica: primeira utilização sem dados, sem rede (modo avião) e erro do servidor. Nunca ecrã em branco, spinner infinito nem texto técnico ("Failed to fetch", códigos `PGRST`/`42501`, `undefined`, `NaN`, `[object Object]`).
- Mensagens de erro curtas, em português, com ação ("Tentar de novo").
- Aceitação: tabela no relatório com ecrã, estado, comportamento antes e depois.

### 3.5 Avisos do lint em componentes
`npx oxlint` mostra 4 avisos, todos teus:
- `src/components/football/FootballWeekCard.jsx:74` e `:80`: `Date` chamado durante o render (calcular uma vez com `useMemo`/estado ou receber `now` por prop).
- `src/components/trainer/AthleteAssessmentsPanel.jsx:134`: ref lida durante o render.
- `src/components/trainer/AthleteAssessmentsPanel.jsx:164`: `setState` síncrono dentro de `useEffect`.
Corrige sem mudar o comportamento.

## 4. Verificação antes de entregares

```bash
npm test          # 453 testes, todos a passar
npx oxlint        # 0 erros, 0 avisos
npm run build     # tem de compilar
```

Não corras `npx cap sync` nem o Xcode (é do Claude).

## 5. Relatório final

Escreve `docs/RELATORIO_GEMINI_APP_STORE_V1.md` com:
1. Lista de ficheiros alterados e uma linha por alteração.
2. As tabelas pedidas em 3.1 e 3.4.
3. O que encontraste em ficheiros do Claude e não mudaste (ficheiro, linha, proposta).
4. Resultado dos três comandos da secção 4.
5. O que não conseguiste verificar sem um iPhone real.
