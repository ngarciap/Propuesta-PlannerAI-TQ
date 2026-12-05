// Roles del Componente de Seguridad (IdentityServer): reemplazar NombreProyecto por el nombre del proyecto.
export const ROLES = {
    ADMIN: 'ERPTQ.NombreProyecto.Administrador',
    USER: 'ERPTQ.NombreProyecto.Usuario',
} as const;

export const ALLOWED_ROLES: string[] = [ROLES.ADMIN, ROLES.USER];

export function hasRequiredRole(userRoles: string[]): boolean {
    return userRoles.some(r => ALLOWED_ROLES.includes(r));
}

export function hasRole(userRoles: string[], role: string): boolean {
    return userRoles.includes(role);
}

export function isAdmin(userRoles: string[]): boolean {
    return userRoles.includes(ROLES.ADMIN);
}

export function puedeVer(userRoles: string[], permitidos?: readonly string[]): boolean {
    return !permitidos?.length || userRoles.some(r => permitidos.includes(r));
}
