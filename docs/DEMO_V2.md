# Cotext V2 demonstration
- Actual screenshot provenance: [GitHub Actions run 52312257729](https://github.com/Ifem1/cotext/actions/runs/52312257729), artifact `cotext-judge-qa-chromium`, source revision `a94b08ba01757a273acf892defb5410e3de9edb2`. The public V2 workspace shown in the video is identical to that verified source. Original application screenshots and actual native Meko records are distinct from the explicitly labeled fictional illustrations.
- Story: three professional-document agents repeat an unsupported factual claim, show actual recorded H01, scoped shared rule and separate native histories; identify 27 affected prior outputs, show real linked R01 under v2 with original H01 intact; explain genuine protected reviewer recovery and fair strong-file benchmark.
- Render: 132.526 seconds, 1920×1080, 30fps, H.264/yuv420p, AAC 48kHz, fast-start MP4. Full decode passed; scene overview/contact sheet inspected; mean audio -20.2 dB, peak -0.9 dB. Original procedural tutorial-style instrumental, local Piper LJSpeech medium voice, Inter SIL Open Font License. No copyrighted source recording or invented customer footage.
- [Script and storyboard](../scripts/demo-v2/story.json), [measured timeline](../scripts/demo-v2/timeline.json), [caption file](../scripts/demo-v2/cotext-demo-v2.srt), [checksum](../scripts/demo-v2/cotext-demo-v2.sha256).
- Public video upload and final submission remain pending owner authorization; do not represent recording as already published.

## Reproduce
Python 3.12, Pillow, NumPy, FFmpeg, FFprobe; download the exact Chromium CI artifact to a local folder and extract it. In a separate free local venv, install `piper-tts` and run `python -m piper.download_voices en_US-ljspeech-medium --data-dir .` (LJ Speech public-domain dataset; check voice card). Run:

```sh
COTEXT_QA_SHOTS=/path/to/qa/screens COTEXT_VOICE_DIR=/path/to/voice-and-venv COTEXT_VIDEO_OUT=/path/to/output python scripts/demo-v2/render-v2.py
ffmpeg -v error -i /path/to/output/cotext-demo-v2.mp4 -f null -
```
Video SHA256: `3b21485bbf4834260dea845eec7790b9f22b3f25682f69f490cac6a3d329185f`.
