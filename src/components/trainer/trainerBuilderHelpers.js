export const EQUIPMENT_LABELS = {
  barbell: 'Barra',
  dumbbell: 'Halteres',
  machine: 'Máquina',
  cable: 'Polia',
  bodyweight: 'Peso corporal',
  bands: 'Elásticos'
};

export const EQUIPMENT_FILTERS = [
  { id: 'barbell', label: 'Barra' },
  { id: 'dumbbell', label: 'Halteres' },
  { id: 'machine', label: 'Máquina' },
  { id: 'cable', label: 'Polia' },
  { id: 'bodyweight', label: 'Peso corporal' },
  { id: 'bands', label: 'Elásticos' }
];

/** Normaliza texto para pesquisa sem acentos nem maiúsculas. */
export function normalizeSearchText(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

/** Mantém o vínculo de Bi-Set apenas quando há pelo menos dois exercícios adjacentes no mesmo grupo. */
export function pruneLoneSupersets(list) {
  return list.map((row, index) => {
    const groupId = row?.supersetGroupId;
    if (!groupId) return row;
    const samePrev = index > 0 && list[index - 1]?.supersetGroupId === groupId;
    const sameNext = index < list.length - 1 && list[index + 1]?.supersetGroupId === groupId;
    return samePrev || sameNext ? row : { ...row, supersetGroupId: null };
  });
}

/** Move um exercício uma posição para cima (-1) ou para baixo (+1), limpando Bi-Sets isolados. */
export function moveExerciseRow(list, index, direction) {
  if (!Array.isArray(list)) return [];
  const target = index + direction;
  if (index < 0 || index >= list.length || target < 0 || target >= list.length) {
    return list;
  }
  const next = list.slice();
  const [moved] = next.splice(index, 1);
  next.splice(target, 0, moved);
  return pruneLoneSupersets(next);
}

/** Filtra o catálogo completo por texto (sem acentos), músculo primário e equipamento. */
export function filterExerciseCatalog(catalogList, { search = '', muscle = null, equipment = null, limit = 80 } = {}) {
  if (!Array.isArray(catalogList)) return [];
  const q = normalizeSearchText(search);
  return catalogList
    .filter((ex) => {
      if (muscle && ex.primary_muscle !== muscle) return false;
      if (equipment && ex.equipment !== equipment) return false;
      if (!q) return true;
      return (
        normalizeSearchText(ex.name).includes(q) ||
        normalizeSearchText(ex.primary_muscle).includes(q)
      );
    })
    .slice(0, limit);
}

export const STARTER_TEMPLATES = [
  {
    id: 'starter-upper-a',
    title: 'Upper A · Força e Hipertrofia',
    category: 'Upper/Lower',
    structure_json: [
      {
        exerciseCode: 'supino-reto-barra',
        name: 'Supino Reto com Barra',
        targetMuscle: 'Peito',
        equipment: 'barbell',
        sets: 4,
        repsRange: '6-8',
        restSeconds: 120,
        coachNote: 'Controla a descida e mantém as escápulas fixas.'
      },
      {
        exerciseCode: 'remada-curvada-barra',
        name: 'Remada Curvada com Barra',
        targetMuscle: 'Costas',
        equipment: 'barbell',
        sets: 4,
        repsRange: '6-8',
        restSeconds: 120,
        coachNote: 'Tronco estável sem balançar a lombar.'
      },
      {
        exerciseCode: 'supino-inclinado-halteres',
        name: 'Supino Inclinado com Halteres',
        targetMuscle: 'Peito',
        equipment: 'dumbbell',
        sets: 3,
        repsRange: '8-10',
        restSeconds: 90,
        coachNote: 'Banco a 30 graus, amplitude completa.'
      },
      {
        exerciseCode: 'puxada-frontal-aberta',
        name: 'Puxada Frontal Aberta',
        targetMuscle: 'Costas',
        equipment: 'machine',
        sets: 3,
        repsRange: '8-10',
        restSeconds: 90,
        coachNote: 'Puxa com os cotovelos para baixo.'
      },
      {
        exerciseCode: 'elevacao-lateral-halteres',
        name: 'Elevação Lateral com Halteres',
        targetMuscle: 'Ombros',
        equipment: 'dumbbell',
        sets: 3,
        repsRange: '12-15',
        restSeconds: 60,
        coachNote: 'Sobe até à altura dos ombros com controlo.'
      },
      {
        exerciseCode: 'triceps-corda',
        name: 'Tríceps Corda',
        targetMuscle: 'Tríceps',
        equipment: 'cable',
        sets: 3,
        repsRange: '10-12',
        restSeconds: 60,
        coachNote: 'Abre a corda em baixo sem mexer os cotovelos.'
      }
    ]
  },
  {
    id: 'starter-lower-a',
    title: 'Lower A · Quadríceps e Posterior',
    category: 'Upper/Lower',
    structure_json: [
      {
        exerciseCode: 'agachamento-livre',
        name: 'Agachamento Livre',
        targetMuscle: 'Quadríceps',
        equipment: 'barbell',
        sets: 4,
        repsRange: '6-8',
        restSeconds: 150,
        coachNote: 'Profundidade paralela ou abaixo com joelhos alinhados.'
      },
      {
        exerciseCode: 'terra-romeno-rdl',
        name: 'Levantamento Terra Romeno (RDL)',
        targetMuscle: 'Posteriores',
        equipment: 'barbell',
        sets: 4,
        repsRange: '8-10',
        restSeconds: 120,
        coachNote: 'Empurra a anca para trás com barra colada às pernas.'
      },
      {
        exerciseCode: 'leg-press-45',
        name: 'Leg Press 45°',
        targetMuscle: 'Quadríceps',
        equipment: 'machine',
        sets: 3,
        repsRange: '10-12',
        restSeconds: 90,
        coachNote: 'Não bloqueies os joelhos no topo.'
      },
      {
        exerciseCode: 'cadeira-flexora',
        name: 'Cadeira Flexora',
        targetMuscle: 'Posteriores',
        equipment: 'machine',
        sets: 3,
        repsRange: '10-12',
        restSeconds: 75,
        coachNote: 'Fase excêntrica controlada em 2 segundos.'
      },
      {
        exerciseCode: 'prancha-isometrica',
        name: 'Prancha Isométrica',
        targetMuscle: 'Abdômen',
        equipment: 'bodyweight',
        sets: 3,
        repsRange: '45s',
        restSeconds: 60,
        coachNote: 'Glúteos contraídos e abdómen firme.'
      }
    ]
  },
  {
    id: 'starter-fullbody',
    title: 'Full Body 3x · Base',
    category: 'Full Body',
    structure_json: [
      {
        exerciseCode: 'agachamento-livre',
        name: 'Agachamento Livre',
        targetMuscle: 'Quadríceps',
        equipment: 'barbell',
        sets: 3,
        repsRange: '8-10',
        restSeconds: 120,
        coachNote: 'Prioriza técnica limpa e cadência constante.'
      },
      {
        exerciseCode: 'supino-inclinado-halteres',
        name: 'Supino Inclinado com Halteres',
        targetMuscle: 'Peito',
        equipment: 'dumbbell',
        sets: 3,
        repsRange: '8-10',
        restSeconds: 90,
        coachNote: 'Amplitude confortável sem elevar os ombros.'
      },
      {
        exerciseCode: 'puxada-frontal-aberta',
        name: 'Puxada Frontal Aberta',
        targetMuscle: 'Costas',
        equipment: 'machine',
        sets: 3,
        repsRange: '8-10',
        restSeconds: 90,
        coachNote: 'Traz a barra ao peito alto.'
      },
      {
        exerciseCode: 'terra-romeno-rdl-halteres',
        name: 'Levantamento Terra Romeno (RDL) com Halteres',
        targetMuscle: 'Posteriores',
        equipment: 'dumbbell',
        sets: 3,
        repsRange: '10-12',
        restSeconds: 90,
        coachNote: 'Sente o alongamento dos posteriores antes de subir.'
      },
      {
        exerciseCode: 'desenvolvimento-com-halteres',
        name: 'Desenvolvimento com Halteres',
        targetMuscle: 'Ombros',
        equipment: 'dumbbell',
        sets: 3,
        repsRange: '10-12',
        restSeconds: 75,
        coachNote: 'Cotovelos ligeiramente à frente do tronco.'
      },
      {
        exerciseCode: 'prancha-isometrica',
        name: 'Prancha Isométrica',
        targetMuscle: 'Abdômen',
        equipment: 'bodyweight',
        sets: 3,
        repsRange: '40s',
        restSeconds: 60,
        coachNote: 'Mantém a respiração fluida.'
      }
    ]
  },
  {
    id: 'starter-gluteos',
    title: 'Inferior · Foco Glúteos',
    category: 'Glúteos',
    structure_json: [
      {
        exerciseCode: 'elevacao-pelvica-hip-thrust',
        name: 'Elevação Pélvica (Hip Thrust)',
        targetMuscle: 'Glúteos',
        equipment: 'barbell',
        sets: 4,
        repsRange: '8-10',
        restSeconds: 120,
        coachNote: 'Pausa de 1 segundo no topo com contração máxima.'
      },
      {
        exerciseCode: 'agachamento-bulgaro',
        name: 'Agachamento Búlgaro',
        targetMuscle: 'Quadríceps',
        equipment: 'dumbbell',
        sets: 3,
        repsRange: '10-12',
        restSeconds: 90,
        coachNote: 'Inclina ligeiramente o tronco para ativar mais o glúteo.'
      },
      {
        exerciseCode: 'terra-romeno-rdl-halteres',
        name: 'Levantamento Terra Romeno (RDL) com Halteres',
        targetMuscle: 'Posteriores',
        equipment: 'dumbbell',
        sets: 3,
        repsRange: '10-12',
        restSeconds: 90,
        coachNote: 'Coluna neutra do início ao fim.'
      },
      {
        exerciseCode: 'cadeira-abdutora',
        name: 'Cadeira Abdutora',
        targetMuscle: 'Glúteos',
        equipment: 'machine',
        sets: 3,
        repsRange: '12-15',
        restSeconds: 60,
        coachNote: 'Controla o fecho sem bater as placas.'
      },
      {
        exerciseCode: 'cadeira-flexora',
        name: 'Cadeira Flexora',
        targetMuscle: 'Posteriores',
        equipment: 'machine',
        sets: 3,
        repsRange: '10-12',
        restSeconds: 75,
        coachNote: 'Extensão completa em cada repetição.'
      }
    ]
  }
];
