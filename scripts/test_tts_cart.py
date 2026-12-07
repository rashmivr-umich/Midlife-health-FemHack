import os
import time

from dotenv import load_dotenv
from cartesia import Cartesia

load_dotenv()

client = Cartesia(
    api_key=os.environ["CARTESIA_API_KEY"]
)

start = time.perf_counter()

response = client.tts.generate(
    model_id="sonic-3.6",
    transcript="Hi Maya. How have you been feeling today?",
    voice={
        "mode": "id",
        "id": os.environ["CARTESIA_VOICE_ID"]
    },
    output_format={
        "container": "wav",
        "encoding": "pcm_s16le",
        "sample_rate": 44100
    }
)

response.write_to_file("cartesia_test.wav")

print(f"Total time: {time.perf_counter() - start:.2f}s")