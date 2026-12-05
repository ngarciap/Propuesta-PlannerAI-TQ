// El token de acceso vive solo en memoria: en localStorage sobreviviría a la pestaña y lo leería cualquier script de la página.
// La sesión la persiste oidc-client-ts en sessionStorage y AuthContext lo vuelve a cargar al abrir la aplicación.
let token: string | null = null;

export const leerTokenAcceso = (): string | null => token;

export const guardarTokenAcceso = (nuevo: string | null): void => {
    token = nuevo;
};
