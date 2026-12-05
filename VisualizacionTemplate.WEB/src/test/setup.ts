import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, vi } from 'vitest';

const ANCHO_INICIAL = window.innerWidth;

afterEach(() => {
    cleanup();
    vi.useRealTimers();
    localStorage.clear();
    sessionStorage.clear();
    document.title = '';
    window.innerWidth = ANCHO_INICIAL;
});
