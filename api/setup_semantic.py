"""Fetch model artifacts once, never during a review."""
from hashlib import sha256
from pathlib import Path
from urllib.request import urlopen

ROOT = Path(__file__).parent / '.deps' / 'minilm'
MODEL = 'onnx/model_quint8_avx2.onnx'
FILES = {
    MODEL: 'b941bf19f1f1283680f449fa6a7336bb5600bdcd5f84d10ddc5cd72218a0fd21',
    'tokenizer.json': 'be50c3628f2bf5bb5e3a7f17b1f74611b2561a3a27eeab05e5aa30f411572037',
}

def artifact(name, download=False):
    path = ROOT / Path(name).name
    if path.exists() and sha256(path.read_bytes()).hexdigest() == FILES[name]:
        return path
    if not download:
        raise ValueError('Missing or invalid model')
    url = 'https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2/resolve/main/' + name
    with urlopen(url, timeout=90) as response:
        data = response.read(30_000_000)
    if sha256(data).hexdigest() != FILES[name]:
        raise ValueError('Unexpected weights. Check model revision before updating.')
    ROOT.mkdir(parents=True, exist_ok=True)
    path.write_bytes(data)
    return path

if __name__ == '__main__':
    for name in FILES:
        print(artifact(name, True))

