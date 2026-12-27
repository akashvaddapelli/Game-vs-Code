"""Pre-generates the spoken lines as MP3 files in public/voices/<speaker>/<slug>.mp3.

Uses the free `edge-tts` package (Microsoft's neural voices; no account, payment or API key).
Run again whenever a line changes:   pip install edge-tts   then   python scripts/generate-voices.py
The slug() below must match voiceUrl() in app/game/speech.ts. Every string passed to say() in
app/game/RestaurantScene.tsx must be listed here (`npm run check:voices` verifies that).
"""
import asyncio, pathlib, re, sys
import edge_tts

OUT = pathlib.Path(__file__).resolve().parent.parent / "public" / "voices"

# One distinct neural voice per character; rate/pitch only nudge them apart a little more.
VOICES = {
    "girl": ("en-US-JennyNeural", "+5%", "+0Hz"),
    "waiter": ("en-US-AndrewNeural", "+0%", "+0Hz"),
    "chef": ("en-US-RogerNeural", "-3%", "+0Hz"),
    "manager": ("en-US-ChristopherNeural", "-8%", "-2Hz"),
}

LINES = {
    "girl": [
        "That's it, I'm leaving!",
        "Hurry up, please!",
        "Yum! I know what I want!",
        "Finally, the menu!",
        "Still waiting…",
        "Oh, something's there!",
        "My menu is empty…",
        "I'd like a pizza, please!",
        "Delicious! Thank you!",
        "At last! Thank you.",
        "Five stars! Amazing service!",
        "Great service, thank you!",
        "Good pizza, slow service.",
        "That was tasty! Let me rate you.",
        "Is my pizza coming?",
    ],
    "waiter": [
        "Thank you for the order, ma'am. I'll bring your order!",
        "Chef, give me a pizza!",
    ],
    "chef": [
        "One pizza, coming up!",
        "None ready. Baking a fresh one!",
        "Here you go!",
    ],
    "manager": [
        "You kept our guest waiting! Be quicker next time.",
    ],
}


def slug(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")


async def main() -> None:
    for who, lines in LINES.items():
        voice, rate, pitch = VOICES[who]
        (OUT / who).mkdir(parents=True, exist_ok=True)
        for text in lines:
            path = OUT / who / f"{slug(text)}.mp3"
            if path.exists() and "--force" not in sys.argv:
                continue
            await edge_tts.Communicate(text, voice, rate=rate, pitch=pitch).save(str(path))
            print("made", path.relative_to(OUT.parent.parent))


asyncio.run(main())
