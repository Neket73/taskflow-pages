export function assertPublicConfig(url, key, local = false) {
  if (local && url === 'http://127.0.0.1:55321' && key === 'sb_publishable_local_testing_only') return
  if (!/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(url ?? '')) {
    throw new Error('Укажите HTTPS-адрес проекта в VITE_SUPABASE_URL без завершающего слеша.')
  }
  if (!/^sb_publishable_[a-zA-Z0-9_-]{20,}$/.test(key ?? '')) {
    throw new Error('Для браузера нужен публичный ключ Supabase формата sb_publishable_…')
  }
}
