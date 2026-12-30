import pytest
from test_extraction import extract


@pytest.mark.parametrize("message, expected", [
    ("Build a website for a bike shop. Budget ₹42,000. No login.", ["website"]),
    ("Build a one-page site for a ceramics shop. No online payments.", ["one-page site"]),
    ("Our bike repair shop needs a website.", ["website"]),
    ("Create a logo for a pet store.", ["logo"]),
    ("We run a small gift store. Build a landing page.", ["landing page"]),
    ("Build a website for a bike shop and an online shop.", ["website", "online shop"]),
    ("Build an online store for our bike shop.", ["online store"]),
    ("Looking for an online store.", ["online store"]),
    ("We are building an online store.", ["online store"]),
    ("I’m looking for an online shop.", ["online shop"]),
    ("Build a shop.", ["shop"]),
    ("Add a shop to our website.", ["shop", "website"]),
    ("Build a website for a bike shop with a shop.", ["website", "shop"]),
])
def test_retail_scope(message, expected):
    rows = extract(message)
    assert [r["evidence"]["quote"] for r in rows
            if r["type"] == "deliverable" and r["status"] == "confirmed"] == expected


def test_shop_repeated_with_different_meanings():
    message = "Build a website for a bike shop. No online shop."
    rows = extract(message)
    shops = [r for r in rows if r["evidence"] and "shop" in r["evidence"]["quote"]]
    assert len(shops) == 1
    assert shops[0]["status"] == "excluded"
    assert shops[0]["evidence"]["start"] == message.index("online shop")
