import { useCallback, useEffect, useRef, useState } from 'react';
import { AyahData, WordToken } from '../types/quran';
import {
  alignSpokenWords,
  arabicWordSimilarity,
  normalizeArabic,
} from '../utils/arabicMatching';
import { useQuranStore } from '../store/useQuranStore';

interface SpeechRecognitionAlternative {
  transcript: string;
  confidence: number;
}
interface SpeechRecognitionResult {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternative;
}
interface SpeechRecognitionEvent extends Event {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResult;
  };
}
interface SpeechRecognitionInstance extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((ev: SpeechRecognitionEvent) => void) | null;
  onerror: ((ev: Event & { error?: string }) => void) | null;
  onend: (() => void) | null;
}

export type RecitationMode = 'follow' | 'hifz' | 'voice-search';

export interface VoiceSearchMatch {
  surahNumber: number;
  ayahNumber: number;
  surahName: string;
  arabicSnippet: string;
  confidence: number;
}

export interface HesitationHint {
  wordIndex: number;
  wordText: string;
  reason: 'hesitation' | 'skipped';
}

function playSoftChime(): void {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(523.25, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(392.0, ctx.currentTime + 0.24);
    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.08, ctx.currentTime + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.32);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.34);
    setTimeout(() => void ctx.close(), 450);
  } catch {
    // ignore audio context blocks
  }
}

async function speakWordHint(arabicWord: string): Promise<void> {
  // Prefer lightweight browser Arabic TTS first; fallback to Gemini TTS endpoint
  try {
    if ('speechSynthesis' in window) {
      const voices = window.speechSynthesis.getVoices();
      const arVoice = voices.find((v) => v.lang.toLowerCase().startsWith('ar'));
      if (arVoice) {
        const utter = new SpeechSynthesisUtterance(arabicWord);
        utter.voice = arVoice;
        utter.lang = 'ar-SA';
        utter.rate = 0.85;
        utter.volume = 0.75;
        window.speechSynthesis.speak(utter);
        return;
      }
    }
  } catch {
    // fallback to server TTS
  }

  try {
    const res = await fetch('/api/ai/hint-tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ arabicWord }),
    });
    if (res.ok) {
      const data = (await res.json()) as { audioBase64?: string; mimeType?: string };
      if (data.audioBase64) {
        const audio = new Audio(`data:${data.mimeType ?? 'audio/wav'};base64,${data.audioBase64}`);
        audio.volume = 0.7;
        void audio.play();
      }
    }
  } catch {
    // ignore hint failure silently
  }
}

