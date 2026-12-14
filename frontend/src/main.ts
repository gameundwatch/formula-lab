import { mount } from 'svelte'
import App from './App.svelte'
import './app.css'
import { applyTheme } from '$lib/render/theme'
import { app as appState } from '$lib/state.svelte'

applyTheme(appState.theme, appState.customThemes)

const target = document.getElementById('app')
if (!target) throw new Error('#app root element not found')

const app = mount(App, { target })

export default app
