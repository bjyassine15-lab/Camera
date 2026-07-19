import os
import time
import requests
import logging

class TelegramUploader:
    def __init__(self, bot_token, chat_id, chunk_duration, watch_dir="Recordings", log_callback=None):
        """
        Initializes the background Telegram uploader.
        
        :param bot_token: Telegram bot token.
        :param chat_id: Destination Chat ID or Channel ID.
        :param chunk_duration: Duration of recording chunks (used to safe-guard active file).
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
        """Updates configuration dynamically from user input changes."""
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

                # Scan and list all MP4 chunk files
                files = [
                    f for f in os.listdir(self.watch_dir)
                    if f.startswith("rec_") and f.endswith(".mp4")
                ]

                if not files:
                    # No files to upload
                    time.sleep(2)
                    continue

                # Sort chronologically by filename (and creation time since filenames have timestamps)
                files.sort()

                # Determine which files are fully closed/complete
                eligible_files = []
                now = time.time()

                for index, filename in enumerate(files):
                    file_path = os.path.join(self.watch_dir, filename)
                    try:
                        mtime = os.path.getmtime(file_path)
                        # Rule 1: If it's not the newest file in the folder, it is definitely closed and complete
                        if index < len(files) - 1:
                            eligible_files.append((file_path, filename))
                        else:
                            # Rule 2: If it's the only or newest file, check if it hasn't been modified
                            # for at least (chunk_duration + 5) seconds, indicating recording stopped.
                            # Also check if file size is > 0 and stable.
                            size_before = os.path.getsize(file_path)
                            time.sleep(1)
                            size_after = os.path.getsize(file_path)
                            
                            if size_before == size_after and (now - mtime) > 5:
                                # Not changing and modified more than 5s ago - it is safe to upload
                                eligible_files.append((file_path, filename))
                    except OSError:
                        # File might be locked or momentarily deleted, skip
                        continue

                if not eligible_files:
                    # No finished files yet (recording is active on the single file)
                    time.sleep(2)
                    continue

                # Pick the oldest complete file (first in the sorted eligible list)
                target_path, target_name = eligible_files[0]
                self.log_callback(f"Found completed chunk for upload: {target_name}")

                # Attempt upload to Telegram
                success = self._upload_to_telegram(target_path, target_name)

                if success:
                    # On success: STRIKTLY delete the local file immediately to free space
                    try:
                        os.remove(target_path)
                        self.log_callback(f"SUCCESS: Uploaded and deleted {target_name} from local storage.")
                    except Exception as e:
                        self.log_callback(f"WARNING: Upload succeeded but failed to delete {target_name}: {str(e)}")
                else:
                    # On failure: Keep the file and wait. It will retry later.
                    self.log_callback(f"FAILURE: Network issue or invalid bot configuration. Retrying {target_name} in 15 seconds...")
                    time.sleep(15)

            except Exception as e:
                self.log_callback(f"Unexpected error in uploader loop: {str(e)}")
                time.sleep(10)

            time.sleep(1)

        self.log_callback("Uploader thread stopped.")

    def stop(self):
        """Gracefully signals the uploader thread to stop."""
        self.running = False

    def _upload_to_telegram(self, file_path, file_name):
        """
        Uploads a single video chunk to Telegram.
        Returns True on HTTP 200, False otherwise.
        """
        url = f"https://api.telegram.org/bot{self.bot_token}/sendVideo"
        
        # Verify configuration is provided
        if not self.bot_token or self.bot_token == "YOUR_BOT_TOKEN_HERE" or not self.chat_id or self.chat_id == "YOUR_CHAT_ID_HERE":
            self.log_callback("ERROR: Telegram Bot Token or Chat ID is not configured! Please provide real credentials.")
            return False

        caption = f"📹 CCTV Clip: {file_name}\n🕒 Saved: {time.ctime(os.path.getmtime(file_path))}"
        
        try:
            self.log_callback(f"Uploading {file_name} to Telegram Chat {self.chat_id}...")
            
            # Open file in binary read mode
            with open(file_path, 'rb') as video_file:
                payload = {
                    'chat_id': self.chat_id,
                    'caption': caption,
                    'supports_streaming': 'true' # Allows playing the video immediately in Telegram before fully downloaded
                }
                files = {
                    'video': (file_name, video_file, 'video/mp4')
                }
                
                # Use a generous timeout (e.g., 90 seconds for large clips on slower uploads)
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
            return False