export function useRecitationAI(ayahs: AyahData[], onPageComplete?: () => void) {
  const hifzMode = useQuranStore((s) => s.hifzMode);
  const hesitationTimeoutMs = useQuranStore((s) => s.hesitationTimeoutMs);
  const audioHintOnMistake = useQuranStore((s) => s.audioHintOnMistake);
  const currentPage = useQuranStore((s) => s.currentPage);
  const recordRecitationProgress = useQuranStore((s) => s.recordRecitationProgress);
  const markPageCompleted = useQuranStore((s) => s.markPageCompleted);
  const setChromeVisible = useQuranStore((s) => s.setChromeVisible);

  const playableWords: WordToken[] = [];
  for (const ayah of ayahs) {
    for (const w of ayah.words) {
      if (!w.isWaqfSign && w.globalIndex >= 0) {
        playableWords.push(w);
      }
    }
  }

  const [isListening, setIsListening] = useState(false);
  const [mode, setMode] = useState<RecitationMode>(hifzMode ? 'hifz' : 'follow');
  const [cursorIndex, setCursorIndex] = useState(0);
  const [matchedIndices, setMatchedIndices] = useState<Set<number>>(new Set());
  const [mistakeIndices, setMistakeIndices] = useState<Set<number>>(new Set());
  const [revealedIndices, setRevealedIndices] = useState<Set<number>>(new Set());
  const [liveTranscript, setLiveTranscript] = useState('');
  const [hesitationHint, setHesitationHint] = useState<HesitationHint | null>(null);
  const [micError, setMicError] = useState<string | null>(null);
  const [isAnalyzingVoiceSearch, setIsAnalyzingVoiceSearch] = useState(false);
  const [voiceSearchMatches, setVoiceSearchMatches] = useState<VoiceSearchMatch[] | null>(null);
  const [usingCloudFallback, setUsingCloudFallback] = useState(false);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const hesitationTimerRef = useRef<number | null>(null);
  const cursorRef = useRef(0);
  const processedTokenCountRef = useRef(0);
  const isListeningRef = useRef(false);
  const sessionStartRef = useRef<number>(0);
  const recitedAyahsSetRef = useRef<Set<number>>(new Set());
  const lastHintedCursorRef = useRef<number>(-1);
  const hasSessionMatchRef = useRef(false);

  useEffect(() => {
    setMode(hifzMode ? 'hifz' : 'follow');
  }, [hifzMode]);

  // Reset recitation tracking when page changes
  useEffect(() => {
    cursorRef.current = 0;
    processedTokenCountRef.current = 0;
    lastHintedCursorRef.current = -1;
    hasSessionMatchRef.current = false;
    recitedAyahsSetRef.current = new Set();
    setCursorIndex(0);
    setMatchedIndices(new Set());
    setMistakeIndices(new Set());
    setRevealedIndices(new Set());
    setHesitationHint(null);
    setLiveTranscript('');
  }, [currentPage]);

  const clearHesitationTimer = useCallback(() => {
    if (hesitationTimerRef.current !== null) {
      window.clearTimeout(hesitationTimerRef.current);
      hesitationTimerRef.current = null;
    }
  }, []);

  const triggerMistakeAlert = useCallback(
    (wordIndex: number, reason: 'hesitation' | 'skipped') => {
      const targetWord = playableWords[wordIndex];
      if (!targetWord) return;

      if (navigator.vibrate) {
        navigator.vibrate([55, 40, 55]);
      }
      playSoftChime();
      setMistakeIndices((prev) => {
        const next = new Set(prev);
        next.add(wordIndex);
        return next;
      });
      setRevealedIndices((prev) => {
        const next = new Set(prev);
        next.add(wordIndex);
        return next;
      });
      setHesitationHint({
        wordIndex,
        wordText: targetWord.text,
        reason,
      });

      if (audioHintOnMistake && lastHintedCursorRef.current !== wordIndex) {
        lastHintedCursorRef.current = wordIndex;
        void speakWordHint(targetWord.text);
      }
    },
    [playableWords, audioHintOnMistake]
  );

  const armHesitationTimer = useCallback(() => {
    clearHesitationTimer();
    if (!isListeningRef.current || mode === 'voice-search') return;
    hesitationTimerRef.current = window.setTimeout(() => {
      if (!isListeningRef.current) return;
      const cur = cursorRef.current;
      if (cur < playableWords.length) {
        triggerMistakeAlert(cur, 'hesitation');
      }
    }, hesitationTimeoutMs);
  }, [clearHesitationTimer, hesitationTimeoutMs, mode, playableWords.length, triggerMistakeAlert]);

  const findPageAnchorIndex = useCallback(
    (spokenRawTokens: string[], hasPriorMatches: boolean): number => {
      const norms = spokenRawTokens.map(normalizeArabic).filter((t) => t.length >= 2);
      if (norms.length < 2 || playableWords.length < 2) return -1;

      // Use up to last 4 spoken tokens to anchor reliably
      const probeTokens = norms.slice(-Math.min(4, norms.length));
      const minAvgScore = hasPriorMatches ? 0.85 : 0.74;
      let bestStart = -1;
      let bestScore = 0;

      for (let i = 0; i <= playableWords.length - 2; i++) {
        // When mid-session, require jumping to a genuinely different location
        if (hasPriorMatches && Math.abs(i - cursorRef.current) <= 4) continue;

        let total = 0;
        let strongCount = 0;
        const span = Math.min(probeTokens.length, playableWords.length - i);
        if (span < 2) continue;

        for (let k = 0; k < span; k++) {
          const sim = arabicWordSimilarity(probeTokens[k], playableWords[i + k].normalized);
          total += sim;
          if (sim >= 0.72) strongCount += 1;
        }

        if (strongCount < 2) continue;
        let avg = total / span;
        // Slight preference for anchoring at the first word of an Ayah
        if (playableWords[i].wordIndexInAyah === 0) {
          avg += 0.03;
        }
        if (avg >= minAvgScore && avg > bestScore) {
          bestScore = avg;
          bestStart = i;
        }
      }

      return bestStart;
    },
    [playableWords]
  );

  const applySpokenText = useCallback(
    (transcriptText: string) => {
      const cleaned = transcriptText.trim();
      if (!cleaned) return;
      setLiveTranscript(cleaned);

      const allTokens = cleaned.split(/\s+/).filter(Boolean);
      const newTokens = allTokens.slice(processedTokenCountRef.current);
      if (newTokens.length === 0) return;

      let result = alignSpokenWords(newTokens, playableWords, cursorRef.current);

      // If cursor didn't advance (e.g., user started reciting from a different Ayah on the page),
      // auto-detect the exact Ayah on the page and lock onto it seamlessly.
      if (!result.didAdvance && newTokens.length >= 2) {
        const anchorIdx = findPageAnchorIndex(newTokens, hasSessionMatchRef.current);
        if (anchorIdx >= 0) {
          cursorRef.current = anchorIdx;
          result = alignSpokenWords(newTokens, playableWords, anchorIdx);
        }
      }

      if (result.didAdvance) {
        hasSessionMatchRef.current = true;
        processedTokenCountRef.current = allTokens.length;
        cursorRef.current = result.newCursorIndex;
        setCursorIndex(result.newCursorIndex);
        setHesitationHint(null);
        armHesitationTimer();

        setMatchedIndices((prev) => {
          const next = new Set(prev);
          result.matchedIndices.forEach((idx) => next.add(idx));
          return next;
        });
        setRevealedIndices((prev) => {
          const next = new Set(prev);
          result.matchedIndices.forEach((idx) => next.add(idx));
          return next;
        });

        // Track newly completed Ayahs for habit analytics
        let newlyCompletedAyahs = 0;
        for (const idx of result.matchedIndices) {
          const w = playableWords[idx];
          if (w && !recitedAyahsSetRef.current.has(w.ayahNumber)) {
            recitedAyahsSetRef.current.add(w.ayahNumber);
            newlyCompletedAyahs += 1;
          }
        }
        if (newlyCompletedAyahs > 0) {
          recordRecitationProgress(newlyCompletedAyahs, currentPage, 0.15);
        }

        if (result.mistakeIndices.length > 0) {
          result.mistakeIndices.forEach((mIdx) => triggerMistakeAlert(mIdx, 'skipped'));
        }

        // Check if entire page completed
        if (result.newCursorIndex >= playableWords.length && playableWords.length > 0) {
          markPageCompleted(currentPage);
          if (onPageComplete) {
            onPageComplete();
          }
        }
      } else if (result.detectedMismatch && newTokens.length >= 2) {
        // User spoke multiple words without advancing cursor
        processedTokenCountRef.current = allTokens.length;
        triggerMistakeAlert(cursorRef.current, 'skipped');
      }
    },
    [
      armHesitationTimer,
      currentPage,
      findPageAnchorIndex,
      markPageCompleted,
      onPageComplete,
      playableWords,
      recordRecitationProgress,
      triggerMistakeAlert,
    ]
  );

  const stopListening = useCallback(async () => {
    isListeningRef.current = false;
    setIsListening(false);
    clearHesitationTimer();

    if (sessionStartRef.current > 0) {
      const elapsedMinutes = Math.max(0.1, (Date.now() - sessionStartRef.current) / 60000);
      recordRecitationProgress(0, currentPage, elapsedMinutes);
      sessionStartRef.current = 0;
    }

    if (recognitionRef.current) {
      try {
        recognitionRef.current.onend = null;
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }

    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    mediaRecorderRef.current = null;

    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
  }, [clearHesitationTimer, currentPage, recordRecitationProgress]);

  const runVoiceSearchWithTranscript = useCallback(async (transcript: string) => {
    setIsAnalyzingVoiceSearch(true);
    setMicError(null);
    try {
      const res = await fetch('/api/ai/voice-search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ transcriptText: transcript }),
      });
      const data = (await res.json()) as {
        transcript?: string;
        matches?: VoiceSearchMatch[];
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || 'Voice search failed');
      setLiveTranscript(data.transcript ?? transcript);
      setVoiceSearchMatches(data.matches ?? []);
    } catch (err) {
      setMicError(err instanceof Error ? err.message : 'Unable to identify recited verse.');
    } finally {
      setIsAnalyzingVoiceSearch(false);
    }
  }, []);

  const startCloudAudioFallback = useCallback(
    async (targetMode: RecitationMode) => {
      setUsingCloudFallback(true);
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        mediaStreamRef.current = stream;

        const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
          ? 'audio/webm;codecs=opus'
          : 'audio/webm';
        const recorder = new MediaRecorder(stream, { mimeType });
        mediaRecorderRef.current = recorder;

        const chunks: BlobPart[] = [];
        recorder.ondataavailable = (ev) => {
          if (ev.data.size > 0) chunks.push(ev.data);
        };

        recorder.onstop = async () => {
          if (chunks.length === 0) return;
          const blob = new Blob(chunks, { type: mimeType });
          const reader = new FileReader();
          reader.onloadend = async () => {
            const base64 = String(reader.result ?? '').split(',')[1];
            if (!base64) return;
            if (targetMode === 'voice-search') {
              setIsAnalyzingVoiceSearch(true);
              try {
                const res = await fetch('/api/ai/voice-search', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ audioBase64: base64, mimeType }),
                });
                const data = (await res.json()) as {
                  transcript?: string;
                  matches?: VoiceSearchMatch[];
                  error?: string;
                };
                if (!res.ok) throw new Error(data.error || 'Voice search failed');
                setLiveTranscript(data.transcript ?? '');
                setVoiceSearchMatches(data.matches ?? []);
              } catch (err) {
                setMicError(err instanceof Error ? err.message : 'Voice search failed.');
              } finally {
                setIsAnalyzingVoiceSearch(false);
              }
            } else {
              try {
                const contextWords = playableWords
                  .slice(cursorRef.current, cursorRef.current + 12)
                  .map((w) => w.text)
                  .join(' ');
                const res = await fetch('/api/ai/transcribe-recitation', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    audioBase64: base64,
                    mimeType,
                    expectedContext: contextWords,
                  }),
                });
                const data = (await res.json()) as { transcript?: string; error?: string };
                if (res.ok && data.transcript) {
                  processedTokenCountRef.current = 0;
                  applySpokenText(data.transcript);
                }
              } catch {
                // ignore transient chunk error
              }
            }
          };
          reader.readAsDataURL(blob);
        };

        if (targetMode === 'voice-search') {
          recorder.start();
          // Automatically capture a 5.5s snippet for voice search if user doesn't stop manually
          window.setTimeout(() => {
            if (recorder.state === 'recording') {
              void stopListening();
            }
          }, 5500);
        } else {
          recorder.start();
        }
      } catch (err) {
        setMicError(
          err instanceof Error
            ? err.message
            : 'Microphone permission was denied. Allow mic access to recite.'
        );
        isListeningRef.current = false;
        setIsListening(false);
      }
    },
    [applySpokenText, playableWords, stopListening]
  );

  const startListening = useCallback(
    async (requestedMode?: RecitationMode) => {
      const targetMode = requestedMode ?? (hifzMode ? 'hifz' : 'follow');
      setMode(targetMode);
      setMicError(null);
      setVoiceSearchMatches(null);
      setHesitationHint(null);
      processedTokenCountRef.current = 0;

      if (targetMode !== 'voice-search') {
        setChromeVisible(false);
      }

      isListeningRef.current = true;
      setIsListening(true);
      sessionStartRef.current = Date.now();

      const SpeechRecognitionCtor =
        (window as unknown as { SpeechRecognition?: new () => SpeechRecognitionInstance }).SpeechRecognition ||
        (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecognitionInstance })
          .webkitSpeechRecognition;

      if (!SpeechRecognitionCtor) {
        await startCloudAudioFallback(targetMode);
        return;
      }

      setUsingCloudFallback(false);
      try {
        const recognition = new SpeechRecognitionCtor();
        recognition.lang = 'ar-SA';
        recognition.continuous = targetMode !== 'voice-search';
        recognition.interimResults = true;
        recognition.maxAlternatives = 1;

        recognition.onresult = (event) => {
          let fullTranscript = '';
          for (let i = 0; i < event.results.length; i++) {
            fullTranscript += ' ' + event.results[i][0].transcript;
          }
          fullTranscript = fullTranscript.trim();
          setLiveTranscript(fullTranscript);

          if (targetMode === 'voice-search') {
            const lastRes = event.results[event.results.length - 1];
            if (lastRes?.isFinal && normalizeArabic(fullTranscript).length >= 4) {
              void stopListening();
              void runVoiceSearchWithTranscript(fullTranscript);
            }
          } else {
            applySpokenText(fullTranscript);
          }
        };

        recognition.onerror = (ev) => {
          if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
            setMicError('Microphone access is blocked. Please allow microphone permissions.');
            void stopListening();
          } else if (ev.error === 'no-speech' && isListeningRef.current && targetMode !== 'voice-search') {
            // Keep listening softly
          } else if (ev.error === 'network' || ev.error === 'audio-capture') {
            void stopListening();
            void startCloudAudioFallback(targetMode);
          }
        };

        recognition.onend = () => {
          if (isListeningRef.current && targetMode !== 'voice-search') {
            try {
              processedTokenCountRef.current = 0;
              recognition.start();
            } catch {
              isListeningRef.current = false;
              setIsListening(false);
            }
          } else if (targetMode === 'voice-search' && isListeningRef.current) {
            isListeningRef.current = false;
            setIsListening(false);
          }
        };

        recognitionRef.current = recognition;
        recognition.start();
        if (targetMode !== 'voice-search') {
          armHesitationTimer();
        }
      } catch {
        await startCloudAudioFallback(targetMode);
      }
    },
    [
      applySpokenText,
      armHesitationTimer,
      hifzMode,
      runVoiceSearchWithTranscript,
      setChromeVisible,
      startCloudAudioFallback,
      stopListening,
    ]
  );

  const jumpCursorToAyah = useCallback(
    (surahNumber: number, ayahNumber: number) => {
      const idx = playableWords.findIndex(
        (w) => w.surahNumber === surahNumber && w.ayahNumber === ayahNumber
      );
      if (idx >= 0) {
        cursorRef.current = idx;
        setCursorIndex(idx);
        setHesitationHint(null);
        if (isListeningRef.current) {
          armHesitationTimer();
        }
      }
    },
    [armHesitationTimer, playableWords]
  );

  const resetProgress = useCallback(() => {
    cursorRef.current = 0;
    processedTokenCountRef.current = 0;
    lastHintedCursorRef.current = -1;
    hasSessionMatchRef.current = false;
    setCursorIndex(0);
    setMatchedIndices(new Set());
    setMistakeIndices(new Set());
    setRevealedIndices(new Set());
    setHesitationHint(null);
    setLiveTranscript('');
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      clearHesitationTimer();
      if (recognitionRef.current) {
        try {
          recognitionRef.current.onend = null;
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
      }
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, [clearHesitationTimer]);

  const activeWordForKey =
    isListening && mode !== 'voice-search' && playableWords.length > 0
      ? playableWords[Math.min(cursorIndex, playableWords.length - 1)]
      : null;
  const activeRecitingAyahKey = activeWordForKey
    ? `${activeWordForKey.surahNumber}:${activeWordForKey.ayahNumber}`
    : null;

  return {
    isListening,
    mode,
    cursorIndex,
    activeRecitingAyahKey,
    matchedIndices,
    mistakeIndices,
    revealedIndices,
    liveTranscript,
    hesitationHint,
    micError,
    isAnalyzingVoiceSearch,
    voiceSearchMatches,
    usingCloudFallback,
    playableWordsCount: playableWords.length,
    startListening,
    stopListening,
    jumpCursorToAyah,
    resetProgress,
    clearVoiceSearchResults: () => setVoiceSearchMatches(null),
    runVoiceSearchWithTranscript,
  };
}
