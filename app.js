import { createClient } from '@supabase/supabase-js'
import { createElement, LogOut, Flag, Plus, ArrowDownWideNarrow, Trash2, Pencil, Check, X } from 'lucide'
import '@fontsource-variable/manrope'
import { priorities, summary, visible, taskText, taskCount } from './src/tasks.js'

const $ = id => document.getElementById(id)
const icon = name => createElement(name, { width: 18, height: 18, 'aria-hidden': 'true' })
const icons = { LogOut, Flag, Plus, ArrowDownWideNarrow, Trash2 }
document.querySelectorAll('i[data-icon]').forEach(i => i.replaceWith(icon(icons[i.dataset.icon])))
const { VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: key } = import.meta.env
if (url && key) init(createClient(url, key))
else $('loading').textContent = 'Для запуска задайте параметры Supabase в файле .env.local.'

function init(supabase) {
  const list = $('task-list')
  const filters = [...document.querySelectorAll('[data-filter]')]
  let todos = [], user = null, filter = 'all', byPriority = false, signup = false, editingId = null
  let generation = 0, busy = false
  const fields = 'id, text, completed, priority'
  const table = () => supabase.from('todos')

  function message(id, text = '', isError = true) {
    $(id).hidden = !text
    $(id).textContent = text
    $(id).classList.toggle('error', isError)
  }

  function setBusy(value) {
    busy = value
    $('app-section').setAttribute('aria-busy', String(busy))
    for (const control of document.querySelectorAll('#app-section button, #app-section input, #app-section select')) {
      control.disabled = busy
    }
  }

  async function mutate(operation, apply) {
    if (!user || busy) return
    const version = generation
    message('task-error')
    setBusy(true)
    try {
      const { data, error } = await operation()
      if (version !== generation) return
      if (error) throw error
      apply(data)
      editingId = null
      renderTodos()
    } catch (error) {
      if (version !== generation) return
      message('task-error', error.code === '23514' ? 'Проверьте текст и приоритет задачи.' :
        'Не удалось обновить список. Проверьте подключение и перезагрузите страницу.')
      if (!editingId) renderTodos()
    } finally {
      if (version === generation) setBusy(false)
    }
  }

  async function loadTodos() {
    await mutate(async () => {
      const rows = []
      for (let start = 0; ; start += 500) {
        const { data, error } = await table().select(fields)
          .order('created_at').order('id').range(start, start + 499)
        if (error) return { error }
        rows.push(...data)
        if (data.length < 500) return { data: rows }
      }
    }, data => { todos = data })
  }

  function action(symbol, label, onClick) {
    const button = document.createElement('button')
    button.type = 'button'
    button.title = label
    button.setAttribute('aria-label', label)
    button.className = 'action'
    button.append(icon(symbol))
    button.onclick = onClick
    return button
  }

  function patch(todo, values) {
    return mutate(() => table().update(values).eq('id', todo.id).select(fields).single(),
      row => Object.assign(todo, row))
  }

  function renderEdit(li, todo) {
    const input = document.createElement('input')
    input.value = todo.text
    input.maxLength = 500
    input.setAttribute('aria-label', 'Текст задачи')
    const select = $('priority').cloneNode(true)
    select.removeAttribute('id')
    select.setAttribute('aria-label', 'Изменить приоритет')
    select.value = String(todo.priority)
    const save = () => {
      try { patch(todo, { text: taskText(input.value), priority: Number(select.value) }) }
      catch (e) { message('task-error', e.message); input.focus() }
    }
    const cancel = () => { editingId = null; message('task-error'); renderTodos() }
    input.onkeydown = e => {
      if (e.key === 'Enter') save()
      if (e.key === 'Escape') cancel()
    }
    li.classList.add('editing')
    li.append(input, select, action(Check, 'Сохранить', save), action(X, 'Отмена', cancel))
    input.select()
  }

  function renderTodos() {
    list.replaceChildren()
    const counts = summary(todos)
    for (const btn of filters) {
      btn.setAttribute('aria-pressed', String(btn.dataset.filter === filter))
      btn.querySelector('span').textContent = counts[btn.dataset.filter]
    }
    $('sort').setAttribute('aria-pressed', String(byPriority))
    $('progress').value = counts.percent
    $('progress-label').textContent = 'Выполнено ' + counts.done + ' из ' + counts.all
    $('percent').textContent = counts.percent + '%'
    $('remaining').textContent = 'Осталось выполнить: ' + taskCount(counts.open)
    $('clear-completed').hidden = !counts.done
    const rows = visible(todos, filter, byPriority)
    $('empty-state').hidden = rows.length > 0
    $('empty-state').textContent = {
      all: 'Список пока пуст. Добавьте первую задачу выше.',
      open: 'Активных задач нет.', done: 'Готовых задач пока нет.'
    }[filter]
    for (const todo of rows) {
      const li = document.createElement('li')
      list.append(li)
      if (editingId === todo.id) { renderEdit(li, todo); continue }
      const checkbox = document.createElement('input')
      checkbox.type = 'checkbox'
      checkbox.checked = todo.completed
      checkbox.id = 'task-' + todo.id
      checkbox.onchange = () => patch(todo, { completed: checkbox.checked })
      const label = document.createElement('label')
      label.htmlFor = checkbox.id
      label.textContent = todo.text
      const tag = document.createElement('span')
      tag.className = 'tag p' + todo.priority
      tag.textContent = priorities[todo.priority]
      const edit = action(Pencil, 'Изменить: ' + todo.text, () => { editingId = todo.id; renderTodos() })
      const del = action(Trash2, 'Удалить: ' + todo.text, () => {
        if (confirm('Удалить задачу «' + todo.text + '»?')) {
          mutate(() => table().delete().eq('id', todo.id).select('id').single(),
            () => { todos = todos.filter(t => t.id !== todo.id) })
        }
      })
      li.append(checkbox, label, tag, edit, del)
    }
  }

  $('add-form').onsubmit = async e => {
    e.preventDefault()
    const input = $('task-input')
    let text
    try { text = taskText(input.value) } catch (e) { message('task-error', e.message); return }
    const priority = Number($('priority').value)
    await mutate(() => table().insert({ user_id: user.id, text, priority }).select(fields).single(), row => {
      todos.push(row)
      if (filter === 'done') filter = 'all'
      $('add-form').reset()
    })
    input.focus()
  }
  $('clear-completed').onclick = () => {
    if (confirm('Удалить все выполненные задачи?')) {
      mutate(() => table().delete().eq('completed', true).select('id'), deleted => {
        const ids = new Set(deleted.map(t => t.id))
        todos = todos.filter(t => !ids.has(t.id))
      })
    }
  }
  for (const btn of filters) btn.onclick = () => {
    filter = btn.dataset.filter
    editingId = null
    renderTodos()
  }
  $('sort').onclick = () => { byPriority = !byPriority; renderTodos() }

  function authMode(value) {
    signup = value
    $('auth-title').textContent = signup ? 'Регистрация' : 'Вход'
    $('auth-submit').textContent = signup ? 'Зарегистрироваться' : 'Войти'
    $('auth-toggle-mode').textContent = signup ? 'Уже есть аккаунт? Войти' : 'Создать аккаунт'
    $('auth-password').autocomplete = signup ? 'new-password' : 'current-password'
    message('auth-message')
  }
  $('auth-toggle-mode').onclick = () => authMode(!signup)
  $('auth-form').onsubmit = async e => {
    e.preventDefault()
    const email = $('auth-email').value.trim(), password = $('auth-password').value
    message('auth-message')
    $('auth-submit').disabled = $('auth-toggle-mode').disabled = true
    try {
      const { data, error } = signup
        ? await supabase.auth.signUp({ email, password, options: { emailRedirectTo: location.origin + location.pathname } })
        : await supabase.auth.signInWithPassword({ email, password })
      if (error) throw error
      $('auth-password').value = ''
      if (!data.session) {
        authMode(false)
        message('auth-message', 'Подтвердите адрес по ссылке из письма и войдите.', false)
      }
    } catch (e) {
      const errors = {
        invalid_credentials: 'Неверная почта или пароль.',
        email_not_confirmed: 'Подтвердите адрес по ссылке из письма.',
        user_already_exists: 'Адрес уже зарегистрирован. Войдите в аккаунт.',
        weak_password: 'Выберите более надёжный пароль.',
        email_address_invalid: 'Проверьте адрес электронной почты.',
        over_request_rate_limit: 'Слишком много попыток. Попробуйте позже.'
      }
      message('auth-message', errors[e.code] || 'Не удалось войти. Проверьте данные и соединение.')
    } finally {
      $('auth-submit').disabled = $('auth-toggle-mode').disabled = false
    }
  }
  $('sign-out').onclick = async () => {
    const { error } = await supabase.auth.signOut({ scope: 'local' })
    if (error) message('task-error', 'Не удалось выйти. Попробуйте ещё раз.')
  }
  supabase.auth.onAuthStateChange((event, session) => {
    if (session?.user && session.user.id === user?.id) return
    generation++
    user = session?.user ?? null
    $('loading').hidden = true
    $('auth-section').hidden = Boolean(user)
    $('app-section').hidden = $('account').hidden = !user
    todos = []
    editingId = null
    byPriority = false
    filter = 'all'
    setBusy(false)
    $('auth-form').reset()
    $('add-form').reset()
    message('task-error')
    authMode(false)
    renderTodos()
    $('user-email').textContent = user?.email ?? ''
    $('avatar').textContent = user?.email?.[0]?.toUpperCase() ?? ''
    if (user) setTimeout(() => { if (user) loadTodos() }, 0)
  })
}
