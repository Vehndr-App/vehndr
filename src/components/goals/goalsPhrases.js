export function littleGoalsWord(count) {
  const n = Number(count) || 0;
  return n === 1 ? "little goal" : "little goals";
}

export function formatLittleGoalsCount(count) {
  const n = Number(count) || 0;
  return `${n} ${littleGoalsWord(n)}`;
}

export function formatLittleGoalsOf365(filled) {
  const n = Number(filled) || 0;
  if (n === 1) return "1 little goal of 365";
  return `${n} little goals of 365`;
}