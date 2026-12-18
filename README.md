VocalBridge AI: A Silent-Speech-to-Voice Communication Tool
1. Introduction

VocalBridge AI is a web-based assistive technology prototype. It helps people who cannot speak aloud (such as people who are mute or have lost their voice) to communicate. The user only has to mouth words silently in front of a camera. The system reads the lip movement, converts it into text, and speaks that text aloud in real time.

2. Problem Statement

Millions of people around the world live with speech impairments caused by congenital conditions, hearing loss from birth, accidents, strokes, throat or voice-box surgery, or long-term illness. Many of them can still move their lips and face clearly, but they depend on writing, sign language, or another person who understands them. Sign language is not understood by most people, and writing is slow. This creates a communication gap in everyday places like shops, hospitals, offices, and public transport.

3. Objective
To build a low-cost tool that works in an ordinary web browser, with just a webcam or phone camera.
To turn silent lip movement into readable text and a spoken voice, so the listener does not need any special training.
To show how AI can be used for accessibility and inclusion.

5. How It Works
Camera input: The browser opens the camera, with the user's permission.
Face and mouth tracking: MediaPipe Face Landmarker runs in the browser and finds the mouth, tracking the opening of the lips frame by frame.
Movement detection: When the lips start moving, the system records small cropped images of the mouth. When the movement stops, it ends the recording.
AI lip reading: The cropped frames are sent to a Python (Flask) server, which asks Claude, a vision-capable AI model, to work out the most likely words. If the AI is not sure, it returns nothing instead of guessing.
Text and voice output: The result appears on the screen and is spoken aloud with the browser's text-to-speech in English or Hindi.
History and settings: Past results are saved, and the user can change the input language, voice, voice speed, and movement sensitivity.
