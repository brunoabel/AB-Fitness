# Publicações AB Fitness — guia de construção

Como construímos carrosséis e posts do `@abfitness_app`. Aprovado pelo utilizador em 2026-12-03 (protótipo "conceitos" do supino). Vale para todas as peças estáticas; o `/marketing-man` lê este ficheiro antes da Rota A. Marca, voz e proibições continuam em `.claude/product-marketing.md`.

## A ideia
**Luxo + tecnologia + imagem real.** O mesmo minimalismo do app (preto, branco, marinho, muito espaço, uma ideia por tela), com fotografia cinematográfica real e a interface verdadeira do produto. Nada de revista desportiva: sem títulos gritados, sem caixas, sem texto a encher o slide.

## A história de cada carrossel (4 slides, no máximo 5)
As pessoas veem os 3 primeiros slides e abandonam o resto (observação do utilizador nos próprios carrosséis, 2026-12-03). Por isso o valor vai todo para a frente: o slide 1 para o scroll e os slides 2 e 3 têm de manter o nível.

| Slide | Formato | Para quê |
|---|---|---|
| 1. Desejo | **Cinema**: fotografia full-bleed + uma frase | Parar o scroll |
| 2. Conhecimento | **Ficha técnica**: o conteúdo inteiro num slide (ex.: 3 números em linhas finas, com uma foto em faixa) | O que se guarda e se envia |
| 3. Prova | **Produto**: a interface real a fazer aquilo de que se falou | Vender o app sem dizer "baixe" |
| 4. Fecho | **Cinema** + "salve" + resumo | Guardar / link na bio |

Um 5.º slide só se o conteúdo não couber no 2.º sem perder legibilidade.

## Grelha e tipografia (1080×1350)
Escala tirada do app: 15 pt num ecrã de 390 pt ≈ 41 px no carrossel. Nunca maior do que isto "para chamar a atenção".

| Elemento | Especificação |
|---|---|
| Margens | 112 px topo · 104 px laterais · 100 px base |
| Rótulo (topo esquerdo) | Inter 500, 26 px, maiúsculas, `letter-spacing: 0.32em`, `zinc-400` |
| Índice | **Não usar**: o Instagram já mostra os pontos de navegação |
| Título | Plus Jakarta Sans 600, 74 px, `line-height 1.06`, `letter-spacing -0.022em`, branco, até ~820 px de largura |
| Texto | Inter 34 px, `line-height 1.45`, `zinc-400`; no máximo 2 linhas por slide |
| Números | Plus Jakarta (`font-display`) 500, 96 a 230 px, `tabular-nums`, `letter-spacing -0.045em` |
| Linhas | 1 px `rgba(255,255,255,0.10)`; a linha de chamada da anatomia a 50% |
| Rodapé | logo 44 px + "abfitness.app" Inter 22 px `zinc-500` |
| Logo | Sempre `marketing/publicacoes/ab-logo-branco.svg` (traço branco, sem fundo). Nunca o `ab-logo.png` com quadrado preto, que aparece por cima das fotos |

Modelo de referência (HTML + recursos): `marketing/publicacoes/modelo-carrossel.html`. Render: `node tools/marketing/render-slides.mjs <slides.html> --strict`.

## Imagens
**Fotografia (Cinema).** Gerada pelo utilizador no Nano Banana a partir do pedido do `/marketing-man` (modelo abaixo) ou fotografada. Usar só fotos recebidas nesta conversa; nunca descrever uma foto sem a abrir.
- Vertical 4:5, idealmente 2160×2700 ou mais (o mínimo útil é 1080×1350).
- Preto profundo, luz de contorno marinho, luz principal branca fria. Zero laranja, âmbar ou tons quentes.
- Espaço negativo onde entra o título (terço superior ou inferior).
- Sem texto, sem logótipos nem marcas visíveis (ténis, relógios, roupa), sem rostos reconhecíveis.

**Anatomia (Ficha técnica).** Sempre o SVG do app (`src/components/recovery/bodyPaths.js`, gerado por `marketing/campaigns/*/hf/tools/body-map.mjs`): músculo-alvo em branco `#f1f2f4`, apoio em marinho claro `#3a5584`, resto `#16213d`, sem halos. Nunca anatomia inventada nem bonecos.

**Interface (Produto).** Sempre nítida: snapshot do projeto HyperFrames a 2x (`npx hyperframes snapshot --zoom 0,0,1080,1920 --zoom-scale 2`) ou captura nova com `tools/marketing/capture-ui.mjs`. Dados fictícios. Mostrar o elemento inteiro e enquadrado (telemóvel em perspetiva ou cartão completo).

**3D do catálogo.** É 512×384: só em tamanho moderado, nunca como peça principal de uma capa.

## Regras que vieram de feedback
- O slide 6 do protótipo (macro do cartão de série cortado, com o botão branco "Concluir série" a dominar e o texto encostado em baixo) foi o único rejeitado. Leitura: na prova de produto, nada de recortes que cortam a interface a meio nem blocos brancos grandes a dominar; o produto aparece inteiro, com ar à volta. (Confirmar com o utilizador se a razão foi outra.)
- Versão "revista" (títulos 84–112 px extra-bold, caixas com barra lateral, 3D a sangrar) rejeitada em 2026-12-03.
- Versão só tipográfica, sem imagem real, aprovada como passo intermédio mas "longe do esperado": a imagem real é obrigatória na capa.

## Texto
- Uma ideia por slide. Título até ~8 palavras.
- Slides em texto neutro (serve Brasil e Portugal): registo formal ("mantenha", "desça"), sem palavras de variante (você/tu, tela/ecrã, celular/telemóvel, largada/partida, quilômetros/quilómetros → "km").
- Legenda em PT-BR, regras do `/marketing-man` (gancho em 125 caracteres, até 5 hashtags, sem marcas de texto de IA).
- Todo número de treino vem de fonte citada no `brief.md` ou da ficha do app. Créditos (CC BY do 3D) nos slides onde aparece e na legenda.

## Pedido de fotografia (modelo para o Nano Banana)
O `/marketing-man` entrega, para cada foto: **onde entra** (slide e papel), **o que se vê**, **enquadramento e espaço para o título**, e o **prompt em inglês** pronto a colar, sempre com esta base:

```
vertical 4:5 photograph, cinematic, pure black background, deep midnight navy rim light, cool white key light, high contrast, low-key, realistic skin and fabric texture, shallow depth of field, no orange, no amber, no warm tones, no text, no logos, no brand marks, face not visible
```

## Checklist antes do gate
1. `render-slides.mjs --strict` com ✅ em todos os slides.
2. Abrir (Read) cada PNG: legibilidade ao tamanho do telemóvel, nada cortado, zero laranja/ciano, nenhum bloco branco dominante.
3. Legenda revista e `--dry-run` do publicador.
4. Pasta própria em `tmp/marketing/<tipo>-<tema>-<data>/` para sobreviver à próxima execução.
