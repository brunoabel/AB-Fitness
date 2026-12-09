import { localizedMap, tr } from '../../i18n/tr.js';
import { exerciseName, muscleName } from '../../i18n/exerciseNames.js';
export const EQUIPMENT_LABELS = localizedMap('trainer:labels.equipment', {
  barbell: 'Barra',
  dumbbell: 'Halteres',
  machine: 'Máquina',
  cable: 'Polia',
  bodyweight: 'Peso corporal',
  bands: 'Elásticos'
});

export const EQUIPMENT_FILTERS = [
  { id: 'barbell', label: tr('trainer:builderData.barra') },
  { id: 'dumbbell', label: tr('trainer:builderData.halteres') },
  { id: 'machine', label: tr('trainer:builderData.maquina') },
  { id: 'cable', label: tr('trainer:builderData.polia') },
  { id: 'bodyweight', label: tr('trainer:builderData.pesoCorporal') },
  { id: 'bands', label: tr('trainer:builderData.elasticos') }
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
        normalizeSearchText(exerciseName(ex.name)).includes(q) ||
        normalizeSearchText(ex.primary_muscle).includes(q) ||
        normalizeSearchText(muscleName(ex.primary_muscle)).includes(q)
      );
    })
    .slice(0, limit);
}

export const STARTER_TEMPLATES = [
  {
    id: 'starter-upper-a',
    title: tr('trainer:builderData.upperAForcaE'),
    category: 'Upper/Lower',
    structure_json: [
      {
        exerciseCode: 'supino-reto-barra',
        name: tr('trainer:builderData.supinoRetoComBarra'),
        targetMuscle: 'Peito',
        equipment: 'barbell',
        sets: 4,
        repsRange: '6-8',
        restSeconds: 120,
        coachNote: tr('trainer:builderData.controlaADescidaE')
      },
      {
        exerciseCode: 'remada-curvada-barra',
        name: tr('trainer:builderData.remadaCurvadaComBarra'),
        targetMuscle: 'Costas',
        equipment: 'barbell',
        sets: 4,
        repsRange: '6-8',
        restSeconds: 120,
        coachNote: tr('trainer:builderData.troncoEstavelSemBalancar')
      },
      {
        exerciseCode: 'supino-inclinado-halteres',
        name: tr('trainer:builderData.supinoInclinadoComHalteres'),
        targetMuscle: 'Peito',
        equipment: 'dumbbell',
        sets: 3,
        repsRange: '8-10',
        restSeconds: 90,
        coachNote: 'Banco a 30 graus, amplitude completa.'
      },
      {
        exerciseCode: 'puxada-frontal-aberta',
        name: tr('trainer:builderData.puxadaFrontalAberta'),
        targetMuscle: 'Costas',
        equipment: 'machine',
        sets: 3,
        repsRange: '8-10',
        restSeconds: 90,
        coachNote: tr('trainer:builderData.puxaComOsCotovelos')
      },
      {
        exerciseCode: 'elevacao-lateral-halteres',
        name: tr('trainer:builderData.elevacaoLateralComHalteres'),
        targetMuscle: 'Ombros',
        equipment: 'dumbbell',
        sets: 3,
        repsRange: '12-15',
        restSeconds: 60,
        coachNote: tr('trainer:builderData.sobeAteAAltura')
      },
      {
        exerciseCode: 'triceps-corda',
        name: tr('trainer:builderData.tricepsCorda'),
        targetMuscle: 'Tríceps',
        equipment: 'cable',
        sets: 3,
        repsRange: '10-12',
        restSeconds: 60,
        coachNote: tr('trainer:builderData.abreACordaEm')
      }
    ]
  },
  {
    id: 'starter-lower-a',
    title: tr('trainer:builderData.lowerAQuadricepsE'),
    category: 'Upper/Lower',
    structure_json: [
      {
        exerciseCode: 'agachamento-livre',
        name: tr('trainer:builderData.agachamentoLivre'),
        targetMuscle: 'Quadríceps',
        equipment: 'barbell',
        sets: 4,
        repsRange: '6-8',
        restSeconds: 150,
        coachNote: tr('trainer:builderData.profundidadeParalelaOuAbaixo')
      },
      {
        exerciseCode: 'terra-romeno-rdl',
        name: tr('trainer:builderData.levantamentoTerraRomenoRdl'),
        targetMuscle: 'Posteriores',
        equipment: 'barbell',
        sets: 4,
        repsRange: '8-10',
        restSeconds: 120,
        coachNote: tr('trainer:builderData.empurraAAncaPara')
      },
      {
        exerciseCode: 'leg-press-45',
        name: tr('trainer:builderData.legPress45'),
        targetMuscle: 'Quadríceps',
        equipment: 'machine',
        sets: 3,
        repsRange: '10-12',
        restSeconds: 90,
        coachNote: tr('trainer:builderData.naoBloqueiesOsJoelhos')
      },
      {
        exerciseCode: 'cadeira-flexora',
        name: tr('trainer:builderData.cadeiraFlexora'),
        targetMuscle: 'Posteriores',
        equipment: 'machine',
        sets: 3,
        repsRange: '10-12',
        restSeconds: 75,
        coachNote: tr('trainer:builderData.faseExcentricaControladaEm')
      },
      {
        exerciseCode: 'prancha-isometrica',
        name: tr('trainer:builderData.pranchaIsometrica'),
        targetMuscle: 'Abdômen',
        equipment: 'bodyweight',
        sets: 3,
        repsRange: '45s',
        restSeconds: 60,
        coachNote: tr('trainer:builderData.gluteosContraidosEAbdomen')
      }
    ]
  },
  {
    id: 'starter-fullbody',
    title: tr('trainer:builderData.fullBody3xBase'),
    category: 'Full Body',
    structure_json: [
      {
        exerciseCode: 'agachamento-livre',
        name: tr('trainer:builderData.agachamentoLivre'),
        targetMuscle: 'Quadríceps',
        equipment: 'barbell',
        sets: 3,
        repsRange: '8-10',
        restSeconds: 120,
        coachNote: tr('trainer:builderData.priorizaTecnicaLimpaE')
      },
      {
        exerciseCode: 'supino-inclinado-halteres',
        name: tr('trainer:builderData.supinoInclinadoComHalteres'),
        targetMuscle: 'Peito',
        equipment: 'dumbbell',
        sets: 3,
        repsRange: '8-10',
        restSeconds: 90,
        coachNote: tr('trainer:builderData.amplitudeConfortavelSemElevar')
      },
      {
        exerciseCode: 'puxada-frontal-aberta',
        name: tr('trainer:builderData.puxadaFrontalAberta'),
        targetMuscle: 'Costas',
        equipment: 'machine',
        sets: 3,
        repsRange: '8-10',
        restSeconds: 90,
        coachNote: 'Traz a barra ao peito alto.'
      },
      {
        exerciseCode: 'terra-romeno-rdl-halteres',
        name: tr('trainer:builderData.levantamentoTerraRomenoRdl2'),
        targetMuscle: 'Posteriores',
        equipment: 'dumbbell',
        sets: 3,
        repsRange: '10-12',
        restSeconds: 90,
        coachNote: tr('trainer:builderData.senteOAlongamentoDos')
      },
      {
        exerciseCode: 'desenvolvimento-com-halteres',
        name: tr('trainer:builderData.desenvolvimentoComHalteres'),
        targetMuscle: 'Ombros',
        equipment: 'dumbbell',
        sets: 3,
        repsRange: '10-12',
        restSeconds: 75,
        coachNote: tr('trainer:builderData.cotovelosLigeiramenteAFrente')
      },
      {
        exerciseCode: 'prancha-isometrica',
        name: tr('trainer:builderData.pranchaIsometrica'),
        targetMuscle: 'Abdômen',
        equipment: 'bodyweight',
        sets: 3,
        repsRange: '40s',
        restSeconds: 60,
        coachNote: tr('trainer:builderData.mantemARespiracaoFluida')
      }
    ]
  },
  {
    id: 'starter-gluteos',
    title: tr('trainer:builderData.inferiorFocoGluteos'),
    category: 'Glúteos',
    structure_json: [
      {
        exerciseCode: 'elevacao-pelvica-hip-thrust',
        name: tr('trainer:builderData.elevacaoPelvicaHipThrust'),
        targetMuscle: 'Glúteos',
        equipment: 'barbell',
        sets: 4,
        repsRange: '8-10',
        restSeconds: 120,
        coachNote: tr('trainer:builderData.pausaDe1Segundo')
      },
      {
        exerciseCode: 'agachamento-bulgaro',
        name: tr('trainer:builderData.agachamentoBulgaro'),
        targetMuscle: 'Quadríceps',
        equipment: 'dumbbell',
        sets: 3,
        repsRange: '10-12',
        restSeconds: 90,
        coachNote: tr('trainer:builderData.inclinaLigeiramenteOTronco')
      },
      {
        exerciseCode: 'terra-romeno-rdl-halteres',
        name: tr('trainer:builderData.levantamentoTerraRomenoRdl2'),
        targetMuscle: 'Posteriores',
        equipment: 'dumbbell',
        sets: 3,
        repsRange: '10-12',
        restSeconds: 90,
        coachNote: tr('trainer:builderData.colunaNeutraDoInicio')
      },
      {
        exerciseCode: 'cadeira-abdutora',
        name: tr('trainer:builderData.cadeiraAbdutora'),
        targetMuscle: 'Glúteos',
        equipment: 'machine',
        sets: 3,
        repsRange: '12-15',
        restSeconds: 60,
        coachNote: tr('trainer:builderData.controlaOFechoSem')
      },
      {
        exerciseCode: 'cadeira-flexora',
        name: tr('trainer:builderData.cadeiraFlexora'),
        targetMuscle: 'Posteriores',
        equipment: 'machine',
        sets: 3,
        repsRange: '10-12',
        restSeconds: 75,
        coachNote: tr('trainer:builderData.extensaoCompletaEmCada')
      }
    ]
  }
];
