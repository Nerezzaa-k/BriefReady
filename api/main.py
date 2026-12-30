from fastapi import FastAPI, HTTPException
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from privacy import router as privacy_router, ExtractInput, review
from models import Model, Finding, Project
from workflow import router
from forks import router as forks_router
from changes import router as changes_router
from storage import router as storage_router
from document import router as document_router

app = FastAPI(title="BriefReady")
app.include_router(router)
app.include_router(forks_router)
app.include_router(changes_router)
app.include_router(privacy_router)
app.include_router(storage_router)
app.include_router(document_router)

@app.middleware("http")
async def no_store(request, call_next):
    response = await call_next(request)
    response.headers['Cache-Control']='no-store'
    return response

@app.exception_handler(RequestValidationError)
async def invalid_request(request, error):
    return JSONResponse(status_code=422,content={'detail':'Invalid request. Check the fields and try again.'})

@app.get('/health')
def health():
    return {'status':'ok'}

class Review(Model):
    findings: list[Finding]
    unverified: list[str]
    semantic: bool
    notice: str | None = None

@app.post('/extract', response_model=Review)
def extract(payload: ExtractInput):
    if not payload.message.strip():
        raise HTTPException(422, 'Paste a message first.')
    try:
        return Review.model_validate(review(payload))
    except ValueError:
        raise HTTPException(422, 'Unable to verify the review. Try a shorter message.') from None

