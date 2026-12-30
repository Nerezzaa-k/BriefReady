"""Render a selected brief in memory. No database or provider calls."""
import io
import re
from pathlib import Path
from xml.sax.saxutils import escape

from fastapi import APIRouter, Response, HTTPException
from pydantic import Field
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import SimpleDocTemplate,Paragraph,Spacer
from models import Model,BriefVersion,ChangeQuote

router=APIRouter()
fonts=Path('C:/Windows/Fonts')
for name,win,linux in [('Body','segoeui','Sans'),('Bold','segoeuib','Sans-Bold'),('TitleFace','georgia','Serif')]:
    path=fonts/(win+'.ttf')
    if not path.exists():
        path=Path('/usr/share/fonts/truetype/dejavu')/('DejaVu'+linux+'.ttf')
    pdfmetrics.registerFont(TTFont(name,str(path)))

devanagari=next((path for path in [
    fonts/'Nirmala.ttc',Path('/usr/share/fonts/truetype/noto/NotoSansDevanagari-Regular.ttf'),
    Path('/usr/share/fonts/truetype/lohit-devanagari/Lohit-Devanagari.ttf')
] if path.is_file()),None)
if devanagari:
    pdfmetrics.registerFont(TTFont('Devanagari',str(devanagari)))

class Document(Model):
    name:str=Field(min_length=1,max_length=70)
    brief:BriefVersion
    approved:bool
    evidence:bool=False

ink='#173e34'
green='#227153'
grey='#50625c'
orange='#da7542'

def render(data,quote=None):
    stream=io.BytesIO()
    b=quote or data.brief
    version='Proposal for version '+str(quote.version) if quote else (f'Approved version {b.number}' if data.approved else 'Working draft')
    date=b.createdAt.strftime('%d %b %Y')
    doc=SimpleDocTemplate(stream,pagesize=A4,leftMargin=46,rightMargin=46,topMargin=88,bottomMargin=70,
                          title=data.name+(' | Change quote' if quote else ' | Project brief'),author='BriefReady')
    def frame(c,d):
        w,h=A4
        c.setFillColor(colors.HexColor(ink))
        c.rect(0,h-66,w,66,fill=1,stroke=0)
        c.setFillColor(colors.HexColor('#ffac74'))
        for i in range(3):
            x=48+i*7
            y=h-42
            a=17-3*i
            path=c.beginPath()
            path.moveTo(x,y);path.lineTo(x+4,y);path.lineTo(x+4+a*.25,y+a);path.lineTo(x+a*.25,y+a);path.close()
            c.drawPath(path,fill=1,stroke=0)
        c.setFillColor(colors.white)
        c.setFont('TitleFace',17)
        c.drawString(78,h-41,'BriefReady')
        c.setFont('Bold',9)
        c.drawRightString(w-50,h-38,('CHANGE QUOTE    /    ' if quote else 'PROJECT BRIEF    /    ')+version.upper())
        c.setStrokeColor(colors.HexColor('#cedbd2'))
        c.line(50,52,w-50,52)
        c.setFont('Body',9)
        c.setFillColor(colors.HexColor(grey))
        c.drawString(50,32,version+'    /    '+date)
        c.drawRightString(w-50,32,'Page  '+str(d.page).zfill(2))
    parts=[]
    def line(value,font='Body',size=11,color=ink,indent=0,after=5,keep=False,bullet=None):
        value=escape(re.sub(r'[\x00-\x08\x0b-\x1f]',' ',value)).replace('\n','<br/>')
        if devanagari and re.search(r'[\u0900-\u097f]',value):
            font='Devanagari'
        style=ParagraphStyle('line',shaping=font=='Devanagari',fontName=font,fontSize=size,leading=size*1.42,
            textColor=colors.HexColor(color),leftIndent=indent,bulletFontName='Body',
            bulletColor=colors.HexColor(green),bulletFontSize=10,spaceAfter=after,keepWithNext=keep)
        parts.append(Paragraph(value,style,bulletText=bullet))
    if quote:
        line('PROPOSED CHANGE     /     '+date.upper(),'Bold',9,green)
        line(quote.name,'TitleFace',27,after=14)
        line('Additional fee','Bold',12,green)
        line(quote.fee,'Bold',23,after=10)
        if quote.total:
            line('Revised project total  ·  '+quote.total,'Bold',12,after=14)
        for title,value in [('Requested work',quote.scope),('Delivery impact',quote.timing),('Assumptions',quote.terms)]:
            if value:
                line(title,'Bold',13,green,keep=True)
                line(value,after=14)
        line('Next step','Bold',13,orange,keep=True)
        line('Please confirm the extra work, price and timing in writing before work begins. The current agreement remains unchanged until then.')
        doc.build(parts,onFirstPage=frame,onLaterPages=frame)
        return stream.getvalue()
    line('SCOPE OF WORK     /     '+date.upper(),'Bold',9,green,keep=True)
    line(data.name,'TitleFace',29,after=8,keep=True)
    counts=[(b.tasks,'deliverable'),(b.outOfScope,'exclusion'),(b.unresolved,'open item')]
    line('     /     '.join(str(len(rows))+' '+label+('' if len(rows)==1 else 's') for rows,label in counts),'Bold',10,grey,after=11)
    deliverables=[t for t in b.tasks if not t.functional]
    features=[t for t in b.tasks if t.functional]
    fields=[('Project overview',b.overview),
            ('Business objectives',b.objectives),
            ('Target audience',b.audience),
            ('Non-functional requirements',b.quality),
            ('Technology and hosting',b.technology),
            ('Timeline and deadlines',b.deadline),
            ('Budget',b.budget),
            ('Payment milestones',b.payments),
            ('Acceptance criteria',b.criteria),
            ('Definition of done',b.signoff)]
    groups=[*fields[:3],('Deliverables',[t.text for t in deliverables]),
            ('Functional requirements',[t.text for t in features]),*fields[3:],('Confirmed details',b.details),
            ('Client responsibilities',b.responsibilities),('Out of scope',b.outOfScope),
            ('To be confirmed',b.unresolved),('Changes needing review',b.reviewNotes),
            ('Approved replies',b.replies)]
    number=0
    for title,items in groups:
        if not items and title in ('Changes needing review','Approved replies','Confirmed details'): continue
        number+=1
        parts.append(Spacer(1,10))
        line(f'{number:02}    {title}','Bold',14,orange if title in ('To be confirmed','Changes needing review') else green,keep=True)
        if not items:
            line('No open findings' if title=='To be confirmed' else 'To be confirmed','Body',11,grey)
        for i,value in enumerate(items):
            task=deliverables[i] if title=='Deliverables' else features[i] if title=='Functional requirements' else None
            if task and task.status=='needs_review': value='[Needs review] '+value
            line(value,indent=22,bullet=str(i+1)+'.' if task else '•')
            if task and data.evidence:
                for e in task.evidence:
                    line('Source   “'+e.quote+'”','Body',9,grey,22,8)
    doc.build(parts,onFirstPage=frame,onLaterPages=frame)
    return stream.getvalue()

@router.post('/pdf')
def pdf(req:Document):
    if len(req.model_dump_json())>2_000_000:
        raise HTTPException(413,'Document too large')
    return Response(render(req),media_type='application/pdf',
                    headers={'Content-Disposition':'attachment; filename="BriefReady.pdf"'})

@router.post('/quote')
def quote_pdf(req:ChangeQuote):
    return Response(render(req,quote=req),media_type='application/pdf',
                    headers={'Content-Disposition':'attachment; filename="BriefReady-quote.pdf"'})
