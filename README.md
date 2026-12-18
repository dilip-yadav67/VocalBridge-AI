**VocalBridge AI: Silent Speech to Voice**

What it is: A web-based assistive tool for people who cannot speak aloud. The user silently mouths words in front of a camera, and
the system turns the lip movement into text and speaks it out loud in real time.

**Problem:** Many people with speech impairments can still move their lips, but they rely on writing, sign language, or
someone who understands them. Most people do not know sign language, and writing is slow, which creates a communication gap in daily life.

**Objectives:**

* Build a low-cost tool that runs in an ordinary browser with just a camera.
* Convert silent lip movement into text and voice, so listeners need no special training.
* Show how AI can support accessibility and inclusion.

**How it works:**

1.The camera captures the user's face.
2.MediaPipe tracks the mouth and detects when the lips move.
3.Cropped mouth images are sent to a Flask server, and Claude AI reads the most likely words. If it is unsure, it returns nothing rather than guessing.
3.The text appears on screen and is spoken aloud in English or Hindi.
4.Results are saved in a history, and settings can be adjusted.
