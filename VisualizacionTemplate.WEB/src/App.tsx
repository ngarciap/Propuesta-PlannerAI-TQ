import { Toaster } from 'react-hot-toast';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { MainLayout } from './components/Layout/MainLayout';
import { RequireAuth } from './auth/RequireAuth';
import { RequireRol } from './auth/RequireRol';
import { ALLOWED_ROLES, ROLES } from './auth/roles';

import { AuthCallback } from './pages/AuthCallback';
import { LoggedOut } from './pages/LoggedOut';

import HealthCheckPage from './modules/healthcheck/pages/HealthCheckPage';
import PlaneacionPage from './modules/planeacion/pages/PlaneacionPage';
import { PlanesProvider } from './modules/planeacion/pages/PlanesContext';
import SoMovilPage from './modules/planeacion/pages/SoMovilPage';

function App() {
  return (
    <>
      <Toaster position="top-right" />
      <BrowserRouter>
        <Routes>
          <Route path="/" element={
            <RequireAuth allowedRoles={ALLOWED_ROLES}>
              <PlanesProvider>
                <MainLayout />
              </PlanesProvider>
            </RequireAuth>
          }>
            <Route index element={
              <div className="flex flex-col items-center justify-center h-full text-gray">
                <h2 className="text-2xl font-bold mb-2 text-gray-fore">Bienvenido a la Plantilla de Visualización</h2>
                <p>Selecciona una opción del menú para comenzar.</p>
              </div>
            } />

            <Route path="planeacion" element={<RequireRol roles={[ROLES.PLANNER]}><PlaneacionPage /></RequireRol>} />
            <Route path="so-movil" element={<RequireRol roles={[ROLES.PLANNER]}><SoMovilPage /></RequireRol>} />
            <Route path="healthcheck" element={<RequireRol roles={[ROLES.ADMIN]}><HealthCheckPage /></RequireRol>} />


            <Route path="*" element={
              <div className="flex flex-col items-center justify-center h-full text-gray">
                <h2 className="text-2xl font-bold mb-2 text-gray-fore">Pagina en Construcción</h2>
                <p>Esta funcionalidad estará disponible pronto.</p>
              </div>
            } />

          </Route>
          <Route path="/auth/callback" element={<AuthCallback />} />
          <Route path="/logout" element={<LoggedOut />} />
        </Routes >
      </BrowserRouter >

    </>
  );
}

export default App;
