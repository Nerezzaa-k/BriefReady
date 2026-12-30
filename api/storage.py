"""Explicit SQLite backups and time-limited question sessions."""
import hashlib
import json
import os
import sqlite3
import time
from contextlib import closing
from pathlib import Path
from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException
from pydantic import Field
from models import Model, Project

router=APIRouter()
Secret=Annotated[str,Field(pattern='^[0-9a-f]{64}$')]
Id=Annotated[str,Field(min_length=1,max_length=160)]

def digest(token):
    return hashlib.sha256(token.encode()).hexdigest()

def database():
    db=sqlite3.connect(os.getenv('BRIEFREADY_DB',Path(__file__).with_name('workspace.sqlite3')),timeout=5)
    db.row_factory=sqlite3.Row
    db.executescript("""
        CREATE TABLE IF NOT EXISTS snapshots(
          owner TEXT, project TEXT, title TEXT, saved INTEGER, data TEXT,
          PRIMARY KEY(owner,project));
        CREATE TABLE IF NOT EXISTS sessions(
          owner TEXT, project TEXT, token TEXT UNIQUE, expires INTEGER,
          title TEXT, questions TEXT, answers TEXT, PRIMARY KEY(owner,project));
    """)
    db.execute('DELETE FROM sessions WHERE expires<=?',(int(time.time()),))
    db.commit()
    return db

class Owner(Model):
    owner:Secret
    project:Id

class Backup(Owner):
    action:Literal['save','list','restore','delete']
    data:Project|None=None

@router.post('/backup')
def backup(req:Backup):
    owner=digest(req.owner)
    key=(owner,req.project)
    with closing(database()) as db,db:
        if req.action=='save':
            if not req.data or req.data.id!=req.project:
                raise HTTPException(422,'Project mismatch')
            data=req.data.model_dump_json(exclude_unset=True)
            if len(data.encode())>2_000_000:
                raise HTTPException(413,'Project too large')
            db.execute('INSERT OR REPLACE INTO snapshots VALUES(?,?,?,?,?)',
                       (*key,req.data.name,int(time.time()),data))
        elif req.action=='restore':
            row=db.execute('SELECT data FROM snapshots WHERE owner=? AND project=?',key).fetchone()
            if not row:
                raise HTTPException(404,'Backup unavailable')
            return json.loads(row['data'])
        elif req.action=='delete':
            db.execute('DELETE FROM snapshots WHERE owner=? AND project=?',key)
        return [dict(row) for row in db.execute('SELECT project,title,saved FROM snapshots WHERE owner=? ORDER BY saved DESC',(owner,))]

class Prompt(Model):
    id:Id
    text:str=Field(min_length=1,max_length=1000)

class Portal(Owner):
    action:Literal['create','read','revoke']
    title:str=Field(default='',max_length=70)
    questions:list[Prompt]=Field(default_factory=list,max_length=30)
    token:Secret|None=None

@router.post('/portal')
def portal(req:Portal):
    key=(digest(req.owner),req.project)
    with closing(database()) as db,db:
        if req.action=='create':
            if (not req.token or req.token==req.owner or not req.questions or not req.title.strip()
                or len({q.id for q in req.questions})!=len(req.questions) or any(not q.text.strip() for q in req.questions)):
                raise HTTPException(422,'Invalid session')
            db.execute('DELETE FROM sessions WHERE owner=? AND project=?',key)
            try:
                db.execute('INSERT INTO sessions VALUES(?,?,?,?,?,?,?)',(*key,digest(req.token),
                    int(time.time())+7*86400,req.title,json.dumps([q.model_dump() for q in req.questions]),'{}'))
            except sqlite3.IntegrityError:
                raise HTTPException(409,'Link unavailable') from None
        if req.action=='revoke':
            db.execute('DELETE FROM sessions WHERE owner=? AND project=?',key)
            return None
        row=db.execute('SELECT * FROM sessions WHERE owner=? AND project=?',key).fetchone()
        if not row:
            return None
        return dict(questions=json.loads(row['questions']),answers=json.loads(row['answers']),
                    expires=row['expires'],matches=bool(req.token and digest(req.token)==row['token']))

class Client(Model):
    token:Secret
    answers:dict[Id,Annotated[str,Field(min_length=1,max_length=6000)]]|None=Field(default=None,max_length=30)

@router.post('/client')
def client(req:Client):
    token=digest(req.token)
    with closing(database()) as db,db:
        db.execute('BEGIN IMMEDIATE')
        row=db.execute('SELECT * FROM sessions WHERE token=? AND expires>?',(token,int(time.time()))).fetchone()
        if not row:
            raise HTTPException(404,'Link unavailable')
        questions=json.loads(row['questions'])
        answers=json.loads(row['answers'])
        if req.answers is not None:
            ids={q['id'] for q in questions}
            if not req.answers or any(k not in ids or not v.strip() for k,v in req.answers.items()):
                raise HTTPException(422,'Choose a shared question')
            if answers.keys() & req.answers.keys():
                raise HTTPException(409,'Already answered')
            answers.update({k:v.strip() for k,v in req.answers.items()})
            db.execute('UPDATE sessions SET answers=? WHERE token=?',(json.dumps(answers),token))
        return dict(title=row['title'],questions=questions,answered=list(answers),expires=row['expires'])
