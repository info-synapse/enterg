import type { MainGameForecastDataset } from '@/api/types';

// List odds have display-only IDs. Resolve their stable backend identity through
// the main-forecast configuration rather than remembering which button was clicked.
export function findMainSlipLine<T extends { id: number; eventId: number; gameId: number; forecastCode: number }>(
  eventId: string, sportId: string, label: string,
  rows: MainGameForecastDataset['items'], lines: readonly T[],
): T | undefined {
  const key = ({ '1': 'CD_1', X: 'CD_X', '2': 'CD_2' } as const)[label as '1' | 'X' | '2'];
  if (!key) return undefined;
  const event = Number(eventId.replace('backend:event:', ''));
  const sport = Number(sportId.replace('backend-', ''));
  return lines.find(line => line.eventId === event && rows.some(row =>
    row.EVT_TYPE === sport && row.MGAME_ID === line.gameId && row[key] > 0 && row[key] === line.forecastCode));
}
