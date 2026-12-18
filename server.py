import json, os, re
from flask import Flask, jsonify, request
try:
    from dotenv import load_dotenv
    load_dotenv()
except ImportError:
    pass
import anthropic

app = Flask(__name__, static_folder="static", static_url_path="")
app.config["MAX_CONTENT_LENGTH"] = 12 * 1024 * 1024
MODEL = os.getenv("CLAUDE_MODEL", "claude-sonnet-4-6")
LANGS = {"en": "English", "hi": "Hindi (write it in Roman letters, Hinglish style)", "auto": "English or Hindi"}


@app.get("/")
def index():
    return app.send_static_file("index.html")


@app.post("/api/lipread")
def lipread():
    data = request.get_json(silent=True) or {}
    frames = data.get("frames")
    if not isinstance(frames, list) or not 4 <= len(frames) <= 16:
        return jsonify(error="Send between 4 and 16 mouth frames."), 400
    if not os.getenv("ANTHROPIC_API_KEY"):
        return jsonify(error="ANTHROPIC_API_KEY is not set on the server."), 500
    lang = LANGS.get(data.get("lang"), LANGS["auto"])
    content = []
    for f in frames:
        b64 = str(f).split(",", 1)[-1]
        content.append({"type": "image", "source": {"type": "base64", "media_type": "image/jpeg", "data": b64}})
    content.append({"type": "text", "text": (
        f"These are {len(frames)} consecutive cropped frames (oldest first) of one person's mouth "
        f"while they silently mouth a short sentence in {lang}. Work out the most likely words. "
        "Lip reading is ambiguous. If you cannot tell, return an empty string. Never invent words "
        'to fill a gap. Reply with ONLY JSON: {"text": "...", "confidence": "low|medium|high"}')})
    try:
        msg = anthropic.Anthropic().messages.create(
            model=MODEL, max_tokens=200, messages=[{"role": "user", "content": content}])
        raw = "".join(b.text for b in msg.content if b.type == "text")
        m = re.search(r"\{.*\}", raw, re.S)
        out = json.loads(m.group(0)) if m else {"text": "", "confidence": "low"}
        return jsonify(text=str(out.get("text", "")).strip(), confidence=out.get("confidence", "low"))
    except anthropic.APIError as e:
        return jsonify(error=f"AI request failed: {getattr(e, 'message', str(e))}"), 502
    except (ValueError, KeyError):
        return jsonify(text="", confidence="low")


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=int(os.getenv("PORT", 5000)), debug=False)
