---
title: Noise detector with webcam snapshot
summary: A small desktop app that listens through the microphone, logs loud moments to a CSV file and takes a webcam photo.
disciplines: [computing]
date: 2025-09-19
tags: [audio, gui, opencv]
demo: noise
math: true
role: Personal project
year: 2025
stack: [Python, Tkinter, sounddevice, OpenCV]
---

Listens to the microphone and shows the live volume in a window. When the level goes over a threshold the window turns to a warning, the time and level are added to a CSV log, and the webcam takes a photo.

The demo above measures sound the same way in the browser. It leaves out the webcam photo. The numbers are
the program's own scale, not calibrated decibels.

## The code

```python
import sounddevice as sd
import numpy as np
import tkinter as tk
from tkinter import messagebox
import time
import csv
import threading
import cv2

THRESHOLD=10
DURATION=1
CSV_LOG='noise_log.csv'

with open(CSV_LOG, 'w', newline='') as file:
    writer=csv.writer(file)
    writer.writerow(['time', 'volume in db'])

root=tk.Tk()
root.title('Noise Detector')
root.geometry('400x200')
root.configure(bg='black')
label1=tk.Label(root, text='Status: Monitoring...', font=('arial', 14))
label1.pack(pady=20)
label2=tk.Label(root, text='Volume: 0 dB',font=('arial', 14), bg='white', fg='black')
label2.pack(pady=20)
label3=tk.Label(root, text='', font=('arial', 14),bg='white')
label3.pack(pady=20)

def get_volume(indata):
    volume_norm=np.linalg.norm(indata)*10
    return int(volume_norm)

def log_noise(volume):
    with open(CSV_LOG, 'a', newline='') as file:
        writer=csv.writer(file)
        writer.writerow([time.strftime('%H:%M:%S'), volume])
def capture_face_img():
    cap=cv2.VideoCapture(1)
    ret,frame=cap.read()
    if ret:
        timestamp=time.strftime('%H%M%S')
        filename=f'face_{timestamp}.jpg'
        cv2.imwrite(filename,frame)
    cap.release()
def alert_user(volume):
    label1.config(text='Status: Noise Detected', fg='red')
    label3.config(text=f'Noise Level: {volume} dB')
    root.update()
    capture_face_img()
def reset_GUI():
    label1.config(text='Status: Monitoring...', fg='black')
    label3.config(text='')
    root.update()
def audio_fallback(indata, frames, time_info, status):
    volume=get_volume(indata)
    label2.config(text=f'Volume: {volume} dB')
    if volume>THRESHOLD:
        log_noise(volume)
        alert_user(volume)
        time.sleep(DURATION)
        reset_GUI()
def start_monitoring():
    with sd.InputStream(callback=audio_fallback):
        while True:
            time.sleep(DURATION)
def run_monitoring():
    monitor_thread=threading.Thread(target=start_monitoring)
    monitor_thread.daemon=True
    monitor_thread.start()
run_monitoring()

root.mainloop()
```
