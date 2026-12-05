import { ROLES } from '../../auth/roles';

export function anclaRol(rol: string): string {
    const ultimo = rol.split('.').pop() ?? rol;
    const kebab = ultimo
        .normalize('NFD').replace(/[̀-ͯ]/g, '')
        .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
        .replace(/[^A-Za-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .toLowerCase();
    return `rol-${kebab}`;
}

export function urlCentroAyuda(rolesUsuario: string[], base: string = import.meta.env.BASE_URL): string {
    const rol = Object.values(ROLES).find(r => rolesUsuario.includes(r));
    const raiz = base.endsWith('/') ? base : `${base}/`;
    return `${raiz}Centro-Ayuda.html${rol ? `#${anclaRol(rol)}` : ''}`;
}
