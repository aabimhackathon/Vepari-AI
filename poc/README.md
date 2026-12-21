# Separately Gated 2-Week Technical Proofs of Concept

Per V4.2.3 (`D10`), production OCR and Speech model selection is gated on two empirical benchmarks:

1. `poc/speech-200/`: 200 noisy Tamil / Tanglish / en-IN clips (`Silero VAD + faster-whisper` vs `IndicConformer` vs Gemini Audio). Acceptance targets: `<= 15%` clean WER, `<= 22%` Tanglish WER, calibrated `ECE <= 0.08`, 100% Confirmation Card below `0.88`.
2. `poc/ocr-200/`: 200 Indian SME printed/thermal/scanned bills (`Docling + RapidOCR` vs `PaddleOCR`). Acceptance targets: `>= 0.90` printed line-item F1, 100% arithmetic/GSTIN mismatch routing to Draft.
