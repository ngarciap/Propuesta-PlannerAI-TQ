import { Toaster } from 'react-hot-toast';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { MainLayout } from './components/Layout/MainLayout';
import { RequireAuth } from './auth/RequireAuth';
import { RequireRol } from './auth/RequireRol';
import { ALLOWED_ROLES, ROLES, puedeVer } from './auth/roles';
import { useAuth } from './auth/useAuth';

import { AuthCallback } from './pages/AuthCallback';
import { Inicio } from './pages/Inicio';
import { LoggedOut } from './pages/LoggedOut';

import HealthCheckPage from './modules/healthcheck/pages/HealthCheckPage';
import { AsistenteProvider } from './modules/planeacion/pages/AsistenteContext';
import { PanelAsistente } from './modules/planeacion/pages/PanelAsistente';
import PlaneacionPage from './modules/planeacion/pages/PlaneacionPage';
import { ConPlanesCargados, PlanesProvider } from './modules/planeacion/pages/PlanesContext';
import SoMovilPage from './modules/planeacion/pages/SoMovilPage';

function Layout() {
  const { authData } = useAuth();
  const planner = puedeVer(authData.roles, [ROLES.PLANNER]);
  return (
    <PlanesProvider>
      <AsistenteProvider>
        <MainLayout asistente={planner ? (cerrar) => <PanelAsistente onCerrar={cerrar} /> : undefined} />
      </AsistenteProvider>
    </PlanesProvider>
  );
}

function App() {
  return (
    <>
      <Toaster position="top-right" />
      <BrowserRouter>
        <Routes>
          <Route path="/" element={
            <RequireAuth allowedRoles={ALLOWED_ROLES}>
              <Layout />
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
