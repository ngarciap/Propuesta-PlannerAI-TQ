import { useState } from 'react';
import { Toaster } from 'react-hot-toast';
import { createBrowserRouter, createRoutesFromElements, Route, RouterProvider } from 'react-router-dom';
import { MainLayout } from './components/Layout/MainLayout';
import { RequireAuth } from './auth/RequireAuth';
import { RequireRol } from './auth/RequireRol';
import { ALLOWED_ROLES, ROLES, puedeVer } from './auth/roles';
import { useAuth } from './auth/useAuth';

import { AuthCallback } from './pages/AuthCallback';
import { Inicio } from './pages/Inicio';
import { LoggedOut } from './pages/LoggedOut';
import { Proximamente } from './pages/Proximamente';

import ConfiguracionPage from './modules/configuracion/pages/ConfiguracionPage';
import HealthCheckPage from './modules/healthcheck/pages/HealthCheckPage';
import HerramientasPage from './modules/herramientas/pages/HerramientasPage';
import GraficaPage from './modules/planeacion/pages/GraficaPage';
import { AsistenteProvider } from './modules/planeacion/pages/AsistenteContext';
import { PanelAsistente } from './modules/planeacion/pages/PanelAsistente';
import PlaneacionPage from './modules/planeacion/pages/PlaneacionPage';
import { ConPlanesCargados, PlanesProvider } from './modules/planeacion/pages/PlanesContext';
import { AvisoAlSalir } from './modules/planeacion/pages/SinGuardar';
import { useConversacion } from './modules/planeacion/pages/useConversacion';
import SoMovilPage from './modules/planeacion/pages/SoMovilPage';

function LayoutDelPlanner() {
  const { aviso, ...voz } = useConversacion();
  return (
    <>
      <MainLayout voz={voz} asistente={(cerrar) => <PanelAsistente onCerrar={cerrar} conversando={voz.conversando} />} />
      {aviso}
    </>
  );
}

function Layout() {
  const { authData } = useAuth();
  const planner = puedeVer(authData.roles, [ROLES.PLANNER]);
  return (
    <PlanesProvider>
      <AvisoAlSalir />
      <AsistenteProvider>
        {planner ? <LayoutDelPlanner /> : <MainLayout />}
      </AsistenteProvider>
    </PlanesProvider>
  );
}

const rutas = createRoutesFromElements(
  <>
    <Route path="/" element={
      <RequireAuth allowedRoles={ALLOWED_ROLES}>
        <Layout />
      </RequireAuth>
    }>
      <Route index element={<Inicio />} />

      <Route path="planeacion" element={<RequireRol roles={[ROLES.PLANNER]}><ConPlanesCargados><PlaneacionPage /></ConPlanesCargados></RequireRol>} />
      <Route path="so-movil" element={<RequireRol roles={[ROLES.PLANNER]}><ConPlanesCargados><SoMovilPage /></ConPlanesCargados></RequireRol>} />
      <Route path="grafica" element={<RequireRol roles={[ROLES.PLANNER]}><ConPlanesCargados><GraficaPage /></ConPlanesCargados></RequireRol>} />
      <Route path="informes/*" element={<Proximamente />} />
      <Route path="herramientas" element={<RequireRol roles={[ROLES.PLANNER]}><HerramientasPage /></RequireRol>} />
      <Route path="configuracion" element={<RequireRol roles={[ROLES.ADMIN]}><ConfiguracionPage /></RequireRol>} />
      <Route path="patron-diapositivas" element={<RequireRol roles={[ROLES.ADMIN]}><Proximamente /></RequireRol>} />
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
  </>,
);

function App() {
  const [router] = useState(() => createBrowserRouter(rutas));
  return (
    <>
      <Toaster position="top-right" />
      <RouterProvider router={router} />
    </>
  );
}

export default App;
