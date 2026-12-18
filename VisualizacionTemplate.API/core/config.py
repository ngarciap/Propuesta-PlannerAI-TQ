from typing import List, Optional

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BOOLEANOS = {"BE_AUTH_DISABLED", "BE_DB_ENCRYPT", "BE_DB_TRUST_CERT", "BE_DOCS_PUBLICOS"}
ENTEROS = {"BE_PORT", "BE_DB_PORT", "BE_MAX_ARCHIVO_MB", "BE_LLM_TIMEOUT"}


class Settings(BaseSettings):
    BE_USE_MOCK: str = "BACK_MOCK"
    BE_AUTH_DISABLED: bool = False
    BE_AUTH_DISABLED_ROLES: str = ""
    BE_JWKS_URI: Optional[str] = None
    BE_JWT_AUDIENCE: Optional[str] = None
    BE_JWT_CLIENT_ID: Optional[str] = None
    BE_JWT_ISSUER: Optional[str] = None

    BE_DB_HOST: str = "localhost"
    BE_DB_PORT: int = 1433
    BE_DB_NAME: str = ""
    BE_DB_USER: str = ""
    BE_DB_PASS: str = ""
    BE_DB_ENCRYPT: bool = True
    BE_DB_TRUST_CERT: bool = False

    BE_PORT: int = 8001
    BE_CORS_ORIGIN: str = "http://localhost:4200"
    BE_DOCS_PUBLICOS: bool = False
    BE_LIMITE_GENERAL: str = "300/minute"
    BE_LIMITE_ESCRITURA: str = "20/minute"
    BE_MAX_ARCHIVO_MB: int = 20

    BE_PARQUET_DIR: str = "./data/parquet"

    BE_LLM_API_KEY: str = ""
    BE_LLM_MODELO: str = "claude-haiku-5-5"
    BE_LLM_BASE_URL: str = ""
    BE_LLM_TIMEOUT: int = 20

    model_config = SettingsConfigDict(
        env_file=(".env", ".env.local"),
        env_file_encoding="utf-8",
        extra="ignore"
    )

    # Un #{VARIABLE}# que el pipeline no reemplazó, o una variable vacía, toma el valor por defecto: así un Variable Group
    # incompleto nunca relaja la seguridad (autenticación, cifrado de la base).
    @field_validator("*", mode="before")
    @classmethod
    def clean_placeholder(cls, v, info):
        defecto = cls.model_fields[info.field_name].get_default()
        if v is None or (isinstance(v, str) and (not v.strip() or (v.startswith("#{") and v.endswith("}#")))):
            return defecto
        if info.field_name in BOOLEANOS:
            return str(v).strip().lower() in ("true", "1")
        if info.field_name in ENTEROS:
            return int(v) if str(v).strip().isdigit() else defecto
        return v

    @property
    def cors_origins(self) -> List[str]:
        if not self.BE_CORS_ORIGIN:
            return ["http://localhost:4200"]
        return [origin.strip() for origin in self.BE_CORS_ORIGIN.split(",")]

settings = Settings()
