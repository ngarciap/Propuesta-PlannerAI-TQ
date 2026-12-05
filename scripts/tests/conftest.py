import shutil
from pathlib import Path

import pytest

from validar_especificaciones import cargar

EJEMPLO = Path(__file__).resolve().parents[2] / ".claude" / "skills" / "especificacion-funcional" / "ejemplo" / "especificaciones"


def escribir(ruta: Path, texto: str) -> None:
    ruta.parent.mkdir(parents=True, exist_ok=True)
    ruta.write_text(texto, encoding="utf-8")


@pytest.fixture
def ejemplo(tmp_path: Path) -> Path:
    shutil.copytree(EJEMPLO, tmp_path / "especificaciones")
    return tmp_path


@pytest.fixture
def proyecto(ejemplo: Path) -> Path:
    esp = cargar(ejemplo)
    web, api = ejemplo / "Ejemplo.WEB", ejemplo / "Ejemplo.API"
    capturas = [s.campos["Captura"].strip("`") for d in esp.clase("PAN") for s in d.secciones_funcionales]
    indicadores = [i.id for d in esp.clase("MOD") for i in d.de_tipo("IND")]
    casos = [c.id for _, c in esp.casos()]
    for d in esp.clase("PAN"):
        for codigo in d.meta["codigo"]:
            (ejemplo / codigo).mkdir(parents=True, exist_ok=True)
    escribir(web / "src" / "App.tsx", "export default function App() { return null; }\n")
    escribir(web / "src" / "components" / "Layout" / "menuItems.tsx",
             "".join(f"{{ path: '{d.meta['ruta']}' }},\n" for d in esp.clase("PAN")))
    escribir(web / "src" / "modules" / "ventas" / "Tablero.tsx",
             "".join(f'<div data-testid="{c}" />\n' for c in capturas) + f"// {' '.join(indicadores)}\n")
    escribir(api / "tests" / "test_casos.py",
             "".join(f"def test_{c.lower().replace('-', '_')}():\n    pass\n\n" for c in casos))
    return ejemplo
