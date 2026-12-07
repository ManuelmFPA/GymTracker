import { Suspense, lazy } from 'react'
import { Routes, Route } from 'react-router-dom'
import { AppLayout } from './components/AppLayout'
import { GuestRoute } from './components/GuestRoute'
import { ProtectedRoute } from './components/ProtectedRoute'
import { PageLoader } from './components/PageLoader'

// Cada página se descarga solo cuando se abre: la primera carga es más liviana.
const Login = lazy(() => import('./pages/Login'))
const Register = lazy(() => import('./pages/Register'))
const Dashboard = lazy(() => import('./pages/Dashboard'))
const Rutinas = lazy(() => import('./pages/Rutinas'))
const NuevaRutina = lazy(() => import('./pages/NuevaRutina'))
const Entrenar = lazy(() => import('./pages/Entrenar'))
const Exercises = lazy(() => import('./pages/Exercises'))
const Progreso = lazy(() => import('./pages/Progreso'))
const Perfil = lazy(() => import('./pages/Perfil'))
const RutinaCompartida = lazy(() => import('./pages/RutinaCompartida'))
const Plantillas = lazy(() => import('./pages/Plantillas'))
const Fisico = lazy(() => import('./pages/Fisico'))
const Medir = lazy(() => import('./pages/Medir'))
const Amigos = lazy(() => import('./pages/Amigos'))


export default function App() {
  return (
    <Suspense fallback={<PageLoader />}>
    <Routes>
      <Route element={<GuestRoute />}>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
      </Route>

      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route path="/" element={<Dashboard />} />
          <Route path="/rutinas" element={<Rutinas />} />
          <Route path="/rutinas/nueva" element={<NuevaRutina />} />
          <Route path="/rutinas/:id/editar" element={<NuevaRutina />} />
          <Route path="/rutinas/compartida/:code" element={<RutinaCompartida />} />
          <Route path="/rutinas/plantillas" element={<Plantillas />} />
          <Route path="/entrenar" element={<Entrenar />} />
          <Route path="/ejercicios" element={<Exercises />} />
          <Route path="/progreso" element={<Progreso />} />
          <Route path="/fisico" element={<Fisico />} />
          <Route path="/fisico/medir" element={<Medir />} />
          <Route path="/amigos" element={<Amigos />} />
          <Route path="/perfil" element={<Perfil />} />
        </Route>
      </Route>
    </Routes>
    </Suspense>
  )
}
