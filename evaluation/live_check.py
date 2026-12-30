"""Check selected source spans and statuses using public fictional examples."""
import json
from urllib.request import Request, urlopen

URL = "https://epidic-briefready.onrender.com/api/extract"
CASES = [
    ("Build a one-page site for a ceramics shop. No online payments.", {"one-page site": "confirmed", "online payments": "excluded", "shop": None}),
    ("We need a website for a climbing gym with booking ASAP.", {"booking": "unclear", "ASAP": "unclear"}),
    ("Create a website for a flute teacher. I'll send the photos.", {"I'll send the photos": "confirmed"}),
    ("Cafe ke liye website chahiye. Online payment nahi chahiye.", {"Online payment": "excluded"}),
    ("वेबसाइट चाहिए और लाइव चैट नहीं चाहिए।", {"लाइव चैट": "excluded"}),
    ("Build a website for a bike shop. Budget ₹42,000. No login.", {"website": "confirmed", "₹42,000": "confirmed", "login": "excluded", "shop": None}),
    ("Build an online store for our bike shop.", {"online store": "confirmed", "shop": None}),
    ("Build a website for a pet store. No online shop.", {"website": "confirmed", "store": None, "online shop": "excluded"}),
]


def main():
    failures = 0
    total = 0
    for message, expected in CASES:
        body = json.dumps({"message": message}).encode()
        request = Request(URL, body, {"Content-Type": "application/json"})
        with urlopen(request, timeout=100) as response:
            rows = json.load(response)["findings"]
        quotes = []
        errors = []
        for row in rows:
            evidence = row["evidence"]
            if evidence:
                quote = evidence["quote"]
                if not quote or message[evidence["start"]:evidence["end"]] != quote:
                    errors.append("Invalid source span")
                quotes.append((quote, row["status"]))
            elif row["status"] != "missing":
                errors.append("Unsupported finding")
        for phrase, status in expected.items():
            matches = {s for q, s in quotes if phrase.casefold() in q.casefold()}
            if matches != (set() if status is None else {status}):
                errors.append(f"{phrase} expected {status}, got {sorted(matches)}")
        total += len(quotes)
        failures += bool(errors)
        print("FAIL" if errors else "PASS", message, quotes, errors)
    print(len(CASES) - failures, "of", len(CASES), "cases passed.", total, "source spans checked.")
    return int(bool(failures))


if __name__ == "__main__":
    raise SystemExit(main())
