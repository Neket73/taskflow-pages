import { loadEnv } from 'vite'
import { assertPublicConfig } from '../src/config.js'
const env = loadEnv('production', process.cwd(), 'VITE_')
assertPublicConfig(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_PUBLISHABLE_KEY, process.env.TASKFLOW_TEST === '1')
