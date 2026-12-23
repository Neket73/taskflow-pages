import test from 'node:test'
import assert from 'node:assert/strict'
import { assertPublicConfig } from '../src/config.js'
const project = 'https://abcdefghijklmnopqrst.supabase.co'
const key = 'sb_publishable_abcdefghijklmnopqrstuvwxyz'
test('Принимается адрес Supabase с публичным ключом', () => {
  assert.doesNotThrow(() => assertPublicConfig(project, key))
})
test('Сборка отклоняет пустые и секретные ключи', () => {
  for (const secret of [undefined, '', 'sb_secret_do_not_use', 'service_role', 'eyJ.faked.key']) {
    assert.throws(() => assertPublicConfig(project, secret))
  }
})
test('Локальные параметры допустимы только для тестов', () => {
  const values = ['http://127.0.0.1:55321', 'sb_publishable_local_testing_only']
  assert.throws(() => assertPublicConfig(...values))
  assert.doesNotThrow(() => assertPublicConfig(...values, true))
  assert.throws(() => assertPublicConfig('http://example.org', key))
})
