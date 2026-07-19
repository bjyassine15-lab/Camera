import os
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
            # Check if FFmpeg is installed/available
            if not self._is_ffmpeg_available():
                self.log_callback("CRITICAL: 'ffmpeg' not found in system PATH. Please install FFmpeg.")
                self.running = False
                break

            # Naming template using strftime format: rec_YYYYMMDD_HHMMSS.mp4
            # This makes filenames chronological and completely unique.
            output_pattern = os.path.join(self.output_dir, "rec_%Y%m%d_%H%M%S.mp4")

            # Command components:
            # -rtsp_transport tcp: Force TCP to prevent packet corruption/loss over LAN.
            # -i: Input stream URL.
            # -c copy: Zero-transcoding copy (extremely fast, consumes near-zero CPU).
            # -f segment: Output segmenting format.
            # -segment_time: Time duration per file.
            # -reset_timestamps 1: Reset timestamp on each segment for standard media players.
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
                # Run FFmpeg with redirected stdin/stderr to interact and parse output if needed
                self.process = subprocess.Popen(
                    cmd,
                    stdin=subprocess.PIPE,
                    stdout=subprocess.PIPE,
                    stderr=subprocess.PIPE,
                    text=True,
                    bufsize=1
                )

                # Wait and monitor the process while it is running
                while self.running and self.process.poll() is None:
                    # Non-blocking check/sleep to keep loop responsive
                    time.sleep(1)

                # Check why the process exited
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
                # Sending 'q' is the graceful way to terminate FFmpeg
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
        """Checks if ffmpeg is executable in the current path."""
        try:
            subprocess.run(["ffmpeg", "-version"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            return True
        except FileNotFoundError:
            # Check local directory as fallback
            if os.path.exists("ffmpeg.exe") or os.path.exists("./ffmpeg"):
                return True
            return False
