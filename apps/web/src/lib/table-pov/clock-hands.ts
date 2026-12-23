const TURN = 2 * Math.PI

/** How far each hand has gone clockwise from twelve, in radians. */
export function clockHandAngles(date: Date) {
  const minutes = date.getMinutes()
  return {
    hour: (((date.getHours() % 12) + minutes / 60) / 12) * TURN,
    minute: (minutes / 60) * TURN,
  }
}

export function millisecondsToNextMinute(date: Date): number {
  return 60_000 - date.getSeconds() * 1000 - date.getMilliseconds()
}

export function digitalTimeOf(date: Date): string {
  const two = (value: number) => String(value).padStart(2, '0')
  return `${two(date.getHours())}:${two(date.getMinutes())}`
}

export function digitalDateOf(date: Date, language: string): string {
  const format = new Intl.DateTimeFormat(language, {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
  })
  const parts = new Map(format.formatToParts(date).map(({ type, value }) => [type, value]))
  // pt-BR abbreviates with dots and joins the parts with words that would not fit the screen
  return [parts.get('weekday'), parts.get('day'), parts.get('month')]
    .join(' ')
    .replaceAll('.', '')
    .toUpperCase()
}
