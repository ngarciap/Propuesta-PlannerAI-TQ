import { describe, expect, it } from 'vitest';
import { ROLES } from '../../auth/roles';
import { anclaRol, urlCentroAyuda } from './centroAyuda';

describe('Centro de Ayuda', () => {
    it('el ancla del rol es rol- más el último segmento del nombre en kebab-case, sin tildes', () => {
        expect(anclaRol(ROLES.ADMIN)).toBe('rol-administrador');
        expect(anclaRol(ROLES.PLANNER)).toBe('rol-planner');
        expect(anclaRol('ERPTQ.App.JefeDeÁrea')).toBe('rol-jefe-de-area');
        expect(anclaRol('Administrador')).toBe('rol-administrador');
    });

    it('abre en la sección del primer rol de la aplicación que tenga el usuario, en el orden de ROLES', () => {
        expect(urlCentroAyuda([ROLES.PLANNER, ROLES.ADMIN], '/')).toBe('/Centro-Ayuda.html#rol-administrador');
        expect(urlCentroAyuda([ROLES.PLANNER], '/')).toBe('/Centro-Ayuda.html#rol-planner');
    });

    it('sin un rol de la aplicación abre la portada', () => {
        expect(urlCentroAyuda(['ERPTQ.OtraApp.Administrador'], '/')).toBe('/Centro-Ayuda.html');
    });

    it('respeta la ruta base del despliegue', () => {
        expect(urlCentroAyuda([ROLES.PLANNER], '/ventas')).toBe('/ventas/Centro-Ayuda.html#rol-planner');
    });
});
