/**
 * Textos da ficha técnica dos lotes de exercícios com animação (src/data/openExercisesBatch.js), escritos pelo AB Fitness.
 * Ficam num ficheiro à parte porque só a ficha técnica (exerciseBiomechanics) os usa.
 * Campos: alvo, equip (texto do equipamento), pos (posição inicial), con (fase concêntrica), exc (fase excêntrica),
 * passos, erro (erro comum), ben (benefício) e resp (respiração, opcional; por omissão vem do tipo).
 */
import { OPEN_EXERCISES_BATCH, FIRST_ID } from './openExercisesBatch.js';

const RESPIRACAO = {
  forca: 'Expira na fase de esforço e inspira no regresso controlado, sem prender o ar.',
  isometria: 'Respira de forma curta e contínua mantendo o abdómen firme; não prende o ar.',
  carga: 'Respira de forma curta e contínua com o tronco firme durante todo o percurso.',
  pliometria: 'Expira no impulso e inspira na aterragem, com ritmo constante.',
  cardio: 'Mantém uma respiração ritmada pelo nariz e pela boca; não prende o ar.',
  alongamento: 'Respira fundo e devagar; a cada expiração deixa o músculo ceder um pouco mais.',
  mobilidade: 'Respira de forma lenta e acompanhe o movimento com a respiração.'
};

