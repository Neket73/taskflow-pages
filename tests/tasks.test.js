import test from 'node:test'
import assert from 'node:assert/strict'
import { summary, visible, taskText } from '../src/tasks.js'

// Две задачи для примера. Первая готова, вторая ещё в работе.
const tasks = [
  { text: 'Прочитать главу', completed: true },
  { text: 'Сделать конспект', completed: false }
]

test('Выполнена одна задача из двух — прогресс 50%', () => {
  assert.equal(summary(tasks).percent, 50)
})

test('Фильтр активных показывает только незавершённую задачу', () => {
  const active = visible(tasks, 'open')
  assert.deepEqual(active, [tasks[1]])
})

test('Задачу из одних пробелов создать нельзя', () => {
  assert.throws(() => taskText('   '))
})
