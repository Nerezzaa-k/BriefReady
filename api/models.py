from typing import Literal
from datetime import datetime
from pydantic import BaseModel, ConfigDict, Field, model_validator

class Model(BaseModel):
    model_config = ConfigDict(extra="forbid")

class Source(Model):
    id: str
    kind: Literal['message','reply','manual']
    text: str

class Evidence(Model):
    sourceId: str
    start: int = Field(ge=0)
    end: int = Field(gt=0)
    quote: str = Field(min_length=1)

class Finding(Model):
    id: str
    type: Literal['deliverable','feature','constraint','date','responsibility']
    label: str
    status: Literal['confirmed','unclear','missing','excluded']
    evidence: Evidence | None
    history: list[Evidence] = Field(default_factory=list,max_length=200)
    evolution: Literal['added','updated','repeated','conflict','deferred'] | None = None

    @model_validator(mode='after')
    def check_source(self):
        if not self.evidence and self.status != 'missing':
            raise ValueError("Finding needs evidence")
        return self

class Question(Model):
    disposition: Literal['clarify','rejected'] | None = None
    approvedAt: datetime | None = None
    id: str
    findingId: str
    text: str
    priceImpact: Literal['high','medium','low']
    answer: str
    draft: str = ''

class Task(Model):
    functional: bool = False
    id: str
    text: str
    evidence: list[Evidence] = Field(min_length=1)
    status: Literal['active','needs_review']

class ChangeQuote(Model):
    name: str = Field(min_length=1,max_length=70)
    scope: str = Field(min_length=1,max_length=6000)
    fee: str = Field(min_length=1,max_length=50)
    total: str = Field(max_length=50)
    timing: str = Field(min_length=1,max_length=200)
    version: int = Field(gt=0)
    createdAt: datetime
    terms: str = Field(max_length=1200)

class Decision(Model):
    quote: ChangeQuote | None = None
    decidedAt: datetime | None = None
    affectedTaskIds: list[str]
    status: Literal['pending','accepted','rejected']
    version: int | None = None
    questions: list[str] = Field(default_factory=list)
    conflicts: list[str] = Field(default_factory=list)

class ChangeRequest(Decision):
    id: str
    sourceId: str
    prior: list[Decision] = Field(default_factory=list)

class BriefVersion(Model):
    overview: list[str] = Field(default_factory=list)
    objectives: list[str] = Field(default_factory=list)
    audience: list[str] = Field(default_factory=list)
    quality: list[str] = Field(default_factory=list)
    technology: list[str] = Field(default_factory=list)
    deadline: list[str] = Field(default_factory=list)
    budget: list[str] = Field(default_factory=list)
    payments: list[str] = Field(default_factory=list)
    criteria: list[str] = Field(default_factory=list)
    signoff: list[str] = Field(default_factory=list)
    number: int = Field(gt=0)
    tasks: list[Task]
    outOfScope: list[str]
    unresolved: list[str]
    createdAt: datetime
    responsibilities: list[str] = Field(default_factory=list)
    details: list[str] = Field(default_factory=list)
    replies: list[str] = Field(default_factory=list)
    reviewNotes: list[str] = Field(default_factory=list)

class ExtraHours(Model):
    hours:str=Field(pattern=r'^\d{0,7}(?:\.\d{0,2})?$')
    on:bool

class Estimate(Model):
    currency:Literal['INR','USD','EUR','GBP']
    rate:str=Field(pattern=r'^\d{0,7}(?:\.\d{0,2})?$')
    budget:str=Field(pattern=r'^\d{0,7}(?:\.\d{0,2})?$')
    buffer:int=Field(ge=0,le=50)
    hours:dict[str,str]
    extras:dict[str,ExtraHours]

class DeliveryItem(Model):
    id: str
    state: Literal['Pending','In progress','Completed']
    owner: str = Field(max_length=90)
    requires: list[str]
    proof: str = Field(max_length=1000)
    finished: datetime | None = None

class Project(Model):
    delivery: dict[str,list[DeliveryItem]] = Field(default_factory=dict)
    analysis: Literal["semantic","rules"] | None = None
    reviewedAt: datetime | None = None
    id: str
    name: str = Field(min_length=1,max_length=70)
    estimate:Estimate|None=None
    sources: list[Source] = Field(min_length=1)
    findings: list[Finding]
    questions: list[Question]
    versions: list[BriefVersion]
    draft: BriefVersion | None = None
    changes: list[ChangeRequest]

    @model_validator(mode='after')
    def check_project(self):
        sources = {s.id:s.text for s in self.sources}
        refs = [f.evidence for f in self.findings if f.evidence]
        refs.extend(e for f in self.findings for e in f.history)
        versions = self.versions + ([self.draft] if self.draft else [])
        refs.extend(e for v in versions for t in v.tasks for e in t.evidence)
        for e in refs:
            text = sources.get(e.sourceId,'')
            if e.end > len(text) or text[e.start:e.end] != e.quote:
                raise ValueError('Invalid evidence')
        return self

