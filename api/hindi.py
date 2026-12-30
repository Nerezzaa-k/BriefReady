"""Conservative phrase matching. Never translate the text used for evidence offsets."""
import re

MONTHS='जनवरी फरवरी मार्च अप्रैल मई जून जुलाई अगस्त सितंबर अक्टूबर नवंबर दिसंबर'.split()
def date_text(value):
    for index,name in enumerate(MONTHS,1):
        if name in value:
            parts=value.split()
            if len(parts)==3:
                return f'{int(parts[2]):04}-{index:02}-{int(parts[0]):02}'
    return value

count=r'(?:\d+|एक|दो|तीन|चार|पाँच|पांच|छह|सात|आठ|नौ|दस|ek|do|teen|chaar|paanch|panch)'
asset=r'(?:photos?|images?|copy|content|text|logos?|फोटो|तस्वीरें|कंटेंट|कॉपी|लोगो|सामग्री)'
assets=rf'{asset}(?:\s*(?:,|और|aur|and|&)\s*{asset}){{0,5}}'
owner=r'(?:हम|मैं|हमारी टीम|ham|hum|main|hamari team|humari team)'
send=r'(?:देंगे|देगा|देगी|दूँगा|दूंगा|दूंगी|दूँगी|भेजेंगे|भेजूंगा|भेजूंगी|denge|dunga|dungi|bhejenge|bhejunga|bhejungi|de denge|share karenge|provide karenge)'
rules=[
 ('deliverable','Deliverable',r'वेबसाइट|लैंडिंग पेज|मोबाइल ऐप|ऐप|पोर्टल|डैशबोर्ड|लोगो|पोस्टर|ब्रोशर|वीडियो|रील्स?'),
 ('feature','Feature',r'संपर्क फॉर्म|कॉन्टैक्ट फॉर्म|लाइव चैट|फोटो गैलरी|गैलरी|सर्च|मैप|एडमिन पैनल|नोटिफिकेशन|बुकिंग फॉर्म'),
 ('feature','Payment method',r'ऑनलाइन पेमेंट|पेमेंट|भुगतान|चेकआउट'),
 ('feature','Booking flow',r'बुकिंग(?! फॉर्म)|अपॉइंटमेंट'),
 ('feature','Sign-in method',r'लॉगिन|साइन इन'),
 ('constraint','Visual style',r'मॉडर्न|सुंदर|सिंपल|प्रीमियम'),
 ('constraint','Limit or platform',rf'(?<!\w){count}\s+(?:पेज|स्क्रीन|pages?\b|screens?\b)(?!\w)'),
 ('constraint','Budget',r'(?<![\w₹])(?:बजट|budget)\s*(?:है|hai|:|of)?\s*\d[\d,]*(?![\d,])(?:\.\d+)?\s*(?:हज़ार|हजार|लाख|hazaar|hazar|lakhs?|k\b|रुपये|रुपए)?(?!\s*(?:pages?|days?|INR|USD|dollars|rupees)\b)'),
 ('date','Deadline',r'(?<!\w)\d{1,2}\s+(?:'+'|'.join(MONTHS)+r')(?:\s+\d{4})?|(?<!\w)(?:जल्दी|कल|अगले हफ्ते|अगले सप्ताह|jaldi|kal|agle hafte|agle hafte tak)(?!\w)'),
 ('responsibility','Responsibility',rf'(?<!\w)(?:{assets}\s+{owner}|{owner}\s+{assets})\s+(?:खुद |khud )?{send}(?!\w)'),
 ('constraint','Assets ready',rf'(?<!\w)(?:हमारे पास|मेरे पास|hamare paas|humare paas|mere paas)\s+(?:पहले से |pehle se )?{assets}(?: पहले से| pehle se)? (?:है|हैं|hai|hain)(?!\w)')
]

