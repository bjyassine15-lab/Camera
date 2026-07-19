# Telegram Cloud DVR 📹☁️

An offline-first, highly resilient local RTSP camera recorder and background Telegram cloud uploader desktop application suite. 

Designed for low-power Windows computers to act as an autonomous local DVR with a continuous, fault-tolerant backup to any Telegram chat, channel, or group.

## Features

- **Near-Zero CPU Usage**: Uses `FFmpeg` subprocesses with direct stream copying (`-c:v copy -c:a copy`) instead of heavy video decoding/re-encoding, meaning it can run on the weakest computers (e.g., old Atom/Celeron mini-PCs) with less than 1% CPU overhead.
- **Offline-First Resilience**: Continuous local recording over LAN does not depend on an internet connection. If the external internet connection drops for hours or days, video chunks are stored safely on the local hard drive.
- **Background Cloud Uploader**: An independent background uploader scans for completed chunks and uploads them chronologically to your Telegram Bot.
- **Instant Cloud Clean-up**: Strictly deletes video files from the local hard drive **only** after a successful upload (HTTP 200) to keep local storage space from filling up.
- **Interactive UI**: A polished, dark-slate styled Tkinter interface with real-time logs, live status indicators, and persistent settings.

---

## Repository Structure

```text
├── main.py            # GUI Desktop Application (Tkinter)
├── recorder.py        # FFmpeg subprocess segmentation engine
├── uploader.py        # Background Telegram uploader and offline resilience engine
├── config.json        # Persistent user settings and credentials
├── requirements.txt   # Python dependencies
└── README.md          # User manual and compilation instructions
```

---

## Installation & Setup

### 1. Install Python 3.10+
Download and install Python from [python.org](https://www.python.org/downloads/). Ensure you check the box to **"Add Python to PATH"** during installation.

### 2. Install FFmpeg (Required)
The recorder relies on `ffmpeg` to capture and chunk the RTSP feed.
1. Download the FFmpeg release builds for Windows from [Gyan.dev](https://www.gyan.dev/ffmpeg/builds/).
2. Extract the ZIP file.
3. Move the `ffmpeg.exe` file (found inside the `bin/` folder of the extracted zip) directly into the root directory of this project (next to `main.py`).
   - *Alternatively*, you can add FFmpeg to your Windows System Environment PATH.

### 3. Setup your Telegram Bot
1. Open Telegram and search for [@BotFather](https://t.me/BotFather).
2. Type `/newbot` and follow the instructions to get your **Bot Token** (looks like `123456789:ABCdefGhIJKlmNoPQRsTUVwxyZ`).
3. Create a Telegram Channel, Group, or Chat.
4. Add your bot to that channel/group as an **Administrator** with permission to post messages.
5. Retrieve your Chat ID (e.g., `-100xxxxxxxxx` for channels/groups, or your user ID for direct messages).

### 4. Install Dependencies
Run the following command in your terminal/command prompt:
```bash
pip install -r requirements.txt
```

---

## Running the Application

To launch the graphical desktop interface:
```bash
python main.py
```

### Configuration Inputs:
- **IP Camera RTSP Stream URL**: The RTSP address of your network camera (e.g., `rtsp://username:password@192.168.1.100:554/h264Preview_01_main`).
- **Telegram Bot Token**: The token generated from `@BotFather`.
- **Target Chat/Channel ID**: The unique ID of the target channel or group where clips should be uploaded.
- **Chunk Duration (seconds)**: Desired length of each recording fragment (default is `60` seconds).

Click **Start DVR & Uploads** to launch the system. Your inputs will be saved to `config.json` automatically, and the console will print live system logs.

---

## Compiling to a Standalone Windows executable (`.exe`)

You can compile this entire suite into a single standalone `.exe` that runs on any Windows machine without needing Python installed.

### 1. Install PyInstaller
```bash
pip install pyinstaller
```

### 2. Run the Compiler Command
Execute the following command in the project root directory:

```bash
pyinstaller --onefile --noconsole --name="Telegram_Cloud_DVR" --icon=NONE main.py
```

#### Command parameters:
- `--onefile`: Bundles everything (GUI, logic, dependencies) into a single `.exe` file.
- `--noconsole`: Hides the secondary Command Prompt terminal window, launching only the clean Tkinter GUI.
- `--name`: Sets the name of the output executable.

### 3. Distributing the `.exe`
Once finished, you will find a `dist/` directory containing `Telegram_Cloud_DVR.exe`. 
- **Important**: Place `ffmpeg.exe` in the same directory as `Telegram_Cloud_DVR.exe` (or ensure it is on the host system's PATH) before launching, so the executable can locate the recording engine.
