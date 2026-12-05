from typing import Generic, TypeVar, Optional, Any, List
from pydantic import BaseModel

T = TypeVar("T")

class ApiResponse(BaseModel, Generic[T]):
    data: Optional[T] = None
    message: str = ""
    success: bool = True
    errors: Optional[List[str]] = None

    @classmethod
    def ok(cls, data: Any = None, message: str = "Operación exitosa") -> "ApiResponse[T]":
        return cls(data=data, message=message, success=True)

    @classmethod
    def error(cls, message: str = "Ha ocurrido un error", data: Any = None) -> "ApiResponse[T]":
        return cls(data=data, message=message, success=False)
