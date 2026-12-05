import { Toaster } from 'react-hot-toast';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { MainLayout } from './components/Layout/MainLayout';
import { RequireAuth } from './auth/RequireAuth';
import { RequireRol } from './auth/RequireRol';
import { ALLOWED_ROLES, ROLES } from './auth/roles';

import { AuthCallback } from './pages/AuthCallback';
import { Inicio } from './pages/Inicio';
import { LoggedOut } from './pages/LoggedOut';

import HealthCheckPage from './modules/healthcheck/pages/HealthCheckPage';
import PlaneacionPage from './modules/planeacion/pages/PlaneacionPage';
import { ConPlanesCargados, PlanesProvider } from './modules/planeacion/pages/PlanesContext';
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
            <Route index element={<Inicio />} />

            <Route path="planeacion" element={<RequireRol roles={[ROLES.PLANNER]}><ConPlanesCargados><PlaneacionPage /></ConPlanesCargados></RequireRol>} />
            <Route path="so-movil" element={<RequireRol roles={[ROLES.PLANNER]}><ConPlanesCargados><SoMovilPage /></ConPlanesCargados></RequireRol>} />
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
