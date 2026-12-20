import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import '@dajiaohuang/orbcraft/styles/tokens.css'
import '@dajiaohuang/orbcraft/styles/base.css'
import '@dajiaohuang/orbcraft/styles/components.css'
import '@dajiaohuang/orbcraft/styles/ui.css'
import '@dajiaohuang/orbcraft/styles/kit.css'
import '@dajiaohuang/orbcraft/styles/themes/star-chart.css'
import './style.css'

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
