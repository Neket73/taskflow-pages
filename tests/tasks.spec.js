import { test, expect } from '@playwright/test'
import { randomUUID } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'

// Все аккаунты и задачи создаются только на временном сервере.
const url = 'http://127.0.0.1:55321'
if (process.env.VITE_SUPABASE_URL !== url || process.env.TASKFLOW_TEST !== '1') {
  throw Error('Запустите тесты командой npm run ci')
}

function account() {
  return { email: randomUUID() + '@example.com', password: randomUUID() }
}

async function register(page) {
  const user = account()
  await page.goto('/')
  await page.getByText('Создать аккаунт').click()
  await page.locator('#auth-email').fill(user.email)
  await page.locator('#auth-password').fill(user.password)
  await page.locator('#auth-submit').click()
  await expect(page.locator('#user-email')).toHaveText(user.email)
  return user
}

test('После регистрации можно выйти и войти снова', async ({ page }) => {
  const user = await register(page)
  await page.locator('#sign-out').click()
  await page.locator('#auth-email').fill(user.email)
  await page.locator('#auth-password').fill(user.password)
  await page.getByRole('button', { name: 'Войти', exact: true }).click()
  await expect(page.locator('#user-email')).toHaveText(user.email)
})

test('Задача сохраняется после перезагрузки страницы', async ({ page }) => {
  await register(page)
  await page.locator('#task-input').fill('Сделать конспект')
  await page.locator('#add-submit').click()
  const task = page.getByText('Сделать конспект', { exact: true })
  await expect(task).toBeVisible()
  await page.reload()
  await expect(task).toBeVisible()
})

// Проверяем доступ напрямую через API, без интерфейса сайта.
async function newClient() {
  const client = createClient(url, process.env.VITE_SUPABASE_PUBLISHABLE_KEY,
    { auth: { persistSession: false, autoRefreshToken: false } })
  const { data, error } = await client.auth.signUp(account())
  expect(error).toBeNull()
  return { client, id: data.user.id }
}

test('Второй пользователь не видит задачу первого', async () => {
  const first = await newClient()
  const second = await newClient()
  const saved = await first.client.from('todos')
    .insert({ text: 'Личная задача', user_id: first.id }).select('id').single()
  expect(saved.error).toBeNull()

  const result = await second.client.from('todos').select('id').eq('id', saved.data.id)
  expect(result.error).toBeNull()
  expect(result.data).toEqual([])
})
