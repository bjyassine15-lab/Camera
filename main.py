import os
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
            insertbackground="#ffffff" # Cursor color
        )
        self.log_text.pack(fill=tk.BOTH, expand=True, padx=8, pady=8)
        self.log_text.config(state=tk.DISABLED)

    # Logging helper that works across threads securely using Queue
    def write_log(self, message):
        timestamp = tk.datetime.datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        formatted_message = f"[{timestamp}] {message}\n"
        self.log_queue.put(formatted_message)

    def _poll_log_queue(self):
        """Processes logs queued by background threads onto the Tkinter UI thread."""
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
        """Loads persistently saved settings from config.json."""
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
        """Saves current settings persistently to config.json."""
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
        # Validate input fields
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

        # Save settings persistently
        self._save_config(rtsp_url, bot_token, chat_id, chunk_duration)

        # UI state transitions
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

        # Instantiate & start Recorder
        self.recorder = RTSPRecorder(
            rtsp_url=rtsp_url,
            chunk_duration=chunk_duration,
            log_callback=lambda msg: self.write_log(f"[RECORDER] {msg}")
        )
        self.recorder_thread = threading.Thread(target=self.recorder.start, daemon=True)
        self.recorder_thread.start()

        # Instantiate & start Telegram Cloud Uploader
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
        
        # Disable stop button to prevent double-click issues during cleanup
        self.stop_btn.config(state=tk.DISABLED)

        # Trigger stops in threads
        if self.recorder:
            self.recorder.stop()
        if self.uploader:
            self.uploader.stop()

        # Update UI statuses immediately to let user know it's stopping
        self.rec_status_label.config(text="● COOLDOWN...", fg="#eab308")
        self.cloud_status_label.config(text="● COOLDOWN...", fg="#eab308")

        # Start a short thread to join background tasks and restore widgets safely
        threading.Thread(target=self._join_threads, daemon=True).start()

    def _join_threads(self):
        if self.recorder_thread:
            self.recorder_thread.join(timeout=5)
        if self.uploader_thread:
            self.uploader_thread.join(timeout=5)

        self.is_running = False
        
        # Restore GUI state on UI thread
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
        """Ensures all child threads and subprocesses are killed on app exit."""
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
    # Workaround for blurry fonts on Windows High-DPI screens
    try:
        from ctypes import windll
        windll.shcore.SetProcessDpiAwareness(1)
    except Exception:
        pass

    root = tk.Tk()
    app = TelegramDVRApp(root)
    root.mainloop()
