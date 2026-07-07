export function parseStepMinutes(text) {
  if (!text) return null;
  const t = String(text).toLowerCase();
  const hour = t.match(/(\d+)\s*(?:saat|sa\.?\b)/);
  if (hour) return Math.min(180, Number(hour[1]) * 60);
  const min = t.match(/(\d+)\s*(?:dk\.?|dakika|dak\.?|min(?:ute)?s?)/);
  if (min) return Math.min(180, Number(min[1]));
  return null;
}
