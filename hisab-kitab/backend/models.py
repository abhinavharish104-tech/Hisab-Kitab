from datetime import date
from typing import Literal
from pydantic import BaseModel, ConfigDict, Field, model_validator

Category = Literal["Food","Transport","Shopping","Bills","Entertainment","Health","Education","Other","Income"]
Intent = Literal["summary","categories","budget","anomalies","recurring","trend","quality"]
class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid")
class LedgerRow(StrictModel):
    date: date
    amountPaise: int = Field(strict=True, ge=1, le=100_000_000_000)
    direction: Literal["expense","income"]
    category: Category
    needsReview: bool = Field(strict=True)
    @model_validator(mode="after")
    def consistent(self):
        if (self.direction == "income") != (self.category == "Income"):
            raise ValueError("direction/category mismatch")
        return self
class AgentRequest(StrictModel):
    period: str = Field(pattern=r"^(19\d{2}|20\d{2}|2100)-(0[1-9]|1[0-2])$")
    intents: list[Intent] = Field(min_length=1,max_length=7)
    rows: list[LedgerRow] = Field(max_length=10000)
    budgets: dict[Category,int] = Field(default_factory=dict)
    simulate_failure: bool = False
    @model_validator(mode="after")
    def bounded(self):
        if len(set(self.intents)) != len(self.intents): raise ValueError("duplicate intents")
        if len(self.budgets)>8 or "Income" in self.budgets or any(not 0<=x<=100_000_000_000 for x in self.budgets.values()):
            raise ValueError("invalid budget")
        return self
