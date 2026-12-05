import { describe, expect, it } from 'vitest';
import { hasRequiredRole, hasRole, isAdmin, puedeVer, ROLES } from './roles';

describe('roles', () => {
    it('exige al menos un rol permitido', () => {
        expect(hasRequiredRole([ROLES.USER])).toBe(true);
        expect(hasRequiredRole(['ERPTQ.OtraApp.Usuario'])).toBe(false);
    });

    it('distingue al administrador', () => {
        expect(isAdmin([ROLES.USER, ROLES.ADMIN])).toBe(true);
        expect(isAdmin([ROLES.USER])).toBe(false);
        expect(hasRole([ROLES.USER], ROLES.USER)).toBe(true);
    });

    it('deja ver lo que no restringe roles y lo que comparte alguno con el usuario', () => {
        expect(puedeVer([ROLES.USER])).toBe(true);
        expect(puedeVer([ROLES.USER], [])).toBe(true);
        expect(puedeVer([ROLES.USER, ROLES.ADMIN], [ROLES.ADMIN])).toBe(true);
        expect(puedeVer([ROLES.USER], [ROLES.ADMIN])).toBe(false);
    });
});
