import { describe, expect, it } from 'vitest';
import { hasRole, isAdmin, puedeVer, ROLES } from './roles';

describe('roles', () => {
    it('distingue al administrador', () => {
        expect(isAdmin([ROLES.PLANNER, ROLES.ADMIN])).toBe(true);
        expect(isAdmin([ROLES.PLANNER])).toBe(false);
        expect(hasRole([ROLES.PLANNER], ROLES.PLANNER)).toBe(true);
    });

    it('deja ver lo que no restringe roles y lo que comparte alguno con el usuario', () => {
        expect(puedeVer([ROLES.PLANNER])).toBe(true);
        expect(puedeVer([ROLES.PLANNER], [])).toBe(true);
        expect(puedeVer([ROLES.PLANNER, ROLES.ADMIN], [ROLES.ADMIN])).toBe(true);
        expect(puedeVer([ROLES.PLANNER], [ROLES.ADMIN])).toBe(false);
    });
});
