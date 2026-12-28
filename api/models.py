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
    status: Literal['confirmed','unclear','missing']
    evidence: Evidence | None

    @model_validator(mode='after')
    def check_source(self):
        if not self.evidence and self.status != 'missing':
            raise ValueError("Finding needs evidence")
        return self

class Question(Model):
    id: str
    findingId: str
    text: str
    priceImpact: Literal['high','medium','low']
    answer: str
    draft: str = ''

class Task(Model):
    id: str
    text: str
    evidence: list[Evidence] = Field(min_length=1)
    status: Literal['active','needs_review']

class ChangeRequest(Model):
    id: str
    sourceId: str
    affectedTaskIds: list[str]
    status: Literal['pending','accepted','rejected']
    version: int | None = None
    questions: list[str] = Field(default_factory=list)
    conflicts: list[str] = Field(default_factory=list)

class BriefVersion(Model):
    number: int = Field(gt=0)
    tasks: list[Task]
    outOfScope: list[str]
    unresolved: list[str]
    createdAt: datetime
    responsibilities: list[str] = Field(default_factory=list)
    details: list[str] = Field(default_factory=list)
    replies: list[str] = Field(default_factory=list)
    reviewNotes: list[str] = Field(default_factory=list)

class Project(Model):
    id: str
    name: str = Field(min_length=1,max_length=70)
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
        versions = self.versions + ([self.draft] if self.draft else [])
        refs.extend(e for v in versions for t in v.tasks for e in t.evidence)
        for e in refs:
            text = sources.get(e.sourceId,'')
            if e.end > len(text) or text[e.start:e.end] != e.quote:
                raise ValueError('Invalid evidence')
        return self

