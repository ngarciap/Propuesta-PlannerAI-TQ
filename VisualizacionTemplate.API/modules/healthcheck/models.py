from dataclasses import dataclass, field
from datetime import datetime
from typing import Optional

@dataclass
class HealthCheckStatus:
    timestamp: datetime = field(default_factory=datetime.now)
    mode: Optional[str] = None
    authDisabled: Optional[bool] = None
    dbConnected: bool = False
    dbError: Optional[str] = None
    message: str = ""
