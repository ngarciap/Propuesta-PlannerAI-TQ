import contextvars
from typing import Optional

_current_user: contextvars.ContextVar[str] = contextvars.ContextVar("current_user", default="system")

def get_current_audit_user() -> str:
    return _current_user.get()

def set_current_audit_user(username: Optional[str]) -> contextvars.Token:
    val = username if username else "system"
    return _current_user.set(val)
