import type { Api } from './contract'
import { httpApi } from './http'

export const API_MODE: 'mock' | 'http' = import.meta.env.VITE_API_MODE === 'http' ? 'http' : 'mock'

const demo = import.meta.env.VITE_API_MODE === 'http' ? null : await import('./mock')
export const api: Api = demo?.mockApi ?? httpApi
export const resetMockData = () => demo?.resetMockData()

export { ApiError } from './contract'
export type { Api } from './contract'