negative=re.compile(r'(?<!\w)(?:nahi+n?|nahin|nhi|nahee|mat|bina|नहीं|नही|मत|बिना)(?!\w)',re.I)
maybe=re.compile(r'(?<!\w)(?:shayad|shaayad|agar|baad mein|baad me|ya|शायद|अगर|या|बाद में|हो सके|चाहिए क्या)(?!\w)',re.I)
local=re.compile(r'[\u0900-\u0963]|\b(?:chahiye|chahie|chaahiye|chaiye|chahiy[eay]|nahi+n?|nhi|nahin|shayad|agar|rakho|banao|banana hai|bana do|lagega|lena hai|dena hai|mat karo|baad me|ke liye|mujhe|humein|humko|hame|aur|denge|bhejenge|jaldi|agle hafte)\b',re.I)
split=re.compile(r'(?<!\d),|,(?!\d)|(?<!\w)(?:lekin|magar|par|but|लेकिन|मगर|पर)(?!\w)',re.I)
end_clause=re.compile(r'(?:chahiye|chaiye|chahie|hai|hain|rakho|do|चाहिए|है|हैं|रखो|दो)\s+(?:aur|और|and)\s+',re.I)
def context(item,before,after):
    sentence=before+item.quote+after
    if not (local.search(sentence) or negative.search(sentence) or maybe.search(sentence)):
        return None
    left=split.split(before)[-1]
    right=split.split(after)[0]
    last=list(end_clause.finditer(left))
    if last:left=left[last[-1].end():]
    first=end_clause.search(right)
    if first:right=right[:first.start()]
    scope=left+item.quote+right
    if re.search(r'निर्देश|अनदेखा|नज़रअंदाज़|ignore|instructions?',sentence,re.I):
        return 'unclear','Check wording · '+item.label
    if maybe.search(scope) or re.search(r'\b(?:maybe|could|optional|if|unless|or)\b',scope,re.I):
        return 'unclear','Check wording · '+item.label
    if negative.search(scope):
        if (item.type in ('deliverable','feature') and len(negative.findall(scope))==1
            and not re.search(r'हटाना|हटाओ|hatana|hatao|remove|skip|exclude|avoid|ज़रूरी नहीं|zaroori nahi',scope,re.I)
            and (negative.search(right) or re.search(r'(?:मत|mat)\s*$',left,re.I))):
            return 'excluded','Out of scope'
        return 'unclear','Check wording · '+item.label
    if item.type in ('feature','deliverable') and re.search(r'पहले से|pehle se|पास |paas |मौजूदा|already|भेज|देंगे|denge|bhej',scope,re.I):
        return 'unclear','Check wording · '+item.label
    return None if (left,right)==(before,after) and not local.search(scope) else (left,right)

aliases={'वेबसाइट':'website','ऐप':'app','लाइव चैट':'live chat','संपर्क फॉर्म':'contact form','कॉन्टैक्ट फॉर्म':'contact form','लॉगिन':'login','भुगतान':'payments','पेमेंट':'payments','ऑनलाइन पेमेंट':'payments','बुकिंग':'booking','लोगो':'logo'}


questions={
 'What budget range should we plan for?':('इस काम का बजट कितना है?', 'Is project ka budget kitna hai?'),
 'Are there any platform or hosting requirements?':('किस प्लेटफ़ॉर्म या होस्टिंग का इस्तेमाल करना है?', 'Kaunsa platform ya hosting use karni hai?'),
 'Which pages or screens should be included?':('कौन से पेज या स्क्रीन चाहिए?', 'Kaun se pages ya screens chahiye?'),
 'What should users be able to do?':('यूज़र क्या कर सकें?', 'Users kya kar paayenge?'),
 'What should be delivered?':('आपको क्या बनवाना है?', 'Aapko kya banwana hai?'),
 'When is the work due?':('काम किस तारीख तक पूरा होना चाहिए?', 'Kaam kis date tak chahiye?'),
 'Who writes the copy?':('टेक्स्ट कौन लिखेगा?', 'Copy kaun likhega?'),
 'Who supplies content and assets?':('कंटेंट और तस्वीरें कौन देगा?', 'Content aur photos kaun dega?'),
 'What counts as final approval?':('काम को अंतिम मंज़ूरी कैसे मिलेगी?', 'Final approval kaise milega?'),
}

def question(f,language):
    i=0 if language=='Hindi' else 1
    q=f.evidence.quote[:240] if f.evidence else f.label[:240]
    if f.status=='missing' and f.label in questions:
        return questions[f.label][i]
    if f.label.startswith('Conflict'):
        return (f'“{q}” के बारे में अलग बातें कही गई हैं। अंतिम निर्णय क्या है?',f'“{q}” par alag baatein hain. Final decision kya hai?')[i]
    if f.type=='date':
        return (f'“{q}” से आपका मतलब किस तारीख से है?',f'“{q}” se aapka matlab kaunsi exact date hai?')[i]
    if f.label=='Booking flow':
        return ('बुकिंग के लिए अनुरोध फ़ॉर्म चाहिए या सीधे समय चुनने की सुविधा?', 'Booking ke liye request form chahiye ya live slot selection?')[i]
    if f.label=='Payment method':
        return ('भुगतान के कौन से तरीके चाहिए?', 'Kaun se payment methods chahiye?')[i]
    if f.label=='Sign-in method':
        return ('लॉगिन कैसे होगा और किसे एक्सेस चाहिए?', 'Login kaise hoga aur kisko access chahiye?')[i]
    if f.label.startswith('Budget'):
        return questions['What budget range should we plan for?'][i]
    if f.label=='Visual style':
        return (f'“{q}” के लिए कोई उदाहरण दिखा सकते हैं?',f'“{q}” ka koi example dikha sakte hain?')[i]
    return (f'“{q}” के लिए क्या तय करना है?',f'“{q}” ke liye kya decide karna hai?')[i]
