export type Valor = { transform?: string; opacity?: number };

export type Pose = { en: number; easing?: string; partes: Record<string, Valor> };

export type Bucle = { parte: string; fotogramas: Keyframe[]; duracion: number; alternar?: boolean };

export type Secuencia = { duracion: number; poses: Pose[]; siempre: Bucle[]; alFinal: Bucle[] };

const SUAVE = 'cubic-bezier(0.45, 0, 0.55, 1)';
const FRENA = 'cubic-bezier(0.22, 1, 0.36, 1)';
const PASO = 'cubic-bezier(0.37, 0, 0.63, 1)';

const r = (grados: number): Valor => ({ transform: `rotate(${grados}deg)` });
const t = (x: number, y: number): Valor => ({ transform: `translate(${x}px, ${y}px)` });

// La transición hacia una pose usa el easing de esa pose, pero WAAPI lo lee del fotograma anterior.
export function fotogramas(poses: Pose[]): Record<string, Keyframe[]> {
    const actual: Record<string, Valor> = {};
    const salida: Record<string, Keyframe[]> = {};
    for (const pose of poses) {
        for (const [parte, valor] of Object.entries(pose.partes)) actual[parte] = { ...actual[parte], ...valor };
        for (const [parte, valor] of Object.entries(actual)) {
            const lista = (salida[parte] ??= []);
            if (lista.length) lista[lista.length - 1].easing = pose.easing ?? SUAVE;
            lista.push({ ...valor, offset: pose.en });
        }
    }
    return salida;
}

const DE_PIE = {
    cuerpo: r(0), cabeza: r(0),
    brazoA: r(6), antebrazoA: r(8), brazoB: r(-6), antebrazoB: r(8),
    musloA: r(4), piernaA: r(0), musloB: r(-4), piernaB: r(0),
};

function caminar(desde: number, hasta: number, inicio: number, fin: number): Pose[] {
    const contacto = (adelante: 'A' | 'B') => {
        const atras = adelante === 'A' ? 'B' : 'A';
        return {
            [`muslo${adelante}`]: r(24), [`pierna${adelante}`]: r(-4), [`muslo${atras}`]: r(-20), [`pierna${atras}`]: r(-18),
            [`brazo${adelante}`]: r(-20), [`brazo${atras}`]: r(20), antebrazoA: r(18), antebrazoB: r(18), cuerpo: r(-4),
        };
    };
    const cruce = (apoyo: 'A' | 'B') => {
        const vuela = apoyo === 'A' ? 'B' : 'A';
        return {
            [`muslo${apoyo}`]: r(-2), [`pierna${apoyo}`]: r(0), [`muslo${vuela}`]: r(14), [`pierna${vuela}`]: r(-42),
            brazoA: r(0), brazoB: r(0), antebrazoA: r(14), antebrazoB: r(14), cuerpo: r(-5),
        };
    };
    const pasos = [contacto('A'), cruce('A'), contacto('B')];
    const tramo = (fin - inicio) / (pasos.length + 1);
    const avance = (hasta - desde) / (pasos.length + 1);
    return [
        ...pasos.map((partes, i) => ({
            en: inicio + tramo * (i + 1), easing: PASO,
            partes: { ...partes, raiz: t(desde + avance * (i + 1), i % 2 ? -1.2 : 1.2) },
        })),
        { en: fin, easing: FRENA, partes: { ...DE_PIE, raiz: t(hasta, 0) } },
    ];
}

const X_FUERA = 128;
const X_FINAL = 94;
const CAMINATA = 1000;

function entrar(duracion: number, extra: Record<string, Valor>): Pose[] {
    return [
        { en: 0, partes: { ...DE_PIE, raiz: t(X_FUERA, 0), cuerpo: r(-4), ...extra } },
        ...caminar(X_FUERA, X_FINAL, 0, CAMINATA / duracion),
    ];
}

