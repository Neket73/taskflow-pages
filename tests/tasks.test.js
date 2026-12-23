import test from 'node:test'
import assert from 'node:assert/strict'
import { summary, visible, taskText, taskCount } from '../src/tasks.js'

const items = [
  { id: 1, priority: 1, completed: true },
  { id: 2, priority: 3, completed: false },
  { id: 3, priority: 3, completed: false }
]
test('При пустом списке доля выполнения равна нулю', () => {
  assert.deepEqual(summary([]), { all: 0, open: 0, done: 0, percent: 0 })
})
test('Прогресс округляется и учитывает весь список', () => {
  assert.deepEqual(summary(items), { all: 3, open: 2, done: 1, percent: 33 })
  assert.equal(summary(items.slice(0, 1)).percent, 100)
})
test('Фильтры разделяют задачи по статусу', () => {
  assert.deepEqual(visible(items, 'open'), items.slice(1))
  assert.deepEqual(visible(items, 'done'), items.slice(0, 1))
})
test('Сортировка стабильна и не меняет исходный порядок', () => {
  assert.deepEqual(visible(items, 'all', true).map(t => t.id), [2,3,1])
  assert.deepEqual(visible(items, 'all', false).map(t => t.id), [1,2,3])
})
test('Принимаются непустые задачи длиной до 500 символов', () => {
  assert.equal(taskText('  Задача  '), 'Задача')
  assert.equal(taskText('я'.repeat(500)).length, 500)
  assert.throws(() => taskText('я'.repeat(501)))
  assert.throws(() => taskText(' \n\t '))
})
test('Счётчик согласуется с числительными', () => {
  assert.deepEqual([0,1,2,11,21,32].map(taskCount), ['0 задач','1 задача','2 задачи','11 задач','21 задача','32 задачи'])
})
