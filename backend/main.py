from fastapi import FastAPI
from fastapi.responses import FileResponse
from gtts import gTTS
import uuid
import os

app = FastAPI()


# 🎤 GENERATE AUDIO (gTTS)
def generate_audio(text, avatar):
    try:
        filename = f"audio_{uuid.uuid4()}.mp3"

        # 🎭 Voice style
        if avatar == "Robot":
            tts = gTTS(text=text, lang='en', slow=True)   # 🤖 slower = robotic feel
        else:
            tts = gTTS(text=text, lang='en', slow=False)  # 🕷️ normal voice

        tts.save(filename)

        return filename

    except Exception as e:
        print("❌ AUDIO ERROR:", e)
        return None


# 💬 CHAT API
@app.post("/api/chat")
@app.post("/api/chat/")
async def chat(data: dict):
    try:
        user_msg = data.get("message", "")
        avatar = data.get("avatar", "Spiderman")

        # 🧠 Your AI response (can replace later)
        reply = f"You said: {user_msg}"

        audio_file = generate_audio(reply, avatar)

        if not audio_file:
            return {"reply": reply, "audio_url": None}

        return {
            "reply": reply,
            "audio_url": f"http://192.168.1.38:8001/{audio_file}"
        }

    except Exception as e:
        print("❌ CHAT ERROR:", e)
        return {"reply": "Error occurred", "audio_url": None}


# 🔊 SERVE AUDIO FILE
@app.get("/{file_name}")
async def get_audio(file_name: str):
    if not os.path.exists(file_name):
        return {"error": "File not found"}
    return FileResponse(file_name)