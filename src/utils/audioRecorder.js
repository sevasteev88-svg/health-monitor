export async function startAudioRecording() {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    throw new Error("NO_MEDIA_DEVICES");
  }

  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });

  let mimeType = "";
  if (typeof window !== "undefined" && window.MediaRecorder) {
    if (MediaRecorder.isTypeSupported("audio/mp4")) {
      mimeType = "audio/mp4";
    } else if (MediaRecorder.isTypeSupported("audio/webm;codecs=opus")) {
      mimeType = "audio/webm;codecs=opus";
    } else if (MediaRecorder.isTypeSupported("audio/webm")) {
      mimeType = "audio/webm";
    }
  }

  const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
  const chunks = [];

  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };

  const stopPromise = new Promise((resolve, reject) => {
    recorder.onstop = () => {
      stream.getTracks().forEach((t) => t.stop());
      const recordedMime = recorder.mimeType || mimeType || "audio/mp4";
      const blob = new Blob(chunks, { type: recordedMime });

      if (blob.size < 500) {
        resolve({ base64: null, mimeType: recordedMime, size: blob.size });
        return;
      }

      const reader = new FileReader();
      reader.onloadend = () => {
        const res = String(reader.result || "");
        const base64 = res.includes(",") ? res.split(",")[1] : res;
        resolve({ base64, mimeType: recordedMime, size: blob.size });
      };
      reader.onerror = () => reject(new Error("Failed to read recorded audio"));
      reader.readAsDataURL(blob);
    };

    recorder.onerror = (err) => {
      stream.getTracks().forEach((t) => t.stop());
      reject(err?.error || new Error("MediaRecorder error"));
    };
  });

  recorder.start(250);

  return {
    stop: () => {
      if (recorder.state !== "inactive") {
        recorder.stop();
      } else {
        stream.getTracks().forEach((t) => t.stop());
      }
      return stopPromise;
    },
    cancel: () => {
      stream.getTracks().forEach((t) => t.stop());
      if (recorder.state !== "inactive") {
        try { recorder.stop(); } catch {}
      }
    },
  };
}
