"""Local sentence embeddings classify scope intent. Only source spans can become findings."""
from functools import lru_cache
import logging
import re
import hindi
from threading import Lock

from extraction import Local, sentences, unsafe
from setup_semantic import MODEL, artifact

EXAMPLES = {
    'User action': [
        'Members must be able to modify their preferences.',
        'Customers should be able to export their order history.',
        'Visitors can compare offers and save items.',
        'Allow staff to move bookings to another day.',
        'Let users upload documents and retrieve their records.',
        'Drivers need to track their trips.',
    ],
    'Deliverable': [
        'Create a set of promotional graphics for our campaign.',
        'We need printed invitations and an event programme.',
        'Design a series of social posts and short videos.',
        'Develop a tool for our team.',
    ],
    'Assets ready': [
        'Our existing brand materials are ready to use.',
        'We already own all the photos and artwork.',
        'The client has supplied the text and images.',
    ],
    'Background': [
        'Hello, thanks for your help.',
        'Our business is based in London.',
        'Our customers are mostly young adults.',
        'We have been in business for five years.',
    ],
}

class Encoder:
    def __init__(self):
        import numpy as np
        import onnxruntime as ort
        from tokenizers import Tokenizer
        self.np = np
        self.tokenizer = Tokenizer.from_file(str(artifact('tokenizer.json')))
        self.tokenizer.enable_truncation(max_length=96)
        self.tokenizer.enable_padding()
        options = ort.SessionOptions()
        options.intra_op_num_threads = 2
        self.session = ort.InferenceSession(str(artifact(MODEL)), options, providers=['CPUExecutionProvider'])
        pairs = [(k, s) for k, group in EXAMPLES.items() for s in group]
        self.labels = [k for k, _ in pairs]
        self.references = self.encode([s for _, s in pairs])

    def encode(self, batch):
        np = self.np
        tokens = self.tokenizer.encode_batch(batch)
        ids = np.array([t.ids for t in tokens], dtype=np.int64)
        mask = np.array([t.attention_mask for t in tokens], dtype=np.int64)
        states = self.session.run(None, dict(input_ids=ids, attention_mask=mask,
                                            token_type_ids=np.zeros_like(ids)))[0]
        vectors = (states * mask[:, :, None].astype(np.float32)).sum(axis=1)
        return vectors / np.maximum(np.linalg.norm(vectors, axis=1, keepdims=True), 1e-8)

    def predict(self, clauses):
        for i in range(0, len(clauses), 12):
            for scores in self.encode(clauses[i:i+12]) @ self.references.T:
                yield self.labels[scores.argmax()], float(scores.max())

@lru_cache(maxsize=1)
def encoder():
    return Encoder()

lock = Lock()
action = re.compile(r"^(?:[\w'-]+ ){1,4}(?:must be able to|should be able to|need to|must|can|(?:may|might|could|would)(?= report\b)|should|will be able to) |^(?:please )?(?:let|allow|enable) (?:the )?[\w'-]+ (?:to )?", re.I)
guard = re.compile(r"\b(?:if|or|unless|without|no|not|maybe|might|could|optional|later|instead|except|phase|after launch|never|currently|already|today|existing|sometimes|only|either|perhaps|possibly|eventually|but|excluding|avoid|skip|except|instead|do not|want to|planning)\b|n't|[?]", re.I)

# Clear verb-object instructions can outweigh similarity to descriptions of assets.
operation = re.compile(
    r'^(?:reserve|borrow|return|rent|renew|report|flag|attach|upload|submit|file|'
    r'cancel|track|request|reschedule|download|export|schedule|book|register|'
    r'archive|restore|compare|save|view|edit|update|send|print|share|order)\s+\w', re.I)
conditional = re.compile(r"\b(?:provided|depending|assuming|pending|subject to|when possible|would|may)\b|n['’]t\b",re.I)

class Semantic(Local):
    used = False

    def propose(self, text):
        rows = super().propose(text)
        spans = [(m.start()+len(m[0])-len(m[0].lstrip()), m[0].strip().rstrip('.;।'))
                 for m in sentences.finditer(text) if m[0].strip().rstrip('.;।')]
        if not spans or len(spans)>200:
            return rows
        try:
            with lock:
                predictions = list(encoder().predict([s for _, s in spans]))
        except Exception as error:
            logging.warning('Semantic review unavailable (%s)', type(error).__name__)
            return rows
        self.used = True
        for (start, sentence), (topic, score) in zip(spans, predictions):
            if unsafe.search(sentence) or len(sentence)>280:
                continue
            def add(quote, pos, kind, label, uncertain):
                rows.append(dict(type=kind, label=label, quote=quote, uncertain=uncertain,
                                 occurrence=text.count(quote, 0, pos)))
            prefix = action.match(sentence)
            if prefix and not re.search(r'\b(?:done|complete|ready) when\b', sentence, re.I) and not re.match(r'^(we|I|our team|client|you|they)\b', sentence, re.I):
                tail = sentence[prefix.end():]
                if len(tail.split())<2:
                    continue
                # A generic fallback may cover several operations. Replace only this occurrence.
                rows[:] = [r for r in rows if not (r['label']=='Verify requested scope'
                    and r['quote'] in sentence and r['occurrence']==text.count(r['quote'],0,start+sentence.index(r['quote'])))]
                # Split only when each part looks like a separate action.
                chunks = re.split(r',\s*(?:and )?|\s+and\s+', tail, flags=re.I)
                if any(len(s.split())<2 for s in chunks):
                    chunks = [tail]
                pos = start + prefix.end()
                for phrase in chunks:
                    quote = phrase.strip(' ?')
                    if not quote:
                        continue
                    offset = text.index(quote, pos)
                    pos = offset+len(quote)
                    if any(r['quote'] in quote and r['label']!='Verify requested scope'
                           and text.count(r['quote'],0,offset+quote.index(r['quote']))==r['occurrence']
                           for r in rows):
                        continue
                    if len(quote.split())<2:
                        continue
                    explicit = re.search(r'\b(?:must|should|need to|let|allow|enable)\b',prefix[0],re.I)
                    supported = operation.match(quote) or (topic=='User action' and score>=.30)
                    strong = explicit and supported and not (guard.search(sentence) or conditional.search(sentence))
                    add(quote, offset, 'feature', 'User action', not strong)
            elif not hindi.local.search(sentence) and topic!='Background' and score>=.44 and len(sentence.split())>=4 and not any(
                r['quote'] in sentence for r in rows
            ):
                add(sentence,start,'deliverable' if topic=='Deliverable' else 'constraint' if topic=='Assets ready' else 'feature',
                    'Verify suggestion · '+topic, True)
        return rows

