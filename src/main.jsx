import { lazy, StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { RuntimeGate } from './RuntimeGate.jsx'
import { createMoveOnSupabaseClient } from './supabaseClient.js'
import { resolveMoveOnRuntime } from './runtimeMode.js'
import './PlatformFinish.css'

const DemoApp = lazy(() => import('./App').then(module => ({ default: module.App })))
const ProductionAccess = lazy(() => import('./ProductionAccess.jsx').then(module => ({ default: module.ProductionAccess })))
const runtime = resolveMoveOnRuntime()
const supabaseClient = runtime === 'backend-pending' ? createMoveOnSupabaseClient() : null

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Suspense fallback={<main className="runtime-gate" role="status"><section className="runtime-gate-card"><p>Carregando MoveOn…</p></section></main>}>
      {runtime === 'demo'
        ? <DemoApp />
        : runtime === 'backend-pending'
          ? <ProductionAccess client={supabaseClient} />
          : <RuntimeGate mode={runtime} />}
    </Suspense>
  </StrictMode>,
)
