/*
Exemplo de como explicar esta ideia ao professor:

"Neste exercicio eu usei um algoritmo genetico para minimizar a funcao
de Rosenbrock com duas variaveis, dada por
f(x, y) = (1 - x)^2 + 100 * (y - x^2)^2, em um dominio continuo.
Cada individuo da populacao eh representado
por um genoma binario, que depois eh decodificado para valores reais
de x e y. O algoritmo avalia o valor da funcao em cada individuo e
favorece solucoes com menor custo.
A cada geracao, a populacao passa por selecao, crossover, mutacao e,
se desejado, elitismo. Com isso, o algoritmo vai concentrando os
individuos no vale que leva ao minimo global em (1, 1). A interface
mostra esse processo em tempo real, permitindo observar nao apenas o
resultado final, mas tambem como a busca evolui ao longo das geracoes." 
*/

export const KNOWN_OPTIMUM = {
  x: 1,
  y: 1,
  value: 0,
};

export const DEFAULT_CONFIG = {
  bitsPerVariable: 12,
  lowerBoundX: -2,
  upperBoundX: 2,
  lowerBoundY: -1,
  upperBoundY: 3,
  populationSize: 80,
  crossoverRate: 0.75,
  mutationRate: 0.06,
  maxGenerations: 140,
  selectionMethod: "tournament",
  useElitism: true,
  eliteCount: 2,
  tournamentSize: 3,
};

const FITNESS_EPSILON = 1e-9;

