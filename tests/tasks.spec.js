import { test, expect } from '@playwright/test'
import { randomUUID } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
import { assertPublicConfig } from '../src/config.js'

const url = process.env.VITE_SUPABASE_URL, key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY
if (url !== 'http://127.0.0.1:55321' || process.env.TASKFLOW_TEST !== '1') throw Error('Run npm run ci against a disposable cluster.')
assertPublicConfig(url, key, true)
const credentials = () => ({ email: randomUUID() + '@example.com', password: randomUUID() })
const api = () => createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })

async function register(page) {
  const account = credentials()
  await page.goto('/')
  await page.getByText('Создать аккаунт').click()
  await page.locator('#auth-email').fill(account.email)
  await page.locator('#auth-password').fill(account.password)
  await page.locator('#auth-submit').click()
  await expect(page.locator('#user-email')).toHaveText(account.email)
  await expect(page.locator('#app-section')).toHaveAttribute('aria-busy', 'false')
  return account
}
async function add(page, title, priority = 2) {
  await page.locator('#task-input').fill(title)
  await page.locator('#priority').selectOption(String(priority))
  await page.locator('#add-submit').click()
  await expect(page.getByText(title, { exact: true })).toBeVisible()
}

test('Регистрация, выход, неверный пароль и повторный вход', async ({page}) => {
  const {email,password} = await register(page)
  await add(page, 'Сохранить после выхода')
  await page.locator('#sign-out').click()
  await expect(page.locator('#task-list li')).toHaveCount(0)
  await page.locator('#auth-email').fill(email)
  await page.locator('#auth-password').fill('incorrect-password')
  await page.locator('#auth-submit').click()
  await expect(page.locator('#auth-message')).toContainText('Неверная')
  await page.locator('#auth-password').fill(password)
  await page.locator('#auth-submit').click()
  await expect(page.getByText('Сохранить после выхода')).toBeVisible()
})

test('Создание, изменение, перезагрузка, завершение и удаление', async ({page}) => {
  await register(page)
  await add(page, 'Первая задача', 1)
  await page.getByRole('button', { name: 'Изменить: Первая задача' }).click()
  await page.getByLabel('Текст задачи').fill('Обновлённая задача')
  await page.getByLabel('Изменить приоритет').selectOption('3')
  await page.getByRole('button', { name: 'Сохранить' }).click()
  await expect(page.locator('li .tag')).toHaveText('Высокий')
  await page.reload()
  await page.getByRole('checkbox', { name: 'Обновлённая задача' }).check()
  await expect(page.locator('#percent')).toHaveText('100%')
  page.once('dialog', d => d.accept())
  await page.getByRole('button', { name: 'Удалить: Обновлённая задача' }).click()
  await expect(page.locator('#empty-state')).toBeVisible()
  await expect(page.locator('#percent')).toHaveText('0%')
})

test('Сортировка, фильтры, очистка готовых и безопасный вывод текста', async ({page}) => {
  await register(page)
  const plain = '<b>Текст</b>'
  await add(page, plain, 1)
  await add(page, 'Срочная', 3)
  await expect(page.locator('li b')).toHaveCount(0)
  await page.locator('#sort').click()
  await expect(page.locator('li label').first()).toHaveText('Срочная')
  await page.getByRole('checkbox', { name: 'Срочная' }).check()
  await expect(page.locator('#progress-label')).toHaveText('Выполнено 1 из 2')
  await page.locator('[data-filter=done]').click()
  await expect(page.locator('li label')).toHaveText(['Срочная'])
  await page.locator('[data-filter=open]').click()
  await expect(page.locator('li label')).toHaveText([plain])
  page.once('dialog', d => d.accept())
  await page.locator('#clear-completed').click()
  await expect(page.locator('#progress-label')).toHaveText('Выполнено 0 из 1')
})

test('На узком экране длинный текст не создаёт горизонтальную прокрутку', async ({page}) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await register(page)
  await add(page, 'Проверка'.repeat(50))
  expect(await page.evaluate(() => globalThis.document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
})

test('API и PostgreSQL изолируют задачи двух пользователей', async () => {
  const a = api(), b = api()
  const first = await a.auth.signUp(credentials()), second = await b.auth.signUp(credentials())
  expect(first.error).toBeNull()
  expect(second.error).toBeNull()
  const owner = first.data.user.id, other = second.data.user.id
  const created = await a.from('todos').insert({ text: 'Только для A', user_id: owner }).select().single()
  expect(created.error).toBeNull()
  const id = created.data.id
  const anonymous = await api().from('todos').select()
  expect([401,403]).toContain(anonymous.status)
  for (const result of [
    await b.from('todos').select().eq('id',id),
    await b.from('todos').update({ completed:true }).eq('id',id).select(),
    await b.from('todos').delete().eq('id',id).select()
  ]) {
    expect(result.error).toBeNull()
    expect(result.data).toEqual([])
  }
  expect((await b.from('todos').insert({user_id:owner, text:'Подмена'})).error.code).toBe('42501')
  expect((await a.from('todos').update({user_id:other}).eq('id',id)).error.code).toBe('42501')
  const own = await a.from('todos').select().eq('id',id).single()
  expect(own.data.completed).toBe(false)
  expect(own.data.user_id).toBe(owner)
})

test('База проверяет длину текста, диапазон приоритета и время изменения', async () => {
  const client = api()
  const {data} = await client.auth.signUp(credentials())
  const user_id = data.user.id
  for (const invalid of [{text:'   '},{text:'Z'.repeat(501)},{text:'Задача',priority:4}]) {
    const result = await client.from('todos').insert({ ...invalid, user_id })
    expect(result.error.code).toBe('23514')
  }
  const created = await client.from('todos').insert({ user_id, text:'Время' }).select().single()
  const changed = await client.from('todos').update({completed:true}).eq('id',created.data.id).select().single()
  expect(changed.data.updated_at > created.data.updated_at).toBe(true)
})
