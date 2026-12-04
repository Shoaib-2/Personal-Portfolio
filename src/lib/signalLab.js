// Pulse arrival times in milliseconds within one simulated second.
export const signals = [
  [90, 250, 415, 580, 746, 910],
  [75, 235, 405, 565, 724, 892],
  [74, 119, 380, 426, 805, 953],
  [102, 186, 247, 534, 606, 894],
  [110, 367, 617, 877],
  [82, 126, 405, 468, 519, 795, 831, 944],
  [62, 186, 315, 438, 558, 686, 812, 939],
  [87, 139, 559, 882],
];

const starterExamples = [
  { times: [90, 250, 410, 570, 730, 890], label: 'Beacon' },
  { times: [70, 110, 376, 420, 826, 953], label: 'Noise' },
];

export function signalFeatures(times) {
  const gaps = times.slice(1).map((time, index) => time - times[index]);
  const meanGap = (times.at(-1) - times[0]) / gaps.length;
  const meanDeviation = gaps.reduce((total, gap) => total + Math.abs(gap - meanGap), 0) / gaps.length;
  return { rate: times.length, variation: meanDeviation / meanGap };
}

export function predictSignal(times, labels) {
  const target = signalFeatures(times);
  const visitorExamples = Object.entries(labels).map(([index, label]) => ({
    times: signals[index], label,
  }));
  let nearest;
  let shortest = Infinity;
  // Put visitor labels first so their correction wins if a starting example ties.
  for (const example of [...visitorExamples, ...starterExamples]) {
    const features = signalFeatures(example.times);
    // Rate and timing variation should both contribute on comparable scales.
    const distance = ((features.rate - target.rate) / 10) ** 2
      + (features.variation - target.variation) ** 2;
    if (distance < shortest) {
      nearest = example.label;
      shortest = distance;
    }
  }
  return nearest;
}
