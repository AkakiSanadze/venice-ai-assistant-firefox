# Venice AI Assistant - User Guide

Welcome to the Venice AI Assistant! This guide is designed to help you get the most out of your new AI companion. Whether you're a complete beginner or a tech-savvy pro, we'll walk you through everything step-by-step.

## 1. What is this extension?
Imagine having a super-smart assistant living right inside your web browser. The Venice AI Assistant is a Chrome Extension that opens a handy sidebar next to whatever website you're looking at. It can read the page you're on, summarize long articles, watch YouTube videos for you (by reading the transcript), generate beautiful images, and even speak answers out loud! It uses the powerful Venice AI to do all of this securely and privately.

## 2. Step-by-Step Installation Guide
Follow these simple steps to get your assistant up and running:

1. **Download the Extension**: Make sure you have the Venice AI Assistant folder downloaded on your computer.
2. **Open Chrome Extensions**: Open your Google Chrome browser, type `chrome://extensions/` into the address bar at the top, and press Enter.
3. **Enable Developer Mode**: Look at the top right corner of the page and turn on the switch that says **Developer mode**.
4. **Load Unpacked**: Click the **Load unpacked** button that appears in the top left. Select the Venice AI Assistant folder from your computer.
5. **Pin the Extension**: Click the puzzle piece icon (🧩) in the top right of Chrome, find the Venice AI Assistant, and click the pin icon (📌) so it's always visible.
6. **Add Your API Key**: 
   - Click the Venice icon or press `Ctrl+Shift+Y` (Windows) or `Cmd+Shift+Y` (Mac) to open the sidebar.
   - Click the **Settings** gear icon (⚙️).
   - Paste your Venice API Key (you can get this from your account on the Venice AI website) into the box and click Save.

## 3. A Detailed Walkthrough of the UI
Let's take a tour of your new assistant's interface!

### The Main Chat Area
- **Chat Window**: This is the large area where you talk to the AI. Your messages appear on the right, and the AI's answers appear on the left.
- **Message Box**: Type your questions or instructions here at the bottom.
- **Send Button**: Click the arrow button (or press Enter on your keyboard) to send your message.

### The Top Menu Bar
- **New Chat Button (➕)**: Clears the screen and starts a fresh, blank conversation.
- **History Button (🕒)**: Lets you look back at your past conversations and pick up where you left off.
- **Settings Button (⚙️)**: Where you put your API key, choose which AI "brain" (model) you want to use, and change the look of the extension.

### Special Features (Buttons & Tools)
- **Quick Prompts Toolbar**: 16 one-click buttons right above the input (e.g. `Summarize`, `Key Points`, `ELI5`, `Deep Dive`, `Tutorial`) to run instant analysis.
- **Prompt Manager (📑 / ⚙️)**: Create, edit, duplicate, and organize your custom prompt templates, or import/export them as JSON.
- **Include Page Context (📄)**: Click this to let the AI read the article or webpage you are currently looking at.
- **YouTube Transcripts**: Open any YouTube video and click Page Context—transcripts are fetched automatically!
- **Multi-Tab Context (📑)**: Select multiple open tabs to let the AI compare and research across multiple pages simultaneously.
- **Document Reader (📎)**: Upload local PDF or DOCX files for offline, client-side analysis without external uploads.
- **Image Studio (🎨)**: Open the dedicated Image Generation studio to choose image models (`flux-dev`, `z-image-turbo`), aspect ratios, and styles.
- **Text-to-Speech (🔊)**: Click the speaker button on any response to listen with Kokoro or Edge TTS natural voice models.
- **Model Selector & Favorites (Top Bar)**: Choose between DeepSeek, Qwen, GLM, Grok, Llama, and pin your favorites for instant switching.

## 4. Common Use Cases (With Concrete Examples)

### Example 1: Summarizing a Long Article or YouTube Video
* **The Goal**: You found a 30-minute YouTube video or lengthy article, and you want actionable insights immediately.
* **How to do it**:
  1. Open the YouTube video or article in your browser.
  2. Open the Venice sidebar (`Ctrl+Shift+Y` or `Cmd+Shift+Y`).
  3. Ensure the **Page Context (📄)** button is enabled.
  4. Click the **`Summarize`** or **`Key Points`** quick prompt pill.
  5. The AI automatically grabs the transcript/content and generates your summary with zero typing!

### Example 2: Creating Artwork with Image Studio
* **The Goal**: Generate a custom image for a project or presentation.
* **How to do it**:
  1. Click the **Image Studio (🎨)** button in the sidebar.
  2. Select your model (e.g., `flux-dev` or `z-image-turbo`).
  3. Pick your aspect ratio (e.g., `16:9 Landscape`) and style (e.g., `Photorealistic`).
  4. Type your prompt: *"A futuristic cyberpunk city in neon lights during rain."*
  5. Click **Generate** and view or download the high-resolution output directly.

### Example 3: Managing and Creating Custom Prompts
* **The Goal**: You frequently ask the AI to perform a specific custom task (e.g., "Translate into French and format as a bulleted email").
* **How to do it**:
  1. Open Settings (⚙️) and click **Manage Prompts** (or click the Prompt Manager icon).
  2. Click **New Prompt**.
  3. Enter a button name (e.g., `French Email`) and your prompt text.
  4. Save it! It immediately appears as a quick button above your chat bar.
  5. You can also export your prompt collection to a JSON backup or import prompts from your team.

### Example 4: Exporting a Chat or Copying Content
* **The Goal**: You had a productive conversation and want to save or share the results.
* **How to do it**:
  1. Each message has quick action buttons: **Copy Text**, **Copy Code**, and **Listen (TTS)**.
  2. Open **History (🕒)** to revisit or resume any past conversation at any time.

## 5. Troubleshooting FAQ

**Q: The AI says "API Key Missing or Invalid". What do I do?**
A: You need a special password called an API Key from Venice AI. Go to the Settings (⚙️) in the sidebar, paste your key, and click Save. Make sure there are no extra spaces at the end!

**Q: I asked it to summarize a YouTube video, but it says it can't find the text.**
A: Some videos don't have captions or transcripts available. Try another video. Also, make sure you actually clicked the "Include Page Context" (📄) button before sending your message!

**Q: The sidebar won't open when I press the keyboard shortcut.**
A: Sometimes Chrome gets confused. Try clicking the extension icon (the puzzle piece) in the top right of your browser instead. You can also check your Chrome shortcut settings by going to `chrome://extensions/shortcuts`.

**Q: The AI is typing very slowly.**
A: This depends on your internet connection and how busy the Venice AI servers are. If it's stuck, you can refresh the page or start a New Chat.

## 6. Glossary of Terms

* **AI (Artificial Intelligence)**: A computer program designed to think, write, and answer questions like a human.
* **API Key**: A secret code that acts like a VIP pass, allowing your extension to talk to the Venice AI servers securely.
* **Context**: The background information you give the AI. If you tell it to "read this page," the page is the context.
* **Model**: The specific "brain" the AI uses. Some models are better at writing stories, while others are better at writing computer code. You can change models in the Settings.
* **Prompt**: The question or instruction you type to the AI. (e.g., "Write a poem about dogs" is a prompt).
* **Prompt Chain**: A series of connected prompts where the AI finishes one task and immediately uses that answer to start the next task.
* **TTS (Text-to-Speech)**: A feature that turns written text into spoken audio, like a robot reading out loud.

---
*Thank you for using the Venice AI Assistant! We hope it makes your web browsing experience magical and productive.*