// Gerador pseudoaleatorio deterministico para reproduzir rodadas por seed.
export function createMulberry32(seed) {
  let value = seed >>> 0;

  return () => {
    value += 0x6d2b79f5;
    let t = value;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function normalizeSeed(seed) {
  if (Number.isFinite(seed)) {
    return Math.abs(Math.trunc(seed)) || 1;
  }

  return Date.now() % 2147483647 || 1;
}

function clamp(value, minimum, maximum) {
  return Math.max(minimum, Math.min(maximum, value));
}

function normalizeSelectionMethod(method) {
  return method === "tournament" ? "tournament" : "roulette";
}

function getEliteCount(populationSize, useElitism, eliteCount) {
  if (!useElitism || populationSize <= 1) {
    return 0;
  }

  const parsed = Number.parseInt(eliteCount, 10);
  const normalized = Number.isFinite(parsed) ? parsed : DEFAULT_CONFIG.eliteCount;
  return clamp(normalized, 1, populationSize - 1);
}

function getTournamentSize(populationSize, tournamentSize) {
  const parsed = Number.parseInt(tournamentSize, 10);
  const normalized = Number.isFinite(parsed) ? parsed : DEFAULT_CONFIG.tournamentSize;
  return clamp(normalized, 2, populationSize);
}

function getGenomeBitCount(config) {
  return config.bitsPerVariable * 2;
}

export function evaluateObjective(x, y) {
  return (1 - x) ** 2 + 100 * (y - x ** 2) ** 2;
}

function decodeSegment(segment, lowerBound, upperBound) {
  const integer = Number.parseInt(segment, 2);
  const maxInteger = 2 ** segment.length - 1;
  const ratio = integer / maxInteger;
  return lowerBound + ratio * (upperBound - lowerBound);
}

// Traduz o genoma binario para o intervalo continuo usado pela funcao objetivo.
export function decodeGenome(genome, config) {
  const xGenome = genome.slice(0, config.bitsPerVariable);
  const yGenome = genome.slice(config.bitsPerVariable);

  return {
    x: decodeSegment(xGenome, config.lowerBoundX, config.upperBoundX),
    y: decodeSegment(yGenome, config.lowerBoundY, config.upperBoundY),
  };
}

// Cria individuos aleatorios respeitando a quantidade de bits configurada.
function randomGenome(bitCount, rng) {
  let genome = "";

  for (let index = 0; index < bitCount; index += 1) {
    genome += rng() < 0.5 ? "0" : "1";
  }

  return genome;
}

function shuffle(values, rng) {
  const clone = [...values];

  for (let index = clone.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(rng() * (index + 1));
    [clone[index], clone[swapIndex]] = [clone[swapIndex], clone[index]];
  }

  return clone;
}

// Aplica mutacao bit a bit e devolve quantas trocas realmente aconteceram.
function mutationStep(genome, mutationRate, rng) {
  let mutated = "";
  let mutations = 0;

  for (const gene of genome) {
    if (rng() <= mutationRate) {
      mutated += gene === "0" ? "1" : "0";
      mutations += 1;
    } else {
      mutated += gene;
    }
  }

  return { genome: mutated, mutations };
}

// Faz crossover de um ponto para recombinar dois pais em dois filhos.
function crossoverStep(parentA, parentB, crossoverRate, rng) {
  if (rng() > crossoverRate) {
    return {
      genomes: [parentA, parentB],
      used: false,
      point: null,
    };
  }

  const point = 1 + Math.floor(rng() * (parentA.length - 1));
  const childA = `${parentA.slice(0, point)}${parentB.slice(point)}`;
  const childB = `${parentB.slice(0, point)}${parentA.slice(point)}`;

  return {
    genomes: [childA, childB],
    used: true,
    point,
  };
}

// Como o problema eh de minimizacao, o menor valor recebe o maior score.
function toSelectionScores(objectiveValues) {
  const highestObjective = Math.max(...objectiveValues);
  return objectiveValues.map((objective) => highestObjective - objective + FITNESS_EPSILON);
}

function average(values) {
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

export class TomassiniGeneticArena {
  constructor(config = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.seed = normalizeSeed(config.seed);
    this.rng = createMulberry32(this.seed);
    this.population = [];
    this.generation = 0;
    this.bestEver = null;
    this.lastSnapshot = null;
    this.reset(this.seed);
  }

  // Reinicia a populacao inteira para uma nova rodada reproduzivel por seed.
  reset(seed = Date.now()) {
    this.seed = normalizeSeed(seed);
    this.rng = createMulberry32(this.seed);
    this.generation = 0;
    this.bestEver = null;
    this.population = Array.from(
      { length: this.config.populationSize },
      () => randomGenome(getGenomeBitCount(this.config), this.rng),
    );

    return this.captureSnapshot({
      trigger: "reset",
      meta: { crossoverPairs: 0, mutations: 0 },
    });
  }

  // Consolida tudo que a interface precisa saber sobre o estado atual da arena.
  captureSnapshot({ trigger, meta }) {
    const evaluated = this.population.map((genome, index) => {
      const { x, y } = decodeGenome(genome, this.config);
      const fitness = evaluateObjective(x, y);
      return {
        id: index + 1,
        genome,
        x,
        y,
        fitness,
      };
    });

    const scores = toSelectionScores(evaluated.map((entry) => entry.fitness));
    for (let index = 0; index < evaluated.length; index += 1) {
      evaluated[index].selectionScore = scores[index];
    }

    // O leaderboard e a melhor solucao historica sao derivados do mesmo conjunto avaliado.
    const leaderboard = [...evaluated].sort((left, right) => left.fitness - right.fitness);
    const best = { ...leaderboard[0] };
    const averageFitness = average(evaluated.map((entry) => entry.fitness));
    const diversity = new Set(evaluated.map((entry) => entry.genome)).size / evaluated.length;
    const championDistance = Math.hypot(best.x - KNOWN_OPTIMUM.x, best.y - KNOWN_OPTIMUM.y);

    if (!this.bestEver || best.fitness < this.bestEver.fitness) {
      this.bestEver = { ...best, generation: this.generation };
    }

    const snapshot = {
      generation: this.generation,
      config: { ...this.config },
      evaluated,
      leaderboard: leaderboard.slice(0, 5),
      best,
      bestEver: { ...this.bestEver },
      averageFitness,
      diversity,
      championDistance,
      objectiveLabel: "(1 - x)^2 + 100 * (y - x^2)^2",
      trigger,
      meta,
    };

    this.lastSnapshot = snapshot;
    return snapshot;
  }

  // Encaminha a escolha de pais para a estrategia configurada na interface.
  selectParents(evaluated, count = this.config.populationSize) {
    const selectionMethod = normalizeSelectionMethod(this.config.selectionMethod);

    if (selectionMethod === "tournament") {
      return this.selectParentsByTournament(evaluated, count);
    }

    return this.selectParentsByRoulette(evaluated, count);
  }

  // Seleciona pais por roleta ponderada a partir do score calculado para cada individuo.
  selectParentsByRoulette(evaluated, count) {
    const totalScore = evaluated.reduce((sum, entry) => sum + entry.selectionScore, 0);
    const cumulative = [];
    let running = 0;

    for (const entry of evaluated) {
      running += entry.selectionScore;
      cumulative.push(running);
    }

    if (totalScore <= FITNESS_EPSILON) {
      return shuffle(evaluated.map((entry) => entry.genome), this.rng);
    }

    const parents = [];

    // Cada vaga da nova geracao sorteia um pai de forma independente.
    for (let slot = 0; slot < count; slot += 1) {
      const draw = this.rng() * totalScore;
      let chosenIndex = 0;

      while (chosenIndex < cumulative.length && draw > cumulative[chosenIndex]) {
        chosenIndex += 1;
      }

      parents.push(evaluated[clamp(chosenIndex, 0, evaluated.length - 1)].genome);
    }

    return parents;
  }

  // No torneio, grupos aleatorios competem e apenas o melhor individuo vence.
  selectParentsByTournament(evaluated, count) {
    const parents = [];
    const tournamentSize = getTournamentSize(
      evaluated.length,
      this.config.tournamentSize,
    );

    for (let slot = 0; slot < count; slot += 1) {
      let winner = null;

      for (let round = 0; round < tournamentSize; round += 1) {
        const contender = evaluated[Math.floor(this.rng() * evaluated.length)];

        if (
          !winner ||
          contender.fitness < winner.fitness ||
          (contender.fitness === winner.fitness &&
            contender.selectionScore > winner.selectionScore)
        ) {
          winner = contender;
        }
      }

      parents.push(winner.genome);
    }

    return parents;
  }

  // Executa uma geracao completa: selecao, crossover, mutacao e nova avaliacao.
  step(overrides = {}) {
    const generationConfig = {
      crossoverRate: overrides.crossoverRate ?? this.config.crossoverRate,
      mutationRate: overrides.mutationRate ?? this.config.mutationRate,
    };

    const baseSnapshot =
      this.lastSnapshot ||
      this.captureSnapshot({
        trigger: "resume",
        meta: { crossoverPairs: 0, mutations: 0 },
      });

    const eliteCount = getEliteCount(
      this.config.populationSize,
      this.config.useElitism,
      this.config.eliteCount,
    );
    const elites =
      eliteCount > 0
        ? [...baseSnapshot.evaluated]
            .sort((left, right) => left.fitness - right.fitness)
            .slice(0, eliteCount)
            .map((entry) => entry.genome)
        : [];
    const selectedParents = this.selectParents(
      baseSnapshot.evaluated,
      this.config.populationSize - elites.length,
    );
    const shuffledParents = shuffle(selectedParents, this.rng);
    const nextPopulation = [...elites];
    let crossoverPairs = 0;
    let mutations = 0;

    // Os pais embaralhados sao consumidos em pares para recombinacao.
    for (let index = 0; index < shuffledParents.length; index += 2) {
      const parentA = shuffledParents[index];
      const parentB = shuffledParents[index + 1] ?? shuffledParents[0];
      const crossover = crossoverStep(
        parentA,
        parentB,
        generationConfig.crossoverRate,
        this.rng,
      );

      if (crossover.used) {
        crossoverPairs += 1;
      }

      for (const genome of crossover.genomes) {
        const mutated = mutationStep(genome, generationConfig.mutationRate, this.rng);
        mutations += mutated.mutations;
        nextPopulation.push(mutated.genome);

        if (nextPopulation.length === this.config.populationSize) {
          break;
        }
      }
    }

    this.population = nextPopulation;
    this.generation += 1;

    return this.captureSnapshot({
      trigger: "step",
      meta: {
        crossoverPairs,
        eliteCount: elites.length,
        mutations,
        mutationRate: generationConfig.mutationRate,
        selectionMethod: normalizeSelectionMethod(this.config.selectionMethod),
        useElitism: Boolean(this.config.useElitism),
      },
    });
  }

  // Roda varias geracoes em sequencia e devolve o ultimo snapshot observado.
  run(generations = this.config.maxGenerations) {
    let snapshot = this.lastSnapshot;

    for (let generation = 0; generation < generations; generation += 1) {
      snapshot = this.step();
    }

    return snapshot;
  }
}
