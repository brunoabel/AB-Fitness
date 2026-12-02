# Calendário @abfitness_app: 7 a 20 de dezembro de 2026

Rota C do `/marketing-man`. Só planeamento: cada peça passa depois pela Rota A (carrossel) ou B (vídeo), com o gate de aprovação normal antes de publicar.

## Ponto de partida (2026-12-02)
- 57 seguidores, 2 posts (carrossel de estreia 19/11, Reel de lançamento 23/11).
- Insights bloqueados até o token ganhar `instagram_manage_insights` (ver secção Medição).
- Lançamento privado: o CTA é sempre a lista de acesso antecipado, nunca "baixe".
- Mercados: Brasil e Portugal, com uma só conta.

## Regras da quinzena
1. **Idioma com dois mercados numa conta só.** Cada peça continua 100% numa variante, sem misturar:
   - Texto no ecrã "neutro": palavras iguais nas duas variantes (supino, carga, série, músculo, descanso, mapa). Evitar marcas de variante no ecrã (você/tu, celular/telemóvel, tela/ecrã, time/equipa).
   - Legendas do feed em PT-BR (mercado maior).
   - Portugal entra pelos DMs a PTs em PT-PT, pelos Stories marcados "PT" e pelos posts em colaboração com PTs portugueses.
2. **Séries repetíveis.** Quando uma peça resultar, a seguinte repete o formato e troca só o exercício ou a funcionalidade.
3. **Feito para ser enviado.** Cada peça tem uma razão para alguém a mandar por DM (parceiro de treino, aluno, PT).
4. **Link rastreado sempre.** Bio e stickers de link usam `tools/marketing/utm-link.mjs`.
5. **Ritmo:** 4 Reels + 2 carrosséis por semana, Stories todos os dias. Responder comentários e DMs no próprio dia.

## Semana 1 (7 a 13 dez)

| Dia | Formato | Pilar | Peça | Gancho (ecrã) | Prova real | Estado |
| --- | --- | --- | --- | --- | --- | --- |
| Seg 7 | Reel | Produto | "Entrar dentro do app" (teste, música escolhida no IG) | "Seu descanso termina em" | Reel v7 já renderizado | Pronto, falta SIM |
| Ter 8 | Carrossel | D | Trainer Hub (7 slides) | "Se o feedback do seu aluno chega por áudio no WhatsApp…" | Capturas reais com perfis fictícios | Pronto, **trocar logo antigo do slide final** antes do SIM |
| Qua 9 | Reel | A | Músculo da semana #1: supino | "Que músculo o supino trabalha?" | Cena do supino da v7 (3D tratado, trajeto, etiqueta) alargada a 10-12 s | A produzir (reaproveita v7) |
| Qui 10 | Carrossel | A/E | 3 erros que travam o seu supino | "Seu supino parou?" | Ficha biomecânica do app (`src/data/biomechanics/chest.js`) + frame 3D | A produzir |
| Sex 11 | Reel | Produto (iOS) | "+15s sem abrir o app" | "+15s" | Cena da Live Activity da v7, 8-10 s | A produzir (corte da v7) |
| Sáb 12 | Reel | C | Desafio a dois (head-to-head) | "Quem levanta mais esta semana?" | Ecrã real do head-to-head (`HeadToHeadSheet.jsx`) | A produzir |
| Dom 13 | Stories | C | Enquete: "Qual músculo a seguir?" (4 opções) | | | Escolhe o Músculo da semana #2 |

## Semana 2 (14 a 20 dez)

| Dia | Formato | Pilar | Peça | Gancho (ecrã) | Prova real | Estado |
| --- | --- | --- | --- | --- | --- | --- |
| Seg 14 | Reel | A | Músculo da semana #2 (vencedor da enquete) | igual ao #1, troca o músculo | 3D do exercício escolhido, conferido por frame | Template do #1 |
| Ter 15 | Carrossel | E | Quando treinar de novo o mesmo músculo | "Treinar peito dois dias seguidos?" | Mapa de recuperação novo (13 regiões), cores marinho/branco | A produzir |
| Qua 16 | Reel | D | "O aluno sumiu há 4 dias" | "4 dias sem treinar" | Alerta real do Trainer Hub ("Sem treinar há +4d") | A produzir; collab com PT se houver |
| Qui 17 | Reel | Produto | Registo com uma mão | "Última carga já aqui" | Cena do registo da v7 | Corte da v7 |
| Sex 18 | Carrossel | B | Mesociclo de 5 semanas com deload | "Semana 5: deload" | Ecrã do mesociclo PRO | A produzir |
| Sáb 19 | Reel | melhor da S1 | Repetição do formato que mais resultou na semana 1 | gancho vencedor | | Decisão no dia 18 |
| Dom 20 | Stories | C | Resumo da quinzena + enquete do próximo músculo | | | |

## Stories (todos os dias)
- 1 Story a reaproveitar o post do dia com sticker de link (`utm_campaign=story`, `utm_content=<peça>`).
- Seg, qua, sex: bastidores ou pergunta ("Qual exercício te trava?").
- Ter e qui: 1 Story em PT-PT para Portugal (mesma peça, texto PT-PT).

## Contacto com PTs (corre em paralelo)
- 10 DMs por dia útil: 6 Brasil, 4 Portugal (ver `outreach-personal-trainers.md`).
- Quem aceitar: acesso de membro fundador ao Trainer Hub (grátis) e convite para um post em colaboração na semana 2.

## Links da bio
- Bio (os dois mercados, sem `utm_term` para a página seguir o idioma do aparelho): `https://www.abfitness.app/?utm_source=instagram&utm_medium=social&utm_campaign=bio`
- Stories PT: `node tools/marketing/utm-link.mjs story <peca> --mercado pt`
- DMs a PTs: `node tools/marketing/utm-link.mjs pt-outreach --mercado br --meio dm` (ou `--mercado pt`)

## Medição
- **Agora:** seguidores (`--insights` já devolve `followers_count`) e leads por origem no AdminDashboard ("origem: instagram / …").
- **Depois de renovar o token com `instagram_manage_insights`:** alcance, envios e gravados por post (`--insights`).
- **Dia 18:** escolher o formato a repetir no dia 19, com o que houver: envios/gravados se os insights estiverem ativos, senão comentários, DMs e leads por `utm_content`.

## Pendentes antes de dia 7
1. Renovar o token com `instagram_manage_insights`.
2. Nome do perfil "AB Fitness | App de Musculação" (30 caracteres), bio neutra para BR e PT e link da bio com `utm_campaign=bio` sem `utm_term`.
3. Trocar o logo antigo no slide final do carrossel Trainer Hub (`tmp/marketing/carrossel-trainerhub-2026-11-23/`).
4. ~~Versão PT-BR da página da lista~~ feita: links com `--mercado br` abrem em PT-BR, `--mercado pt` em PT-PT; sem `utm_term`, vale o idioma do aparelho.
