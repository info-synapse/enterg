export function safeBetEligibility(lines: { eventId: number; odds: number }[], straightOdds: number, straightAmount: number) {
  const visible = new Set(lines.map(l => l.eventId)).size >= 4;
  const reasons: string[] = [];
  if (!visible) reasons.push('Add at least 4 different events.');
  if (!Number.isFinite(straightAmount) || straightAmount <= 0 || straightAmount > 300) reasons.push('The straight bet amount must be greater than 0 and no more than 300.');
  if (!Number.isFinite(straightOdds) || straightOdds <= 150) reasons.push('Straight odds must be greater than 150.');
  if (lines.some(l => !Number.isFinite(l.odds) || l.odds <= 0 || l.odds > 5)) reasons.push('Each selection must have odds no higher than 5.00.');
  return { visible, eligible: reasons.length === 0, reasons,
    showIcon: lines.length > 0 && Number.isFinite(straightOdds) && straightOdds > 150 && lines.every(l => l.odds > 0 && l.odds < 5) };
}