const RESPIRA: Bucle = {
    parte: 'respira', duracion: 1900, alternar: true,
    fotogramas: [{ transform: 'scale(1, 1)' }, { transform: 'scale(1.01, 1.018)' }],
};

const DURACION_PLANEAR = 3000;
const enPlanear = (milisegundos: number) => milisegundos / DURACION_PLANEAR;

export const PLANEAR: Secuencia = {
    duracion: DURACION_PLANEAR,
    poses: [
        ...entrar(DURACION_PLANEAR, {
            gafas: { transform: 'translate(-6px, 3px)', opacity: 0 },
            burbujas: { opacity: 0 }, nube: { transform: 'scale(0.3)', opacity: 0 },
        }),
        { en: enPlanear(1250), partes: { brazoA: r(100), antebrazoA: r(115) } },
        { en: enPlanear(1320), partes: { gafas: { transform: 'translate(-5px, 1px)', opacity: 1 } } },
        { en: enPlanear(1500), partes: { brazoA: r(92), antebrazoA: r(128), gafas: { transform: 'translate(0px, 0px)', opacity: 1 } } },
        { en: enPlanear(1640), partes: { brazoA: r(30), antebrazoA: r(40) } },
        {
            en: enPlanear(1940), easing: FRENA,
            partes: { brazoA: r(45), antebrazoA: r(161), brazoB: r(20), antebrazoB: r(85), cabeza: r(9), cuerpo: r(-2) },
        },
        { en: enPlanear(2150), partes: { burbujas: { opacity: 1 } } },
        { en: enPlanear(2500), easing: FRENA, partes: { nube: { transform: 'scale(1)', opacity: 1 } } },
        { en: 1, partes: {} },
    ],
    siempre: [RESPIRA],
    alFinal: [
        { parte: 'ideaPulso', duracion: 900, alternar: true, fotogramas: [{ opacity: 1 }, { opacity: 0.25 }] },
        { parte: 'mirada', duracion: 2600, alternar: true, fotogramas: [r(0), r(4)] },
    ],
};

const DURACION_INFORMES = 2400;
const enInformes = (milisegundos: number) => milisegundos / DURACION_INFORMES;

export const INFORMES: Secuencia = {
    duracion: DURACION_INFORMES,
    poses: [
        ...entrar(DURACION_INFORMES, { tabla: { transform: 'translate(12px, 6px) scale(0.3)', opacity: 0 } }),
        { en: enInformes(1250), partes: { brazoA: r(-35), antebrazoA: r(-15), cabeza: r(6) } },
        { en: enInformes(1350), partes: { tabla: { transform: 'translate(10px, 5px) scale(0.5)', opacity: 1 } } },
        {
            en: enInformes(1700), easing: FRENA,
            partes: {
                brazoA: r(20), antebrazoA: r(75), brazoB: r(15), antebrazoB: r(80), cabeza: r(0),
                tabla: { transform: 'translate(0px, 0px) scale(1)', opacity: 1 },
            },
        },
        { en: enInformes(2100), partes: { cabeza: r(-14), cuerpo: r(-3) } },
        { en: 1, partes: {} },
    ],
    siempre: [RESPIRA],
    alFinal: [
        {
            parte: 'mirada', duracion: 4800,
            fotogramas: [
                { ...r(3), offset: 0 }, { ...r(-3), offset: 0.22 }, { ...r(3), offset: 0.25 }, { ...r(-3), offset: 0.47 },
                { ...r(3), offset: 0.5 }, { ...r(-3), offset: 0.72 }, { ...r(3), offset: 0.75 }, { ...r(3), offset: 1 },
            ],
        },
        {
            parte: 'hoja', duracion: 4800,
            fotogramas: [
                { transform: 'scaleY(1)', offset: 0 }, { transform: 'scaleY(1)', offset: 0.86 },
                { transform: 'scaleY(0.05)', offset: 0.92 }, { transform: 'scaleY(1)', offset: 0.98 },
            ],
        },
    ],
};
