"""SQLite locally, PostgreSQL on Render. No automatic brief uploads."""
import hashlib
import json
import os
import sqlite3
import time
from contextlib import closing, contextmanager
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

TABLES="""
        CREATE TABLE IF NOT EXISTS snapshots(
          owner TEXT, project TEXT, title TEXT, saved INTEGER, data TEXT,
          PRIMARY KEY(owner,project));
        CREATE TABLE IF NOT EXISTS sessions(
          owner TEXT, project TEXT, token TEXT UNIQUE, expires INTEGER,
          title TEXT, questions TEXT, answers TEXT, PRIMARY KEY(owner,project));
    """

@contextmanager
def database():
    url=os.getenv('BRIEFREADY_DATABASE_URL')
    if url:
        import psycopg
        from psycopg.rows import dict_row
        conn=psycopg.connect(url,row_factory=dict_row,connect_timeout=7)
    else:
        if os.getenv('RENDER')=='true':
            raise HTTPException(503,'Persistent storage unavailable')
        conn=sqlite3.connect(os.getenv('BRIEFREADY_DB',Path(__file__).with_name('workspace.sqlite3')),timeout=5)
        conn.row_factory=sqlite3.Row
    with closing(conn) as db,db:
        def execute(sql,args=()):
            return db.execute(sql.replace('?', '%s') if url else sql,args)
        for statement in TABLES.split(';'):
            if statement.strip():
                execute(statement)
        execute('DELETE FROM sessions WHERE expires<=?',(int(time.time()),))
        yield execute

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
    with database() as execute:
        if req.action=='save':
            if not req.data or req.data.id!=req.project:
                raise HTTPException(422,'Project mismatch')
            data=req.data.model_dump_json(exclude_unset=True)
            if len(data.encode())>2_000_000:
                raise HTTPException(413,'Project too large')
            execute('INSERT INTO snapshots VALUES(?,?,?,?,?) ON CONFLICT(owner,project) DO UPDATE SET title=excluded.title,saved=excluded.saved,data=excluded.data',
                       (*key,req.data.name,int(time.time()),data))
        elif req.action=='restore':
            row=execute('SELECT data FROM snapshots WHERE owner=? AND project=?',key).fetchone()
            if not row:
                raise HTTPException(404,'Backup unavailable')
            return json.loads(row['data'])
        elif req.action=='delete':
            execute('DELETE FROM snapshots WHERE owner=? AND project=?',key)
        return [dict(row) for row in execute('SELECT project,title,saved FROM snapshots WHERE owner=? ORDER BY saved DESC',(owner,))]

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
    with database() as execute:
        if req.action=='create':
            if (not req.token or req.token==req.owner or not req.questions or not req.title.strip()
                or len({q.id for q in req.questions})!=len(req.questions) or any(not q.text.strip() for q in req.questions)):
                raise HTTPException(422,'Invalid session')
            execute('DELETE FROM sessions WHERE owner=? AND project=?',key)
            inserted=execute('INSERT INTO sessions VALUES(?,?,?,?,?,?,?) ON CONFLICT DO NOTHING',(*key,digest(req.token),
                    int(time.time())+7*86400,req.title,json.dumps([q.model_dump() for q in req.questions]),'{}'))
            if not inserted.rowcount:
                raise HTTPException(409,'Link unavailable') from None
        if req.action=='revoke':
            execute('DELETE FROM sessions WHERE owner=? AND project=?',key)
            return None
        row=execute('SELECT * FROM sessions WHERE owner=? AND project=?',key).fetchone()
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
    with database() as execute:
        lock=' FOR UPDATE' if os.getenv('BRIEFREADY_DATABASE_URL') else ''
        row=execute('SELECT * FROM sessions WHERE token=? AND expires>?'+lock,(token,int(time.time()))).fetchone()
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
            execute('UPDATE sessions SET answers=? WHERE token=?',(json.dumps(answers),token))
        return dict(title=row['title'],questions=questions,answered=list(answers),expires=row['expires'])
