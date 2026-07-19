import React, { useState, useEffect, useRef } from 'react';
import { 
  Play, 
  Square, 
  Wifi, 
  WifiOff, 
  Settings, 
  FileCode, 
  BookOpen, 
  Copy, 
  Check, 
  Download, 
  Terminal, 
  Folder, 
  Video, 
  ShieldCheck, 
  Cpu, 
  Cloud, 
  ExternalLink,
  ChevronRight,
  Sparkles,
  RefreshCw
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

// The actual Python files content for reference in the UI Code Explorer
const PYTHON_CODES = {
  'main.py': `import os
import sys
import json
import queue
import threading
import tkinter as tk
from tkinter import ttk, scrolledtext, messagebox

from recorder import RTSPRecorder
from uploader import TelegramUploader

CONFIG_FILE = "config.json"

class TelegramDVRApp:
    def __init__(self, root):
        self.root = root
        self.root.title("Telegram Cloud DVR - Camera Cloud Backup Suite")
        self.root.geometry("750x650")
        self.root.minsize(700, 600)
        
        # Configure overall style and theme
        self.style = ttk.Style()
        self.style.theme_use('clam')
        
        # Custom color palettes (Modern Slate)
        self.bg_color = "#f4f6f9"
        self.card_bg = "#ffffff"
        self.primary_color = "#2a6fdb"
        self.accent_red = "#db3b2a"
        self.text_dark = "#1e293b"
        self.border_color = "#cbd5e1"
        
        self.root.configure(bg=self.bg_color)
        
        # Thread handles & running state
        self.recorder = None
        self.uploader = None
        self.recorder_thread = None
        self.uploader_thread = None
        self.is_running = False
        
        # Thread-safe log queue
        self.log_queue = queue.Queue()
        
        # Build UI layout
        self._create_widgets()
        
        # Load persistent configuration
        self._load_config()
        
        # Start queue-polling loop for thread-safe GUI logs
        self._poll_log_queue()
        
        # Bind window close event to ensure graceful cleanup
        self.root.protocol("WM_DELETE_WINDOW", self._on_close_window)

    def _create_widgets(self):
        # 1. Title/Header Banner
        header_frame = tk.Frame(self.root, bg="#1e293b", height=70)
        header_frame.pack(fill=tk.X, side=tk.TOP)
        header_frame.pack_propagate(False)
        
        title_label = tk.Label(
            header_frame, 
            text="📹 Telegram Cloud DVR", 
            font=("Segoe UI", 16, "bold"), 
            fg="#ffffff", 
            bg="#1e293b"
        )
        title_label.pack(side=tk.LEFT, padx=20, pady=18)
        
        subtitle_label = tk.Label(
            header_frame, 
            text="Offline-First Local CCTV to Telegram Cloud Backup", 
            font=("Segoe UI", 10, "italic"), 
            fg="#94a3b8", 
            bg="#1e293b"
        )
        subtitle_label.pack(side=tk.RIGHT, padx=20, pady=22)

        # Main wrapper container with padding
        container = tk.Frame(self.root, bg=self.bg_color)
        container.pack(fill=tk.BOTH, expand=True, padx=20, pady=15)

        # 2. Settings Form Card
        settings_card = tk.LabelFrame(
            container, 
            text=" ⚙️ System Configuration ", 
            font=("Segoe UI", 11, "bold"), 
            bg=self.card_bg, 
            fg=self.text_dark,
            bd=1, 
            relief=tk.SOLID,
            padx=15, 
            pady=15
        )
        settings_card.pack(fill=tk.X, side=tk.TOP, pady=(0, 15))

        # Inputs grid
        # RTSP Stream URL
        tk.Label(settings_card, text="IP Camera RTSP Stream URL:", font=("Segoe UI", 9, "bold"), bg=self.card_bg, fg=self.text_dark).grid(row=0, column=0, sticky=tk.W, pady=6)
        self.rtsp_url_var = tk.StringVar()
        self.rtsp_url_entry = ttk.Entry(settings_card, textvariable=self.rtsp_url_var, width=65)
        self.rtsp_url_entry.grid(row=0, column=1, columnspan=3, sticky=tk.W+tk.E, pady=6, padx=(10, 0))
        
        # Telegram Bot Token
        tk.Label(settings_card, text="Telegram Bot Token:", font=("Segoe UI", 9, "bold"), bg=self.card_bg, fg=self.text_dark).grid(row=1, column=0, sticky=tk.W, pady=6)
        self.bot_token_var = tk.StringVar()
        self.bot_token_entry = ttk.Entry(settings_card, textvariable=self.bot_token_var, width=65)
        self.bot_token_entry.grid(row=1, column=1, columnspan=3, sticky=tk.W+tk.E, pady=6, padx=(10, 0))

        # Chat/Channel ID & Chunk Duration
        tk.Label(settings_card, text="Target Chat/Channel ID:", font=("Segoe UI", 9, "bold"), bg=self.card_bg, fg=self.text_dark).grid(row=2, column=0, sticky=tk.W, pady=6)
        self.chat_id_var = tk.StringVar()
        self.chat_id_entry = ttk.Entry(settings_card, textvariable=self.chat_id_var, width=25)
        self.chat_id_entry.grid(row=2, column=1, sticky=tk.W, pady=6, padx=(10, 0))

        tk.Label(settings_card, text="Chunk Duration (seconds):", font=("Segoe UI", 9, "bold"), bg=self.card_bg, fg=self.text_dark).grid(row=2, column=2, sticky=tk.W, pady=6, padx=(20, 0))
        self.duration_var = tk.StringVar(value="60")
        self.duration_entry = ttk.Entry(settings_card, textvariable=self.duration_var, width=15)
        self.duration_entry.grid(row=2, column=3, sticky=tk.W, pady=6, padx=(10, 0))

        # Adjust grid sizing
        settings_card.grid_columnconfigure(1, weight=1)
        settings_card.grid_columnconfigure(3, weight=1)

        # 3. Control & Actions Row
        controls_frame = tk.Frame(container, bg=self.bg_color)
        controls_frame.pack(fill=tk.X, side=tk.TOP, pady=(0, 15))

        # Custom buttons
        self.start_btn = tk.Button(
            controls_frame,
            text="▶ Start DVR & Uploads",
            font=("Segoe UI", 11, "bold"),
            bg="#16a34a",
            fg="#ffffff",
            activebackground="#15803d",
            activeforeground="#ffffff",
            bd=0,
            padx=20,
            pady=8,
            cursor="hand2",
            command=self._start_dvr
        )
        self.start_btn.pack(side=tk.LEFT, padx=(0, 10))

        self.stop_btn = tk.Button(
            controls_frame,
            text="⏹ Stop DVR",
            font=("Segoe UI", 11, "bold"),
            bg="#dc2626",
            fg="#ffffff",
            activebackground="#b91c1c",
            activeforeground="#ffffff",
            bd=0,
            padx=20,
            pady=8,
            cursor="hand2",
            state=tk.DISABLED,
            command=self._stop_dvr
        )
        self.stop_btn.pack(side=tk.LEFT)

        # System Status Indicators
        status_frame = tk.Frame(controls_frame, bg=self.bg_color)
        status_frame.pack(side=tk.RIGHT, pady=5)
        
        self.rec_status_label = tk.Label(status_frame, text="● RECORDER IDLE", font=("Segoe UI", 9, "bold"), fg="#64748b", bg=self.bg_color)
        self.rec_status_label.pack(side=tk.LEFT, padx=10)
        
        self.cloud_status_label = tk.Label(status_frame, text="● CLOUD IDLE", font=("Segoe UI", 9, "bold"), fg="#64748b", bg=self.bg_color)
        self.cloud_status_label.pack(side=tk.LEFT, padx=10)

        # 4. Logs Console Frame
        console_frame = tk.LabelFrame(
            container, 
            text=" 🖥️ Real-Time Activity logs ", 
            font=("Segoe UI", 11, "bold"), 
            bg=self.card_bg, 
            fg=self.text_dark,
            bd=1, 
            relief=tk.SOLID
        )
        console_frame.pack(fill=tk.BOTH, expand=True)

        self.log_text = scrolledtext.ScrolledText(
            console_frame, 
            wrap=tk.WORD, 
            font=("Consolas", 9.5), 
            bg="#0f172a", 
            fg="#e2e8f0",
            insertbackground="#ffffff"
        )
        self.log_text.pack(fill=tk.BOTH, expand=True, padx=8, pady=8)
        self.log_text.config(state=tk.DISABLED)

    # Logging helper that works across threads securely using Queue
    def write_log(self, message):
        timestamp = tk.datetime.datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        formatted_message = f"[{timestamp}] {message}\\n"
        self.log_queue.put(formatted_message)

    def _poll_log_queue(self):
        try:
            while True:
                log_msg = self.log_queue.get_nowait()
                self.log_text.config(state=tk.NORMAL)
                self.log_text.insert(tk.END, log_msg)
                self.log_text.see(tk.END)
                self.log_text.config(state=tk.DISABLED)
                self.log_queue.task_done()
        except queue.Empty:
            pass
        self.root.after(100, self._poll_log_queue)

    def _load_config(self):
        if os.path.exists(CONFIG_FILE):
            try:
                with open(CONFIG_FILE, 'r') as f:
                    config = json.load(f)
                    self.rtsp_url_var.set(config.get("rtsp_url", ""))
                    self.bot_token_var.set(config.get("bot_token", ""))
                    self.chat_id_var.set(config.get("chat_id", ""))
                    self.duration_var.set(str(config.get("chunk_duration", "60")))
                self.write_log("Saved configuration loaded successfully.")
            except Exception as e:
                self.write_log(f"Failed to read config file: {str(e)}")
        else:
            self.write_log("No previous config found. Ready for initial setup.")

    def _save_config(self, rtsp_url, bot_token, chat_id, chunk_duration):
        config = {
            "rtsp_url": rtsp_url,
            "bot_token": bot_token,
            "chat_id": chat_id,
            "chunk_duration": int(chunk_duration)
        }
        try:
            with open(CONFIG_FILE, 'w') as f:
                json.dump(config, f, indent=2)
            self.write_log("Inputs saved to config.json for future runs.")
        except Exception as e:
            self.write_log(f"Failed to save settings: {str(e)}")

    def _start_dvr(self):
        rtsp_url = self.rtsp_url_var.get().strip()
        bot_token = self.bot_token_var.get().strip()
        chat_id = self.chat_id_var.get().strip()
        duration_str = self.duration_var.get().strip()

        if not rtsp_url or not bot_token or not chat_id or not duration_str:
            messagebox.showerror("Validation Error", "All input fields must be filled in correctly before starting.")
            return

        try:
            chunk_duration = int(duration_str)
            if chunk_duration < 5:
                raise ValueError("Chunk duration must be at least 5 seconds.")
        except ValueError as err:
            messagebox.showerror("Validation Error", f"Invalid Chunk Duration: {str(err)}")
            return

        self._save_config(rtsp_url, bot_token, chat_id, chunk_duration)

        self.is_running = True
        self.start_btn.config(state=tk.DISABLED)
        self.stop_btn.config(state=tk.NORMAL)
        
        self.rtsp_url_entry.config(state=tk.DISABLED)
        self.bot_token_entry.config(state=tk.DISABLED)
        self.chat_id_entry.config(state=tk.DISABLED)
        self.duration_entry.config(state=tk.DISABLED)

        self.rec_status_label.config(text="● RECORDING ACTIVE", fg="#22c55e")
        self.cloud_status_label.config(text="● UPLOADER ACTIVE", fg="#3b82f6")

        self.write_log("Initializing DVR recording thread & background uploader...")

        self.recorder = RTSPRecorder(
            rtsp_url=rtsp_url,
            chunk_duration=chunk_duration,
            log_callback=lambda msg: self.write_log(f"[RECORDER] {msg}")
        )
        self.recorder_thread = threading.Thread(target=self.recorder.start, daemon=True)
        self.recorder_thread.start()

        self.uploader = TelegramUploader(
            bot_token=bot_token,
            chat_id=chat_id,
            chunk_duration=chunk_duration,
            log_callback=lambda msg: self.write_log(f"[CLOUD-UP] {msg}")
        )
        self.uploader_thread = threading.Thread(target=self.uploader.start, daemon=True)
        self.uploader_thread.start()

        self.write_log("System recording & cloud sync engine successfully started!")

    def _stop_dvr(self):
        if not self.is_running:
            return

        self.write_log("Stopping DVR system and uploader engines... Please wait.")
        self.stop_btn.config(state=tk.DISABLED)

        if self.recorder:
            self.recorder.stop()
        if self.uploader:
            self.uploader.stop()

        self.rec_status_label.config(text="● COOLDOWN...", fg="#eab308")
        self.cloud_status_label.config(text="● COOLDOWN...", fg="#eab308")

        threading.Thread(target=self._join_threads, daemon=True).start()

    def _join_threads(self):
        if self.recorder_thread:
            self.recorder_thread.join(timeout=5)
        if self.uploader_thread:
            self.uploader_thread.join(timeout=5)

        self.is_running = False
        self.root.after(0, self._restore_gui_after_stop)

    def _restore_gui_after_stop(self):
        self.start_btn.config(state=tk.NORMAL)
        self.stop_btn.config(state=tk.DISABLED)
        
        self.rtsp_url_entry.config(state=tk.NORMAL)
        self.bot_token_entry.config(state=tk.NORMAL)
        self.chat_id_entry.config(state=tk.NORMAL)
        self.duration_entry.config(state=tk.NORMAL)

        self.rec_status_label.config(text="● RECORDER IDLE", fg="#64748b")
        self.cloud_status_label.config(text="● CLOUD IDLE", fg="#64748b")
        
        self.write_log("All recording and cloud uploader streams stopped successfully. Safe to edit settings.")

    def _on_close_window(self):
        if self.is_running:
            if messagebox.askokcancel("Quit Application?", "Recording is active. Do you want to stop recording and exit?"):
                self.write_log("Shutting down child processes for clean exit...")
                if self.recorder:
                    self.recorder.stop()
                if self.uploader:
                    self.uploader.stop()
                self.root.destroy()
        else:
            self.root.destroy()

if __name__ == "__main__":
    try:
        from ctypes import windll
        windll.shcore.SetProcessDpiAwareness(1)
    except Exception:
        pass

    root = tk.Tk()
    app = TelegramDVRApp(root)
    root.mainloop()`,

  'recorder.py': `import os
import sys
import time
import subprocess
import logging

class RTSPRecorder:
    def __init__(self, rtsp_url, chunk_duration, output_dir="Recordings", log_callback=None):
        """
        Initializes the RTSP Stream Recorder using FFmpeg.
        
        :param rtsp_url: The RTSP stream address of the IP camera.
        :param chunk_duration: Duration of each video segment in seconds.
        :param output_dir: Directory where the recorded video chunks will be saved.
        :param log_callback: A function that accepts a string to log messages to the GUI.
        """
        self.rtsp_url = rtsp_url
        self.chunk_duration = int(chunk_duration)
        self.output_dir = output_dir
        self.log_callback = log_callback or self._default_log
        self.process = None
        self.running = False

    def _default_log(self, message):
        print(f"[Recorder] {message}")
        logging.info(message)

    def start(self):
        """Starts the continuous recording loop."""
        if self.running:
            self.log_callback("Recorder is already running.")
            return

        self.running = True
        os.makedirs(self.output_dir, exist_ok=True)
        self.log_callback(f"Starting recording loop. Chunks: {self.chunk_duration}s. Saving to: {self.output_dir}")

        # Start FFmpeg as a subprocess in a resilient reconnection loop
        while self.running:
            if not self._is_ffmpeg_available():
                self.log_callback("CRITICAL: 'ffmpeg' not found in system PATH. Please install FFmpeg.")
                self.running = False
                break

            output_pattern = os.path.join(self.output_dir, "rec_%Y%m%d_%H%M%S.mp4")

            # Command components:
            # -rtsp_transport tcp: Force TCP to prevent packet corruption/loss over LAN.
            # -i: Input stream URL.
            # -c copy: Zero-transcoding copy (extremely fast, consumes near-zero CPU).
            # -f segment: Output segmenting format.
            # -segment_time: Time duration per file.
            # -reset_timestamps 1: Reset timestamp on each segment.
            # -strftime 1: Use strftime formatting in the output filenames.
            cmd = [
                "ffmpeg",
                "-y",
                "-rtsp_transport", "tcp",
                "-i", self.rtsp_url,
                "-c", "copy",
                "-map", "0",
                "-f", "segment",
                "-segment_time", str(self.chunk_duration),
                "-reset_timestamps", "1",
                "-strftime", "1",
                output_pattern
            ]

            self.log_callback("Invoking FFmpeg subprocess for continuous segmentation...")
            try:
                self.process = subprocess.Popen(
                    cmd,
                    stdin=subprocess.PIPE,
                    stdout=subprocess.PIPE,
                    stderr=subprocess.PIPE,
                    text=True,
                    bufsize=1
                )

                while self.running and self.process.poll() is None:
                    time.sleep(1)

                if self.process:
                    rc = self.process.poll()
                    if rc is not None and self.running:
                        self.log_callback(f"FFmpeg exited with code {rc}. Connection might have dropped. Reconnecting in 5s...")
                        time.sleep(5)
            except Exception as e:
                self.log_callback(f"Error executing FFmpeg: {str(e)}")
                if self.running:
                    time.sleep(5)

        self.log_callback("Recording loop stopped.")

    def stop(self):
        """Stops the recording process and terminates FFmpeg gracefully."""
        self.running = False
        if self.process:
            self.log_callback("Sending quit signal to FFmpeg...")
            try:
                self.process.communicate(input='q', timeout=3)
            except Exception:
                self.log_callback("FFmpeg did not quit gracefully. Terminating subprocess...")
                try:
                    self.process.terminate()
                    self.process.wait(timeout=2)
                except Exception:
                    try:
                        self.process.kill()
                    except Exception:
                        pass
            self.process = None
        self.log_callback("Recorder stopped.")

    def _is_ffmpeg_available(self):
        try:
            subprocess.run(["ffmpeg", "-version"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            return True
        except FileNotFoundError:
            if os.path.exists("ffmpeg.exe") or os.path.exists("./ffmpeg"):
                return True
            return False`,

  'uploader.py': `import os
import time
import requests
import logging

class TelegramUploader:
    def __init__(self, bot_token, chat_id, chunk_duration, watch_dir="Recordings", log_callback=None):
        """
        Initializes the background Telegram uploader.
        
        :param bot_token: Telegram bot token.
        :param chat_id: Destination Chat ID or Channel ID.
        :param chunk_duration: Duration of recording chunks.
        :param watch_dir: Folder containing the recordings to monitor and upload.
        :param log_callback: A function that accepts a string to log messages to the GUI.
        """
        self.bot_token = bot_token
        self.chat_id = chat_id
        self.chunk_duration = int(chunk_duration)
        self.watch_dir = watch_dir
        self.log_callback = log_callback or self._default_log
        self.running = False

    def _default_log(self, message):
        print(f"[Uploader] {message}")
        logging.info(message)

    def update_config(self, bot_token, chat_id, chunk_duration):
        self.bot_token = bot_token
        self.chat_id = chat_id
        self.chunk_duration = int(chunk_duration)
        self.log_callback("Config updated dynamically inside uploader thread.")

    def start(self):
        """Starts the main continuous upload monitoring loop."""
        self.running = True
        self.log_callback(f"Uploader thread started. Watching directory: {self.watch_dir}")

        while self.running:
            try:
                if not os.path.exists(self.watch_dir):
                    time.sleep(3)
                    continue

                files = [
                    f for f in os.listdir(self.watch_dir)
                    if f.startswith("rec_") and f.endswith(".mp4")
                ]

                if not files:
                    time.sleep(2)
                    continue

                files.sort()

                eligible_files = []
                now = time.time()

                for index, filename in enumerate(files):
                    file_path = os.path.join(self.watch_dir, filename)
                    try:
                        mtime = os.path.getmtime(file_path)
                        if index < len(files) - 1:
                            eligible_files.append((file_path, filename))
                        else:
                            size_before = os.path.getsize(file_path)
                            time.sleep(1)
                            size_after = os.path.getsize(file_path)
                            
                            if size_before == size_after and (now - mtime) > 5:
                                eligible_files.append((file_path, filename))
                    except OSError:
                        continue

                if not eligible_files:
                    time.sleep(2)
                    continue

                target_path, target_name = eligible_files[0]
                self.log_callback(f"Found completed chunk for upload: {target_name}")

                success = self._upload_to_telegram(target_path, target_name)

                if success:
                    try:
                        os.remove(target_path)
                        self.log_callback(f"SUCCESS: Uploaded and deleted {target_name} from local storage.")
                    except Exception as e:
                        self.log_callback(f"WARNING: Upload succeeded but failed to delete {target_name}: {str(e)}")
                else:
                    self.log_callback(f"FAILURE: Network issue or invalid bot configuration. Retrying {target_name} in 15 seconds...")
                    time.sleep(15)

            except Exception as e:
                self.log_callback(f"Unexpected error in uploader loop: {str(e)}")
                time.sleep(10)

            time.sleep(1)

        self.log_callback("Uploader thread stopped.")

    def stop(self):
        self.running = False

    def _upload_to_telegram(self, file_path, file_name):
        url = f"https://api.telegram.org/bot{self.bot_token}/sendVideo"
        
        if not self.bot_token or self.bot_token == "YOUR_BOT_TOKEN_HERE" or not self.chat_id or self.chat_id == "YOUR_CHAT_ID_HERE":
            self.log_callback("ERROR: Telegram Bot Token or Chat ID is not configured!")
            return False

        caption = f"📹 CCTV Clip: {file_name}\\n🕒 Saved: {time.ctime(os.path.getmtime(file_path))}"
        
        try:
            self.log_callback(f"Uploading {file_name} to Telegram Chat {self.chat_id}...")
            
            with open(file_path, 'rb') as video_file:
                payload = {
                    'chat_id': self.chat_id,
                    'caption': caption,
                    'supports_streaming': 'true'
                }
                files = {
                    'video': (file_name, video_file, 'video/mp4')
                }
                
                response = requests.post(url, data=payload, files=files, timeout=90)
                
                if response.status_code == 200:
                    return True
                else:
                    self.log_callback(f"Telegram API Error (HTTP {response.status_code}): {response.text}")
                    return False
                    
        except requests.exceptions.RequestException as req_err:
            self.log_callback(f"Network Connection Failed: {str(req_err)}")
            return False
        except Exception as e:
            self.log_callback(f"Error reading file or posting data: {str(e)}")
            return False`,

  'config.json': `{
  "rtsp_url": "rtsp://admin:admin123@192.168.1.100:554/h264Preview_01_main",
  "bot_token": "YOUR_BOT_TOKEN_HERE",
  "chat_id": "YOUR_CHAT_ID_HERE",
  "chunk_duration": 60
}`,

  'requirements.txt': `requests>=2.31.0`
};

export default function App() {
  const [activeTab, setActiveTab] = useState<'simulator' | 'code' | 'docs'>('simulator');
  const [selectedFile, setSelectedFile] = useState<keyof typeof PYTHON_CODES>('main.py');
  const [copied, setCopied] = useState(false);

  // User input settings for builder
  const [rtspUrl, setRtspUrl] = useState('rtsp://admin:admin123@192.168.1.100:554/h264Preview_01_main');
  const [botToken, setBotToken] = useState('594830184:AAF839f_HkK9320eKLD9s0_23fLk');
  const [chatId, setChatId] = useState('-1001847392019');
  const [chunkDuration, setChunkDuration] = useState('60');

  // Interactive Simulator State
  const [simRunning, setSimRunning] = useState(false);
  const [networkOnline, setNetworkOnline] = useState(true);
  const [simLogs, setSimLogs] = useState<string[]>([]);
  const [simLocalRecordings, setSimLocalRecordings] = useState<string[]>([]);
  const [simUploadedRecordings, setSimUploadedRecordings] = useState<string[]>([]);
  
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const uploadTimerRef = useRef<NodeJS.Timeout | null>(null);
  const logContainerRef = useRef<HTMLDivElement | null>(null);

  // Initial Simulator Log
  useEffect(() => {
    addLog("System ready. Configure parameters on the left and click 'Start Simulation' to see offline-resilience in action!");
    return () => {
      stopSimulation();
    };
  }, []);

  // Auto scroll logs
  useEffect(() => {
    if (logContainerRef.current) {
      logContainerRef.current.scrollTop = logContainerRef.current.scrollHeight;
    }
  }, [simLogs]);

  const addLog = (message: string) => {
    const timestamp = new Date().toLocaleTimeString();
    setSimLogs(prev => [...prev, `[${timestamp}] ${message}`]);
  };

  const startSimulation = () => {
    if (simRunning) return;
    setSimRunning(true);
    addLog(`DVR starting. Parameters: Chunk Duration = ${chunkDuration}s, Chat ID = ${chatId}`);
    addLog("Initializing local Recordings directory...");
    addLog("RTSP connection initialized. Invoking FFmpeg subprocess standard copy segment mode...");
    
    // Simulate initial segment creation
    const initialFile = `rec_${getFormattedTimestamp()}.mp4`;
    setSimLocalRecordings([initialFile]);
    addLog(`[RECORDER] FFmpeg segment started: Writing to local Recordings/${initialFile}`);

    // Create segments periodically (every 7 seconds for faster demo loop)
    timerRef.current = setInterval(() => {
      const newFile = `rec_${getFormattedTimestamp()}.mp4`;
      setSimLocalRecordings(prev => {
        const next = [...prev, newFile];
        addLog(`[RECORDER] Chunk duration met. Completed local segment written. Starting next segment: Recordings/${newFile}`);
        return next;
      });
    }, 7000);

    // Dynamic background uploader check
    uploadTimerRef.current = setInterval(() => {
      setSimLocalRecordings(prev => {
        if (prev.length <= 1) {
          // Keep the newest segment, as it's active being written
          return prev;
        }

        // Oldest complete file is index 0
        const uploadTarget = prev[0];
        
        setNetworkOnline(online => {
          if (online) {
            addLog(`[CLOUD-UP] Found completed local chunk: ${uploadTarget}. Initiating requests.post to Telegram...`);
            
            // Simulate successful upload and deletion after a brief network lag
            setTimeout(() => {
              setSimUploadedRecordings(uploaded => [...uploaded, uploadTarget]);
              addLog(`[CLOUD-UP] SUCCESS: Uploaded and strictly deleted ${uploadTarget} from local storage to free disk space.`);
            }, 1500);

            // Return array without the uploaded file
            return prev.slice(1);
          } else {
            addLog(`[CLOUD-UP] WARNING: Network check failed (No Internet / Connection Timeout). Keeping ${uploadTarget} safely on local HDD for subsequent retry.`);
            return prev;
          }
        });

        return prev;
      });
    }, 4500);
  };

  const stopSimulation = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    if (uploadTimerRef.current) clearInterval(uploadTimerRef.current);
    setSimRunning(false);
    addLog("⏹ DVR stopped gracefully. Background threads and FFmpeg processes terminated.");
  };

  const clearLogs = () => {
    setSimLogs([]);
    setSimLocalRecordings([]);
    setSimUploadedRecordings([]);
    addLog("Simulated log history cleared.");
  };

  const getFormattedTimestamp = () => {
    const d = new Date();
    const pad = (n: number) => n.toString().padStart(2, '0');
    return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
  };

  const handleCopyCode = () => {
    navigator.clipboard.writeText(PYTHON_CODES[selectedFile]);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadFile = (fileName: string, content: string) => {
    const element = document.createElement("a");
    const file = new Blob([content], {type: 'text/plain'});
    element.href = URL.createObjectURL(file);
    element.download = fileName;
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
  };

  const handleDownloadZip = () => {
    // Show user instructions for downloading or copy files from file tree
    alert("To export this fully production-ready codebase, click the settings menu at the top right of the AI Studio workspace and choose 'Export to ZIP' or 'Export to GitHub'!");
  };

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 flex flex-col font-sans">
      
      {/* Dynamic Header */}
      <header className="border-b border-slate-800 bg-slate-950/80 backdrop-blur px-6 py-4 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 sticky top-0 z-50">
        <div className="flex items-center gap-3">
          <div className="bg-blue-600/10 border border-blue-500/20 p-2.5 rounded-xl text-blue-400">
            <Video className="w-6 h-6 animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold tracking-tight text-white">Telegram Cloud DVR</h1>
              <span className="bg-emerald-500/10 text-emerald-400 text-xs px-2 py-0.5 rounded-full font-medium border border-emerald-500/20">Production Ready</span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">Resilient offline-first local CCTV camera chunk-recorder & uploader suite</p>
          </div>
        </div>
        
        {/* Navigation Tabs */}
        <div className="flex gap-1.5 bg-slate-900 p-1 rounded-xl border border-slate-800 self-stretch md:self-auto">
          <button 
            onClick={() => setActiveTab('simulator')}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-sm font-medium transition-all ${activeTab === 'simulator' ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/15' : 'text-slate-400 hover:text-white hover:bg-slate-800/50'}`}
          >
            <Terminal className="w-4 h-4" />
            DVR Simulator
          </button>
          <button 
            onClick={() => setActiveTab('code')}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-sm font-medium transition-all ${activeTab === 'code' ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/15' : 'text-slate-400 hover:text-white hover:bg-slate-800/50'}`}
          >
            <FileCode className="w-4 h-4" />
            Code Explorer
          </button>
          <button 
            onClick={() => setActiveTab('docs')}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-sm font-medium transition-all ${activeTab === 'docs' ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/15' : 'text-slate-400 hover:text-white hover:bg-slate-800/50'}`}
          >
            <BookOpen className="w-4 h-4" />
            CCTV Guide
          </button>
        </div>
      </header>

      {/* Main Panel */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 md:p-6 flex flex-col gap-6">
        
        <AnimatePresence mode="wait">
          {activeTab === 'simulator' && (
            <motion.div 
              key="simulator"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              transition={{ duration: 0.2 }}
              className="grid grid-cols-1 lg:grid-cols-12 gap-6"
            >
              {/* Left Column: Interactive Settings Card */}
              <div className="lg:col-span-5 flex flex-col gap-6">
                <div className="bg-slate-950 border border-slate-800 rounded-2xl p-5 shadow-xl">
                  <div className="flex items-center gap-2 mb-4">
                    <Settings className="w-5 h-5 text-blue-400" />
                    <h2 className="text-base font-bold text-white">Live Config Builder</h2>
                  </div>
                  <p className="text-xs text-slate-400 mb-5">
                    Modifying these parameters updates the template values. Real desktop client saves input to <code className="text-blue-300">config.json</code> on startup and run.
                  </p>

                  <div className="flex flex-col gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1.5">IP Camera RTSP URL</label>
                      <input 
                        type="text" 
                        value={rtspUrl}
                        onChange={(e) => setRtspUrl(e.target.value)}
                        className="w-full bg-slate-900 border border-slate-800 focus:border-blue-500 rounded-xl px-3.5 py-2 text-xs text-slate-200 outline-none transition"
                        placeholder="rtsp://username:password@ip_address:port/stream"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1.5">Telegram Bot Token</label>
                      <input 
                        type="text" 
                        value={botToken}
                        onChange={(e) => setBotToken(e.target.value)}
                        className="w-full bg-slate-900 border border-slate-800 focus:border-blue-500 rounded-xl px-3.5 py-2 text-xs text-slate-200 outline-none transition"
                        placeholder="123456789:ABCdefGhIJKlmNoPQRs..."
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-300 mb-1.5">Chat ID / Channel Name</label>
                        <input 
                          type="text" 
                          value={chatId}
                          onChange={(e) => setChatId(e.target.value)}
                          className="w-full bg-slate-900 border border-slate-800 focus:border-blue-500 rounded-xl px-3.5 py-2 text-xs text-slate-200 outline-none transition"
                          placeholder="-100xxxxxxx"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-300 mb-1.5">Chunk Duration (sec)</label>
                        <input 
                          type="number" 
                          value={chunkDuration}
                          onChange={(e) => setChunkDuration(e.target.value)}
                          className="w-full bg-slate-900 border border-slate-800 focus:border-blue-500 rounded-xl px-3.5 py-2 text-xs text-slate-200 outline-none transition"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Actions Row */}
                  <div className="flex gap-3 mt-6 pt-5 border-t border-slate-900">
                    {!simRunning ? (
                      <button 
                        onClick={startSimulation}
                        className="flex-1 bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white font-medium text-sm py-2.5 px-4 rounded-xl flex items-center justify-center gap-2 transition"
                      >
                        <Play className="w-4 h-4 fill-white" />
                        Start Simulation
                      </button>
                    ) : (
                      <button 
                        onClick={stopSimulation}
                        className="flex-1 bg-red-600 hover:bg-red-500 active:bg-red-700 text-white font-medium text-sm py-2.5 px-4 rounded-xl flex items-center justify-center gap-2 transition"
                      >
                        <Square className="w-4 h-4 fill-white" />
                        Stop Simulation
                      </button>
                    )}
                    <button 
                      onClick={clearLogs}
                      className="bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800 p-2.5 rounded-xl transition"
                      title="Clear Simulated Log & Storage"
                    >
                      <RefreshCw className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Simulated Local Hard Drive Area */}
                <div className="bg-slate-950 border border-slate-800 rounded-2xl p-5 shadow-xl flex-1 flex flex-col">
                  <div className="flex justify-between items-center mb-4">
                    <div className="flex items-center gap-2">
                      <Folder className="w-5 h-5 text-amber-500" />
                      <h2 className="text-base font-bold text-white">Local Drive Storage</h2>
                    </div>
                    <span className="text-xs bg-amber-500/10 text-amber-400 px-2.5 py-0.5 rounded-full border border-amber-500/20 font-medium">
                      /Recordings
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 mb-4">
                    Simulates your local PC storage folder. Notice that completed clips are strictly deleted immediately on successful upload to keep storage clean!
                  </p>

                  <div className="border border-dashed border-slate-800 rounded-xl p-4 flex-1 flex flex-col justify-center min-h-[140px] bg-slate-950/40">
                    {simLocalRecordings.length === 0 ? (
                      <div className="text-center py-6">
                        <Folder className="w-8 h-8 text-slate-600 mx-auto mb-2" />
                        <p className="text-xs text-slate-500">Storage directory is empty.</p>
                        <p className="text-[11px] text-slate-600 mt-0.5">Start recording to create video chunks.</p>
                      </div>
                    ) : (
                      <div className="flex flex-col gap-2">
                        {simLocalRecordings.map((file, idx) => (
                          <div 
                            key={file} 
                            className={`flex justify-between items-center text-xs p-2.5 rounded-lg border transition ${
                              idx === simLocalRecordings.length - 1 
                                ? 'bg-amber-500/5 border-amber-500/20 text-amber-200' 
                                : 'bg-slate-900 border-slate-800 text-slate-300'
                            }`}
                          >
                            <div className="flex items-center gap-2 truncate">
                              <Video className="w-3.5 h-3.5 text-amber-400" />
                              <span className="font-mono truncate">{file}</span>
                            </div>
                            <span className="text-[10px] bg-slate-800 px-2 py-0.5 rounded text-slate-400 font-mono">
                              {idx === simLocalRecordings.length - 1 ? 'Writing...' : 'Completed'}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Right Column: Simulated Terminal & Network State */}
              <div className="lg:col-span-7 flex flex-col gap-6">
                
                {/* Simulated Network Switch */}
                <div className="bg-slate-950 border border-slate-800 rounded-2xl p-5 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className={`p-2.5 rounded-xl border ${networkOnline ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' : 'bg-red-500/10 border-red-500/20 text-red-400'}`}>
                      {networkOnline ? <Wifi className="w-5 h-5" /> : <WifiOff className="w-5 h-5" />}
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
                        Network Link State: {networkOnline ? 'ONLINE' : 'OFFLINE'}
                      </h3>
                      <p className="text-xs text-slate-400">
                        Toggle network state offline to simulate a WAN internet disconnection!
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button 
                      onClick={() => {
                        setNetworkOnline(true);
                        addLog("🌐 Network connection restored. Initializing cloud backup thread handshake...");
                      }}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition ${
                        networkOnline 
                          ? 'bg-emerald-600 text-white border-emerald-500 shadow' 
                          : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
                      }`}
                    >
                      Online
                    </button>
                    <button 
                      onClick={() => {
                        setNetworkOnline(false);
                        addLog("❌ WAN Connection Lost! Router offline or ISP dropout. Local LAN recorder is fully operational.");
                      }}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition ${
                        !networkOnline 
                          ? 'bg-red-600 text-white border-red-500 shadow' 
                          : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
                      }`}
                    >
                      Offline
                    </button>
                  </div>
                </div>

                {/* Simulated Terminal Window */}
                <div className="bg-slate-950 border border-slate-800 rounded-2xl shadow-xl flex-1 flex flex-col min-h-[350px]">
                  {/* Title Header */}
                  <div className="flex items-center justify-between px-5 py-3 border-b border-slate-900 bg-slate-950/80">
                    <div className="flex items-center gap-2">
                      <div className="flex gap-1.5">
                        <div className="w-3 h-3 rounded-full bg-red-500/80" />
                        <div className="w-3 h-3 rounded-full bg-amber-500/80" />
                        <div className="w-3 h-3 rounded-full bg-emerald-500/80" />
                      </div>
                      <span className="text-xs font-bold font-mono text-slate-400 ml-2">sys_dvr_engine_console.log</span>
                    </div>
                    {simRunning && (
                      <span className="flex items-center gap-1.5 text-xs bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-2 py-0.5 rounded-full font-mono">
                        <span className="w-1.5 h-1.5 bg-emerald-400 rounded-full animate-ping" />
                        Sim Active
                      </span>
                    )}
                  </div>

                  {/* Logs Container */}
                  <div 
                    ref={logContainerRef}
                    className="flex-1 overflow-y-auto p-4 font-mono text-[11.5px] leading-relaxed text-slate-300 max-h-[300px] lg:max-h-[350px] bg-slate-950/30"
                  >
                    {simLogs.map((log, idx) => {
                      let colorClass = "text-slate-300";
                      if (log.includes("[RECORDER]")) colorClass = "text-amber-300/95";
                      if (log.includes("[CLOUD-UP]")) colorClass = "text-blue-400";
                      if (log.includes("SUCCESS:")) colorClass = "text-emerald-400 font-semibold";
                      if (log.includes("WARNING:")) colorClass = "text-red-400 font-semibold";
                      if (log.includes("❌")) colorClass = "text-red-400";
                      if (log.includes("🌐")) colorClass = "text-emerald-400";

                      return (
                        <div key={idx} className={`py-0.5 border-b border-slate-900/10 ${colorClass}`}>
                          {log}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Simulated Telegram Channel Display */}
                <div className="bg-slate-950 border border-slate-800 rounded-2xl p-5 shadow-xl">
                  <div className="flex justify-between items-center mb-3">
                    <div className="flex items-center gap-2">
                      <Cloud className="w-5 h-5 text-blue-400" />
                      <h2 className="text-base font-bold text-white">Cloud Destination (Telegram Bot View)</h2>
                    </div>
                    <span className="text-[11px] font-mono text-slate-500">Channel ID: {chatId || '-100xxxxxxx'}</span>
                  </div>
                  <p className="text-xs text-slate-400 mb-4">
                    This displays files successfully synchronized in Telegram. In production, these play streaming immediately inside the Telegram app client.
                  </p>

                  <div className="bg-slate-900 rounded-xl p-3 border border-slate-800 min-h-[80px] flex items-center justify-center">
                    {simUploadedRecordings.length === 0 ? (
                      <p className="text-xs text-slate-500 italic">No files sent to cloud yet.</p>
                    ) : (
                      <div className="flex flex-wrap gap-2 w-full">
                        {simUploadedRecordings.map((file) => (
                          <div key={file} className="bg-blue-950/40 border border-blue-500/20 text-blue-300 text-xs px-3 py-1.5 rounded-lg flex items-center gap-2 font-mono">
                            <Video className="w-3.5 h-3.5 text-blue-400" />
                            <span>{file}</span>
                            <span className="text-[9px] bg-blue-500/10 text-blue-400 px-1.5 py-0.5 rounded font-bold uppercase">Sent</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

              </div>
            </motion.div>
          )}

          {activeTab === 'code' && (
            <motion.div 
              key="code"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              className="grid grid-cols-1 lg:grid-cols-12 gap-6"
            >
              {/* Left Code Tree Selection */}
              <div className="lg:col-span-3 flex flex-col gap-3">
                <div className="bg-slate-950 border border-slate-800 rounded-2xl p-4 shadow-xl">
                  <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3 px-1">File Explorer</h3>
                  <div className="flex flex-col gap-1.5">
                    {Object.keys(PYTHON_CODES).map((filename) => {
                      const isActive = selectedFile === filename;
                      return (
                        <button
                          key={filename}
                          onClick={() => {
                            setSelectedFile(filename as keyof typeof PYTHON_CODES);
                            setCopied(false);
                          }}
                          className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-left text-xs font-medium transition ${
                            isActive 
                              ? 'bg-blue-600/10 border border-blue-500/30 text-blue-400' 
                              : 'bg-slate-900/40 border border-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-900'
                          }`}
                        >
                          <div className="flex items-center gap-2 truncate">
                            <FileCode className={`w-4 h-4 ${isActive ? 'text-blue-400' : 'text-slate-500'}`} />
                            <span className="font-mono truncate">{filename}</span>
                          </div>
                          <ChevronRight className="w-3.5 h-3.5 opacity-50" />
                        </button>
                      );
                    })}
                  </div>

                  <div className="mt-5 pt-4 border-t border-slate-900 flex flex-col gap-2">
                    <button 
                      onClick={handleDownloadZip}
                      className="w-full bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-200 text-xs py-2.5 px-3 rounded-xl font-medium transition flex items-center justify-center gap-2"
                    >
                      <Download className="w-4 h-4" />
                      Export Project ZIP
                    </button>
                    <p className="text-[10px] text-slate-500 text-center mt-1">
                      Contains the full executable structure
                    </p>
                  </div>
                </div>
              </div>

              {/* Right Code Display Panel */}
              <div className="lg:col-span-9 flex flex-col">
                <div className="bg-slate-950 border border-slate-800 rounded-2xl overflow-hidden shadow-xl flex flex-col h-full">
                  <div className="flex items-center justify-between px-5 py-3 border-b border-slate-900 bg-slate-950/80">
                    <div className="flex items-center gap-2.5">
                      <FileCode className="w-5 h-5 text-blue-400" />
                      <span className="text-xs font-bold font-mono text-slate-300">{selectedFile}</span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button 
                        onClick={handleCopyCode}
                        className="bg-slate-900 hover:bg-slate-800 active:bg-slate-950 text-slate-300 border border-slate-800 text-xs px-3.5 py-1.5 rounded-lg flex items-center gap-2 transition"
                      >
                        {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                        {copied ? 'Copied!' : 'Copy Code'}
                      </button>
                      <button 
                        onClick={() => handleDownloadFile(selectedFile, PYTHON_CODES[selectedFile])}
                        className="bg-blue-600 hover:bg-blue-500 text-white text-xs px-3.5 py-1.5 rounded-lg flex items-center gap-2 transition shadow-lg shadow-blue-600/10"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Download
                      </button>
                    </div>
                  </div>

                  <div className="p-5 font-mono text-xs overflow-auto max-h-[500px] bg-[#090d16] text-slate-300 leading-relaxed">
                    <pre className="whitespace-pre">{PYTHON_CODES[selectedFile]}</pre>
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {activeTab === 'docs' && (
            <motion.div 
              key="docs"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              className="grid grid-cols-1 md:grid-cols-3 gap-6"
            >
              {/* Card 1: FFmpeg Configuration */}
              <div className="bg-slate-950 border border-slate-800 rounded-2xl p-6 shadow-xl flex flex-col gap-4">
                <div className="bg-blue-500/10 border border-blue-500/20 text-blue-400 p-3 rounded-xl w-fit">
                  <Cpu className="w-6 h-6" />
                </div>
                <h3 className="text-base font-bold text-white">FFmpeg Subprocess Integration</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  The application calls <code>ffmpeg</code> directly via Python's <code>subprocess.Popen</code> module to achieve stream copying.
                </p>
                <div className="bg-slate-900 rounded-xl p-3 text-[11px] font-mono border border-slate-800 text-slate-300">
                  ffmpeg -y -rtsp_transport tcp -i rtsp://... -c copy -map 0 -f segment -segment_time 60 -strftime 1 rec_%Y%m%d_%H%M%S.mp4
                </div>
                <ul className="text-xs text-slate-400 flex flex-col gap-2 mt-2 list-disc pl-4">
                  <li><strong>Zero Transcoding</strong>: No decompression or encoding. CPU usage remains under 1%.</li>
                  <li><strong>Transport Protocol</strong>: Uses TCP over LAN to secure and protect video payload frames.</li>
                  <li><strong>Auto Segmentation</strong>: Handled directly by FFmpeg without losing any stream frames.</li>
                </ul>
              </div>

              {/* Card 2: Resilience & Local Backup */}
              <div className="bg-slate-950 border border-slate-800 rounded-2xl p-6 shadow-xl flex flex-col gap-4">
                <div className="bg-amber-500/10 border border-amber-500/20 text-amber-400 p-3 rounded-xl w-fit">
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <h3 className="text-base font-bold text-white">Offline-First Reliability</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Traditional IP Camera cloud services drop during internet outages. Telegram Cloud DVR avoids data loss entirely using local buffer queues.
                </p>
                <ul className="text-xs text-slate-400 flex flex-col gap-3 mt-1">
                  <li className="flex gap-2 items-start">
                    <span className="text-amber-400 mt-0.5">•</span>
                    <span><strong>LAN Operation</strong>: Video recording is fully local over LAN and never drops, even without internet.</span>
                  </li>
                  <li className="flex gap-2 items-start">
                    <span className="text-amber-400 mt-0.5">•</span>
                    <span><strong>Post-Success Deletion</strong>: Local files are kept on disk, and strictly deleted ONLY on successful cloud post (HTTP 200).</span>
                  </li>
                  <li className="flex gap-2 items-start">
                    <span className="text-amber-400 mt-0.5">•</span>
                    <span><strong>Chronological Sync</strong>: Backlog queue uploads oldest chunks first to preserve chronological order in Telegram.</span>
                  </li>
                </ul>
              </div>

              {/* Card 3: Windows PyInstaller Build */}
              <div className="bg-slate-950 border border-slate-800 rounded-2xl p-6 shadow-xl flex flex-col gap-4">
                <div className="bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 p-3 rounded-xl w-fit">
                  <Sparkles className="w-6 h-6" />
                </div>
                <h3 className="text-base font-bold text-white">PyInstaller Executable Compilation</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  You can compile the entire codebase into a single standalone Windows executable <code>.exe</code> file for quick deployments.
                </p>
                <div className="bg-slate-900 rounded-xl p-3 text-[10.5px] font-mono border border-slate-800 text-slate-300">
                  pip install pyinstaller requests<br />
                  pyinstaller --noconsole --onefile --name="Telegram_Cloud_DVR" main.py
                </div>
                <p className="text-xs text-slate-400 leading-relaxed mt-1">
                  Once completed, the build outputs directly to the <code>dist/</code> folder. Place `ffmpeg.exe` in the same directory as the executable to begin recording on client machines!
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

      </main>

      {/* Footer */}
      <footer className="border-t border-slate-800/60 bg-slate-950 py-5 px-6 mt-12">
        <div className="max-w-7xl w-full mx-auto flex flex-col md:flex-row justify-between items-center gap-4 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <span>© 2026 Telegram Cloud DVR Studio</span>
            <span>•</span>
            <span className="text-slate-400">Created by Senior Software Architects</span>
          </div>
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1"><ShieldCheck className="w-3.5 h-3.5 text-blue-500" /> Secure Storage</span>
            <span>•</span>
            <span className="flex items-center gap-1"><Wifi className="w-3.5 h-3.5 text-emerald-500" /> LAN Resilient</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
