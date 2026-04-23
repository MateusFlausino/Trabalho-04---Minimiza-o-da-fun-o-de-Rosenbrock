import { KNOWN_OPTIMUM, TomassiniGeneticArena } from "./src/ga-core.js";

// Pequena bateria deterministica para verificar se a busca continua convergindo.
const RUNS = 24;
const GENERATIONS = 140;
const SUCCESS_GAP = 0.001;

let successes = 0;
const bestGaps = [];

for (let seed = 1; seed <= RUNS; seed += 1) {
  const arena = new TomassiniGeneticArena({ seed });
  const finalSnapshot = arena.run(GENERATIONS);
  const bestGap = finalSnapshot.bestEver.fitness - KNOWN_OPTIMUM.value;
  bestGaps.push(bestGap);

  if (bestGap <= SUCCESS_GAP) {
    successes += 1;
  }
}

const averageGap =
  bestGaps.reduce((sum, value) => sum + value, 0) / bestGaps.length;
const worstGap = Math.max(...bestGaps);

// Falha quando a taxa de sucesso ou a qualidade media pioram alem do tolerado.
console.log(
  JSON.stringify(
    {
      runs: RUNS,
      generations: GENERATIONS,
      successes,
      successGap: SUCCESS_GAP,
      averageGap,
      worstGap,
    },
    null,
    2,
  ),
);

if (successes < RUNS * 0.95 || averageGap > 0.0001 || worstGap > 0.001) {
  process.exitCode = 1;
}
