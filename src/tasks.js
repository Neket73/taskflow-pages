export const priorities = { 1: 'Низкий', 2: 'Средний', 3: 'Высокий' }

export function summary(items) {
  const done = items.filter(t => t.completed).length
  const all = items.length
  return { all, done, open: all - done, percent: all ? Math.round(100 * done / all) : 0 }
}

export function visible(items, filter, byPriority) {
  const rows = items.filter(t => filter === 'all' || t.completed === (filter === 'done'))
  if (byPriority) rows.sort((a, b) => b.priority - a.priority)
  return rows
}

export function taskText(value) {
  const text = value.trim()
  if (!text || text.length > 500) throw new Error('Укажите задачу длиной от 1 до 500 символов.')
  return text
}

export function taskCount(n) {
  const form = new Intl.PluralRules('ru').select(n)
  return n + ' ' + ({ one: 'задача', few: 'задачи', many: 'задач' }[form] ?? 'задачи')
}