export const OPEN_EXERCISES_TEXT = {
  // ── Casa sem material ──
  'agachamento-peso-corporal': {
    alvo: 'Quadríceps',
    equip: 'Peso corporal',
    pos: 'Em pé, pés à largura dos ombros com as pontas ligeiramente para fora, braços estendidos à frente.',
    con: 'Empurra o chão com o pé inteiro e sobe até estender joelhos e quadril.',
    exc: 'Desce levando o quadril para trás e para baixo até as coxas ficarem pelo menos paralelas ao chão.',
    passos: ['Pés à largura dos ombros e peso distribuído pelo pé inteiro.', 'Leva o quadril para trás e dobra os joelhos ao mesmo tempo.', 'Desce até as coxas ficarem paralelas ao chão, com o peito aberto.', 'Empurra o chão e sobe até ficar de pé.'],
    erro: 'Deixar os joelhos caírem para dentro ou levantar os calcanhares na descida.',
    ben: 'Base de qualquer treino em casa: ensina o padrão do agachamento e fortalece pernas e glúteos sem material.'
  },
  'afundo-frente-peso-corporal': {
    alvo: 'Quadríceps',
    equip: 'Peso corporal',
    pos: 'Em pé, pés à largura do quadril e mãos na cintura.',
    con: 'Empurra o chão com o pé da frente e regresse à posição inicial.',
    exc: 'Dê um passo largo à frente e desce até os dois joelhos ficarem perto de 90 graus.',
    passos: ['Fica em pé com o tronco direito.', 'Dê um passo largo à frente.', 'Desce até o joelho de trás quase tocar no chão.', 'Empurra com o pé da frente e volta; alterna as pernas.'],
    erro: 'Dar um passo curto, que empurra o joelho da frente muito além da ponta do pé.',
    ben: 'Força unilateral de pernas e glúteos e equilíbrio, sem precisar de material.'
  },
  'afundo-reverso-peso-corporal': {
    alvo: 'Quadríceps',
    equip: 'Peso corporal',
    pos: 'Em pé, pés à largura do quadril e mãos juntas à frente do peito.',
    con: 'Empurra o chão com o pé da frente e traz a perna de trás de volta.',
    exc: 'Dê um passo largo para trás e desce até o joelho de trás quase tocar no chão.',
    passos: ['Fica em pé com o peso no pé da frente.', 'Dê um passo largo para trás.', 'Desce na vertical até os joelhos ficarem perto de 90 graus.', 'Empurra com o pé da frente e regresse; alterna as pernas.'],
    erro: 'Inclinar o tronco para a frente e apoiar o peso na perna de trás.',
    ben: 'Versão do afundo mais amiga dos joelhos, boa para iniciantes e para quem tem desconforto na rótula.'
  },
  'passada-peso-corporal': {
    alvo: 'Quadríceps',
    equip: 'Peso corporal',
    pos: 'Em pé, com espaço livre à frente e mãos na cintura.',
    con: 'Empurra com a perna da frente e leva a perna de trás para o passo seguinte.',
    exc: 'Dê um passo à frente e desce até o joelho de trás quase tocar no chão.',
    passos: ['Dê um passo largo à frente.', 'Desce até os dois joelhos ficarem perto de 90 graus.', 'Empurra com a perna da frente e avança com a outra.', 'Continue a caminhar alternando as pernas.'],
    erro: 'Encurtar os passos e perder o equilíbrio para os lados.',
    ben: 'Trabalha pernas, glúteos e coordenação num movimento contínuo, ideal para treino em casa ou no parque.'
  },
  'split-squat-peso-corporal': {
    alvo: 'Quadríceps',
    equip: 'Peso corporal',
    pos: 'Em posição de passada, um pé à frente e outro atrás, com o calcanhar de trás levantado.',
    con: 'Empurra o chão com o pé da frente e sobe sem mexer os pés.',
    exc: 'Desce na vertical até o joelho de trás quase tocar no chão.',
    passos: ['Afasta os pés em posição de passada.', 'Mantém o tronco direito e o peso no pé da frente.', 'Desce na vertical até os joelhos ficarem perto de 90 graus.', 'Sobe sem mexer os pés; troca de perna no fim da série.'],
    erro: 'Deixar o joelho da frente fugir para dentro na subida.',
    ben: 'Progressão segura antes do agachamento búlgaro, com foco em quadríceps e equilíbrio.'
  },
  'afundo-lateral-peso-corporal': {
    alvo: 'Quadríceps',
    equip: 'Peso corporal',
    pos: 'Em pé, pés juntos e mãos unidas à frente do peito.',
    con: 'Empurra o chão com o pé da perna dobrada e regresse ao centro.',
    exc: 'Dê um passo largo para o lado e dobra esse joelho, mantendo a outra perna esticada.',
    passos: ['Dê um passo largo para o lado.', 'Leva o quadril para trás e dobra o joelho desse lado.', 'Mantém a outra perna esticada e o pé no chão.', 'Empurra e volta ao centro; alterna os lados.'],
    erro: 'Dobrar os dois joelhos e transformar o movimento num agachamento torto.',
    ben: 'Trabalha as pernas no plano lateral e alonga os adutores de forma ativa.'
  },
  'afundo-cruzado-curtsy': {
    alvo: 'Glúteo Médio',
    equip: 'Peso corporal',
    pos: 'Em pé, pés à largura do quadril e mãos unidas à frente do peito.',
    con: 'Empurra com o pé da frente e traz a perna de trás de volta ao lugar.',
    exc: 'Leva uma perna para trás e na diagonal, cruzando por trás da outra, e desce.',
    passos: ['Fica em pé com o peso numa perna.', 'Cruza a outra perna para trás, na diagonal.', 'Desce até o joelho de trás se aproximar do chão.', 'Sobe e regresse; alterna os lados.'],
    erro: 'Rodar o quadril para o lado da perna que cruza.',
    ben: 'Dá ênfase ao glúteo médio, importante para a estabilidade do joelho e do quadril.'
  },
  'agachamento-com-salto': {
    alvo: 'Quadríceps',
    equip: 'Peso corporal',
    pos: 'Em pé, pés à largura dos ombros e braços ao lado do corpo.',
    con: 'Estende pernas e quadril de forma explosiva e salta o mais alto possível.',
    exc: 'Aterre com os joelhos fletidos e desce de imediato para o próximo agachamento.',
    passos: ['Desce para um agachamento até meio.', 'Salta de forma explosiva levando os braços para cima.', 'Aterre suave na ponta dos pés e passe ao pé inteiro.', 'Absorve o impacto e repete.'],
    erro: 'Aterrar com as pernas esticadas e os joelhos a cair para dentro.',
    ben: 'Desenvolve potência de pernas sem material e eleva a frequência cardíaca.'
  },
  'flexao-joelhos-apoiados': {
    alvo: 'Peitoral Maior',
    equip: 'Peso corporal',
    pos: 'De joelhos, mãos no chão um pouco mais abertas que os ombros e corpo alinhado dos joelhos à cabeça.',
    con: 'Empurra o chão até estender os braços.',
    exc: 'Desce o peito em direção ao chão com os cotovelos a cerca de 45 graus do tronco.',
    passos: ['Apoia joelhos e mãos no chão.', 'Alinha joelhos, quadril e ombros numa linha.', 'Desce o peito até perto do chão.', 'Empurra até estender os braços.'],
    erro: 'Deixar o quadril para trás, o que transforma a flexão num movimento só de ombros.',
    ben: 'Regressão da flexão para quem ainda não faz a versão completa; permite volume com boa técnica.'
  },
  'flexao-na-parede': {
    alvo: 'Peitoral Maior',
    equip: 'Parede',
    pos: 'De frente para a parede, a um passo de distância, mãos apoiadas à altura do peito.',
    con: 'Empurra a parede até estender os braços.',
    exc: 'Dobra os cotovelos e aproxima o peito da parede.',
    passos: ['Apoia as mãos na parede à altura do peito.', 'Afasta os pés para o corpo ficar inclinado.', 'Aproxima o peito da parede dobrando os cotovelos.', 'Empurra até estender os braços.'],
    erro: 'Ficar perto demais da parede e quase não mover os cotovelos.',
    ben: 'Primeiro degrau da flexão, útil para iniciantes, reabilitação e pessoas mais velhas.'
  },
  'flexao-pike-ombros': {
    alvo: 'Deltoide Anterior',
    equip: 'Peso corporal',
    pos: 'Em V invertido, mãos e pés no chão, quadril alto e cabeça entre os braços.',
    con: 'Empurra o chão até estender os braços, mantendo o quadril alto.',
    exc: 'Dobra os cotovelos e leva a cabeça em direção ao chão, à frente das mãos.',
    passos: ['Faz um V invertido com o quadril alto.', 'Aproxima os pés das mãos o quanto conseguir.', 'Desce a cabeça em direção ao chão.', 'Empurra até estender os braços.'],
    erro: 'Baixar o quadril e transformar o movimento numa flexão normal.',
    ben: 'O exercício de ombros mais eficaz sem material e o caminho para a flexão em pino.'
  },
  'flexao-arqueiro': {
    alvo: 'Peitoral Maior',
    equip: 'Peso corporal',
    pos: 'Em prancha alta com as mãos bem afastadas, mais do dobro da largura dos ombros.',
    con: 'Empurra com o braço dobrado até voltar ao centro.',
    exc: 'Desce o corpo para um lado, dobrando esse braço e mantendo o outro esticado.',
    passos: ['Afasta muito as mãos em prancha alta.', 'Desce o peito na direção de uma das mãos.', 'Mantém o outro braço esticado como apoio.', 'Empurra de volta e alterna os lados.'],
    erro: 'Rodar o tronco e deixar o quadril cair.',
    ben: 'Progressão avançada de peito sem material, a meio caminho da flexão com um braço.'
  },
  'flexao-spiderman': {
    alvo: 'Peitoral Maior',
    equip: 'Peso corporal',
    pos: 'Em prancha alta, mãos um pouco mais abertas que os ombros.',
    con: 'Empurra o chão e devolva a perna à posição inicial.',
    exc: 'Ao descer, leva um joelho por fora em direção ao cotovelo do mesmo lado.',
    passos: ['Fica em prancha alta.', 'Desce o peito e leva um joelho ao cotovelo do mesmo lado.', 'Empurra e regresse à prancha.', 'Alterna a perna em cada repetição.'],
    erro: 'Levantar o quadril para conseguir trazer o joelho.',
    ben: 'Junta trabalho de peito com core e mobilidade de quadril numa só repetição.'
  },
  'mergulho-triceps-chao': {
    alvo: 'Tríceps Braquial',
    equip: 'Peso corporal',
    pos: 'Sentado no chão, joelhos fletidos, mãos atrás do quadril com os dedos para a frente.',
    con: 'Empurra o chão até estender os cotovelos e levantar o quadril.',
    exc: 'Dobra os cotovelos e desce o quadril até quase tocar no chão.',
    passos: ['Senta-te com as mãos atrás do quadril.', 'Levanta o quadril apoiando nas mãos e nos pés.', 'Dobra os cotovelos e desce.', 'Empurra até estender os braços.'],
    erro: 'Abrir os cotovelos para os lados, o que sobrecarrega os ombros.',
    ben: 'Trabalho de tríceps sem banco nem cadeira, em qualquer lugar.'
  },
  'super-homem-lombar': {
    alvo: 'Eretores da Espinha',
    equip: 'Colchonete',
    pos: 'Deitado de barriga para baixo, braços estendidos à frente e pernas esticadas.',
    con: 'Levanta ao mesmo tempo braços, peito e pernas do chão.',
    exc: 'Desce devagar até apoiar de novo braços e pernas.',
    passos: ['Deita-te de barriga para baixo com os braços à frente.', 'Contrai glúteos e costas.', 'Levanta braços, peito e pernas ao mesmo tempo.', 'Segura um segundo e desce devagar.'],
    erro: 'Atirar a cabeça para trás e forçar a lombar com impulso.',
    ben: 'Fortalece a lombar e a cadeia posterior sem material, útil para a postura.'
  },
  'elevacoes-ytw-deitado': {
    alvo: 'Deltoide Posterior',
    equip: 'Colchonete',
    pos: 'Deitado de barriga para baixo, testa apoiada e braços ao lado da cabeça.',
    con: 'Levanta os braços do chão formando um Y, depois um T e depois um W.',
    exc: 'Desce os braços devagar entre cada letra.',
    passos: ['Deita-te de barriga para baixo.', 'Levanta os braços em Y, com os polegares para cima.', 'Desce e levanta em T, braços abertos.', 'Desce e levanta em W, cotovelos dobrados junto ao tronco.'],
    erro: 'Levantar o tronco para ganhar altura em vez de mover os braços.',
    ben: 'Reforça a parte de cima das costas e os rotadores do ombro, contra a postura curvada.'
  },
  'ponte-gluteos-solo': {
    alvo: 'Glúteo Máximo',
    equip: 'Colchonete',
    pos: 'Deitado de costas, joelhos fletidos, pés no chão à largura do quadril e braços ao lado do corpo.',
    con: 'Empurra pelos calcanhares e levanta o quadril até alinhar joelhos, quadril e ombros.',
    exc: 'Desce o quadril devagar até quase tocar no chão.',
    passos: ['Deita-te de costas com os joelhos fletidos.', 'Apoia os pés perto do quadril.', 'Empurra pelos calcanhares e sobe o quadril.', 'Aperta os glúteos no topo e desce devagar.'],
    erro: 'Subir demais arqueando a lombar em vez de estender o quadril.',
    ben: 'Ativa o glúteo sem carga e é a porta de entrada para o hip thrust.'
  },
  'ponte-gluteos-marcha': {
    alvo: 'Glúteo Máximo',
    equip: 'Colchonete',
    pos: 'Em ponte de glúteos, quadril levantado e joelhos fletidos.',
    con: 'Levanta um pé do chão trazendo o joelho em direção ao peito.',
    exc: 'Pousa o pé e repete com a outra perna, sem deixar o quadril cair.',
    passos: ['Sobe para a ponte de glúteos.', 'Levanta um pé trazendo o joelho ao peito.', 'Pousa o pé e troca de perna.', 'Mantém o quadril alto e nivelado.'],
    erro: 'Deixar o quadril descair para o lado da perna que sobe.',
    ben: 'Junta força de glúteo e estabilidade da bacia, muito útil para corredores.'
  },
  'hidrante-quatro-apoios': {
    alvo: 'Glúteo Médio',
    equip: 'Colchonete',
    pos: 'Em 4 apoios, mãos sob os ombros e joelhos sob o quadril.',
    con: 'Levanta um joelho para o lado, mantendo-o dobrado, até à altura do quadril.',
    exc: 'Desce o joelho devagar sem o pousar.',
    passos: ['Fica em 4 apoios com as costas direitas.', 'Levanta um joelho para o lado, dobrado a 90 graus.', 'Sobe até à altura do quadril.', 'Desce devagar e repete; troca de lado.'],
    erro: 'Inclinar o tronco para o lado oposto para subir mais a perna.',
    ben: 'Isola o glúteo médio sem material, bom para a estabilidade do joelho.'
  },
  'abducao-quadril-deitado-lado': {
    alvo: 'Glúteo Médio',
    equip: 'Colchonete',
    pos: 'Deitado de lado, pernas esticadas e alinhadas com o tronco, cabeça apoiada no braço.',
    con: 'Levanta a perna de cima esticada até cerca de 45 graus.',
    exc: 'Desce a perna devagar sem a pousar na outra.',
    passos: ['Deita-te de lado com as pernas esticadas.', 'Roda ligeiramente o pé de cima para baixo.', 'Levanta a perna de cima até cerca de 45 graus.', 'Desce devagar; troca de lado no fim da série.'],
    erro: 'Levar a perna para a frente, o que passa o trabalho para os flexores do quadril.',
    ben: 'Clássico de reabilitação e prevenção de lesões de joelho e anca.'
  },
  'flexora-deslizante-chao': {
    alvo: 'Isquiotibiais',
    equip: 'Toalha ou discos deslizantes',
    pos: 'Deitado de costas, calcanhares sobre uma toalha ou discos deslizantes e quadril levantado.',
    con: 'Puxa os calcanhares em direção ao glúteo, mantendo o quadril alto.',
    exc: 'Desliza os pés para a frente devagar até esticar as pernas.',
    passos: ['Apoia os calcanhares numa toalha num chão liso.', 'Levanta o quadril como numa ponte.', 'Puxa os calcanhares até ao glúteo.', 'Estica as pernas devagar sem deixar o quadril cair.'],
    erro: 'Deixar o quadril cair na fase de esticar as pernas.',
    ben: 'A melhor forma de treinar os posteriores em casa sem máquina nem bola.'
  },
  'stiff-unilateral-peso-corporal': {
    alvo: 'Isquiotibiais',
    equip: 'Peso corporal',
    pos: 'Em pé sobre uma perna, joelho de apoio ligeiramente fletido.',
    con: 'Contrai glúteo e posteriores e regresse à posição vertical.',
    exc: 'Inclina o tronco à frente enquanto a perna livre sobe para trás, até o corpo ficar quase paralelo ao chão.',
    passos: ['Fica em pé numa perna.', 'Inclina o tronco levando a outra perna para trás.', 'Desce até sentir os posteriores esticarem.', 'Sobe apertando o glúteo; troca de perna.'],
    erro: 'Rodar o quadril para fora e curvar as costas.',
    ben: 'Treina equilíbrio e cadeia posterior ao mesmo tempo, sem carga.'
  },
  'nordico-reverso': {
    alvo: 'Reto Femoral',
    equip: 'Colchonete',
    pos: 'De joelhos, tronco direito e braços cruzados no peito.',
    con: 'Contrai os quadríceps e regresse à posição vertical.',
    exc: 'Inclina o tronco para trás como uma peça única, até onde controlar.',
    passos: ['Ajoelha-te com o tronco direito.', 'Inclina o corpo para trás sem dobrar o quadril.', 'Desce até onde conseguir controlar.', 'Volta à vertical com os quadríceps.'],
    erro: 'Dobrar o quadril e sentar nos calcanhares, o que tira o trabalho dos quadríceps.',
    ben: 'Fortalece o quadríceps em alongamento, útil para prevenir lesões de joelho em desportos de corrida.'
  },
  'abdominal-sit-up': {
    alvo: 'Reto Abdominal',
    equip: 'Colchonete',
    pos: 'Deitado de costas, joelhos fletidos, pés no chão e braços cruzados no peito.',
    con: 'Enrola o tronco e sobe até ficar sentado.',
    exc: 'Desce devagar, vértebra a vértebra, até as costas tocarem no chão.',
    passos: ['Deita-te com os joelhos fletidos.', 'Cruza os braços no peito.', 'Enrola o tronco até ficar sentado.', 'Desce devagar até ao chão.'],
    erro: 'Puxar o pescoço com as mãos ou atirar o tronco com impulso.',
    ben: 'Abdominal clássico de amplitude completa, também usado em testes de aptidão física.'
  },
  'abdominal-obliquo-solo': {
    alvo: 'Oblíquos',
    equip: 'Colchonete',
    pos: 'Deitado de costas, joelhos fletidos e mãos atrás da cabeça.',
    con: 'Levanta o tronco rodando o ombro em direção ao joelho oposto.',
    exc: 'Volta devagar à posição inicial.',
    passos: ['Deita-te com os joelhos fletidos.', 'Coloca as mãos atrás da cabeça sem puxar.', 'Sobe rodando um ombro ao joelho oposto.', 'Desce devagar e alterna os lados.'],
    erro: 'Mexer só o cotovelo em vez de rodar o tronco.',
    ben: 'Trabalha os oblíquos sem material, complementando o abdominal clássico.'
  },
  'pernada-alternada-flutter-kick': {
    alvo: 'Reto Abdominal',
    equip: 'Colchonete',
    pos: 'Deitado de costas, pernas esticadas e levantadas uns centímetros do chão, mãos ao lado do corpo.',
    con: 'Alterna as pernas para cima e para baixo em movimentos curtos e rápidos.',
    exc: 'Mantém as pernas no ar sem tocar no chão durante toda a série.',
    passos: ['Deita-te com as pernas esticadas.', 'Cola a lombar ao chão.', 'Levanta as pernas um pouco do chão.', 'Alterna as pernas em movimentos curtos.'],
    erro: 'Deixar a lombar arquear, o que passa a tensão para as costas.',
    ben: 'Resistência do abdómen inferior e do core, usada em treino militar e de natação.'
  },
  'prancha-sobe-desce': {
    alvo: 'Reto Abdominal',
    equip: 'Peso corporal',
    pos: 'Em prancha sobre os antebraços, corpo alinhado.',
    con: 'Passe para prancha alta apoiando uma mão e depois a outra.',
    exc: 'Volta aos antebraços, um braço de cada vez.',
    passos: ['Começa em prancha nos antebraços.', 'Apoia uma mão e depois a outra até à prancha alta.', 'Desce um antebraço e depois o outro.', 'Alterna o braço que começa.'],
    erro: 'Balançar o quadril de um lado para o outro em cada troca.',
    ben: 'Junta estabilidade de core com força de tríceps e ombros.'
  },
  'caminhada-do-urso': {
    alvo: 'Core',
    equip: 'Peso corporal',
    pos: 'Em 4 apoios com os joelhos levantados uns centímetros do chão.',
    con: 'Avança a mão e o pé opostos ao mesmo tempo.',
    exc: 'Mantém os joelhos baixos e as costas direitas a cada passo.',
    passos: ['Fica em 4 apoios e levanta os joelhos.', 'Avança a mão direita e o pé esquerdo.', 'Avança a mão esquerda e o pé direito.', 'Continue com passos curtos.'],
    erro: 'Levantar muito o quadril e andar em V.',
    ben: 'Condicionamento e força do core, com coordenação de braços e pernas.'
  },
  'prancha-invertida': {
    alvo: 'Glúteo Máximo',
    equip: 'Peso corporal',
    pos: 'Sentado com as pernas esticadas e as mãos no chão atrás do quadril.',
    con: 'Levanta o quadril até o corpo formar uma linha reta dos calcanhares aos ombros.',
    exc: 'Mantém a posição e desce devagar no fim.',
    passos: ['Senta-te com as pernas esticadas.', 'Apoia as mãos atrás do quadril.', 'Levanta o quadril até o corpo ficar reto.', 'Mantém a posição a respirar.'],
    erro: 'Deixar o quadril descair a meio da série.',
    ben: 'Trabalha toda a cadeia posterior e abre o peito e os ombros.'
  },
  'elevacao-tibial-parede': {
    alvo: 'Tibial Anterior',
    equip: 'Parede',
    pos: 'Costas apoiadas na parede, pés à frente a cerca de um passo de distância.',
    con: 'Levanta as pontas dos pés o mais alto possível, mantendo os calcanhares no chão.',
    exc: 'Desce as pontas dos pés devagar até quase tocarem no chão.',
    passos: ['Encosta as costas na parede.', 'Afasta os pés para a frente.', 'Levanta as pontas dos pés.', 'Desce devagar e repete.'],
    erro: 'Fazer o movimento rápido e curto, sem amplitude.',
    ben: 'Fortalece a canela, previne canelites em corredores e protege joelho e tornozelo.'
  },

  // ── Cardio e pliometria ──
  'polichinelo': {
    alvo: 'Cardiorrespiratório',
    equip: 'Peso corporal',
    pos: 'Em pé, pés juntos e braços ao lado do corpo.',
    con: 'Salta abrindo as pernas e levando os braços acima da cabeça.',
    exc: 'Salta de volta juntando as pernas e baixando os braços.',
    passos: ['Fica em pé com os pés juntos.', 'Salta abrindo pernas e braços.', 'Salta de volta à posição inicial.', 'Mantém um ritmo constante.'],
    erro: 'Aterrar com os calcanhares e as pernas rígidas.',
    ben: 'Aquecimento clássico e base de treinos intervalados em casa.'
  },
  'joelhos-altos-skipping': {
    alvo: 'Flexores do Quadril',
    equip: 'Peso corporal',
    pos: 'Em pé, tronco direito e braços fletidos a 90 graus.',
    con: 'Corra no lugar levando cada joelho à altura do quadril.',
    exc: 'Aterre na ponta do pé e troca logo de perna.',
    passos: ['Fica em pé com o tronco direito.', 'Sobe um joelho à altura do quadril.', 'Troca de perna de forma rápida.', 'Acompanhe com os braços como a correr.'],
    erro: 'Inclinar o tronco para trás para levantar os joelhos.',
    ben: 'Eleva a frequência cardíaca e treina a mecânica da corrida.'
  },
  'calcanhar-ao-gluteo': {
    alvo: 'Isquiotibiais',
    equip: 'Peso corporal',
    pos: 'Em pé, tronco direito e braços fletidos.',
    con: 'Corra no lugar levando cada calcanhar em direção ao glúteo.',
    exc: 'Pousa o pé por baixo do quadril e troca de perna.',
    passos: ['Fica em pé com o tronco direito.', 'Leva um calcanhar ao glúteo.', 'Troca de perna de forma rápida.', 'Acompanhe com os braços.'],
    erro: 'Levar os joelhos para a frente, o que tira o foco dos posteriores.',
    ben: 'Aquecimento dinâmico para corrida e treino de pernas.'
  },
  'squat-thrust': {
    alvo: 'Corpo Inteiro',
    equip: 'Peso corporal',
    pos: 'Em pé, pés à largura dos ombros.',
    con: 'Salta os pés de volta para junto das mãos e levanta-te.',
    exc: 'Agacha, apoia as mãos no chão e salta os pés para trás até à prancha.',
    passos: ['Agacha e apoia as mãos no chão.', 'Salta os pés para trás até à prancha.', 'Salta os pés de volta para as mãos.', 'Levanta-te e repete.'],
    erro: 'Deixar o quadril cair quando os pés vão para trás.',
    ben: 'Regressão do burpee sem flexão nem salto, boa para iniciantes em treinos intervalados.'
  },
  'salto-do-patinador': {
    alvo: 'Glúteo Médio',
    equip: 'Peso corporal',
    pos: 'Em pé sobre uma perna, joelho ligeiramente fletido.',
    con: 'Salta para o lado e aterre na outra perna.',
    exc: 'Absorve a aterragem com o joelho fletido e a perna livre cruzada atrás.',
    passos: ['Fica numa perna com o joelho fletido.', 'Salta para o lado.', 'Aterre na outra perna, controlando o joelho.', 'Repete de um lado para o outro.'],
    erro: 'Aterrar com o joelho a cair para dentro.',
    ben: 'Potência lateral e estabilidade do joelho, úteis em desportos com mudanças de direção.'
  },
  'salto-grupado': {
    alvo: 'Quadríceps',
    equip: 'Peso corporal',
    pos: 'Em pé, pés à largura do quadril.',
    con: 'Salta e traz os joelhos em direção ao peito.',
    exc: 'Estende as pernas antes de aterrar e absorve com os joelhos fletidos.',
    passos: ['Faz um pequeno agachamento.', 'Salta de forma explosiva.', 'Traz os joelhos ao peito no ar.', 'Aterre suave e repete.'],
    erro: 'Aterrar com as pernas rígidas.',
    ben: 'Pliometria intensa para potência e condicionamento.'
  },
  'salto-comprimento-parado': {
    alvo: 'Glúteo Máximo',
    equip: 'Peso corporal',
    pos: 'Em pé, pés à largura do quadril e braços levantados.',
    con: 'Balança os braços e salta o mais longe possível para a frente.',
    exc: 'Aterre com os dois pés e os joelhos fletidos, estável.',
    passos: ['Balança os braços para trás e agacha.', 'Salta para a frente estendendo quadril e joelhos.', 'Aterre com os dois pés ao mesmo tempo.', 'Estabiliza antes do próximo salto.'],
    erro: 'Aterrar desequilibrado e cair para a frente.',
    ben: 'Mede e desenvolve a potência horizontal, importante para sprint e desportos de equipa.'
  },
  'deslocamento-lateral': {
    alvo: 'Glúteo Médio',
    equip: 'Peso corporal',
    pos: 'Em meio agachamento, pés afastados e peso na ponta dos pés.',
    con: 'Desloque-se para o lado com passos rápidos, sem cruzar os pés.',
    exc: 'Mantém a posição baixa ao mudar de direção.',
    passos: ['Fica em meio agachamento.', 'Dê passos rápidos para o lado.', 'Não cruza os pés.', 'Mude de direção e repete.'],
    erro: 'Endireitar o corpo e perder a posição atlética.',
    ben: 'Agilidade e deslocamento lateral para futebol, ténis e outros desportos.'
  },
  'afundo-com-salto': {
    alvo: 'Quadríceps',
    equip: 'Peso corporal',
    pos: 'Em posição de afundo, uma perna à frente e outra atrás.',
    con: 'Salta e troca as pernas no ar.',
    exc: 'Aterre em afundo com a outra perna à frente e desce controlado.',
    passos: ['Começa em afundo.', 'Salta de forma explosiva.', 'Troca as pernas no ar.', 'Aterre em afundo e repete.'],
    erro: 'Bater com o joelho de trás no chão na aterragem.',
    ben: 'Potência unilateral de pernas e muito trabalho cardiovascular.'
  },
  'boxe-de-sombra': {
    alvo: 'Cardiorrespiratório',
    equip: 'Peso corporal',
    pos: 'Em guarda, pés afastados, um à frente, mãos junto ao queixo.',
    con: 'Lance socos rápidos alternados rodando o tronco.',
    exc: 'Recolhe cada soco de volta à guarda.',
    passos: ['Fica em guarda com as mãos junto ao rosto.', 'Lance um soco direto rodando o tronco.', 'Recolhe à guarda.', 'Alterna socos e mexa os pés.'],
    erro: 'Estender o cotovelo por completo com força, sem controlo.',
    ben: 'Cardio de baixo impacto para os joelhos, com trabalho de ombros e core.'
  },
  'skip-a-corrida': {
    alvo: 'Flexores do Quadril',
    equip: 'Peso corporal',
    pos: 'Em pé, tronco alto e braços fletidos.',
    con: 'Sobe um joelho à altura do quadril enquanto a outra perna faz um pequeno salto.',
    exc: 'Desce o pé com força por baixo do quadril e troca de perna.',
    passos: ['Fica em pé com o tronco alto.', 'Sobe um joelho com o pé em dorsiflexão.', 'Pousa o pé por baixo do quadril.', 'Alterna em ritmo, avançando devagar.'],
    erro: 'Pousar o pé à frente do corpo, a travar o movimento.',
    ben: 'Drill técnico de corrida que melhora a passada e a reatividade do pé.'
  },
  'saltos-pogo': {
    alvo: 'Gastrocnêmio',
    equip: 'Peso corporal',
    pos: 'Em pé, pés juntos e joelhos quase esticados.',
    con: 'Salta usando sobretudo os tornozelos, com contactos curtos no chão.',
    exc: 'Aterre na ponta dos pés e ressalte de imediato.',
    passos: ['Fica em pé com os pés juntos.', 'Salta pequeno usando os tornozelos.', 'Aterre na ponta dos pés.', 'Ressalte logo, como uma mola.'],
    erro: 'Dobrar muito os joelhos e transformar em agachamento com salto.',
    ben: 'Aumenta a rigidez elástica do tornozelo, o que melhora a economia de corrida.'
  },
  'salto-em-profundidade': {
    alvo: 'Quadríceps',
    equip: 'Caixa ou degrau',
    pos: 'Em pé em cima de uma caixa baixa.',
    con: 'Assim que tocar no chão, salta o mais alto possível.',
    exc: 'Deixa-te cair da caixa e aterre com os dois pés.',
    passos: ['Sobe para uma caixa baixa.', 'Dê um passo para fora e deixa-te cair.', 'Aterre com os dois pés.', 'Salta de imediato o mais alto possível.'],
    erro: 'Usar uma caixa alta demais e ficar muito tempo no chão.',
    ben: 'Pliometria avançada para atletas: treina a reatividade e a força explosiva.'
  },
  'passe-peito-bola-medicinal': {
    alvo: 'Peitoral Maior',
    equip: 'Bola medicinal',
    pos: 'Em pé de frente para uma parede, bola junto ao peito.',
    con: 'Empurra a bola com força contra a parede, estendendo os braços.',
    exc: 'Apanhe a bola com os braços a ceder e traga-a ao peito.',
    passos: ['Segura a bola junto ao peito.', 'Dê um passo à frente.', 'Lance a bola contra a parede com força.', 'Apanhe e repete de imediato.'],
    erro: 'Lançar só com os braços, sem passo nem tronco.',
    ben: 'Potência de membros superiores para desportos de contacto e de lançamento.'
  },
  'lancamento-rotacional-bola-medicinal': {
    alvo: 'Oblíquos',
    equip: 'Bola medicinal',
    pos: 'De lado para a parede, bola segura à altura da anca do lado de fora.',
    con: 'Roda o quadril e o tronco e lance a bola contra a parede.',
    exc: 'Apanhe a bola e leve-a de novo ao lado de fora.',
    passos: ['Fica de lado para a parede.', 'Leva a bola para o lado de fora da anca.', 'Roda quadril e tronco e lance.', 'Apanhe e repete; troca de lado.'],
    erro: 'Rodar só os braços, sem usar as pernas e o quadril.',
    ben: 'Potência rotacional para futebol, ténis, golfe e desportos de combate.'
  },

  // ── Mobilidade e alongamento ──
  'alongamento-do-sofa': {
    alvo: 'Flexores do Quadril',
    equip: 'Parede ou sofá',
    pos: 'Ajoelhado de costas para a parede, peito do pé de trás apoiado na parede e o outro pé à frente.',
    con: 'Contrai o glúteo da perna de trás e leva o quadril para a frente.',
    exc: 'Mantém a posição respirando fundo.',
    passos: ['Ajoelha-te de costas para a parede.', 'Apoia o peito do pé de trás na parede.', 'Coloca o outro pé à frente.', 'Aperta o glúteo e leva o quadril à frente.'],
    erro: 'Arquear a lombar para compensar a falta de mobilidade.',
    ben: 'Alonga flexores do quadril e quadríceps, encurtados por passar muitas horas sentado.'
  },
  'postura-do-pombo': {
    alvo: 'Glúteo Máximo',
    equip: 'Colchonete',
    pos: 'Em 4 apoios, leva um joelho à frente para trás do punho, com a canela dobrada no chão.',
    con: 'Estica a outra perna para trás e baixe o quadril em direção ao chão.',
    exc: 'Mantém a posição e inclina o tronco à frente se quiser mais intensidade.',
    passos: ['Começa em 4 apoios.', 'Leva um joelho à frente e pousa a canela no chão.', 'Estica a outra perna para trás.', 'Baixe o quadril e mantém.'],
    erro: 'Rodar o quadril para o lado e perder o alongamento do glúteo.',
    ben: 'Alivia o glúteo e os rotadores do quadril, úteis contra dor lombar e ciática.'
  },
  'cao-olhando-para-baixo': {
    alvo: 'Isquiotibiais',
    equip: 'Colchonete',
    pos: 'Em 4 apoios, mãos à largura dos ombros e pés à largura do quadril.',
    con: 'Levanta o quadril para cima e para trás formando um V invertido.',
    exc: 'Mantém a posição empurrando os calcanhares para o chão.',
    passos: ['Começa em 4 apoios.', 'Levanta o quadril para cima e para trás.', 'Estica braços e pernas o quanto conseguir.', 'Empurra os calcanhares para o chão.'],
    erro: 'Curvar as costas para conseguir esticar as pernas.',
    ben: 'Alonga posteriores, gémeos e ombros ao mesmo tempo.'
  },
  'alongamento-isquiotibiais-sentado': {
    alvo: 'Isquiotibiais',
    equip: 'Colchonete',
    pos: 'Sentado no chão, pernas esticadas à frente.',
    con: 'Inclina o tronco à frente a partir do quadril, levando as mãos aos pés.',
    exc: 'Mantém a posição respirando fundo.',
    passos: ['Senta-te com as pernas esticadas.', 'Endireite as costas.', 'Inclina à frente a partir do quadril.', 'Mantém e respira.'],
    erro: 'Curvar a coluna para chegar aos pés.',
    ben: 'Alongamento simples de posteriores, sem fita nem material.'
  },
  'alongamento-quadriceps-em-pe': {
    alvo: 'Quadríceps',
    equip: 'Apoio para equilíbrio',
    pos: 'Em pé, uma mão apoiada numa parede ou cadeira.',
    con: 'Segura o pé de trás e leva o calcanhar ao glúteo.',
    exc: 'Mantém a posição com os joelhos juntos.',
    passos: ['Apoia uma mão numa parede.', 'Dobra um joelho e segura o pé.', 'Leva o calcanhar ao glúteo.', 'Mantém os joelhos juntos e o quadril à frente.'],
    erro: 'Afastar o joelho para o lado e arquear as costas.',
    ben: 'Alongamento rápido de quadríceps para depois de correr ou treinar pernas.'
  },
  'alongamento-do-corredor': {
    alvo: 'Flexores do Quadril',
    equip: 'Peso corporal',
    pos: 'Em afundo baixo, mãos no chão de cada lado do pé da frente.',
    con: 'Baixe o quadril e estica a perna de trás.',
    exc: 'Mantém a posição respirando fundo.',
    passos: ['Dê um passo largo à frente.', 'Apoia as mãos no chão.', 'Estica a perna de trás.', 'Baixe o quadril e mantém.'],
    erro: 'Deixar o joelho da frente passar muito à frente do pé.',
    ben: 'Abre quadril e posteriores, ideal no fim de uma corrida.'
  },
  'torcao-coluna-deitado': {
    alvo: 'Oblíquos',
    equip: 'Colchonete',
    pos: 'Deitado de costas, braços abertos em cruz e joelhos fletidos.',
    con: 'Deixa cair os joelhos para um lado, mantendo os ombros no chão.',
    exc: 'Mantém e depois troca de lado.',
    passos: ['Deita-te de costas com os braços abertos.', 'Dobra os joelhos.', 'Deixe-os cair para um lado.', 'Mantém os ombros no chão; troca de lado.'],
    erro: 'Levantar o ombro oposto para chegar mais longe.',
    ben: 'Alivia a lombar e melhora a rotação da coluna, bom para fechar o treino.'
  },
  'joelhos-ao-peito': {
    alvo: 'Eretores da Espinha',
    equip: 'Colchonete',
    pos: 'Deitado de costas com as pernas esticadas.',
    con: 'Puxa os dois joelhos em direção ao peito com as mãos.',
    exc: 'Mantém a posição relaxando a lombar.',
    passos: ['Deita-te de costas.', 'Dobra os joelhos e segure-os.', 'Puxe-os ao peito.', 'Mantém e relaxa a lombar.'],
    erro: 'Levantar a cabeça e tensionar o pescoço.',
    ben: 'Descomprime a lombar de forma suave, útil depois de agachamentos e levantamentos.'
  },
  'livro-aberto-toracica': {
    alvo: 'Coluna Torácica',
    equip: 'Colchonete',
    pos: 'Deitado de lado, joelhos fletidos à frente e braços esticados juntos à frente do peito.',
    con: 'Abre o braço de cima por cima do corpo até ao outro lado, seguindo-o com o olhar.',
    exc: 'Volta devagar a juntar as mãos.',
    passos: ['Deita-te de lado com os joelhos fletidos.', 'Junta os braços à frente.', 'Abre o braço de cima para o outro lado.', 'Volta devagar e repete; troca de lado.'],
    erro: 'Deixar os joelhos acompanharem a rotação.',
    ben: 'Recupera a rotação da coluna torácica, importante para ombros saudáveis.'
  },
  'passar-a-agulha': {
    alvo: 'Coluna Torácica',
    equip: 'Colchonete',
    pos: 'Em 4 apoios, mãos sob os ombros e joelhos sob o quadril.',
    con: 'Passe um braço por baixo do outro e pousa o ombro no chão.',
    exc: 'Volta e abre o mesmo braço em direção ao teto.',
    passos: ['Começa em 4 apoios.', 'Passe um braço por baixo do corpo.', 'Pousa o ombro e mantém um instante.', 'Volta e abre o braço para o teto; troca de lado.'],
    erro: 'Sentar para trás e perder a rotação do tronco.',
    ben: 'Solta as costas altas e a parte de trás do ombro.'
  },
  'alongamento-sleeper-ombro': {
    alvo: 'Manguito Rotador',
    equip: 'Colchonete',
    pos: 'Deitado de lado sobre o ombro a alongar, braço de baixo à frente com o cotovelo a 90 graus.',
    con: 'Com a outra mão, empurra o antebraço de baixo em direção ao chão.',
    exc: 'Mantém a posição sem dor.',
    passos: ['Deita-te de lado sobre o ombro a alongar.', 'Dobra o cotovelo de baixo a 90 graus.', 'Empurra o antebraço para o chão com a outra mão.', 'Mantém suave e troca de lado.'],
    erro: 'Forçar demais e sentir dor na frente do ombro.',
    ben: 'Melhora a rotação interna do ombro, que costuma faltar em quem treina e em desportos de lançamento.'
  },
  'alongamento-elevador-escapula': {
    alvo: 'Levantador da Escápula',
    equip: 'Cadeira',
    pos: 'Sentado, uma mão a segurar a cadeira e a outra atrás da cabeça.',
    con: 'Leva o nariz em direção à axila do lado oposto com a ajuda da mão.',
    exc: 'Mantém a posição com o ombro baixo.',
    passos: ['Senta-te direito e segura a cadeira com uma mão.', 'Roda a cabeça para o lado oposto.', 'Baixe o nariz em direção à axila.', 'Puxa de leve com a mão e mantém.'],
    erro: 'Puxar a cabeça com força.',
    ben: 'Alivia a tensão do pescoço e da zona entre o pescoço e a omoplata.'
  },
  'alongamento-dorsais-deitado-lado': {
    alvo: 'Latíssimo do Dorso',
    equip: 'Cadeira',
    pos: 'Deitado de lado junto a uma cadeira, braço de cima esticado acima da cabeça a segurar a cadeira.',
    con: 'Afasta o quadril da mão para alongar o lado do tronco.',
    exc: 'Mantém a posição respirando para as costelas.',
    passos: ['Deita-te de lado junto a uma cadeira.', 'Estica o braço de cima e segura a cadeira.', 'Afasta o quadril da mão.', 'Mantém e respira; troca de lado.'],
    erro: 'Rodar o tronco e perder o alongamento lateral.',
    ben: 'Alonga o grande dorsal, útil para quem faz muitas puxadas e para a mobilidade dos ombros acima da cabeça.'
  },
  'ra-com-balanco': {
    alvo: 'Adutores',
    equip: 'Colchonete',
    pos: 'Em 4 apoios sobre os antebraços, joelhos bem afastados e pés para fora.',
    con: 'Leva o quadril para trás em direção aos calcanhares.',
    exc: 'Volta devagar para a frente.',
    passos: ['Apoia os antebraços no chão.', 'Afasta bem os joelhos.', 'Leva o quadril para trás devagar.', 'Volta à frente e repete.'],
    erro: 'Afastar os joelhos demais e sentir dor na virilha.',
    ben: 'Abre os adutores e o quadril de forma progressiva.'
  },
  'adutores-semiajoelhado-balanco': {
    alvo: 'Adutores',
    equip: 'Colchonete',
    pos: 'Em 4 apoios com uma perna esticada para o lado e o pé apoiado no chão.',
    con: 'Leva o quadril para trás em direção ao calcanhar de apoio.',
    exc: 'Volta devagar para a frente.',
    passos: ['Fica em 4 apoios.', 'Estica uma perna para o lado.', 'Leva o quadril para trás.', 'Volta e repete; troca de lado.'],
    erro: 'Curvar as costas no balanço para trás.',
    ben: 'Mobilidade dinâmica dos adutores, boa para aquecer antes de agachamentos e de desportos.'
  },
  'alongamento-banda-iliotibial': {
    alvo: 'Tensor da Fáscia Lata',
    equip: 'Peso corporal',
    pos: 'Em pé, uma perna cruzada por trás da outra.',
    con: 'Inclina o tronco para o lado da perna da frente, levando o braço por cima da cabeça.',
    exc: 'Mantém e depois troca de lado.',
    passos: ['Cruza uma perna por trás da outra.', 'Levanta o braço do lado da perna de trás.', 'Inclina o tronco para o lado oposto.', 'Mantém e troca de lado.'],
    erro: 'Rodar o tronco em vez de inclinar para o lado.',
    ben: 'Alivia a face externa da coxa, zona que costuma ficar tensa em corredores.'
  },
  'alongamento-extensores-punho': {
    alvo: 'Extensores do Punho',
    equip: 'Peso corporal',
    pos: 'Em pé, braço esticado à frente com a palma para baixo.',
    con: 'Com a outra mão, puxa os dedos para baixo e para trás.',
    exc: 'Mantém a posição sem dor.',
    passos: ['Estica um braço à frente.', 'Vira a palma para baixo.', 'Puxa os dedos para baixo com a outra mão.', 'Mantém e troca de lado.'],
    erro: 'Dobrar o cotovelo e perder o alongamento.',
    ben: 'Alivia o antebraço depois de puxadas e pega pesada; ajuda contra o cotovelo de tenista.'
  },
  'lagarta-inchworm': {
    alvo: 'Isquiotibiais',
    equip: 'Peso corporal',
    pos: 'Em pé, pés à largura do quadril.',
    con: 'Caminha com as mãos de volta até aos pés e levanta-te.',
    exc: 'Dobra o tronco, apoia as mãos no chão e caminha com elas até à prancha.',
    passos: ['Dobra o tronco e apoia as mãos no chão.', 'Caminha com as mãos até à prancha.', 'Caminha com as mãos de volta aos pés.', 'Levanta-te e repete.'],
    erro: 'Deixar o quadril cair na prancha.',
    ben: 'Aquecimento completo: alonga posteriores e ativa ombros e core.'
  },
  'circulos-de-quadril': {
    alvo: 'Articulação do Quadril',
    equip: 'Peso corporal',
    pos: 'Em pé, mãos na cintura e pés à largura do quadril.',
    con: 'Desenhe círculos largos com o quadril.',
    exc: 'Troca de sentido a meio da série.',
    passos: ['Fica em pé com as mãos na cintura.', 'Roda o quadril em círculos largos.', 'Faz metade num sentido.', 'Troca de sentido.'],
    erro: 'Mexer os ombros em vez do quadril.',
    ben: 'Aquecimento articular do quadril antes de treinos de pernas ou corrida.'
  },
  'circulos-de-bracos': {
    alvo: 'Deltoide',
    equip: 'Peso corporal',
    pos: 'Em pé, braços esticados para os lados à altura dos ombros.',
    con: 'Faz círculos com os braços, primeiro pequenos e depois maiores.',
    exc: 'Troca de sentido a meio da série.',
    passos: ['Abre os braços à altura dos ombros.', 'Faz círculos pequenos.', 'Aumenta aos poucos o tamanho.', 'Troca de sentido.'],
    erro: 'Encolher os ombros durante os círculos.',
    ben: 'Aquecimento rápido dos ombros antes de treinos de tronco.'
  },
  'deslizamento-na-parede': {
    alvo: 'Manguito Rotador',
    equip: 'Parede',
    pos: 'Costas encostadas à parede, braços em W com cotovelos e mãos na parede.',
    con: 'Desliza os braços para cima até quase esticarem, sem os tirar da parede.',
    exc: 'Volta a descer até à posição em W.',
    passos: ['Encosta as costas à parede.', 'Coloca os braços em W na parede.', 'Desliza os braços para cima.', 'Desce devagar e repete.'],
    erro: 'Arquear a lombar para conseguir subir os braços.',
    ben: 'Melhora a mobilidade dos ombros e o controlo das omoplatas, contra a postura curvada.'
  },
  'rolo-gluteos': {
    alvo: 'Glúteo Máximo',
    equip: 'Rolo de espuma',
    pos: 'Sentado sobre o rolo, um tornozelo cruzado sobre o joelho oposto e mãos no chão atrás.',
    con: 'Rola devagar sobre o glúteo da perna cruzada.',
    exc: 'Para alguns segundos nos pontos mais tensos.',
    passos: ['Senta-te sobre o rolo.', 'Cruza um tornozelo sobre o joelho oposto.', 'Inclina-te para o lado da perna cruzada.', 'Rola devagar e troca de lado.'],
    erro: 'Rolar depressa e sem controlo.',
    ben: 'Liberta a tensão do glúteo e do piriforme depois de pernas ou corrida.'
  },
  'rolo-posteriores': {
    alvo: 'Isquiotibiais',
    equip: 'Rolo de espuma',
    pos: 'Sentado com o rolo debaixo das coxas e mãos no chão atrás.',
    con: 'Rola desde o glúteo até atrás do joelho.',
    exc: 'Para alguns segundos nos pontos mais tensos.',
    passos: ['Coloca o rolo debaixo das coxas.', 'Levanta o quadril com as mãos.', 'Rola do glúteo até atrás do joelho.', 'Para nos pontos tensos.'],
    erro: 'Rolar por cima da parte de trás do joelho.',
    ben: 'Alivia a tensão dos posteriores e complementa o alongamento.'
  },
  'rolo-banda-iliotibial': {
    alvo: 'Tensor da Fáscia Lata',
    equip: 'Rolo de espuma',
    pos: 'Deitado de lado com o rolo sob a face externa da coxa, apoiado no antebraço.',
    con: 'Rola devagar do quadril até perto do joelho.',
    exc: 'Use a perna de cima no chão para controlar a pressão.',
    passos: ['Deita-te de lado sobre o rolo.', 'Apoia o antebraço e a perna de cima no chão.', 'Rola do quadril até perto do joelho.', 'Troca de lado.'],
    erro: 'Pôr o peso todo no rolo logo de início.',
    ben: 'Alívio da face externa da coxa, muito usado por corredores e ciclistas.'
  },
  'rolo-extensao-toracica': {
    alvo: 'Coluna Torácica',
    equip: 'Rolo de espuma',
    pos: 'Deitado de costas com o rolo sob as costas altas, mãos atrás da cabeça e joelhos fletidos.',
    con: 'Deixa as costas altas estenderem por cima do rolo.',
    exc: 'Volta ao centro e mude o rolo de sítio alguns centímetros.',
    passos: ['Coloca o rolo sob as costas altas.', 'Apoia a cabeça nas mãos.', 'Deixa o tronco estender por cima do rolo.', 'Sobe e mude o rolo de sítio.'],
    erro: 'Colocar o rolo na lombar.',
    ben: 'Contraria a postura curvada e melhora a extensão dos ombros acima da cabeça.'
  },
  'rolo-adutores': {
    alvo: 'Adutores',
    equip: 'Rolo de espuma',
    pos: 'De barriga para baixo apoiado nos antebraços, uma perna dobrada para o lado sobre o rolo.',
    con: 'Rola devagar a face interna da coxa.',
    exc: 'Para alguns segundos nos pontos mais tensos.',
    passos: ['Apoia os antebraços no chão.', 'Dobra uma perna para o lado sobre o rolo.', 'Rola a face interna da coxa.', 'Troca de lado.'],
    erro: 'Rolar depressa e com o peso todo.',
    ben: 'Liberta os adutores, que costumam ficar tensos depois de agachamentos e de desportos.'
  },

  // ── Casa com halteres, kettlebell ou elástico ──
  'afundo-frente-halteres': {
    alvo: 'Quadríceps',
    equip: 'Halteres',
    pos: 'Em pé, um halter em cada mão ao lado do corpo.',
    con: 'Empurra com o pé da frente e regresse à posição inicial.',
    exc: 'Dê um passo largo à frente e desce até o joelho de trás quase tocar no chão.',
    passos: ['Segura um halter em cada mão.', 'Dê um passo largo à frente.', 'Desce até os joelhos ficarem perto de 90 graus.', 'Empurra e volta; alterna as pernas.'],
    erro: 'Travar a descida com o joelho muito à frente do pé.',
    ben: 'Força unilateral de pernas com carga em casa.'
  },
  'afundo-lateral-halteres': {
    alvo: 'Quadríceps',
    equip: 'Halteres',
    pos: 'Em pé, pés juntos e um halter em cada mão.',
    con: 'Empurra com a perna dobrada e regresse ao centro.',
    exc: 'Dê um passo largo para o lado e dobra esse joelho, com a outra perna esticada.',
    passos: ['Segura os halteres ao lado do corpo.', 'Dê um passo largo para o lado.', 'Leva o quadril para trás e dobra esse joelho.', 'Empurra e volta; alterna os lados.'],
    erro: 'Deixar o joelho da perna dobrada cair para dentro.',
    ben: 'Trabalha pernas e adutores no plano lateral, com carga.'
  },
  'agachamento-frontal-halteres': {
    alvo: 'Quadríceps',
    equip: 'Halteres',
    pos: 'Em pé, halteres apoiados nos ombros com os cotovelos à frente.',
    con: 'Empurra o chão e sobe mantendo os cotovelos altos.',
    exc: 'Desce com o tronco direito até as coxas ficarem paralelas ao chão.',
    passos: ['Apoia os halteres nos ombros.', 'Levanta os cotovelos à frente.', 'Desce com o tronco direito.', 'Sobe empurrando o chão.'],
    erro: 'Deixar os cotovelos cair e o tronco inclinar.',
    ben: 'Dá ênfase aos quadríceps e à postura do tronco, com pouco material.'
  },
  'ponte-gluteos-halter': {
    alvo: 'Glúteo Máximo',
    equip: 'Halter',
    pos: 'Deitado de costas, joelhos fletidos e um halter apoiado sobre o quadril.',
    con: 'Empurra pelos calcanhares e levanta o quadril.',
    exc: 'Desce o quadril devagar até quase tocar no chão.',
    passos: ['Deita-te com os joelhos fletidos.', 'Segura o halter sobre o quadril.', 'Sobe o quadril empurrando pelos calcanhares.', 'Aperta os glúteos e desce devagar.'],
    erro: 'Empurrar com a ponta dos pés em vez dos calcanhares.',
    ben: 'Progressão com carga da ponte de glúteos, para hipertrofia em casa.'
  },
  'thruster-halteres': {
    alvo: 'Corpo Inteiro',
    equip: 'Halteres',
    pos: 'Em pé, halteres à altura dos ombros.',
    con: 'Sobe do agachamento e use o impulso para empurrar os halteres acima da cabeça.',
    exc: 'Baixe os halteres aos ombros e desce para o agachamento.',
    passos: ['Segura os halteres nos ombros.', 'Agacha até as coxas ficarem paralelas.', 'Sobe com força e empurra os halteres para cima.', 'Baixe aos ombros e repete.'],
    erro: 'Separar o agachamento do empurrão e perder o ritmo.',
    ben: 'Exercício de corpo inteiro muito exigente, ótimo para treinos metabólicos.'
  },
  'remada-renegada': {
    alvo: 'Latíssimo do Dorso',
    equip: 'Halteres',
    pos: 'Em prancha alta com as mãos sobre dois halteres e pés afastados.',
    con: 'Puxa um halter até à anca, mantendo o quadril parado.',
    exc: 'Pousa o halter devagar e repete com o outro braço.',
    passos: ['Fica em prancha sobre os halteres.', 'Afasta os pés para ter equilíbrio.', 'Puxa um halter até à anca.', 'Pousa e alterna os lados.'],
    erro: 'Rodar o tronco para levantar o halter.',
    ben: 'Junta remada de costas com estabilidade anti-rotação do core.'
  },
  'remada-deltoide-posterior-halteres': {
    alvo: 'Deltoide Posterior',
    equip: 'Halteres',
    pos: 'Tronco inclinado à frente, joelhos ligeiramente fletidos e halteres pendurados.',
    con: 'Puxa os halteres com os cotovelos bem abertos, até à altura do peito.',
    exc: 'Desce os halteres devagar.',
    passos: ['Inclina o tronco à frente com as costas direitas.', 'Deixa os halteres pendurados.', 'Puxa com os cotovelos abertos para fora.', 'Desce devagar.'],
    erro: 'Puxar com os cotovelos colados ao corpo, o que passa o trabalho para o dorsal.',
    ben: 'Fortalece a parte de trás do ombro, muitas vezes esquecida.'
  },
  'push-press-halteres': {
    alvo: 'Deltoide Anterior',
    equip: 'Halteres',
    pos: 'Em pé, halteres à altura dos ombros.',
    con: 'Faz um pequeno impulso com as pernas e empurra os halteres acima da cabeça.',
    exc: 'Baixe os halteres de forma controlada até aos ombros.',
    passos: ['Segura os halteres nos ombros.', 'Dobra ligeiramente os joelhos.', 'Estende as pernas e empurra os halteres para cima.', 'Baixe aos ombros e repete.'],
    erro: 'Fazer um agachamento profundo em vez de um impulso curto.',
    ben: 'Permite mais carga que o desenvolvimento estrito e treina potência.'
  },
  'caminhada-da-mala': {
    alvo: 'Oblíquos',
    equip: 'Halter',
    pos: 'Em pé, um halter pesado numa só mão ao lado do corpo.',
    con: 'Caminha com passos normais sem inclinar o tronco para o lado do peso.',
    exc: 'Mantém os ombros nivelados durante todo o percurso.',
    passos: ['Segura um halter pesado numa mão.', 'Endireite o tronco.', 'Caminha sem inclinar para o lado.', 'Troca de mão a meio.'],
    erro: 'Inclinar o tronco para o lado do halter.',
    ben: 'Treina o core a resistir à inclinação lateral e reforça a pega.'
  },
  'flexao-lateral-halter': {
    alvo: 'Oblíquos',
    equip: 'Halter',
    pos: 'Em pé, um halter numa mão ao lado do corpo.',
    con: 'Volta à posição vertical contraindo o lado oposto ao halter.',
    exc: 'Inclina o tronco para o lado do halter.',
    passos: ['Segura o halter numa mão.', 'Inclina o tronco para o lado do halter.', 'Volta à vertical.', 'Troca de lado no fim da série.'],
    erro: 'Usar dois halteres, o que anula o exercício.',
    ben: 'Isola os oblíquos e o quadrado lombar.'
  },
  'rotacao-externa-halter-em-pe': {
    alvo: 'Manguito Rotador',
    equip: 'Halteres leves',
    pos: 'Em pé, braços abertos à altura dos ombros e cotovelos dobrados a 90 graus, antebraços para a frente.',
    con: 'Roda os antebraços para cima até ficarem na vertical.',
    exc: 'Volta devagar à posição inicial.',
    passos: ['Levanta os braços à altura dos ombros.', 'Dobra os cotovelos a 90 graus.', 'Roda os antebraços para cima.', 'Desce devagar.'],
    erro: 'Usar halteres pesados e compensar com o tronco.',
    ben: 'Reforça os rotadores externos e protege o ombro em quem faz muito supino.'
  },
  'rosca-aranha-halteres': {
    alvo: 'Bíceps Braquial',
    equip: 'Halteres e banco inclinado',
    pos: 'Deitado de barriga para baixo num banco inclinado, braços pendurados com um halter em cada mão.',
    con: 'Flete os cotovelos e sobe os halteres sem mexer os braços.',
    exc: 'Desce devagar até esticar os cotovelos.',
    passos: ['Deita-te de barriga para baixo no banco inclinado.', 'Deixa os braços pendurados na vertical.', 'Sobe os halteres dobrando os cotovelos.', 'Desce devagar.'],
    erro: 'Puxar os cotovelos para trás durante a subida.',
    ben: 'Isola o bíceps no fim do movimento, sem ajuda do tronco.'
  },
  'rosca-inversa-halteres': {
    alvo: 'Braquiorradial',
    equip: 'Halteres',
    pos: 'Em pé, halteres com as palmas para trás.',
    con: 'Flete os cotovelos mantendo as palmas para baixo.',
    exc: 'Desce devagar até esticar os braços.',
    passos: ['Segura os halteres com as palmas para trás.', 'Cola os cotovelos ao corpo.', 'Sobe os halteres com as palmas para baixo.', 'Desce devagar.'],
    erro: 'Deixar os punhos dobrar para baixo.',
    ben: 'Fortalece antebraço e braquial, o que ajuda na pega e no tamanho do braço.'
  },
  'lenhador-halter': {
    alvo: 'Oblíquos',
    equip: 'Halter',
    pos: 'Em pé, pés afastados, halter seguro com as duas mãos junto à anca de um lado.',
    con: 'Roda o tronco e leva o halter na diagonal até acima do ombro oposto.',
    exc: 'Volta de forma controlada à anca.',
    passos: ['Segura o halter com as duas mãos junto à anca.', 'Dobra ligeiramente os joelhos.', 'Leva o halter na diagonal para cima.', 'Volta controlado; troca de lado.'],
    erro: 'Mover só os braços, sem rodar o tronco.',
    ben: 'Força rotacional para o dia a dia e para desportos.'
  },
  'terra-kettlebell': {
    alvo: 'Glúteo Máximo',
    equip: 'Kettlebell',
    pos: 'Em pé com a kettlebell no chão entre os pés.',
    con: 'Empurra o chão e estende quadril e joelhos até ficar de pé.',
    exc: 'Leva o quadril para trás e pousa a kettlebell no chão com as costas direitas.',
    passos: ['Coloca a kettlebell entre os pés.', 'Leva o quadril para trás e agarre a pega.', 'Sobe estendendo quadril e joelhos.', 'Volta a pousar com as costas direitas.'],
    erro: 'Curvar as costas para chegar à kettlebell.',
    ben: 'Ensina a dobradiça do quadril com segurança, antes do terra com barra.'
  },
  'stiff-kettlebell': {
    alvo: 'Isquiotibiais',
    equip: 'Kettlebell',
    pos: 'Em pé, kettlebell segura à frente das coxas e joelhos ligeiramente fletidos.',
    con: 'Contrai glúteos e posteriores e volta à vertical.',
    exc: 'Leva o quadril para trás e desce a kettlebell junto às pernas até sentir os posteriores esticarem.',
    passos: ['Segura a kettlebell à frente das coxas.', 'Leva o quadril para trás.', 'Desce até meio da canela.', 'Sobe apertando os glúteos.'],
    erro: 'Dobrar os joelhos e transformar em agachamento.',
    ben: 'Hipertrofia e força dos posteriores em casa.'
  },
  'remada-unilateral-kettlebell': {
    alvo: 'Latíssimo do Dorso',
    equip: 'Kettlebell',
    pos: 'Tronco inclinado à frente, uma mão apoiada no joelho e a kettlebell pendurada na outra.',
    con: 'Puxa a kettlebell até à anca com o cotovelo junto ao corpo.',
    exc: 'Desce devagar até esticar o braço.',
    passos: ['Inclina o tronco com as costas direitas.', 'Apoia uma mão no joelho.', 'Puxa a kettlebell até à anca.', 'Desce devagar; troca de lado.'],
    erro: 'Rodar o tronco para levantar mais peso.',
    ben: 'Remada unilateral para as costas com pouco material.'
  },
  'desenvolvimento-unilateral-kettlebell': {
    alvo: 'Deltoide Anterior',
    equip: 'Kettlebell',
    pos: 'Em pé, kettlebell à altura do ombro com a bola apoiada no antebraço.',
    con: 'Empurra a kettlebell acima da cabeça até esticar o braço.',
    exc: 'Desce de forma controlada até ao ombro.',
    passos: ['Leva a kettlebell ao ombro.', 'Contrai glúteos e abdómen.', 'Empurra para cima até esticar o braço.', 'Desce devagar; troca de lado.'],
    erro: 'Inclinar o tronco para o lado para empurrar.',
    ben: 'Ombros mais estáveis e core forte, com a carga num só lado.'
  },
  'agachamento-frontal-kettlebell': {
    alvo: 'Quadríceps',
    equip: 'Kettlebells',
    pos: 'Em pé, kettlebells em posição de rack junto aos ombros.',
    con: 'Empurra o chão e sobe mantendo o tronco direito.',
    exc: 'Desce até as coxas ficarem paralelas ao chão.',
    passos: ['Segura as kettlebells junto aos ombros.', 'Cotovelos junto ao corpo.', 'Desce com o tronco direito.', 'Sobe empurrando o chão.'],
    erro: 'Deixar as kettlebells puxarem o tronco para a frente.',
    ben: 'Agachamento com carga frontal que também trabalha o core.'
  },
  'halo-kettlebell': {
    alvo: 'Deltoide',
    equip: 'Kettlebell leve',
    pos: 'Em pé, kettlebell segura pelas laterais da pega, à frente do peito e de cabeça para baixo.',
    con: 'Roda a kettlebell à volta da cabeça, perto do corpo.',
    exc: 'Volta à frente do peito e troca de sentido.',
    passos: ['Segura a kettlebell de cabeça para baixo.', 'Leve-a à volta da cabeça.', 'Mantenha-a perto do corpo.', 'Troca de sentido a cada volta.'],
    erro: 'Arquear a lombar quando a kettlebell passa atrás da cabeça.',
    ben: 'Mobilidade e estabilidade dos ombros com carga leve, ótimo em aquecimento.'
  },
  'moinho-kettlebell': {
    alvo: 'Oblíquos',
    equip: 'Kettlebell',
    pos: 'Em pé, kettlebell acima da cabeça com o braço esticado e pés rodados para o lado oposto.',
    con: 'Volta à vertical mantendo o braço esticado acima da cabeça.',
    exc: 'Leva o quadril para o lado do braço de cima e desce a outra mão pela perna.',
    passos: ['Estica a kettlebell acima da cabeça.', 'Olha para a kettlebell.', 'Leva o quadril para fora e desce a outra mão pela perna.', 'Volta à vertical; troca de lado.'],
    erro: 'Dobrar o cotovelo de cima ou perder a kettlebell de vista.',
    ben: 'Junta mobilidade de quadril, estabilidade de ombro e força dos oblíquos.'
  },
  'caminhada-fazendeiro-kettlebell': {
    alvo: 'Antebraço',
    equip: 'Kettlebells',
    pos: 'Em pé, uma kettlebell pesada em cada mão ao lado do corpo.',
    con: 'Caminha com passos curtos e firmes, com o tronco direito.',
    exc: 'Pousa as kettlebells de forma controlada no fim.',
    passos: ['Agarre uma kettlebell em cada mão.', 'Endireite o tronco e baixe os ombros.', 'Caminha com passos curtos.', 'Pousa com as costas direitas.'],
    erro: 'Encolher os ombros e curvar as costas.',
    ben: 'Força de pega, trapézio e core num exercício simples.'
  },
  'abertura-elastico-pull-apart': {
    alvo: 'Deltoide Posterior',
    equip: 'Elástico',
    pos: 'Em pé, elástico seguro à frente do peito com os braços esticados.',
    con: 'Abre os braços até o elástico tocar no peito.',
    exc: 'Volta devagar à frente.',
    passos: ['Segura o elástico com os braços esticados à frente.', 'Abre os braços para os lados.', 'Junta as omoplatas no fim.', 'Volta devagar.'],
    erro: 'Encolher os ombros durante a abertura.',
    ben: 'O exercício de postura mais usado com elástico: fortalece a parte de trás dos ombros.'
  },
  'face-pull-elastico': {
    alvo: 'Deltoide Posterior',
    equip: 'Elástico preso à altura do rosto',
    pos: 'Em pé, de frente para o ponto de fixação, elástico seguro com os braços esticados.',
    con: 'Puxa o elástico em direção ao rosto, abrindo os cotovelos.',
    exc: 'Volta devagar a esticar os braços.',
    passos: ['Prende o elástico à altura do rosto.', 'Segura com os braços esticados.', 'Puxa para o rosto com os cotovelos altos.', 'Volta devagar.'],
    erro: 'Puxar com os cotovelos baixos, como numa remada.',
    ben: 'Versão de casa do face pull: ombros mais saudáveis e melhor postura.'
  },
  'elevacao-lateral-elastico': {
    alvo: 'Deltoide Lateral',
    equip: 'Elástico',
    pos: 'Em pé sobre o elástico, uma ponta em cada mão ao lado do corpo.',
    con: 'Levanta os braços para os lados até à altura dos ombros.',
    exc: 'Desce devagar resistindo ao elástico.',
    passos: ['Pise o elástico com os dois pés.', 'Segura as pontas ao lado do corpo.', 'Levanta os braços até aos ombros.', 'Desce devagar.'],
    erro: 'Subir os braços acima dos ombros encolhendo o trapézio.',
    ben: 'Trabalha o deltoide lateral em casa, com tensão que aumenta no topo.'
  },
  'desenvolvimento-elastico': {
    alvo: 'Deltoide Anterior',
    equip: 'Elástico',
    pos: 'Em pé sobre o elástico, mãos à altura dos ombros.',
    con: 'Empurra as mãos acima da cabeça até esticar os braços.',
    exc: 'Desce devagar até aos ombros.',
    passos: ['Pise o elástico com os dois pés.', 'Leva as mãos aos ombros.', 'Empurra para cima até esticar os braços.', 'Desce devagar.'],
    erro: 'Arquear a lombar para empurrar.',
    ben: 'Desenvolvimento de ombros em casa sem halteres.'
  },
  'agachamento-elastico': {
    alvo: 'Quadríceps',
    equip: 'Elástico',
    pos: 'Em pé sobre o elástico, pontas seguras junto aos ombros.',
    con: 'Sobe empurrando o chão contra a tensão do elástico.',
    exc: 'Desce até as coxas ficarem paralelas ao chão.',
    passos: ['Pise o elástico com os pés à largura dos ombros.', 'Segura as pontas junto aos ombros.', 'Agacha até as coxas ficarem paralelas.', 'Sobe empurrando o chão.'],
    erro: 'Deixar o elástico puxar os ombros para a frente.',
    ben: 'Adiciona resistência ao agachamento em casa, mais intensa no topo.'
  },
  'ponte-gluteos-elastico': {
    alvo: 'Glúteo Máximo',
    equip: 'Mini band',
    pos: 'Deitado de costas, joelhos fletidos e mini band acima dos joelhos.',
    con: 'Levanta o quadril empurrando os joelhos para fora contra o elástico.',
    exc: 'Desce o quadril devagar sem deixar os joelhos fechar.',
    passos: ['Coloca a mini band acima dos joelhos.', 'Deita-te com os joelhos fletidos.', 'Sobe o quadril afastando os joelhos.', 'Desce devagar.'],
    erro: 'Deixar os joelhos cair para dentro.',
    ben: 'Junta glúteo máximo e médio num só exercício.'
  },
  'good-morning-elastico': {
    alvo: 'Isquiotibiais',
    equip: 'Elástico',
    pos: 'Em pé sobre o elástico, com a outra ponta passada por trás do pescoço, apoiada nos ombros.',
    con: 'Estende o quadril e volta à vertical.',
    exc: 'Inclina o tronco à frente levando o quadril para trás.',
    passos: ['Pise o elástico e passe-o por trás dos ombros.', 'Dobra ligeiramente os joelhos.', 'Inclina o tronco levando o quadril para trás.', 'Volta à vertical apertando os glúteos.'],
    erro: 'Curvar as costas na descida.',
    ben: 'Treina a dobradiça do quadril e os posteriores em casa.'
  },
  'pallof-press-elastico': {
    alvo: 'Oblíquos',
    equip: 'Elástico preso à altura do peito',
    pos: 'De lado para o ponto de fixação, elástico seguro junto ao peito com as duas mãos.',
    con: 'Empurra as mãos à frente sem deixar o tronco rodar.',
    exc: 'Traz as mãos de volta ao peito devagar.',
    passos: ['Fica de lado para o elástico.', 'Segure-o junto ao peito.', 'Empurra as mãos à frente.', 'Volta devagar; troca de lado.'],
    erro: 'Deixar o elástico rodar o tronco.',
    ben: 'Treina o core a resistir à rotação, essencial para proteger a coluna.'
  },
  'rotacao-interna-elastico': {
    alvo: 'Manguito Rotador',
    equip: 'Elástico preso à altura do cotovelo',
    pos: 'De lado para o ponto de fixação, cotovelo junto ao corpo e dobrado a 90 graus.',
    con: 'Roda o antebraço para dentro em direção ao abdómen.',
    exc: 'Volta devagar à posição inicial.',
    passos: ['Fica de lado para o elástico.', 'Cola o cotovelo ao corpo.', 'Roda o antebraço para dentro.', 'Volta devagar; troca de lado.'],
    erro: 'Afastar o cotovelo do corpo.',
    ben: 'Completa o trabalho de rotação externa e equilibra o manguito rotador.'
  },
  'monster-walk-frontal': {
    alvo: 'Glúteo Médio',
    equip: 'Mini band',
    pos: 'Em meio agachamento, mini band à volta das pernas e pés afastados.',
    con: 'Avança com passos em diagonal, mantendo a tensão do elástico.',
    exc: 'Mantém a posição baixa durante todo o percurso.',
    passos: ['Coloca a mini band nas pernas.', 'Fica em meio agachamento.', 'Avança em diagonal, um pé de cada vez.', 'Mantém os pés afastados.'],
    erro: 'Endireitar as pernas e perder a tensão do elástico.',
    ben: 'Ativa o glúteo médio em deslocamento, ótimo como aquecimento para pernas.'
  },
  'extensao-terminal-joelho-elastico': {
    alvo: 'Vasto Medial',
    equip: 'Elástico preso baixo',
    pos: 'Em pé, elástico preso atrás do joelho de uma perna, joelho ligeiramente fletido.',
    con: 'Estica o joelho por completo contra o elástico.',
    exc: 'Deixa o joelho fletir de novo devagar.',
    passos: ['Prende o elástico atrás de um joelho.', 'Afasta-te até sentir tensão.', 'Estica o joelho por completo.', 'Volta devagar; troca de perna.'],
    erro: 'Fazer o movimento curto, sem chegar à extensão total.',
    ben: 'Exercício clássico de reabilitação do joelho, foca o vasto medial.'
  },
  'flexao-com-elastico': {
    alvo: 'Peitoral Maior',
    equip: 'Elástico',
    pos: 'Em prancha alta, elástico passado pelas costas e preso sob as mãos.',
    con: 'Empurra o chão contra a resistência do elástico até esticar os braços.',
    exc: 'Desce o peito até perto do chão.',
    passos: ['Passe o elástico pelas costas.', 'Prende as pontas sob as mãos.', 'Desce o peito até perto do chão.', 'Empurra até esticar os braços.'],
    erro: 'Deixar o quadril cair por causa da resistência extra.',
    ben: 'Progressão de carga da flexão em casa, sem pesos.'
  },

  // ── Ginásio ──
  'barra-fixa-assistida-maquina': {
    alvo: 'Latíssimo do Dorso',
    equip: 'Máquina de barra assistida',
    pos: 'Joelhos na plataforma da máquina, mãos na barra com pega pronada mais aberta que os ombros.',
    con: 'Puxa o corpo até o queixo passar a barra.',
    exc: 'Desce devagar até esticar os braços.',
    passos: ['Escolhe o contrapeso de ajuda.', 'Apoia os joelhos na plataforma.', 'Puxa até o queixo passar a barra.', 'Desce devagar.'],
    erro: 'Usar tanta ajuda que o exercício fica fácil demais.',
    ben: 'Permite a quem ainda não faz barra treinar o movimento completo e progredir.'
  },
  'barra-supinada-assistida-maquina': {
    alvo: 'Latíssimo do Dorso',
    equip: 'Máquina de barra assistida',
    pos: 'Na plataforma da máquina, mãos na barra com as palmas viradas para si.',
    con: 'Puxa o corpo até o queixo passar a barra.',
    exc: 'Desce devagar até esticar os braços.',
    passos: ['Escolhe o contrapeso de ajuda.', 'Segura a barra com as palmas para si.', 'Puxa até o queixo passar a barra.', 'Desce devagar.'],
    erro: 'Encurtar a descida e não esticar os braços.',
    ben: 'Versão mais fácil da barra supinada, com mais bíceps.'
  },
  'paralelas-assistidas-maquina': {
    alvo: 'Peitoral Maior',
    equip: 'Máquina de paralelas assistidas',
    pos: 'Joelhos na plataforma, mãos nas pegas paralelas e braços esticados.',
    con: 'Empurra as pegas até esticar os braços.',
    exc: 'Desce inclinando ligeiramente o tronco até os cotovelos ficarem a 90 graus.',
    passos: ['Escolhe o contrapeso de ajuda.', 'Apoia os joelhos na plataforma.', 'Desce até os cotovelos ficarem a 90 graus.', 'Empurra até esticar os braços.'],
    erro: 'Descer demais e forçar a frente dos ombros.',
    ben: 'Prepara para as paralelas livres, com controlo total da carga.'
  },
  'agachamento-na-caixa-barra': {
    alvo: 'Quadríceps',
    equip: 'Barra e banco ou caixa',
    pos: 'Barra nas costas, de pé à frente de um banco ou caixa à altura do joelho.',
    con: 'Sobe a partir da caixa empurrando o chão.',
    exc: 'Desce levando o quadril para trás até se sentar de leve na caixa.',
    passos: ['Coloca a barra nas costas.', 'Fica à frente da caixa.', 'Desce até tocar de leve na caixa.', 'Sobe sem balanço.'],
    erro: 'Deixar-se cair na caixa e perder a tensão.',
    ben: 'Ensina a profundidade certa e a usar o quadril, útil para força e técnica.'
  },
  'bulgaro-barra': {
    alvo: 'Quadríceps',
    equip: 'Barra e banco',
    pos: 'Barra nas costas, pé de trás apoiado num banco.',
    con: 'Empurra com o pé da frente e sobe.',
    exc: 'Desce na vertical até a coxa da frente ficar paralela ao chão.',
    passos: ['Coloca a barra nas costas.', 'Apoia o pé de trás no banco.', 'Desce na vertical.', 'Sobe com o pé da frente; troca de perna.'],
    erro: 'Ficar perto demais do banco e sobrecarregar o joelho.',
    ben: 'Permite carga alta numa perna de cada vez, para força e hipertrofia.'
  },
  'afundo-reverso-barra': {
    alvo: 'Quadríceps',
    equip: 'Barra',
    pos: 'Em pé, barra apoiada nas costas.',
    con: 'Empurra com o pé da frente e traz a perna de trás de volta.',
    exc: 'Dê um passo para trás e desce até o joelho quase tocar no chão.',
    passos: ['Coloca a barra nas costas.', 'Dê um passo largo para trás.', 'Desce até os joelhos ficarem a 90 graus.', 'Volta; alterna as pernas.'],
    erro: 'Perder o equilíbrio por dar o passo em linha reta, sem largura.',
    ben: 'Afundo com carga alta e menos stress no joelho que o afundo à frente.'
  },
  'step-up-barra': {
    alvo: 'Quadríceps',
    equip: 'Barra e banco',
    pos: 'Barra nas costas, de frente para um banco ou caixa.',
    con: 'Sobe ao banco empurrando com a perna que está em cima.',
    exc: 'Desce de forma controlada com a mesma perna.',
    passos: ['Coloca a barra nas costas.', 'Apoia um pé inteiro no banco.', 'Sobe empurrando com essa perna.', 'Desce controlado; alterna as pernas.'],
    erro: 'Dar impulso com a perna de baixo.',
    ben: 'Força unilateral e transferência direta para subir escadas e saltar.'
  },
  'landmine-press': {
    alvo: 'Deltoide Anterior',
    equip: 'Barra em landmine',
    pos: 'Em pé, ponta da barra segura junto ao ombro com uma mão.',
    con: 'Empurra a barra para cima e para a frente até esticar o braço.',
    exc: 'Baixe a barra devagar até ao ombro.',
    passos: ['Segura a ponta da barra junto ao ombro.', 'Afasta os pés e contrai o core.', 'Empurra para cima e para a frente.', 'Desce devagar; troca de lado.'],
    erro: 'Arquear a lombar para empurrar.',
    ben: 'Desenvolvimento de ombro amigo das articulações, bom para quem tem desconforto acima da cabeça.'
  },
  'agachamento-landmine': {
    alvo: 'Quadríceps',
    equip: 'Barra em landmine',
    pos: 'Em pé, ponta da barra segura com as duas mãos junto ao peito.',
    con: 'Sobe empurrando o chão.',
    exc: 'Desce até as coxas ficarem paralelas ao chão, com o tronco direito.',
    passos: ['Segura a ponta da barra junto ao peito.', 'Pés à largura dos ombros.', 'Agacha com o tronco direito.', 'Sobe empurrando o chão.'],
    erro: 'Deixar a barra afastar-se do corpo.',
    ben: 'Ótimo para aprender o agachamento: a barra guia o movimento.'
  },
  'rotacao-landmine': {
    alvo: 'Oblíquos',
    equip: 'Barra em landmine',
    pos: 'Em pé, ponta da barra segura com as duas mãos à frente, braços esticados.',
    con: 'Leva a barra em arco até à anca de um lado e depois do outro.',
    exc: 'Controle a barra ao passar pelo centro.',
    passos: ['Segura a ponta da barra à frente.', 'Leve-a em arco até uma anca.', 'Roda os pés e o quadril com o movimento.', 'Leva para o outro lado.'],
    erro: 'Fazer o movimento só com os braços.',
    ben: 'Força rotacional para desportos e proteção da coluna.'
  },
  'thruster-barra': {
    alvo: 'Corpo Inteiro',
    equip: 'Barra',
    pos: 'Em pé, barra apoiada à frente dos ombros.',
    con: 'Sobe do agachamento e empurra a barra acima da cabeça num só movimento.',
    exc: 'Baixe a barra aos ombros e desce para o agachamento.',
    passos: ['Apoia a barra à frente dos ombros.', 'Faz um agachamento frontal.', 'Sobe e empurra a barra para cima.', 'Baixe aos ombros e repete.'],
    erro: 'Parar entre o agachamento e o empurrão.',
    ben: 'Exercício de corpo inteiro para condicionamento e potência.'
  },
  'gemeos-em-pe-barra': {
    alvo: 'Gastrocnêmio',
    equip: 'Barra',
    pos: 'Em pé, barra nas costas e pés à largura do quadril.',
    con: 'Sobe na ponta dos pés o mais alto possível.',
    exc: 'Desce devagar até os calcanhares quase tocarem no chão.',
    passos: ['Coloca a barra nas costas.', 'Pés à largura do quadril.', 'Sobe na ponta dos pés.', 'Desce devagar.'],
    erro: 'Fazer repetições curtas e rápidas.',
    ben: 'Treino de gémeos quando a máquina está ocupada ou não existe.'
  },
  'rosca-scott-barra-reta': {
    alvo: 'Bíceps Braquial',
    equip: 'Banco Scott e barra reta',
    pos: 'Sentado no banco Scott, braços apoiados no estofo e barra segura com as palmas para cima.',
    con: 'Flete os cotovelos até a barra subir perto dos ombros.',
    exc: 'Desce devagar até quase esticar os braços.',
    passos: ['Apoia os braços no estofo.', 'Segura a barra com as palmas para cima.', 'Sobe a barra dobrando os cotovelos.', 'Desce devagar.'],
    erro: 'Deixar cair a barra no fim e esticar os cotovelos de golpe.',
    ben: 'Isola o bíceps sem ajuda do tronco; complementa a Scott com barra W.'
  },
  'pullover-barra': {
    alvo: 'Latíssimo do Dorso',
    equip: 'Barra e banco',
    pos: 'Deitado num banco, barra segura acima do peito com os braços quase esticados.',
    con: 'Traz a barra de volta acima do peito usando as costas.',
    exc: 'Leva a barra para trás da cabeça em arco até sentir os dorsais esticarem.',
    passos: ['Deita-te no banco com a barra acima do peito.', 'Mantém os cotovelos ligeiramente fletidos.', 'Leva a barra para trás da cabeça.', 'Volta em arco acima do peito.'],
    erro: 'Dobrar os cotovelos e transformar em tríceps.',
    ben: 'Trabalha o grande dorsal em alongamento, diferente das puxadas.'
  },
  'pull-through-polia': {
    alvo: 'Glúteo Máximo',
    equip: 'Polia baixa com corda',
    pos: 'De costas para a polia baixa, corda segura entre as pernas.',
    con: 'Estende o quadril de forma explosiva até ficar de pé.',
    exc: 'Leva o quadril para trás deixando a corda passar entre as pernas.',
    passos: ['Fica de costas para a polia com a corda entre as pernas.', 'Afasta-te para ter tensão.', 'Leva o quadril para trás.', 'Estende o quadril apertando os glúteos.'],
    erro: 'Puxar a corda com os braços.',
    ben: 'Ensina a dobradiça do quadril com pouca carga na coluna.'
  },
  'elevacao-y-polia': {
    alvo: 'Deltoide Lateral',
    equip: 'Crossover com polias baixas',
    pos: 'No meio do crossover, cabos cruzados à frente do corpo seguros nas polias baixas.',
    con: 'Levanta os braços em diagonal até formarem um Y acima da cabeça.',
    exc: 'Desce devagar até cruzar os cabos de novo.',
    passos: ['Segura os cabos cruzados à frente do corpo.', 'Levanta os braços em diagonal.', 'Termina em Y acima da cabeça.', 'Desce devagar.'],
    erro: 'Encolher os ombros no topo.',
    ben: 'Trabalha deltoide lateral e trapézio inferior, importantes para ombros saudáveis.'
  },
  'remada-deltoide-posterior-polia': {
    alvo: 'Deltoide Posterior',
    equip: 'Polia à altura do peito',
    pos: 'De frente para a polia, pega segura com os braços esticados à altura do peito.',
    con: 'Puxa com os cotovelos altos e abertos até às mãos chegarem perto do peito.',
    exc: 'Volta devagar a esticar os braços.',
    passos: ['Regula a polia à altura do peito.', 'Segura com os braços esticados.', 'Puxa com os cotovelos abertos.', 'Volta devagar.'],
    erro: 'Baixar os cotovelos, o que passa o trabalho para o dorsal.',
    ben: 'Isola a parte de trás do ombro com tensão constante.'
  },
  'rotacao-tronco-polia': {
    alvo: 'Oblíquos',
    equip: 'Polia à altura do peito',
    pos: 'De lado para a polia, pega segura com as duas mãos à frente do peito.',
    con: 'Roda o tronco para o lado oposto à polia.',
    exc: 'Volta devagar à posição inicial.',
    passos: ['Fica de lado para a polia.', 'Segura a pega à frente do peito.', 'Roda o tronco para longe da polia.', 'Volta devagar; troca de lado.'],
    erro: 'Rodar com impulso e sem controlo.',
    ben: 'Força rotacional dos oblíquos com carga regulável.'
  },
  'extensao-lombar-maquina': {
    alvo: 'Eretores da Espinha',
    equip: 'Máquina de extensão lombar',
    pos: 'Sentado na máquina, costas apoiadas no rolo e pés fixos.',
    con: 'Empurra o rolo para trás estendendo o tronco.',
    exc: 'Volta devagar à frente.',
    passos: ['Senta-te e prende os pés.', 'Apoia as costas no rolo.', 'Estende o tronco para trás.', 'Volta devagar.'],
    erro: 'Atirar o tronco para trás com impulso.',
    ben: 'Fortalece a lombar com carga guiada e segura.'
  },
  'pullover-maquina': {
    alvo: 'Latíssimo do Dorso',
    equip: 'Máquina de pullover',
    pos: 'Sentado na máquina, braços acima da cabeça a segurar a barra.',
    con: 'Puxa a barra em arco até à frente do tronco.',
    exc: 'Deixa a barra voltar devagar acima da cabeça.',
    passos: ['Ajusta o banco e segura a barra.', 'Começa com os braços acima da cabeça.', 'Puxa em arco até à frente do tronco.', 'Volta devagar.'],
    erro: 'Dobrar os cotovelos e puxar com os braços.',
    ben: 'Isola o grande dorsal sem depender da força dos bíceps.'
  },
  'rosca-biceps-maquina': {
    alvo: 'Bíceps Braquial',
    equip: 'Máquina de rosca',
    pos: 'Sentado na máquina, braços apoiados no estofo e pegas seguras.',
    con: 'Flete os cotovelos até ao topo do movimento.',
    exc: 'Desce devagar até quase esticar os braços.',
    passos: ['Ajusta o banco à altura dos braços.', 'Apoia os braços no estofo.', 'Sobe dobrando os cotovelos.', 'Desce devagar.'],
    erro: 'Levantar o tronco do banco para ajudar.',
    ben: 'Bíceps com movimento guiado, bom para iniciantes e séries até à falha.'
  },
  'remada-cavalinho-maquina-apoiada': {
    alvo: 'Latíssimo do Dorso',
    equip: 'Máquina de remada cavalinho',
    pos: 'Peito apoiado no estofo da máquina, pegas seguras com os braços esticados.',
    con: 'Puxa as pegas em direção ao abdómen.',
    exc: 'Desce devagar até esticar os braços.',
    passos: ['Apoia o peito no estofo.', 'Segura as pegas.', 'Puxa em direção ao abdómen.', 'Desce devagar.'],
    erro: 'Tirar o peito do apoio para dar impulso.',
    ben: 'Remada pesada para as costas sem esforço da lombar.'
  },
  'agachamento-pendulo': {
    alvo: 'Quadríceps',
    equip: 'Máquina pêndulo',
    pos: 'Costas apoiadas na máquina, ombros sob as almofadas e pés na plataforma.',
    con: 'Empurra a plataforma e sobe até quase esticar os joelhos.',
    exc: 'Desce o mais fundo possível de forma controlada.',
    passos: ['Encosta as costas e os ombros à máquina.', 'Pés à largura do quadril na plataforma.', 'Desce o mais fundo que controlar.', 'Sobe empurrando a plataforma.'],
    erro: 'Encurtar a amplitude para pôr mais peso.',
    ben: 'Muito quadríceps com pouca carga na coluna; máquina cada vez mais comum nos ginásios.'
  },
  'leg-press-pes-afastados': {
    alvo: 'Glúteo Máximo',
    equip: 'Leg press 45 graus',
    pos: 'Sentado no leg press, pés afastados no alto da plataforma e pontas para fora.',
    con: 'Empurra a plataforma até quase esticar os joelhos.',
    exc: 'Desce a plataforma devagar até os joelhos ficarem perto do peito.',
    passos: ['Coloca os pés afastados e altos na plataforma.', 'Roda as pontas dos pés para fora.', 'Desce devagar.', 'Empurra sem travar os joelhos.'],
    erro: 'Deixar a lombar sair do encosto no fundo.',
    ben: 'Variante do leg press com mais glúteos e adutores.'
  },
  'elevacao-joelhos-cadeira-romana': {
    alvo: 'Reto Abdominal',
    equip: 'Cadeira romana',
    pos: 'Costas apoiadas na cadeira romana, antebraços nos apoios e pernas penduradas.',
    con: 'Levanta os joelhos em direção ao peito enrolando a bacia.',
    exc: 'Desce as pernas devagar sem balanço.',
    passos: ['Apoia os antebraços e as costas.', 'Deixa as pernas penduradas.', 'Sobe os joelhos ao peito.', 'Desce devagar.'],
    erro: 'Balançar as pernas para ganhar impulso.',
    ben: 'Abdominal inferior mais acessível que a elevação de pernas na barra.'
  },
  'nordico-assistido-polia': {
    alvo: 'Isquiotibiais',
    equip: 'Polia alta e apoio para os pés',
    pos: 'De joelhos com os calcanhares presos, de costas para a polia alta e cabo seguro junto ao peito.',
    con: 'Contrai os posteriores e volta à posição vertical com a ajuda do cabo.',
    exc: 'Inclina o corpo à frente devagar, com o quadril estendido.',
    passos: ['Prende os calcanhares.', 'Segura o cabo junto ao peito.', 'Desce o corpo à frente devagar.', 'Volta com os posteriores, ajudado pelo cabo.'],
    erro: 'Dobrar o quadril e descer sentado.',
    ben: 'Regressão do nórdico para treinar posteriores e prevenir lesões musculares.'
  },
  'agachamento-frontal-smith': {
    alvo: 'Quadríceps',
    equip: 'Máquina Smith',
    pos: 'Barra do Smith apoiada à frente dos ombros, cotovelos altos.',
    con: 'Empurra o chão e sobe com o tronco direito.',
    exc: 'Desce até as coxas ficarem paralelas ao chão.',
    passos: ['Apoia a barra à frente dos ombros.', 'Levanta os cotovelos.', 'Desce com o tronco direito.', 'Sobe empurrando o chão.'],
    erro: 'Deixar cair os cotovelos e a barra rolar.',
    ben: 'Agachamento frontal guiado, com foco em quadríceps e sem risco de perder a barra.'
  },
  'caminhada-fazendeiro-barra-hexagonal': {
    alvo: 'Antebraço',
    equip: 'Barra hexagonal',
    pos: 'Dentro da barra hexagonal, pegas seguras e corpo de pé.',
    con: 'Caminha com passos curtos mantendo a barra estável.',
    exc: 'Pousa a barra de forma controlada no fim.',
    passos: ['Entre na barra e levante-a como num terra.', 'Endireite o tronco.', 'Caminha com passos curtos.', 'Pousa com as costas direitas.'],
    erro: 'Encolher os ombros e curvar as costas.',
    ben: 'Permite cargas muito altas para pega, trapézio e core.'
  },
  // ── Lote de 2026-12-09: Ginásio ──
  'hack-squat-barra-por-tras': {
    alvo: 'Quadríceps',
    equip: 'Barra olímpica',
    pos: 'Em pé, barra no chão logo atrás das panturrilhas, pés à largura dos ombros, pega pronada atrás das pernas.',
    con: 'Empurra o chão com os pés inteiros e sobe com a barra a deslizar junto à parte de trás das pernas.',
    exc: 'Dobra joelhos e quadril e desce a barra por trás das panturrilhas até ao chão.',
    passos: ['Agacha com o peito alto e agarra a barra atrás das pernas.', 'Contrai o abdómen e empurra o chão.', 'Sobe até ficar direito, com a barra junto às pernas.', 'Desce devagar até a barra tocar no chão.'],
    erro: 'Arredondar as costas para chegar à barra.',
    ben: 'Carrega os quadríceps com o tronco mais direito do que no levantamento terra.'
  },
  'agachamento-afundo-barra': {
    alvo: 'Quadríceps',
    equip: 'Barra olímpica',
    pos: 'Barra apoiada no trapézio, pés afastados à frente e atrás, calcanhar de trás levantado.',
    con: 'Empurra com o pé da frente e sobe sem mexer os pés.',
    exc: 'Dobra os dois joelhos e desce o joelho de trás em direção ao chão.',
    passos: ['Coloca a barra nas costas e dá um passo largo para trás.', 'Desce na vertical dobrando os dois joelhos.', 'Para com o joelho de trás perto do chão.', 'Sobe pelo pé da frente e troca de lado no fim da série.'],
    erro: 'Pés em linha, como num arame, o que tira o equilíbrio.',
    ben: 'Força unilateral das pernas com carga alta e menos exigência de equilíbrio que a passada.'
  },
  'z-press-barra': {
    alvo: 'Deltoide Anterior',
    equip: 'Barra olímpica e rack',
    pos: 'Sentado no chão dentro do rack, pernas esticadas em V, barra apoiada à frente dos ombros.',
    con: 'Empurra a barra na vertical até esticar os braços, com a cabeça a recuar um pouco para a barra passar.',
    exc: 'Desce a barra devagar até à frente dos ombros, sem inclinar o tronco para trás.',
    passos: ['Senta-te no chão com as pernas em V e o tronco direito.', 'Tira a barra do rack para a frente dos ombros.', 'Empurra a barra acima da cabeça.', 'Desce controlado até aos ombros.'],
    erro: 'Inclinar o tronco para trás para ajudar a barra a subir.',
    ben: 'Ombros e tronco fortes sem ajuda das pernas nem da lombar.'
  },
  'bradford-press-barra': {
    alvo: 'Deltoide Anterior',
    equip: 'Barra olímpica',
    pos: 'Em pé, barra à frente dos ombros, mãos um pouco mais afastadas que os ombros.',
    con: 'Empurra a barra só até passar por cima da cabeça.',
    exc: 'Desce a barra por trás da cabeça até à altura das orelhas e volta à frente pelo mesmo caminho.',
    passos: ['Barra à frente dos ombros e abdómen firme.', 'Sobe a barra só até passar a cabeça.', 'Desce por trás até à altura das orelhas.', 'Sobe de novo e desce à frente: é uma repetição.'],
    erro: 'Usar carga alta e esticar os braços por completo no topo.',
    ben: 'Tensão contínua nos ombros com cargas leves.'
  },
  'supino-guilhotina-barra': {
    alvo: 'Peitoral Superior',
    equip: 'Barra olímpica e banco',
    pos: 'Deitado no banco, pega larga e pronada com os polegares à volta da barra.',
    con: 'Empurra a barra para cima até esticar os braços.',
    exc: 'Desce a barra com os cotovelos abertos até logo abaixo das clavículas.',
    passos: ['Deita-te e aproxima as omoplatas.', 'Tira a barra por cima da parte alta do peito.', 'Desce com os cotovelos abertos até perto das clavículas.', 'Sobe antes de chegar perto do pescoço.'],
    erro: 'Usar carga alta ou pega sem polegar.',
    ben: 'Ênfase na parte alta do peito; pede carga leve e muito controlo.'
  },
  'remada-deltoide-posterior-barra': {
    alvo: 'Deltoide Posterior',
    equip: 'Barra olímpica',
    pos: 'Inclinado à frente pelo quadril, costas direitas, barra pendurada com pega larga.',
    con: 'Puxa a barra até à parte alta do peito com os cotovelos bem abertos.',
    exc: 'Estica os braços devagar mantendo o ângulo do tronco.',
    passos: ['Inclina o tronco com as costas direitas.', 'Agarra a barra com pega larga.', 'Puxa abrindo os cotovelos para os lados.', 'Desce devagar até esticar os braços.'],
    erro: 'Endireitar o tronco a cada repetição para puxar mais carga.',
    ben: 'Trabalha a parte de trás do ombro, muitas vezes esquecida.'
  },
  'rollout-barra': {
    alvo: 'Reto Abdominal',
    equip: 'Barra com anilhas redondas',
    pos: 'Ajoelhado atrás da barra, mãos à largura dos ombros por baixo dos ombros.',
    con: 'Pressiona a barra para baixo e puxa-a de volta com o abdómen e as costas.',
    exc: 'Rola a barra para a frente até onde consegues manter as costas direitas.',
    passos: ['Ajoelha-te e agarra a barra.', 'Contrai abdómen e glúteos.', 'Rola a barra para a frente devagar.', 'Volta puxando com o abdómen.'],
    erro: 'Deixar a lombar afundar no fim do percurso.',
    ben: 'Um dos exercícios mais fortes para o abdómen resistir à extensão.'
  },
  'triceps-frances-em-pe-barra': {
    alvo: 'Tríceps Braquial',
    equip: 'Barra olímpica ou EZ',
    pos: 'Em pé, barra acima da cabeça com pega à largura dos ombros, braços junto às orelhas.',
    con: 'Estica os cotovelos e leva a barra de volta acima da cabeça.',
    exc: 'Dobra os cotovelos e desce a barra por trás da cabeça até sentires o tríceps esticar.',
    passos: ['Sobe a barra acima da cabeça.', 'Mantém os braços junto às orelhas.', 'Desce a barra por trás da cabeça.', 'Estica os cotovelos sem mexer os braços.'],
    erro: 'Abrir os cotovelos para os lados.',
    ben: 'Trabalha a cabeça longa do tríceps em posição alongada.'
  },
  'landmine-press-unilateral': {
    alvo: 'Deltoide Anterior',
    equip: 'Barra presa num landmine',
    pos: 'De frente para a barra presa na ponta, ponta livre junto a um ombro.',
    con: 'Empurra a barra para cima e para a frente com um braço.',
    exc: 'Desce a ponta da barra de volta ao ombro.',
    passos: ['Segura a ponta da barra junto ao ombro.', 'Contrai o tronco.', 'Empurra para cima e para a frente.', 'Volta ao ombro e troca de lado no fim da série.'],
    erro: 'Rodar o tronco ou inclinar para trás.',
    ben: 'Empurrar acima da cabeça com um ângulo mais amigo do ombro.'
  },
  'jefferson-curl-barra': {
    alvo: 'Isquiotibiais',
    equip: 'Barra leve e caixa',
    pos: 'Em pé numa caixa, pés juntos e joelhos esticados, barra leve à frente das coxas.',
    con: 'Sobe desenrolando a coluna de baixo para cima até ficar direito.',
    exc: 'Enrola a coluna para baixo vértebra a vértebra, com a barra a passar pelos pés.',
    passos: ['Sobe para a caixa com uma barra leve.', 'Encosta o queixo ao peito e enrola para baixo.', 'Faz uma pausa no fundo, a respirar.', 'Sobe desenrolando a coluna devagar.'],
    erro: 'Usar carga a sério ou descer depressa.',
    ben: 'Mobilidade da coluna e dos posteriores com carga muito leve e controlada.'
  },
  'agachamento-salto-barra': {
    alvo: 'Quadríceps',
    equip: 'Barra leve',
    pos: 'Em pé, barra leve nas costas, pés à largura dos ombros.',
    con: 'Desce rápido a um quarto ou meio agachamento e salta na vertical.',
    exc: 'Aterra suave nos dois pés, dobrando quadril e joelhos.',
    passos: ['Segura a barra firme contra as costas.', 'Desce rápido a meio agachamento.', 'Salta na vertical.', 'Aterra suave e prepara o salto seguinte.'],
    erro: 'Carga alta ou deixar a barra saltar nos ombros.',
    ben: 'Potência das pernas para desporto e sprint.'
  },
  'sumo-deadlift-high-pull-barra': {
    alvo: 'Trapézio',
    equip: 'Barra olímpica',
    pos: 'Base larga, pontas dos pés para fora, pega estreita por dentro dos joelhos.',
    con: 'Estica quadril e joelhos com força e puxa a barra até às clavículas com os cotovelos altos.',
    exc: 'Desce a barra às ancas e leva-a ao chão dobrando o quadril.',
    passos: ['Coloca-te sobre a barra com base larga.', 'Empurra o chão e estica o quadril.', 'Encolhe os ombros e puxa os cotovelos para cima.', 'Desce a barra controlada até ao chão.'],
    erro: 'Puxar com os braços antes de esticar o quadril.',
    ben: 'Potência de corpo inteiro, muito usado em treino funcional.'
  },
  'remada-caiaque-polia': {
    alvo: 'Grande Dorsal',
    equip: 'Polia alta e barra reta',
    pos: 'De frente para a polia alta, pega larga na barra, braços à frente e joelhos soltos.',
    con: 'Leva uma ponta da barra até junto da anca, rodando o peito para esse lado.',
    exc: 'Sobe a barra controlada e alterna de lado, como a remar.',
    passos: ['Agarra a barra com pega larga.', 'Puxa uma ponta até à anca rodando o tronco.', 'Volta ao centro controlado.', 'Repete para o outro lado.'],
    erro: 'Dar esticões à barra em vez de rodar o tronco.',
    ben: 'Dorsais e rotação do tronco no mesmo movimento.'
  },
  'puxada-cruzada-polia': {
    alvo: 'Grande Dorsal',
    equip: 'Duas polias altas',
    pos: 'Em pé entre duas polias altas, uma pega em cada mão acima dos ombros.',
    con: 'Puxa os cotovelos para baixo até às costelas, com as pegas junto às ancas.',
    exc: 'Deixa os braços subir e abrir até esticarem.',
    passos: ['Agarra as duas pegas com os braços em cima.', 'Contrai o abdómen.', 'Puxa os cotovelos até às costelas.', 'Volta a subir devagar.'],
    erro: 'Encolher os ombros em direção às orelhas.',
    ben: 'Puxada com percurso livre que respeita o ângulo natural dos ombros.'
  },
  'rosca-arrastada-polia': {
    alvo: 'Bíceps Braquial',
    equip: 'Polia baixa e barra',
    pos: 'De frente para a polia baixa, barra com palmas para cima junto às coxas.',
    con: 'Leva os cotovelos para trás enquanto dobras os braços, com a barra a subir encostada ao tronco.',
    exc: 'Estica os braços pelo mesmo caminho junto ao corpo.',
    passos: ['Segura a barra junto às coxas.', 'Leva os cotovelos para trás.', 'Sobe a barra encostada ao tronco.', 'Desce pelo mesmo caminho.'],
    erro: 'Balançar o tronco para trás.',
    ben: 'Ênfase na cabeça longa do bíceps, com o ombro em extensão.'
  },
  'rosca-polia-alta-duplo-biceps': {
    alvo: 'Bíceps Braquial',
    equip: 'Duas polias altas',
    pos: 'Entre duas polias altas, uma pega em cada mão, braços abertos à altura dos ombros e palmas para cima.',
    con: 'Dobra os cotovelos e leva as mãos às têmporas.',
    exc: 'Estica os braços devagar para os lados.',
    passos: ['Abre os braços à altura dos ombros.', 'Mantém os cotovelos nessa altura.', 'Dobra os braços até às têmporas.', 'Estica devagar.'],
    erro: 'Deixar os cotovelos descer ou inclinar o tronco.',
    ben: 'Bíceps com o braço elevado, um ângulo diferente da rosca comum.'
  },
  'triceps-cruzado-polia': {
    alvo: 'Tríceps Braquial',
    equip: 'Duas polias à altura dos ombros',
    pos: 'De frente para as polias, braços cruzados a segurar o cabo do lado oposto em cada mão.',
    con: 'Estica os cotovelos para baixo e para fora até os braços ficarem esticados.',
    exc: 'Dobra os cotovelos devagar e volta com as mãos à frente do peito.',
    passos: ['Cruza os braços e agarra os cabos.', 'Dá um passo atrás.', 'Estica os cotovelos para fora.', 'Volta devagar à frente do peito.'],
    erro: 'Inclinar o tronco sobre os cabos para terminar.',
    ben: 'Trabalha a cabeça lateral do tríceps com tensão constante.'
  },
  'abdominal-invertido-polia': {
    alvo: 'Reto Abdominal',
    equip: 'Polia baixa e corda',
    pos: 'Deitado de costas com os pés virados para a polia baixa, corda entre as pernas segura acima do peito.',
    con: 'Enrola a bacia e leva os joelhos ao peito.',
    exc: 'Desenrola e estica as pernas em direção à polia, sem arquear a lombar.',
    passos: ['Deita-te com a corda entre as pernas.', 'Dobra os joelhos.', 'Enrola a bacia e traz os joelhos ao peito.', 'Volta devagar.'],
    erro: 'Balançar as pernas em vez de enrolar a bacia.',
    ben: 'Parte baixa do abdómen com carga que se pode progredir.'
  },
  'agachamento-com-remada-polia': {
    alvo: 'Quadríceps',
    equip: 'Polia à altura da cintura',
    pos: 'De frente para a polia, pés à largura dos ombros, pega com os braços esticados.',
    con: 'Sobe do agachamento e puxa a pega até às costelas.',
    exc: 'Estica os braços e desce para o agachamento seguinte.',
    passos: ['Agacha com os braços esticados à frente.', 'Empurra o chão para subir.', 'Puxa a pega às costelas ao chegar em cima.', 'Estica os braços ao descer.'],
    erro: 'Inclinar o tronco para trás na remada.',
    ben: 'Pernas e costas num só movimento, bom para circuitos.'
  },
  'crucifixo-invertido-curvado-polia': {
    alvo: 'Deltoide Posterior',
    equip: 'Duas polias baixas',
    pos: 'Entre duas polias baixas, cabos cruzados, tronco inclinado à frente com as costas direitas.',
    con: 'Abre os braços para os lados até ficarem alinhados com as costas.',
    exc: 'Volta devagar com as mãos por baixo do peito.',
    passos: ['Agarra os cabos cruzados.', 'Inclina o tronco com as costas direitas.', 'Abre os braços para os lados.', 'Fecha devagar sem bater os pesos.'],
    erro: 'Levantar o tronco enquanto abres os braços.',
    ben: 'Deltoide posterior com tensão em todo o percurso.'
  },
  'elevacao-pernas-cadeira-romana': {
    alvo: 'Reto Abdominal',
    equip: 'Cadeira romana',
    pos: 'Antebraços nos apoios, costas encostadas e pernas penduradas.',
    con: 'Sobe as pernas juntas até à altura do quadril.',
    exc: 'Desce as pernas devagar até ficarem paradas.',
    passos: ['Apoia os antebraços e encosta as costas.', 'Deixa as pernas penduradas.', 'Sobe as pernas até ao quadril.', 'Desce sem balançar.'],
    erro: 'Balançar as pernas para ganhar impulso.',
    ben: 'Abdómen e flexores do quadril com o tronco apoiado.'
  },
  'rosca-scott-martelo-halteres': {
    alvo: 'Braquial',
    equip: 'Banco Scott e halteres',
    pos: 'Sentado no banco Scott, braços no apoio, halteres com os polegares para cima.',
    con: 'Dobra os cotovelos e leva os halteres aos ombros.',
    exc: 'Desce até os braços ficarem quase esticados.',
    passos: ['Apoia os braços no banco.', 'Segura os halteres com os polegares para cima.', 'Sobe até aos ombros.', 'Desce devagar.'],
    erro: 'Tirar os braços do apoio para subir.',
    ben: 'Braquial e antebraço, que dão espessura ao braço.'
  },
  'abdominal-ghd': {
    alvo: 'Reto Abdominal',
    equip: 'Banco GHD',
    pos: 'Sentado no GHD com os pés presos nos rolos e o quadril um pouco à frente do apoio.',
    con: 'Estica os joelhos com força e dobra o tronco para a frente até tocar nos pés.',
    exc: 'Desce o tronco para trás, passando a horizontal, até onde for confortável.',
    passos: ['Prende os pés e senta-te no apoio.', 'Desce o tronco para trás devagar.', 'Chega às mãos no chão ou ao teu limite.', 'Sobe com força até aos pés.'],
    erro: 'Fazer muitas repetições logo na primeira vez.',
    ben: 'Abdómen e flexores do quadril em percurso total; muito exigente.'
  },
  'rotacao-tronco-maquina': {
    alvo: 'Oblíquos',
    equip: 'Máquina de rotação',
    pos: 'Sentado na máquina com as pernas presas e o peito contra os apoios.',
    con: 'Roda o quadril e a parte de baixo do tronco contra a resistência.',
    exc: 'Volta devagar ao ângulo inicial e depois troca de lado.',
    passos: ['Ajusta o assento para um lado.', 'Agarra as pegas e fixa os ombros.', 'Roda com os oblíquos.', 'Volta devagar e troca de lado.'],
    erro: 'Puxar com os braços em vez de rodar o tronco.',
    ben: 'Oblíquos com carga controlada e segura.'
  },
  'elevacao-pernas-paralelas': {
    alvo: 'Reto Abdominal',
    equip: 'Paralelas',
    pos: 'Apoiado nas paralelas com os braços esticados e as pernas penduradas.',
    con: 'Sobe as pernas à frente enrolando a bacia.',
    exc: 'Desce as pernas devagar até à vertical.',
    passos: ['Sobe para as paralelas com os braços esticados.', 'Contrai o abdómen.', 'Sobe as pernas enrolando a bacia.', 'Desce sem balançar.'],
    erro: 'Deixar os ombros afundar em direção às orelhas.',
    ben: 'Abdómen e estabilidade dos ombros ao mesmo tempo.'
  },
  'afundo-velocista-smith': {
    alvo: 'Glúteo Máximo',
    equip: 'Máquina Smith',
    pos: 'Barra do Smith nas costas, um pé à frente e o calcanhar de trás levantado.',
    con: 'Empurra com o pé da frente e sobe, levantando a perna de trás do chão.',
    exc: 'Volta a pôr a ponta do pé de trás no chão e desce para o afundo.',
    passos: ['Coloca a barra nas costas e solta os ganchos.', 'Desce com o tronco ligeiramente inclinado.', 'Sobe e leva o joelho de trás à frente.', 'Volta ao afundo e troca de lado no fim.'],
    erro: 'Pés em linha, o que tira o equilíbrio.',
    ben: 'Força unilateral com o padrão da passada de corrida.'
  },
  'mergulho-barra-reta': {
    alvo: 'Peitoral Maior',
    equip: 'Barra horizontal à altura do quadril',
    pos: 'Apoiado em cima de uma barra horizontal, braços esticados e pernas um pouco à frente.',
    con: 'Empurra a barra para baixo até esticar os braços.',
    exc: 'Dobra os cotovelos e desce o peito em direção à barra.',
    passos: ['Sobe para a barra com os braços esticados.', 'Inclina o peito um pouco à frente.', 'Desce até os braços ficarem paralelos ao chão.', 'Empurra para voltar acima.'],
    erro: 'Encolher os ombros em direção às orelhas.',
    ben: 'Peito e tríceps com o peso do corpo, passo para o muscle-up.'
  },
  'corda-naval-ondas-duplas': {
    alvo: 'Deltoide Anterior',
    equip: 'Corda naval',
    pos: 'Em meio agachamento de frente para a âncora, uma ponta da corda em cada mão.',
    con: 'Sobe e desce os dois braços juntos com força.',
    exc: 'Mantém o ritmo contínuo durante o tempo da série.',
    passos: ['Agarra as duas pontas da corda.', 'Fica em meio agachamento com o peito alto.', 'Bate os braços juntos para cima e para baixo.', 'Mantém o ritmo até ao fim do tempo.'],
    erro: 'Balançar o tronco para a frente e para trás.',
    ben: 'Cardio intenso com baixo impacto nas articulações.'
  },
  // ── Lote de 2026-12-09: Casa com material ──
  'agachamento-bulgaro-banco-peso-corporal': {
    alvo: 'Quadríceps',
    equip: 'Banco, cadeira ou sofá',
    pos: 'De costas para um banco, peito do pé de trás apoiado nele e pé da frente bem à frente.',
    con: 'Empurra com o pé da frente e sobe.',
    exc: 'Dobra o joelho da frente e desce o joelho de trás em direção ao chão.',
    passos: ['Apoia o pé de trás no banco.', 'Afasta o pé da frente o suficiente.', 'Desce na vertical.', 'Sobe pelo pé da frente e troca de lado no fim.'],
    erro: 'Pé da frente demasiado perto, com o calcanhar a levantar.',
    ben: 'Força e equilíbrio de cada perna sem precisar de pesos.'
  },
  'subida-caixa-peso-corporal': {
    alvo: 'Quadríceps',
    equip: 'Caixa ou degrau firme',
    pos: 'De frente para uma caixa firme, pés à largura do quadril.',
    con: 'Empurra com o pé que está na caixa e sobe até esticar joelho e quadril.',
    exc: 'Desce o pé de trás devagar até ao chão.',
    passos: ['Põe o pé inteiro em cima da caixa.', 'Empurra com essa perna para subir.', 'Fica direito em cima da caixa.', 'Desce devagar e troca de perna no fim.'],
    erro: 'Dar impulso com o pé que está no chão.',
    ben: 'Força das pernas com transferência direta para escadas e corrida.'
  },
  'subida-lateral-caixa': {
    alvo: 'Glúteo Médio',
    equip: 'Caixa ou degrau firme',
    pos: 'De lado para a caixa, pé mais próximo apoiado em cima.',
    con: 'Empurra com o pé de cima e sobe até ficar direito.',
    exc: 'Desce o pé de baixo devagar até ao chão.',
    passos: ['Coloca-te de lado e põe um pé na caixa.', 'Inclina um pouco o tronco sobre esse pé.', 'Sobe sem saltar com o outro pé.', 'Desce devagar e troca de lado no fim.'],
    erro: 'Deixar o joelho de cima cair para dentro.',
    ben: 'Glúteo médio e estabilidade do joelho no plano lateral.'
  },
  'descida-unilateral-degrau': {
    alvo: 'Quadríceps',
    equip: 'Degrau ou caixa baixa',
    pos: 'De lado na beira de um degrau baixo, um pé apoiado e o outro no ar.',
    con: 'Empurra com o pé de apoio e volta a ficar direito.',
    exc: 'Dobra o joelho de apoio e desce até o calcanhar livre tocar de leve no chão.',
    passos: ['Fica na beira do degrau num pé.', 'Mantém a bacia nivelada.', 'Desce devagar até tocar com o calcanhar.', 'Sobe sem apoiar o outro pé e troca no fim.'],
    erro: 'Pôr peso no pé que toca no chão.',
    ben: 'Controlo do joelho; usado na prevenção e no regresso de lesões.'
  },
  'hip-thrust-peso-corporal': {
    alvo: 'Glúteo Máximo',
    equip: 'Banco ou sofá',
    pos: 'Sentado no chão com a parte alta das costas apoiada na beira de um banco, pés no chão.',
    con: 'Empurra pelos calcanhares e sobe o quadril até tronco e coxas ficarem alinhados.',
    exc: 'Desce o quadril devagar em direção ao chão.',
    passos: ['Apoia as costas na beira do banco.', 'Pés à largura do quadril.', 'Sobe o quadril pelos calcanhares.', 'Aperta os glúteos no topo e desce.'],
    erro: 'Arquear a lombar no topo em vez de usar os glúteos.',
    ben: 'Ativação forte dos glúteos sem material de ginásio.'
  },
  'hip-thrust-unilateral-peso-corporal': {
    alvo: 'Glúteo Máximo',
    equip: 'Banco ou sofá',
    pos: 'Costas na beira de um banco, um pé no chão e o outro joelho levantado.',
    con: 'Empurra pelo calcanhar de apoio e estica o quadril.',
    exc: 'Desce o quadril devagar.',
    passos: ['Apoia as costas no banco.', 'Levanta um joelho.', 'Sobe o quadril pelo pé de apoio.', 'Desce devagar e troca de perna no fim.'],
    erro: 'Deixar o lado da perna levantada cair.',
    ben: 'Glúteos com carga alta sem pesos e correção de diferenças entre lados.'
  },
  'ponte-gluteos-pes-no-banco': {
    alvo: 'Glúteo Máximo',
    equip: 'Banco, cadeira ou sofá',
    pos: 'Deitado de costas, calcanhares em cima do banco e joelhos dobrados a cerca de 90 graus.',
    con: 'Empurra pelos calcanhares e sobe o quadril até ombros, quadril e joelhos ficarem em linha.',
    exc: 'Desce o quadril devagar ao chão.',
    passos: ['Deita-te com os calcanhares no banco.', 'Contrai o abdómen.', 'Sobe o quadril.', 'Aperta os glúteos no topo e desce.'],
    erro: 'Subir demais e arquear a lombar.',
    ben: 'Ponte com mais percurso e mais trabalho dos posteriores.'
  },
  'elevacao-quadril-degrau-hip-hike': {
    alvo: 'Glúteo Médio',
    equip: 'Degrau ou caixa baixa',
    pos: 'De lado na beira de um degrau, perna de apoio esticada e a outra pendurada.',
    con: 'Contrai a anca da perna de apoio e sobe o lado solto da bacia.',
    exc: 'Deixa o lado solto da bacia descer devagar.',
    passos: ['Fica num pé na beira do degrau.', 'Mãos na cintura e ombros nivelados.', 'Deixa a bacia descer do lado solto.', 'Sobe-a com a anca de apoio e troca no fim.'],
    erro: 'Inclinar o tronco para levantar a bacia.',
    ben: 'Glúteo médio, importante para corredores e para os joelhos.'
  },
  'barra-fixa-arqueiro': {
    alvo: 'Grande Dorsal',
    equip: 'Barra fixa',
    pos: 'Pendurado na barra com pega larga e braços esticados.',
    con: 'Puxa o peito em direção a uma mão enquanto o outro braço estica ao longo da barra.',
    exc: 'Desce devagar ao centro e repete para o outro lado.',
    passos: ['Agarra a barra com pega larga.', 'Puxa o peito para uma mão.', 'Estica o outro braço ao longo da barra.', 'Desce ao centro e alterna.'],
    erro: 'Balançar as pernas para ajudar.',
    ben: 'Passo intermédio para a barra fixa a um braço.'
  },
  'barra-fixa-ate-ao-peito': {
    alvo: 'Grande Dorsal',
    equip: 'Barra fixa',
    pos: 'Pendurado com pega pronada um pouco mais larga que os ombros.',
    con: 'Puxa os cotovelos para baixo e para trás até o peito tocar na barra.',
    exc: 'Desce controlado até esticar os braços.',
    passos: ['Pendura-te com os braços esticados.', 'Baixa as omoplatas.', 'Puxa até o peito tocar na barra.', 'Desce devagar.'],
    erro: 'Esticar o pescoço em vez de puxar mais alto.',
    ben: 'Mais percurso que a barra fixa normal, mais costas.'
  },
  'barra-fixa-negativa': {
    alvo: 'Grande Dorsal',
    equip: 'Barra fixa e um apoio para subir',
    pos: 'Por baixo da barra, sobe com um salto ou um apoio até o queixo passar a barra.',
    con: 'Não há subida: começa em cima com a ajuda do salto ou do apoio.',
    exc: 'Desce o mais devagar possível até esticar os braços.',
    passos: ['Sobe até ao topo com um salto.', 'Faz uma pausa com o peito alto.', 'Desce em 3 a 5 segundos.', 'Volta ao chão e repete.'],
    erro: 'Cair depressa na segunda metade da descida.',
    ben: 'A melhor forma de chegar à primeira barra fixa.'
  },
  'suspensao-ativa-barra': {
    alvo: 'Grande Dorsal',
    equip: 'Barra fixa',
    pos: 'Pendurado na barra com pega à largura dos ombros e braços esticados.',
    con: 'Puxa as omoplatas para baixo sem dobrar os cotovelos.',
    exc: 'Mantém a posição durante o tempo e depois relaxa.',
    passos: ['Pendura-te com os braços esticados.', 'Baixa as omoplatas, longe das orelhas.', 'Mantém pernas juntas e abdómen firme.', 'Aguenta o tempo e desce.'],
    erro: 'Dobrar os cotovelos em vez de baixar as omoplatas.',
    ben: 'Pega, ombros e base para a barra fixa.'
  },
  'remada-gorila-kettlebell': {
    alvo: 'Grande Dorsal',
    equip: 'Dois kettlebells',
    pos: 'Dois kettlebells entre os pés afastados, tronco inclinado pelo quadril, uma mão em cada pega.',
    con: 'Puxa um kettlebell até à anca enquanto empurras o outro contra o chão.',
    exc: 'Pousa o kettlebell e troca de mão.',
    passos: ['Inclina o tronco com as costas direitas.', 'Agarra os dois kettlebells.', 'Puxa um até à anca.', 'Pousa e alterna.'],
    erro: 'Rodar o tronco ao puxar.',
    ben: 'Costas e estabilidade do tronco em simultâneo.'
  },
  'desenvolvimento-bottoms-up-kettlebell': {
    alvo: 'Deltoide Anterior',
    equip: 'Kettlebell leve',
    pos: 'Em pé, kettlebell virado ao contrário em cima do punho, à altura do ombro.',
    con: 'Empurra o kettlebell na vertical acima da cabeça, mantendo-o equilibrado.',
    exc: 'Desce devagar até ao ombro.',
    passos: ['Segura o kettlebell com o fundo para cima.', 'Cotovelo por baixo do punho.', 'Empurra acima da cabeça.', 'Desce devagar e troca de braço no fim.'],
    erro: 'Usar a carga do desenvolvimento normal.',
    ben: 'Estabilidade do ombro e força de pega.'
  },
  'caminhada-rack-kettlebells': {
    alvo: 'Core',
    equip: 'Dois kettlebells',
    pos: 'Dois kettlebells à frente dos ombros, punhos junto às clavículas.',
    con: 'Caminha em frente com passos firmes e o tronco direito.',
    exc: 'Para no fim da distância e pousa os kettlebells.',
    passos: ['Leva os kettlebells à frente dos ombros.', 'Contrai o abdómen.', 'Caminha com o tronco direito.', 'Para e pousa com cuidado.'],
    erro: 'Inclinar o tronco para trás com o peso.',
    ben: 'Tronco forte e postura sob carga.'
  },
  'caminhada-kettlebell-acima-cabeca': {
    alvo: 'Deltoide Anterior',
    equip: 'Kettlebell',
    pos: 'Kettlebell acima da cabeça com o braço esticado, bíceps junto à orelha.',
    con: 'Caminha com passos firmes mantendo o kettlebell sobre o ombro.',
    exc: 'Para, desce o kettlebell e troca de braço.',
    passos: ['Sobe o kettlebell acima da cabeça.', 'Estica bem o braço.', 'Caminha sem arquear a lombar.', 'Para e troca de braço.'],
    erro: 'Deixar o braço dobrar ou ir para a frente.',
    ben: 'Estabilidade do ombro e do tronco de um só lado.'
  },
  'high-pull-sumo-kettlebell': {
    alvo: 'Trapézio',
    equip: 'Kettlebell',
    pos: 'Base larga com as pontas dos pés para fora, kettlebell no chão entre os pés.',
    con: 'Estica quadril e joelhos e puxa o kettlebell até ao peito com os cotovelos altos.',
    exc: 'Desce o kettlebell e volta a dobrar o quadril.',
    passos: ['Dobra o quadril e agarra o kettlebell.', 'Empurra o chão e estica o quadril.', 'Puxa até ao peito com os cotovelos altos.', 'Desce controlado.'],
    erro: 'Puxar com os braços antes de esticar o quadril.',
    ben: 'Potência de corpo inteiro com um só kettlebell.'
  },
  'figura-8-kettlebell': {
    alvo: 'Core',
    equip: 'Kettlebell',
    pos: 'Pés afastados, meio agachamento com o tronco inclinado, kettlebell numa mão.',
    con: 'Passa o kettlebell entre as pernas para a outra mão, à volta de cada coxa.',
    exc: 'Continua o movimento em oito sem levantar o tronco.',
    passos: ['Fica em meio agachamento.', 'Passa o kettlebell por baixo de uma perna.', 'Recebe-o com a outra mão.', 'Continua em oito.'],
    erro: 'Arredondar a lombar ao passar o kettlebell.',
    ben: 'Coordenação, pega e tronco num exercício dinâmico.'
  },
  'devil-press-halteres': {
    alvo: 'Deltoide Anterior',
    equip: 'Dois halteres',
    pos: 'Mãos nos halteres no chão, à largura dos ombros.',
    con: 'Depois do burpee, balança os halteres entre as pernas e leva-os acima da cabeça com a força do quadril.',
    exc: 'Desce os halteres aos ombros e depois ao chão.',
    passos: ['Faz um burpee com as mãos nos halteres.', 'Salta com os pés para fora dos halteres.', 'Balança e leva os halteres acima da cabeça.', 'Desce-os ao chão para repetir.'],
    erro: 'Subir os halteres com a lombar em vez do quadril.',
    ben: 'Condicionamento de corpo inteiro muito intenso.'
  },
  'cuban-press-halteres': {
    alvo: 'Manguito Rotador',
    equip: 'Halteres leves',
    pos: 'Em pé, halteres à frente das coxas com as palmas para ti.',
    con: 'Sobe os cotovelos à altura dos ombros, roda os braços até as mãos apontarem para cima e empurra acima da cabeça.',
    exc: 'Desfaz o caminho: desce, roda para baixo e volta às coxas.',
    passos: ['Sobe os cotovelos à altura dos ombros.', 'Roda os antebraços para cima.', 'Empurra acima da cabeça.', 'Volta pelo mesmo caminho.'],
    erro: 'Deixar os cotovelos descer durante a rotação.',
    ben: 'Saúde do ombro e força dos rotadores externos.'
  },
  'rotacao-externa-deitado-lado-halter': {
    alvo: 'Infraespinhal',
    equip: 'Halter leve',
    pos: 'Deitado de lado, cotovelo de cima dobrado a 90 graus e encostado às costelas.',
    con: 'Roda o ombro para fora e sobe o halter em direção ao teto.',
    exc: 'Desce o halter devagar até à frente da barriga.',
    passos: ['Deita-te de lado com a cabeça apoiada.', 'Encosta o cotovelo às costelas.', 'Roda o braço para cima.', 'Desce devagar e troca de lado no fim.'],
    erro: 'Rodar o tronco para trás para subir mais.',
    ben: 'Fortalece o manguito rotador e protege o ombro.'
  },
  'crucifixo-no-chao-halteres': {
    alvo: 'Peitoral Maior',
    equip: 'Halteres',
    pos: 'Deitado no chão, joelhos dobrados, halteres acima do peito com as palmas viradas uma para a outra.',
    con: 'Fecha os braços num arco largo até os halteres voltarem acima do peito.',
    exc: 'Abre os braços até a parte de trás dos braços tocar de leve no chão.',
    passos: ['Deita-te com os halteres acima do peito.', 'Dobra um pouco os cotovelos.', 'Abre os braços até tocar no chão.', 'Fecha pelo mesmo arco.'],
    erro: 'Transformar o crucifixo num supino, dobrando mais os cotovelos.',
    ben: 'Peito em casa, com o chão a proteger o ombro no fim do percurso.'
  },
  'burpee-halteres': {
    alvo: 'Peitoral Maior',
    equip: 'Halteres de lados planos',
    pos: 'Em pé com um halter em cada mão ao lado do corpo.',
    con: 'Faz a flexão, traz os pés aos halteres e sobe até ficar direito.',
    exc: 'Agacha, pousa os halteres e leva os pés atrás para a prancha.',
    passos: ['Agacha e pousa os halteres.', 'Leva os pés atrás para a prancha.', 'Faz uma flexão.', 'Traz os pés e levanta-te com os halteres.'],
    erro: 'Deixar a lombar afundar na prancha.',
    ben: 'Condicionamento e força de corpo inteiro.'
  },
  'burpee-salto-caixa': {
    alvo: 'Quadríceps',
    equip: 'Caixa firme',
    pos: 'De frente para uma caixa firme, com espaço para o burpee.',
    con: 'Depois do burpee, salta com os dois pés para cima da caixa.',
    exc: 'Desce da caixa um pé de cada vez.',
    passos: ['Faz um burpee à frente da caixa.', 'Levanta-te e balança os braços.', 'Salta para a caixa.', 'Desce a pé, um pé de cada vez.'],
    erro: 'Saltar para trás da caixa já cansado.',
    ben: 'Potência e condicionamento num só exercício.'
  },
  'agachamento-espanhol-elastico': {
    alvo: 'Quadríceps',
    equip: 'Elástico forte preso a um ponto fixo',
    pos: 'Elástico preso à altura dos joelhos e passado por trás deles, corpo inclinado para trás contra ele.',
    con: 'Empurra o chão e sobe, mantendo a tensão no elástico.',
    exc: 'Desce com as canelas verticais até as coxas ficarem quase paralelas ao chão.',
    passos: ['Passa o elástico por trás dos joelhos.', 'Dá um passo atrás para o esticar.', 'Desce com as canelas verticais.', 'Sobe pelos pés.'],
    erro: 'Usar um elástico fino que não segura o peso.',
    ben: 'Quadríceps com pouca carga no joelho; usado em tendinopatias.'
  },
  'marcha-elastico-flexores-quadril': {
    alvo: 'Flexores do Quadril',
    equip: 'Mini elástico',
    pos: 'Em pé com um mini elástico à volta dos dois pés.',
    con: 'Sobe um joelho acima da altura do quadril contra o elástico.',
    exc: 'Desce o pé devagar e troca de perna.',
    passos: ['Coloca o elástico nos pés.', 'Fica direito com o abdómen firme.', 'Sobe um joelho.', 'Desce devagar e alterna.'],
    erro: 'Inclinar o tronco para trás para subir mais.',
    ben: 'Flexores do quadril fortes, úteis para a corrida e o sprint.'
  },
  'soco-serratil-elastico': {
    alvo: 'Serrátil Anterior',
    equip: 'Elástico preso atrás',
    pos: 'De costas para o ponto de fixação, braço esticado à frente à altura do ombro.',
    con: 'Leva a omoplata para a frente para o braço chegar mais longe.',
    exc: 'Deixa a omoplata voltar devagar ao lugar.',
    passos: ['Segura o elástico com o braço esticado.', 'Mantém o cotovelo trancado.', 'Empurra o ombro para a frente.', 'Volta devagar e troca de lado.'],
    erro: 'Dobrar o cotovelo e transformar em supino.',
    ben: 'Serrátil e omoplatas estáveis, bons para os ombros.'
  },
  'stiff-elastico': {
    alvo: 'Isquiotibiais',
    equip: 'Elástico',
    pos: 'Em pé em cima do elástico, pontas nas mãos ao lado das coxas.',
    con: 'Aperta glúteos e posteriores e leva o quadril à frente até ficares direito.',
    exc: 'Dobra pelo quadril até sentires os posteriores esticar.',
    passos: ['Pisa o elástico e agarra as pontas.', 'Joelhos ligeiramente dobrados.', 'Inclina pelo quadril.', 'Sobe apertando os glúteos.'],
    erro: 'Transformar a descida num agachamento.',
    ben: 'Posteriores e padrão de dobrar o quadril em casa.'
  },
  'supino-elastico': {
    alvo: 'Peitoral Maior',
    equip: 'Elástico e banco',
    pos: 'Deitado num banco com o elástico passado por trás das costas ou por baixo do banco.',
    con: 'Empurra as mãos para cima até esticar os braços.',
    exc: 'Desce as mãos à altura do peito contra a força do elástico.',
    passos: ['Passa o elástico e deita-te.', 'Mãos ao lado do peito, cotovelos a 45 graus.', 'Empurra para cima.', 'Desce devagar.'],
    erro: 'Deixar o elástico escorregar para o pescoço.',
    ben: 'Supino em casa com resistência que aumenta no fim.'
  },
  'rosca-alternada-elastico': {
    alvo: 'Bíceps Braquial',
    equip: 'Elástico',
    pos: 'Em pé em cima do elástico, uma ponta em cada mão com as palmas para a frente.',
    con: 'Dobra um braço e leva a mão ao ombro.',
    exc: 'Desce devagar e faz o outro braço.',
    passos: ['Pisa o elástico.', 'Cotovelos junto ao corpo.', 'Sobe uma mão ao ombro.', 'Desce e alterna.'],
    erro: 'Balançar o tronco no topo.',
    ben: 'Bíceps em casa sem halteres.'
  },
  'arremesso-rotacional-bola-medicinal': {
    alvo: 'Oblíquos',
    equip: 'Bola medicinal (slam ball)',
    pos: 'Pés um pouco mais largos que os ombros, bola junto a uma anca.',
    con: 'Leva a bola num arco por cima da cabeça e atira-a com força ao chão do outro lado.',
    exc: 'Apanha a bola e repete para o lado oposto.',
    passos: ['Segura a bola junto à anca.', 'Leva-a num arco por cima da cabeça.', 'Atira-a ao chão do outro lado.', 'Apanha e alterna.'],
    erro: 'Usar uma bola que ressalta para a cara.',
    ben: 'Potência de rotação para desportos de raquete e de contacto.'
  },
  'arremesso-bola-medicinal-para-tras': {
    alvo: 'Glúteo Máximo',
    equip: 'Bola medicinal e espaço livre',
    pos: 'Em pé com espaço livre atrás, bola à frente das coxas.',
    con: 'Estica quadril, joelhos e tornozelos com força e atira a bola alto para trás.',
    exc: 'Aterra equilibrado e vai buscar a bola.',
    passos: ['Confirma que não há ninguém atrás.', 'Dobra o quadril com a bola entre as pernas.', 'Estica tudo e atira por cima da cabeça.', 'Recupera a bola e repete.'],
    erro: 'Atirar com a lombar em vez do quadril.',
    ben: 'Potência de extensão do quadril, como no salto e no sprint.'
  },
  'salto-lateral-caixa': {
    alvo: 'Quadríceps',
    equip: 'Caixa firme e baixa',
    pos: 'De lado para uma caixa firme, pés à largura do quadril.',
    con: 'Desce rápido e salta para o lado para cima da caixa.',
    exc: 'Desce da caixa a pé para o mesmo lado.',
    passos: ['Fica de lado para a caixa.', 'Desce a um quarto de agachamento.', 'Salta para o lado para cima da caixa.', 'Desce a pé e troca de lado no fim.'],
    erro: 'Usar a caixa do salto frontal logo de início.',
    ben: 'Potência lateral para mudanças de direção.'
  },
  'queda-caixa-aterragem-unilateral': {
    alvo: 'Quadríceps',
    equip: 'Caixa baixa',
    pos: 'Em pé na beira de uma caixa baixa, de frente para espaço livre.',
    con: 'Estabiliza no pé de aterragem antes de pousar o outro.',
    exc: 'Deixa-te cair da caixa e aterra num pé, dobrando quadril e joelho.',
    passos: ['Sobe para uma caixa baixa.', 'Dá um passo em frente para cair.', 'Aterra num pé, suave.', 'Estabiliza e troca de lado no fim.'],
    erro: 'Deixar o joelho cair para dentro na aterragem.',
    ben: 'Treina a aterragem segura, chave na prevenção do ligamento cruzado.'
  },
  'stir-the-pot-bola-suica': {
    alvo: 'Reto Abdominal',
    equip: 'Bola suíça',
    pos: 'Prancha com os antebraços em cima de uma bola suíça e os pés afastados.',
    con: 'Faz pequenos círculos com os antebraços em cima da bola.',
    exc: 'Inverte o sentido dos círculos sem mexer o quadril.',
    passos: ['Apoia os antebraços na bola.', 'Fica em prancha com glúteos contraídos.', 'Faz círculos pequenos.', 'Troca o sentido a meio.'],
    erro: 'Deixar a lombar afundar ao alargar os círculos.',
    ben: 'Abdómen anti-rotação, mais difícil que a prancha.'
  },
  'pike-bola-suica': {
    alvo: 'Reto Abdominal',
    equip: 'Bola suíça',
    pos: 'Prancha alta com as mãos por baixo dos ombros e as canelas em cima da bola.',
    con: 'Sobe o quadril em direção ao teto e rola a bola para as mãos.',
    exc: 'Volta à prancha rolando a bola para trás.',
    passos: ['Põe as canelas na bola e fica em prancha.', 'Contrai o abdómen.', 'Sobe o quadril com as pernas esticadas.', 'Volta devagar à prancha.'],
    erro: 'Dobrar os joelhos e trazê-los ao peito.',
    ben: 'Abdómen e ombros num exercício avançado.'
  },
  'rolo-espuma-costas-altas': {
    alvo: 'Romboides',
    equip: 'Rolo de espuma',
    pos: 'Deitado de costas com o rolo atravessado a meio das costas, joelhos dobrados.',
    con: 'Rola devagar até à parte de cima das omoplatas.',
    exc: 'Volta a rolar até ao meio das costas.',
    passos: ['Coloca o rolo a meio das costas.', 'Cruza os braços sobre o peito.', 'Levanta o quadril.', 'Rola entre o meio das costas e as omoplatas.'],
    erro: 'Rolar a lombar ou o pescoço.',
    ben: 'Solta a parte alta das costas e ajuda a postura.'
  },
  'rolo-espuma-canela': {
    alvo: 'Tibial Anterior',
    equip: 'Rolo de espuma',
    pos: 'De gatas com o rolo por baixo da parte de fora da canela.',
    con: 'Rola do tornozelo até logo abaixo do joelho.',
    exc: 'Volta ao tornozelo e troca de perna no fim.',
    passos: ['Coloca o rolo debaixo da canela.', 'Roda a perna para ficar fora do osso.', 'Rola entre tornozelo e joelho.', 'Troca de perna.'],
    erro: 'Rolar em cima do osso da canela.',
    ben: 'Alivia o tibial, que fica tenso em corredores.'
  },
  'elevacao-joelhos-obliqua-barra-fixa': {
    alvo: 'Oblíquos',
    equip: 'Barra fixa',
    pos: 'Pendurado na barra com os braços esticados e as pernas juntas.',
    con: 'Sobe os joelhos dobrados em direção a um ombro.',
    exc: 'Desce as pernas ao centro e alterna de lado.',
    passos: ['Pendura-te na barra.', 'Sobe os joelhos para um ombro.', 'Desce ao centro.', 'Sobe para o outro ombro.'],
    erro: 'Rodar o corpo todo debaixo da barra.',
    ben: 'Oblíquos e pega com o corpo suspenso.'
  },
  // ── Lote de 2026-12-09: Casa sem material ──
  'agachamento-cossaco-peso-corporal': {
    alvo: 'Quadríceps',
    equip: 'Peso corporal',
    pos: 'Em pé com os pés muito afastados e as pontas ligeiramente para fora.',
    con: 'Empurra com a perna dobrada e volta ao centro.',
    exc: 'Leva o peso para um lado e agacha sobre esse pé, com a outra perna esticada.',
    passos: ['Afasta bem os pés.', 'Desce para um lado.', 'Mantém a outra perna esticada.', 'Volta ao centro e alterna.'],
    erro: 'Levantar o calcanhar da perna que agacha.',
    ben: 'Força e mobilidade da anca e dos adutores ao mesmo tempo.'
  },
  'agachamento-camarao': {
    alvo: 'Quadríceps',
    equip: 'Peso corporal',
    pos: 'Num pé, a segurar o outro pé atrás do glúteo com a mão do mesmo lado.',
    con: 'Empurra o chão e volta a ficar direito.',
    exc: 'Dobra o joelho de apoio e desce até o joelho de trás tocar de leve no chão.',
    passos: ['Segura um pé atrás do glúteo.', 'Estica o outro braço à frente.', 'Desce até o joelho tocar de leve.', 'Sobe e troca de perna no fim.'],
    erro: 'Deixar cair o peso em cima do joelho de trás.',
    ben: 'Força de uma perna ao nível do pistol, sem precisar de tanta mobilidade.'
  },
  'flexao-hindu': {
    alvo: 'Peitoral Maior',
    equip: 'Peso corporal',
    pos: 'Em V invertido, mãos um pouco mais largas que os ombros e quadril alto.',
    con: 'Estica os braços com o peito para a frente e volta a subir o quadril.',
    exc: 'Dobra os cotovelos e desliza o peito rente ao chão, para a frente.',
    passos: ['Começa em V invertido.', 'Desce o peito rente ao chão.', 'Sobe o peito esticando os braços.', 'Empurra de volta ao V.'],
    erro: 'Arquear a lombar com força no fim.',
    ben: 'Peito, ombros e mobilidade da coluna num movimento.'
  },
  'flexao-com-palma': {
    alvo: 'Peitoral Maior',
    equip: 'Peso corporal',
    pos: 'Prancha alta com as mãos um pouco mais largas que os ombros.',
    con: 'Empurra o chão com força, tira as mãos e bate uma palma.',
    exc: 'Aterra com os cotovelos dobrados e desce o peito.',
    passos: ['Começa em prancha alta.', 'Desce o peito.', 'Empurra com força e bate uma palma.', 'Aterra suave e repete.'],
    erro: 'Aterrar com os cotovelos trancados.',
    ben: 'Potência do tronco sem material.'
  },
  'flexao-com-prancha-lateral': {
    alvo: 'Peitoral Maior',
    equip: 'Peso corporal',
    pos: 'Prancha alta com as mãos um pouco mais largas que os ombros.',
    con: 'Depois da flexão, roda para uma prancha lateral com o braço apontado ao teto.',
    exc: 'Volta com a mão ao chão e faz outra flexão para o outro lado.',
    passos: ['Faz uma flexão.', 'Roda para um lado.', 'Aponta o braço de cima ao teto.', 'Volta e alterna o lado.'],
    erro: 'Rodar só os ombros e deixar a lombar cair.',
    ben: 'Peito e oblíquos em conjunto.'
  },
  'prancha-urso': {
    alvo: 'Reto Abdominal',
    equip: 'Peso corporal',
    pos: 'De gatas, mãos por baixo dos ombros, joelhos por baixo do quadril e dedos dos pés apoiados.',
    con: 'Levanta os joelhos alguns centímetros do chão.',
    exc: 'Mantém a posição a respirar e pousa os joelhos no fim.',
    passos: ['Fica de gatas.', 'Contrai o abdómen.', 'Levanta os joelhos do chão.', 'Aguenta o tempo e pousa.'],
    erro: 'Subir o quadril em vez de manter os joelhos baixos.',
    ben: 'Tronco e ombros com muito pouco impacto.'
  },
  'prancha-com-polichinelo': {
    alvo: 'Core',
    equip: 'Peso corporal',
    pos: 'Prancha alta com os pés juntos.',
    con: 'Salta com os pés para fora.',
    exc: 'Salta de volta com os pés juntos, sem parar.',
    passos: ['Fica em prancha alta.', 'Salta com os pés para fora.', 'Salta para juntar os pés.', 'Mantém o ritmo até ao fim do tempo.'],
    erro: 'Deixar o quadril subir e descer.',
    ben: 'Cardio e tronco sem sair do lugar.'
  },
  'escalador-cruzado': {
    alvo: 'Oblíquos',
    equip: 'Peso corporal',
    pos: 'Prancha alta com o corpo em linha.',
    con: 'Leva um joelho na diagonal em direção ao cotovelo contrário.',
    exc: 'Volta à prancha enquanto troca de perna.',
    passos: ['Fica em prancha alta.', 'Leva um joelho ao cotovelo contrário.', 'Volta e troca de perna.', 'Mantém o ritmo.'],
    erro: 'Deixar o quadril saltar com a velocidade.',
    ben: 'Cardio com ênfase nos oblíquos.'
  },
  'prancha-lateral-com-rotacao': {
    alvo: 'Oblíquos',
    equip: 'Peso corporal',
    pos: 'Prancha lateral no antebraço, braço de cima apontado ao teto.',
    con: 'Abre o peito e aponta o braço de novo ao teto.',
    exc: 'Passa o braço de cima por baixo do tronco, rodando o peito para o chão.',
    passos: ['Fica em prancha lateral.', 'Aponta o braço ao teto.', 'Passa-o por baixo do tronco.', 'Volta a abrir e troca de lado no fim.'],
    erro: 'Deixar o quadril descer ao rodar.',
    ben: 'Oblíquos e mobilidade da parte alta das costas.'
  },
  'prancha-lateral-descida-quadril': {
    alvo: 'Oblíquos',
    equip: 'Peso corporal',
    pos: 'Prancha lateral no antebraço, pés juntos e quadril alto.',
    con: 'Sobe o quadril um pouco acima da linha do corpo.',
    exc: 'Desce o quadril até tocar de leve no chão.',
    passos: ['Fica em prancha lateral.', 'Desce o quadril devagar.', 'Toca de leve no chão.', 'Sobe e troca de lado no fim.'],
    erro: 'Rodar o peito para o chão.',
    ben: 'Oblíquos e glúteo médio com peso corporal.'
  },
  'curl-up-mcgill': {
    alvo: 'Reto Abdominal',
    equip: 'Peso corporal',
    pos: 'Deitado de costas, uma perna esticada e a outra dobrada, mãos por baixo da lombar.',
    con: 'Levanta cabeça e ombros em bloco alguns centímetros.',
    exc: 'Desce devagar e troca a perna dobrada a meio da série.',
    passos: ['Põe as mãos debaixo da lombar.', 'Contrai o abdómen sem achatar as costas.', 'Sobe cabeça e ombros em bloco.', 'Desce devagar.'],
    erro: 'Puxar o queixo ao peito.',
    ben: 'Abdómen sem dobrar a lombar; muito usado com dores nas costas.'
  },
  'hollow-rock': {
    alvo: 'Reto Abdominal',
    equip: 'Peso corporal',
    pos: 'Deitado de costas em forma de canoa, braços atrás da cabeça e pernas esticadas acima do chão.',
    con: 'Balança para a frente em direção aos glúteos.',
    exc: 'Balança para trás em direção às omoplatas, sem mudar a forma do corpo.',
    passos: ['Encosta a lombar ao chão.', 'Levanta ombros e pernas.', 'Balança para a frente e para trás.', 'Mantém a mesma forma até ao fim.'],
    erro: 'Dar balanço com as pernas.',
    ben: 'Tronco em tensão total, base da ginástica.'
  },
  'v-sit': {
    alvo: 'Reto Abdominal',
    equip: 'Peso corporal',
    pos: 'Sentado, tronco inclinado para trás em equilíbrio nos ísquios.',
    con: 'Estica as pernas para cima a formar um V com o tronco.',
    exc: 'Mantém a posição e desce os pés devagar no fim.',
    passos: ['Senta-te e inclina um pouco o tronco.', 'Levanta as pernas.', 'Aponta os braços à frente.', 'Aguenta o tempo e desce.'],
    erro: 'Arredondar a lombar.',
    ben: 'Abdómen e flexores do quadril numa posição avançada.'
  },
  'tesoura-abdominal': {
    alvo: 'Reto Abdominal',
    equip: 'Peso corporal',
    pos: 'Deitado de costas, braços ao lado do corpo e pernas esticadas acima do chão.',
    con: 'Cruza uma perna por cima da outra.',
    exc: 'Abre as pernas e cruza com a outra por cima.',
    passos: ['Encosta a lombar ao chão.', 'Levanta as pernas.', 'Cruza uma perna por cima da outra.', 'Alterna em ritmo controlado.'],
    erro: 'Baixar demais as pernas e arquear as costas.',
    ben: 'Parte baixa do abdómen sem material.'
  },
  'limpa-para-brisas-deitado': {
    alvo: 'Oblíquos',
    equip: 'Peso corporal',
    pos: 'Deitado de costas com os braços abertos e as pernas esticadas para o teto.',
    con: 'Traz as pernas de volta ao centro com os oblíquos.',
    exc: 'Desce as pernas juntas para um lado até onde a omoplata contrária ficar no chão.',
    passos: ['Abre os braços no chão.', 'Aponta as pernas ao teto.', 'Desce-as para um lado.', 'Volta ao centro e alterna.'],
    erro: 'Deixar cair as pernas no fim.',
    ben: 'Oblíquos fortes na rotação.'
  },
  'toque-alternado-calcanhares': {
    alvo: 'Oblíquos',
    equip: 'Peso corporal',
    pos: 'Deitado de costas com os joelhos dobrados e os ombros levantados do chão.',
    con: 'Inclina para o lado e leva a mão ao calcanhar do mesmo lado.',
    exc: 'Volta ao centro e toca no outro calcanhar.',
    passos: ['Levanta os ombros do chão.', 'Toca num calcanhar.', 'Volta ao centro.', 'Toca no outro calcanhar.'],
    erro: 'Subir e descer o tronco em vez de ir para o lado.',
    ben: 'Oblíquos fáceis de aprender.'
  },
  'aducao-quadril-deitado-lado': {
    alvo: 'Adutores',
    equip: 'Peso corporal',
    pos: 'Deitado de lado, perna de baixo esticada e pé de cima apoiado à frente.',
    con: 'Sobe a perna de baixo esticada em direção ao teto.',
    exc: 'Desce devagar sem pousar no chão.',
    passos: ['Deita-te de lado.', 'Apoia o pé de cima à frente.', 'Sobe a perna de baixo.', 'Desce devagar e troca de lado no fim.'],
    erro: 'Rodar o tronco para subir mais a perna.',
    ben: 'Adutores sem material; útil para o futebol.'
  },
  'flexora-em-pe-peso-corporal': {
    alvo: 'Isquiotibiais',
    equip: 'Peso corporal e apoio',
    pos: 'Em pé junto a uma parede ou cadeira, peso numa perna.',
    con: 'Dobra o joelho e leva o calcanhar ao glúteo.',
    exc: 'Desce o pé devagar sem pousar.',
    passos: ['Apoia-te de leve.', 'Dobra um joelho para trás.', 'Aperta no topo.', 'Desce devagar e troca no fim.'],
    erro: 'Deixar o joelho ir para a frente.',
    ben: 'Posteriores isolados em casa, fáceis de aprender.'
  },
  'agachamento-sumo-peso-corporal': {
    alvo: 'Adutores',
    equip: 'Peso corporal',
    pos: 'Pés bem mais largos que os ombros, pontas viradas para fora a 45 graus.',
    con: 'Empurra o chão e aperta glúteos e adutores no topo.',
    exc: 'Desce na vertical até as coxas ficarem paralelas ao chão.',
    passos: ['Afasta bem os pés.', 'Vira as pontas para fora.', 'Desce com o peito alto.', 'Sobe apertando os glúteos.'],
    erro: 'Deixar os joelhos cair para dentro.',
    ben: 'Parte de dentro das coxas e glúteos sem material.'
  },
  'sentar-levantar-cadeira': {
    alvo: 'Quadríceps',
    equip: 'Cadeira firme',
    pos: 'Sentado na ponta de uma cadeira firme, pés à largura do quadril e braços cruzados.',
    con: 'Inclina o tronco e levanta-te até ficar direito.',
    exc: 'Leva o quadril atrás e senta-te devagar.',
    passos: ['Senta-te na ponta da cadeira.', 'Inclina o tronco à frente.', 'Levanta-te sem usar as mãos.', 'Senta-te devagar.'],
    erro: 'Deixar-te cair na cadeira.',
    ben: 'O melhor começo para quem não consegue agachar; força para o dia a dia.'
  },
  'caminhada-caranguejo': {
    alvo: 'Tríceps Braquial',
    equip: 'Peso corporal',
    pos: 'Sentado com os pés no chão e as mãos atrás do quadril, quadril levantado.',
    con: 'Avança a mão e o pé contrários ao mesmo tempo.',
    exc: 'Alterna os lados em frente ou para trás sem pousar o quadril.',
    passos: ['Levanta o quadril do chão.', 'Move mão e pé contrários.', 'Continua em frente ou para trás.', 'Mantém até ao fim do tempo.'],
    erro: 'Deixar o quadril arrastar no chão.',
    ben: 'Ombros, tríceps e coordenação num aquecimento diferente.'
  },
  'carioca-passada-cruzada': {
    alvo: 'Gastrocnêmio',
    equip: 'Espaço livre',
    pos: 'De lado para a direção do percurso, joelhos soltos.',
    con: 'Cruza a perna de trás à frente da outra enquanto rodas o quadril.',
    exc: 'Afasta a perna e cruza-a depois por trás, sempre de lado.',
    passos: ['Fica de lado para o percurso.', 'Cruza uma perna à frente.', 'Depois cruza-a por trás.', 'Volta virado para o outro lado.'],
    erro: 'Rodar o tronco todo em vez do quadril.',
    ben: 'Coordenação e mobilidade do quadril; clássico no aquecimento de futebol e corrida.'
  },
  'saltos-alternados-bounding': {
    alvo: 'Gastrocnêmio',
    equip: 'Espaço livre',
    pos: 'Em corrida leve, com espaço livre à frente.',
    con: 'Salta para a frente e para cima de um pé, com o joelho contrário alto.',
    exc: 'Aterra elástico e salta logo com a outra perna.',
    passos: ['Começa com uma corrida leve.', 'Salta de um pé para o outro.', 'Leva o joelho alto.', 'Aterra por baixo do quadril.'],
    erro: 'Aterrar com o calcanhar muito à frente.',
    ben: 'Potência e elasticidade para correr mais rápido.'
  },
  'skip-de-potencia': {
    alvo: 'Gastrocnêmio',
    equip: 'Espaço livre',
    pos: 'Em pé no início de um percurso livre, braços em posição de corrida.',
    con: 'Empurra com um pé e leva o joelho contrário e o braço para cima, a saltitar.',
    exc: 'Aterra no mesmo pé e passa ao outro, sempre a avançar.',
    passos: ['Saltita para a frente.', 'Leva o joelho alto a cada salto.', 'Usa os braços.', 'Abranda no fim do percurso.'],
    erro: 'Saltar sem usar o tornozelo.',
    ben: 'Técnica de corrida e potência ao mesmo tempo.'
  },
  'saltos-num-pe': {
    alvo: 'Gastrocnêmio',
    equip: 'Espaço livre',
    pos: 'Num pé, com o outro levantado atrás.',
    con: 'Salta em frente com o pé de apoio, a balançar os braços.',
    exc: 'Aterra no mesmo pé com o joelho dobrado e estabiliza.',
    passos: ['Fica num pé.', 'Dobra um pouco o joelho.', 'Salta em frente.', 'Aterra, estabiliza e repete antes de trocar.'],
    erro: 'Deixar o joelho cair para dentro na aterragem.',
    ben: 'Força e estabilidade de uma perna para corrida e desportos.'
  },
  'saltos-laterais-linha': {
    alvo: 'Gastrocnêmio',
    equip: 'Linha no chão',
    pos: 'Ao lado de uma linha no chão, pés juntos e joelhos soltos.',
    con: 'Salta para o outro lado da linha com os dois pés.',
    exc: 'Aterra e volta logo a saltar para o lado inicial.',
    passos: ['Fica ao lado da linha.', 'Salta para o outro lado.', 'Volta logo de seguida.', 'Mantém os saltos baixos e rápidos.'],
    erro: 'Saltar alto demais e perder o ritmo.',
    ben: 'Pés rápidos e tornozelos fortes.'
  },
  'salto-estrela': {
    alvo: 'Quadríceps',
    equip: 'Peso corporal',
    pos: 'Pés juntos em meio agachamento, braços junto às pernas.',
    con: 'Salta e abre braços e pernas em X no ar.',
    exc: 'Junta tudo e aterra suave em meio agachamento.',
    passos: ['Desce a meio agachamento.', 'Salta e abre em X.', 'Junta braços e pernas.', 'Aterra suave e repete.'],
    erro: 'Aterrar com as pernas esticadas.',
    ben: 'Potência e cardio num só salto.'
  },
  'corrida-vaivem': {
    alvo: 'Quadríceps',
    equip: 'Duas marcas no chão',
    pos: 'Atrás de uma linha, em posição de partida, com outra linha a alguns metros.',
    con: 'Corre até à outra linha, toca nela e muda de direção.',
    exc: 'Trava com o quadril baixo antes de cada viragem.',
    passos: ['Marca duas linhas.', 'Corre até à outra linha.', 'Trava baixo e toca na linha.', 'Volta a correr até ao fim do tempo.'],
    erro: 'Travar com as pernas esticadas.',
    ben: 'Resistência e mudança de direção, como no futebol.'
  },
  'sprint': {
    alvo: 'Quadríceps',
    equip: 'Espaço livre',
    pos: 'Em posição de partida, um pé à frente, tronco um pouco inclinado.',
    con: 'Empurra o chão com força e corre à velocidade máxima, com os braços ativos.',
    exc: 'Abranda aos poucos no fim do percurso.',
    passos: ['Aquece com acelerações progressivas.', 'Parte com força.', 'Sobe o tronco e mantém os joelhos altos.', 'Abranda aos poucos.'],
    erro: 'Fazer sprint sem aquecer.',
    ben: 'Velocidade, potência e cardio em poucos segundos.'
  },
  'pes-rapidos': {
    alvo: 'Gastrocnêmio',
    equip: 'Peso corporal',
    pos: 'Meio agachamento com os pés à largura dos ombros.',
    con: 'Levanta e pousa os pés no mesmo lugar o mais rápido possível.',
    exc: 'Abranda até uma marcha no fim do tempo.',
    passos: ['Fica em meio agachamento.', 'Bate os pés no chão rapidamente.', 'Mantém o quadril baixo.', 'Abranda no fim.'],
    erro: 'Bater com os calcanhares no chão.',
    ben: 'Agilidade e cardio em pouco espaço.'
  },
  'skip-alto-parede': {
    alvo: 'Flexores do Quadril',
    equip: 'Parede',
    pos: 'Mãos na parede à altura do peito, corpo inclinado em linha reta.',
    con: 'Leva um joelho ao peito com força.',
    exc: 'Troca de perna rapidamente, sem parar.',
    passos: ['Inclina-te contra a parede.', 'Sobe um joelho com força.', 'Troca de perna depressa.', 'Mantém até ao fim do tempo.'],
    erro: 'Deixar o quadril ir para trás.',
    ben: 'Ensina a posição de aceleração do sprint.'
  },
  'equilibrio-unipodal': {
    alvo: 'Gastrocnêmio',
    equip: 'Peso corporal',
    pos: 'Num pé junto a uma parede ou cadeira, joelho solto.',
    con: 'Mantém o equilíbrio com pequenos ajustes do tornozelo.',
    exc: 'Pousa o pé e troca no fim do tempo.',
    passos: ['Fica num pé.', 'Olha para um ponto fixo.', 'Mantém a bacia nivelada.', 'Aguenta o tempo e troca.'],
    erro: 'Trancar o joelho de apoio.',
    ben: 'Tornozelos estáveis; ajuda a prevenir entorses.'
  },
  'escorpiao-deitado': {
    alvo: 'Flexores do Quadril',
    equip: 'Peso corporal',
    pos: 'Deitado de barriga para baixo com os braços abertos em T.',
    con: 'Dobra um joelho e leva esse pé em direção à mão contrária.',
    exc: 'Volta devagar e alterna de lado.',
    passos: ['Abre os braços em T.', 'Dobra um joelho.', 'Roda o quadril e leva o pé à mão contrária.', 'Volta e alterna.'],
    erro: 'Atirar a perna com balanço.',
    ben: 'Solta a anca, a coluna e o peito antes do treino.'
  },
  'agachamento-alcance-acima-cabeca': {
    alvo: 'Quadríceps',
    equip: 'Peso corporal',
    pos: 'Em pé, pés à largura dos ombros e braços ao lado do corpo.',
    con: 'Sobe e estica os braços acima da cabeça.',
    exc: 'Desce num agachamento confortável enquanto baixas os braços.',
    passos: ['Agacha devagar.', 'Sobe e levanta os braços.', 'Estica-te bem em cima.', 'Repete em ritmo fluido.'],
    erro: 'Arquear a lombar ao levantar os braços.',
    ben: 'Aquece anca, joelhos, tornozelos e ombros de uma vez.'
  },
  'balanco-lateral-perna': {
    alvo: 'Adutores',
    equip: 'Parede para apoio',
    pos: 'De frente para uma parede com as mãos apoiadas, peso numa perna.',
    con: 'Balança a perna para fora.',
    exc: 'Balança a perna a cruzar à frente da outra.',
    passos: ['Apoia as mãos na parede.', 'Balança a perna para fora.', 'Cruza à frente da outra.', 'Aumenta a amplitude aos poucos e troca.'],
    erro: 'Rodar a lombar para ganhar amplitude.',
    ben: 'Prepara adutores e anca para correr ou jogar.'
  },
  'abraco-joelho-caminhar': {
    alvo: 'Glúteo Máximo',
    equip: 'Espaço livre',
    pos: 'Em pé no início de um percurso livre.',
    con: 'Dá um passo, puxa o outro joelho ao peito e sobe na ponta do pé.',
    exc: 'Solta e avança com essa perna para o passo seguinte.',
    passos: ['Dá um passo em frente.', 'Puxa o joelho ao peito.', 'Sobe na ponta do pé de apoio.', 'Avança e alterna.'],
    erro: 'Dobrar as costas para chegar ao joelho.',
    ben: 'Aquecimento simples dos glúteos e da anca.'
  },
  'caminhada-frankenstein': {
    alvo: 'Isquiotibiais',
    equip: 'Espaço livre',
    pos: 'Em pé com os braços esticados à frente à altura dos ombros.',
    con: 'Dá um passo e sobe a outra perna esticada em direção às mãos.',
    exc: 'Desce a perna controlada e avança para o passo seguinte.',
    passos: ['Estica os braços à frente.', 'Sobe uma perna esticada.', 'Desce controlado.', 'Avança e alterna.'],
    erro: 'Arredondar as costas para tocar nas mãos.',
    ben: 'Alongamento dinâmico dos posteriores antes de correr.'
  },
  'afundo-atras-alcance-acima-cabeca': {
    alvo: 'Flexores do Quadril',
    equip: 'Peso corporal',
    pos: 'Em pé com os pés à largura do quadril.',
    con: 'Volta a ficar direito e baixa os braços.',
    exc: 'Dá um passo largo atrás para o afundo e estica os braços acima da cabeça.',
    passos: ['Dá um passo largo atrás.', 'Levanta os braços.', 'Sente a frente da anca de trás a esticar.', 'Volta e alterna.'],
    erro: 'Arquear a lombar para levantar os braços.',
    ben: 'Abre a anca e os ombros antes do treino.'
  },
  'alongamento-soleo-parede': {
    alvo: 'Sóleo',
    equip: 'Parede',
    pos: 'Mãos na parede, um pé atrás com o joelho dobrado.',
    con: 'Inclina-te em direção à parede com o calcanhar de trás no chão.',
    exc: 'Mantém e depois troca de lado.',
    passos: ['Apoia as mãos na parede.', 'Dá um passo atrás.', 'Dobra o joelho de trás.', 'Mantém e troca de lado.'],
    erro: 'Levantar o calcanhar de trás.',
    ben: 'Alonga o sóleo e o tendão de Aquiles, importantes para corredores.'
  },
  'alongamento-canela-ajoelhado': {
    alvo: 'Tibial Anterior',
    equip: 'Tapete',
    pos: 'Ajoelhado num tapete, peito dos pés no chão e glúteos nos calcanhares.',
    con: 'Apoia as mãos atrás e inclina-te um pouco para trás.',
    exc: 'Mantém a respirar e volta devagar à frente.',
    passos: ['Ajoelha-te e senta-te nos calcanhares.', 'Apoia as mãos atrás.', 'Inclina-te para trás.', 'Mantém e volta devagar.'],
    erro: 'Forçar se doer o tornozelo.',
    ben: 'Alivia a frente da canela, zona que dói em quem começa a correr.'
  },
  'alongamento-esfinge': {
    alvo: 'Reto Abdominal',
    equip: 'Tapete',
    pos: 'Deitado de barriga para baixo, cotovelos por baixo dos ombros.',
    con: 'Empurra os antebraços e levanta o peito.',
    exc: 'Mantém a respirar e desce devagar.',
    passos: ['Coloca os cotovelos por baixo dos ombros.', 'Levanta o peito.', 'Mantém o quadril no chão.', 'Respira e desce devagar.'],
    erro: 'Apertar a lombar em vez de alongar o tronco.',
    ben: 'Alonga a frente do tronco depois de muito tempo sentado.'
  }

};

/** Fichas técnicas (EXERCISE_BIOMECHANICS), com o mesmo id numérico da biblioteca. */
export const OPEN_BIOMECHANICS = Object.fromEntries(
  OPEN_EXERCISES_BATCH.map((e, i) => {
    const t = OPEN_EXERCISES_TEXT[e.slug];
    return [
      FIRST_ID + i,
      {
        id: FIRST_ID + i,
        slug: e.slug,
        nome: e.nome,
        grupo: e.grupo,
        alvo: t.alvo,
        sinergistas: e.sin,
        equipamento: t.equip,
        posicao_inicial: t.pos,
        concentrica: t.con,
        excentrica: t.exc,
        passos: t.passos,
        checkpoints: e.cps,
        respiracao: t.resp || RESPIRACAO[e.tipo],
        erro_comum: t.erro,
        beneficio: t.ben
      }
    ];
  })
);

