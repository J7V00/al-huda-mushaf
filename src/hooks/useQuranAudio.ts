import { useCallback, useEffect, useRef, useState } from 'react';
import { getReciterAudioUrl, RECITERS } from '../data/quranMetadata';
import { fetchSurahAyahTimings, SurahAyahTiming } from '../services/quranApi';
import { useQuranStore } from '../store/useQuranStore';
import { AyahData } from '../types/quran';

function waitForAudioSeekable(audio: HTMLAudioElement, isStale: () => boolean): Promise<void> {
  if (
    audio.readyState >= 3 &&
    Number.isFinite(audio.duration) &&
    audio.duration > 0
  ) {
    return Promise.resolve();
  }
  return new Promise((resolve, reject) => {
    let settled = false;
    const cleanup = () => {
      audio.removeEventListener('canplay', onReady);
      audio.removeEventListener('canplaythrough', onReady);
      audio.removeEventListener('loadeddata', onLoadedData);
      audio.removeEventListener('error', onErr);
      clearTimeout(timer);
    };
    const onReady = () => {
      if (settled) return;
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        settled = true;
        cleanup();
        resolve();
      }
    };
    const onLoadedData = () => {
      if (settled) return;
      if (
        audio.seekable.length > 0 &&
        Number.isFinite(audio.duration) &&
        audio.duration > 0
      ) {
        settled = true;
        cleanup();
        resolve();
      }
    };
    const onErr = () => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error('Audio failed to load.'));
    };
    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
      if (isStale()) {
        reject(new Error('Stale audio request.'));
      } else {
        resolve();
      }
    }, 15000);

    audio.addEventListener('canplay', onReady);
    audio.addEventListener('canplaythrough', onReady);
    audio.addEventListener('loadeddata', onLoadedData);
    audio.addEventListener('error', onErr);
  });
}

function waitForSingleSeek(
  audio: HTMLAudioElement,
  targetSec: number,
  isStale: () => boolean
): Promise<void> {
  if (!Number.isFinite(targetSec) || targetSec < 0) return Promise.resolve();
  if (Math.abs(audio.currentTime - targetSec) < 0.08 && !audio.seeking) {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    let settled = false;
    const cleanup = () => {
      audio.removeEventListener('seeked', onSeeked);
      clearTimeout(timer);
    };
    const onSeeked = () => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve();
    };
    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve();
    }, 10000);

    audio.addEventListener('seeked', onSeeked);
    try {
      audio.currentTime = targetSec;
    } catch {
      onSeeked();
    }
    if (isStale()) {
      onSeeked();
    }
  });
}

async function seekAudioExact(
  audio: HTMLAudioElement,
  targetSec: number,
  isStale: () => boolean
): Promise<void> {
  await waitForSingleSeek(audio, targetSec, isStale);
  if (isStale()) return;

  if (Math.abs(audio.currentTime - targetSec) > 2.0) {
    await waitForAudioSeekable(audio, isStale);
    if (isStale()) return;
    await waitForSingleSeek(audio, targetSec, isStale);
  }
}

// Single Audio Instance across the entire application
let sharedAudioElement: HTMLAudioElement | null = null;

function getSingleAudioController(): HTMLAudioElement {
  if (!sharedAudioElement) {
    sharedAudioElement = new Audio();
  }
  return sharedAudioElement;
}

export function useQuranAudio(ayahs: AyahData[], onRequestNextPage?: () => void) {
  const reciterId = useQuranStore((s) => s.reciterId);
  const audioLoop = useQuranStore((s) => s.audioLoop);
  const updateAudioLoop = useQuranStore((s) => s.updateAudioLoop);

  const reciter = RECITERS.find((r) => r.id === reciterId) ?? RECITERS[0];

  const audioRef = useRef<HTMLAudioElement>(getSingleAudioController());
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [activeAyahIndex, setActiveAyahIndex] = useState<number | null>(null);
  const [activeWordGlobalIndex, setActiveWordGlobalIndex] = useState<number | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [audioError, setAudioError] = useState<string | null>(null);

  const playbackTokenRef = useRef(0);
  const ayahRepeatDoneRef = useRef(0);
  const rangeRepeatDoneRef = useRef(0);
  const ayahsRef = useRef(ayahs);
  const activeIdxRef = useRef<number | null>(null);
  const loopRef = useRef(audioLoop);
  const reciterRef = useRef(reciter);
  const surahWeightsRef = useRef<SurahAyahTiming[]>([]);
  const loadedSurahUrlRef = useRef<string>('');
  const isSeekingToTargetRef = useRef<boolean>(false);
  const seekGraceUntilRef = useRef<number>(0);
  const expectedStartAyahRef = useRef<number | null>(null);
  const shouldContinueOnNextPageRef = useRef<boolean>(false);
  const pendingSeekWithinAyahRef = useRef<number | null>(null);
  const prevPageKeyRef = useRef<string>('');
  const userStoppedRef = useRef<boolean>(false);
  const [pageProgress, setPageProgress] = useState(0);

  const pageKey = ayahs.length > 0 ? `${ayahs[0].number}-${ayahs[ayahs.length - 1].number}` : '';

  useEffect(() => {
    ayahsRef.current = ayahs;
  }, [ayahs]);

  useEffect(() => {
    loopRef.current = audioLoop;
    if (audioRef.current) {
      audioRef.current.playbackRate = audioLoop.playbackRate;
    }
  }, [audioLoop]);

  const computePageWeights = useCallback((list: AyahData[]) => {
    const weights = list.map((a) => Math.max(12, a.textUthmani.length));
    const total = weights.reduce((acc, v) => acc + v, 0);
    return { weights, total };
  }, []);

  const updateWordHighlightInAyah = useCallback((ayah: AyahData, progressInAyah: number) => {
    const playable = ayah.words.filter((wk) => !wk.isWaqfSign && wk.globalIndex >= 0);
    if (playable.length === 0) return;
    const wordWeights = playable.map((wk) => Math.max(2, wk.normalized.length + 1));
    const totalW = wordWeights.reduce((acc, v) => acc + v, 0);
    let cum = 0;
    for (let i = 0; i < playable.length; i++) {
      cum += wordWeights[i] / totalW;
      if (progressInAyah <= cum) {
        setActiveWordGlobalIndex(playable[i].globalIndex);
        break;
      }
    }
  }, []);

  const updatePageProgressForAyah = useCallback(
    (idx: number, withinAyahFrac: number) => {
      const list = ayahsRef.current;
      if (list.length === 0 || idx < 0 || idx >= list.length) {
        setPageProgress(0);
        return;
      }
      const { weights, total } = computePageWeights(list);
      if (total <= 0) return;
      let before = 0;
      for (let i = 0; i < idx; i++) before += weights[i];
      const clampedWithin = Math.max(0, Math.min(1, withinAyahFrac));
      setPageProgress(Math.min(1, (before + weights[idx] * clampedWithin) / total));
    },
    [computePageWeights]
  );

  // Stop playback completely and clear all highlights immediately
  const stopAudio = useCallback(() => {
    userStoppedRef.current = true;
    playbackTokenRef.current += 1;
    shouldContinueOnNextPageRef.current = false;
    isSeekingToTargetRef.current = false;
    seekGraceUntilRef.current = 0;
    expectedStartAyahRef.current = null;
    pendingSeekWithinAyahRef.current = null;

    const audio = getSingleAudioController();
    audio.pause();
    try {
      audio.removeAttribute('src');
      audio.load();
    } catch {
      // ignore
    }

    setIsPlaying(false);
    setIsBuffering(false);
    setActiveAyahIndex(null);
    activeIdxRef.current = null;
    setActiveWordGlobalIndex(null);
    setPageProgress(0);
    setCurrentTime(0);
    ayahRepeatDoneRef.current = 0;
    rangeRepeatDoneRef.current = 0;
    loadedSurahUrlRef.current = '';
  }, []);

  const playAyahAtIndex = useCallback(
    async (index: number, overrideReciterId?: string, withinAyahFraction?: number) => {
      const list = ayahsRef.current;
      const ayah = list[index];
      if (!ayah) return;

      userStoppedRef.current = false;
      const token = ++playbackTokenRef.current;
      const isStale = () => token !== playbackTokenRef.current || userStoppedRef.current;

      const targetReciter = overrideReciterId
        ? RECITERS.find((r) => r.id === overrideReciterId) ?? reciterRef.current
        : reciterRef.current;
      reciterRef.current = targetReciter;

      const audio = getSingleAudioController();
      audioRef.current = audio;

      // 1. Stop any currently playing audio immediately
      audio.pause();

      // 2. Clear previous highlight and immediately highlight ONLY the exact clicked Ayah
      setAudioError(null);
      setIsPlaying(false);
      setIsBuffering(true);
      setActiveWordGlobalIndex(null);
      shouldContinueOnNextPageRef.current = false;

      activeIdxRef.current = index;
      setActiveAyahIndex(index);
      updatePageProgressForAyah(index, withinAyahFraction ?? 0);

      const url = getReciterAudioUrl(targetReciter, ayah.surahNumber, ayah.numberInSurah);

      if (targetReciter.audioGranularity === 'surah') {
        isSeekingToTargetRef.current = true;
        try {
          const weights = await fetchSurahAyahTimings(
            ayah.surahNumber,
            targetReciter.mp3quranServer,
            targetReciter.mp3quranReadId
          );
          if (isStale()) return;

          surahWeightsRef.current = weights;

          if (loadedSurahUrlRef.current !== url || audio.readyState < 3) {
            if (loadedSurahUrlRef.current !== url) {
              loadedSurahUrlRef.current = url;
              audio.preload = 'auto';
              audio.src = url;
              audio.load();
            }
            await waitForAudioSeekable(audio, isStale);
            if (isStale()) return;
          }

          const dur = audio.duration;
          setDuration(Number.isFinite(dur) ? dur : 0);

          const w = weights[ayah.numberInSurah - 1];
          let targetSec = 0;
          if (w && Number.isFinite(dur) && dur > 0) {
            const sSec = w.startSec ?? w.startFrac * dur;
            const eSec = w.endSec ?? w.endFrac * dur;
            const within = withinAyahFraction ?? 0;
            targetSec = Math.max(
              0,
              Math.min(
                dur - 0.15,
                sSec + (within === 0 ? 0.03 : within * Math.max(0.2, eSec - sSec))
              )
            );
          }

          await seekAudioExact(audio, targetSec, isStale);
          if (isStale()) return;

          setCurrentTime(audio.currentTime);
          audio.playbackRate = loopRef.current.playbackRate;
          expectedStartAyahRef.current = ayah.numberInSurah;
          seekGraceUntilRef.current = Date.now() + 1800;
          isSeekingToTargetRef.current = false;

          await audio.play();
          if (isStale()) {
            audio.pause();
            return;
          }
          setIsPlaying(true);
          setIsBuffering(false);
        } catch {
          if (isStale()) return;
          isSeekingToTargetRef.current = false;
          setIsPlaying(false);
          setIsBuffering(false);
          setAudioError('تعذر تشغيل التلاوة لهذا القارئ.');
        }
      } else {
        // Exact per-Ayah audio: reset source cleanly so old audio never leaks
        isSeekingToTargetRef.current = false;
        seekGraceUntilRef.current = 0;
        expectedStartAyahRef.current = ayah.numberInSurah;
        loadedSurahUrlRef.current = '';
        surahWeightsRef.current = [];
        pendingSeekWithinAyahRef.current =
          withinAyahFraction && withinAyahFraction > 0 ? withinAyahFraction : null;

        try {
          audio.removeAttribute('src');
          audio.preload = 'auto';
          audio.src = url;
          audio.load();
          audio.playbackRate = loopRef.current.playbackRate;
          await audio.play();
          if (isStale()) {
            audio.pause();
            return;
          }
          setIsPlaying(true);
          setIsBuffering(false);
        } catch {
          if (isStale()) return;
          setIsPlaying(false);
          setIsBuffering(false);
          setAudioError('تعذر تشغيل التلاوة أو أن الجهاز غير متصل بالإنترنت.');
        }
      }

      if (!isStale() && 'mediaSession' in navigator) {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: `${ayah.surahName} · آية ${ayah.numberInSurah}`,
          artist: targetReciter.arabicName,
          album: 'بيان للقرآن الكريم',
        });
      }
    },
    [updatePageProgressForAyah]
  );

  // Switch voice immediately on active Ayah if reciter changes while playing
  useEffect(() => {
    const prevReciterId = reciterRef.current.id;
    reciterRef.current = reciter;
    if (prevReciterId !== reciter.id && isPlaying && activeIdxRef.current !== null) {
      loadedSurahUrlRef.current = '';
      void playAyahAtIndex(activeIdxRef.current, reciter.id);
    }
  }, [reciter, isPlaying, playAyahAtIndex]);

  const togglePlayPause = useCallback(() => {
    const audio = getSingleAudioController();
    if (activeIdxRef.current === null || !audio.src) {
      if (ayahsRef.current.length > 0) {
        ayahRepeatDoneRef.current = 0;
        rangeRepeatDoneRef.current = 0;
        void playAyahAtIndex(activeIdxRef.current ?? 0);
      }
      return;
    }
    if (isPlaying) {
      userStoppedRef.current = true;
      playbackTokenRef.current += 1;
      shouldContinueOnNextPageRef.current = false;
      audio.pause();
      setIsPlaying(false);
      setIsBuffering(false);
    } else {
      userStoppedRef.current = false;
      void audio
        .play()
        .then(() => {
          setIsPlaying(true);
        })
        .catch(() => {
          setAudioError('تعذر استئناف التلاوة.');
        });
    }
  }, [isPlaying, playAyahAtIndex]);

  // 100% exact match by both surahNumber and ayahNumber even when multiple Surahs share a page
  const playSpecificAyah = useCallback(
    (surahNumber: number, ayahNumber: number, overrideReciterId?: string) => {
      const idx = ayahsRef.current.findIndex(
        (a) => a.surahNumber === surahNumber && a.numberInSurah === ayahNumber
      );
      if (idx >= 0) {
        ayahRepeatDoneRef.current = 0;
        rangeRepeatDoneRef.current = 0;
        void playAyahAtIndex(idx, overrideReciterId);
      }
    },
    [playAyahAtIndex]
  );

  const seekToFraction = useCallback(
    (frac: number) => {
      const list = ayahsRef.current;
      if (list.length === 0) return;

      const clamped = Math.max(0, Math.min(0.999, frac));
      const { weights: pageWeights, total } = computePageWeights(list);
      if (total <= 0) return;

      const targetOffset = clamped * total;
      let acc = 0;
      let targetIdx = 0;
      let withinTargetFrac = 0;

      for (let i = 0; i < list.length; i++) {
        const w = pageWeights[i];
        if (targetOffset <= acc + w || i === list.length - 1) {
          targetIdx = i;
          withinTargetFrac = Math.max(0, Math.min(0.99, (targetOffset - acc) / w));
          break;
        }
        acc += w;
      }

      const targetAyah = list[targetIdx];
      if (!targetAyah) return;

      setPageProgress(clamped);
      activeIdxRef.current = targetIdx;
      setActiveAyahIndex(targetIdx);
      updateWordHighlightInAyah(targetAyah, withinTargetFrac);

      const audio = getSingleAudioController();
      const expectedUrl = getReciterAudioUrl(
        reciterRef.current,
        targetAyah.surahNumber,
        targetAyah.numberInSurah
      );

      if (reciterRef.current.audioGranularity === 'surah') {
        const sWeights = surahWeightsRef.current;
        if (
          loadedSurahUrlRef.current === expectedUrl &&
          audio.duration > 0 &&
          Number.isFinite(audio.duration) &&
          sWeights.length > 0
        ) {
          const sw = sWeights[targetAyah.numberInSurah - 1];
          if (sw) {
            const sSec = sw.startSec ?? sw.startFrac * audio.duration;
            const eSec = sw.endSec ?? sw.endFrac * audio.duration;
            const targetSec = sSec + withinTargetFrac * Math.max(0.2, eSec - sSec);
            audio.currentTime = Math.max(0, Math.min(audio.duration - 0.1, targetSec));
            setCurrentTime(audio.currentTime);
          }
        } else {
          void playAyahAtIndex(targetIdx, undefined, withinTargetFrac);
        }
      } else {
        if (
          audio.src &&
          audio.src === expectedUrl &&
          audio.duration > 0 &&
          Number.isFinite(audio.duration)
        ) {
          audio.currentTime = withinTargetFrac * audio.duration;
          setCurrentTime(audio.currentTime);
        } else {
          void playAyahAtIndex(targetIdx, undefined, withinTargetFrac);
        }
      }
    },
    [computePageWeights, playAyahAtIndex, updateWordHighlightInAyah]
  );

  const nextAyah = useCallback(() => {
    const cur = activeIdxRef.current ?? -1;
    const list = ayahsRef.current;
    const currentAyah = cur >= 0 ? list[cur] : undefined;
    const nextItem = list[cur + 1];

    if (nextItem && (!currentAyah || nextItem.surahNumber === currentAyah.surahNumber)) {
      ayahRepeatDoneRef.current = 0;
      void playAyahAtIndex(cur + 1);
    } else if (!nextItem && onRequestNextPage) {
      shouldContinueOnNextPageRef.current = true;
      onRequestNextPage();
    }
  }, [onRequestNextPage, playAyahAtIndex]);

  const prevAyah = useCallback(() => {
    const cur = activeIdxRef.current ?? 0;
    const list = ayahsRef.current;
    const currentAyah = list[cur];
    const prevItem = list[cur - 1];

    if (prevItem && (!currentAyah || prevItem.surahNumber === currentAyah.surahNumber)) {
      ayahRepeatDoneRef.current = 0;
      void playAyahAtIndex(cur - 1);
    }
  }, [playAyahAtIndex]);

  useEffect(() => {
    const audio = getSingleAudioController();
    audioRef.current = audio;

    const handleLoadedMetadata = () => {
      setDuration(audio.duration || 0);
      if (
        audio.duration > 0 &&
        Number.isFinite(audio.duration) &&
        pendingSeekWithinAyahRef.current !== null &&
        reciterRef.current.audioGranularity === 'ayah'
      ) {
        audio.currentTime = Math.max(0, pendingSeekWithinAyahRef.current * audio.duration);
        pendingSeekWithinAyahRef.current = null;
      }
    };

    const handleTimeUpdate = () => {
      if (isSeekingToTargetRef.current || audio.seeking || userStoppedRef.current) return;

      const nowTime = audio.currentTime;
      setCurrentTime(nowTime);
      const dur = audio.duration || 0;
      setDuration(dur);

      const idx = activeIdxRef.current;
      if (idx === null || dur <= 0) return;
      const list = ayahsRef.current;
      const ayah = list[idx];
      if (!ayah) return;

      if (reciterRef.current.audioGranularity === 'surah') {
        const weights = surahWeightsRef.current;
        const w = weights[ayah.numberInSurah - 1];
        const loop = loopRef.current;

        if (w) {
          const ayahStartSec = w.startSec ?? w.startFrac * dur;
          const ayahEndSec = w.endSec ?? w.endFrac * dur;

          if (loop.enabled && nowTime >= ayahEndSec) {
            const infinite = loop.repeatAyahCount >= 999;
            if (infinite || ayahRepeatDoneRef.current + 1 < loop.repeatAyahCount) {
              ayahRepeatDoneRef.current += 1;
              audio.currentTime = ayahStartSec + 0.03;
              return;
            }
            ayahRepeatDoneRef.current = 0;

            const nextIdx = idx + 1;
            const nextItem = list[nextIdx];
            if (
              nextItem &&
              nextItem.surahNumber === ayah.surahNumber &&
              nextItem.numberInSurah <= loop.toAyah &&
              nextItem.numberInSurah >= loop.fromAyah
            ) {
              activeIdxRef.current = nextIdx;
              setActiveAyahIndex(nextIdx);
              return;
            }
            if (rangeRepeatDoneRef.current + 1 < loop.repeatRangeCount) {
              rangeRepeatDoneRef.current += 1;
              const startIdx = list.findIndex(
                (a) => a.surahNumber === ayah.surahNumber && a.numberInSurah >= loop.fromAyah
              );
              if (startIdx >= 0) {
                void playAyahAtIndex(startIdx);
                return;
              }
            }
            rangeRepeatDoneRef.current = 0;
            audio.pause();
            setIsPlaying(false);
            setActiveAyahIndex(null);
            activeIdxRef.current = null;
            setActiveWordGlobalIndex(null);
            return;
          }

          let currentTrackedIdx = idx;
          if (!loop.enabled && weights.length > 0) {
            let detectedAyahNum = ayah.numberInSurah;
            for (let k = 0; k < weights.length; k++) {
              const sSec = weights[k].startSec ?? weights[k].startFrac * dur;
              const eSec = weights[k].endSec ?? weights[k].endFrac * dur;
              const nextStartSec =
                k + 1 < weights.length
                  ? weights[k + 1].startSec ?? weights[k + 1].startFrac * dur
                  : dur + 1;
              const boundary = Math.min(eSec, nextStartSec);

              if (nowTime >= sSec && nowTime < boundary) {
                detectedAyahNum = weights[k].ayah ?? k + 1;
                break;
              }
              if (k + 1 < weights.length && nowTime >= boundary) {
                const nextW = weights[k + 1];
                const nEnd = nextW.endSec ?? nextW.endFrac * dur;
                if (nowTime < nEnd) {
                  detectedAyahNum = nextW.ayah ?? k + 2;
                }
              }
            }

            const inPostSeekGrace =
              Date.now() < seekGraceUntilRef.current &&
              expectedStartAyahRef.current === ayah.numberInSurah;

            if (
              detectedAyahNum > 0 &&
              detectedAyahNum !== ayah.numberInSurah &&
              !(inPostSeekGrace && detectedAyahNum < ayah.numberInSurah)
            ) {
              const foundIdx = list.findIndex(
                (a) => a.surahNumber === ayah.surahNumber && a.numberInSurah === detectedAyahNum
              );
              if (foundIdx >= 0) {
                currentTrackedIdx = foundIdx;
                activeIdxRef.current = foundIdx;
                setActiveAyahIndex(foundIdx);
              } else {
                const lastAyahOfSurahOnPage = [...list]
                  .reverse()
                  .find((a) => a.surahNumber === ayah.surahNumber);
                if (
                  lastAyahOfSurahOnPage &&
                  detectedAyahNum > lastAyahOfSurahOnPage.numberInSurah &&
                  onRequestNextPage
                ) {
                  shouldContinueOnNextPageRef.current = true;
                  onRequestNextPage();
                  return;
                }
              }
            }
          }

          const trackedAyah = list[currentTrackedIdx];
          const trackedW = trackedAyah ? weights[trackedAyah.numberInSurah - 1] : undefined;
          if (trackedAyah && trackedW) {
            const tStart = trackedW.startSec ?? trackedW.startFrac * dur;
            const tEnd = trackedW.endSec ?? trackedW.endFrac * dur;
            const tDur = Math.max(0.4, tEnd - tStart);
            const progressInAyah = Math.min(0.999, Math.max(0, (nowTime - tStart) / tDur));
            updatePageProgressForAyah(currentTrackedIdx, progressInAyah);
          }
        }
        return;
      }

      const progress = Math.min(0.999, Math.max(0, nowTime / dur));
      updatePageProgressForAyah(idx, progress);
    };

    const handleEnded = () => {
      if (userStoppedRef.current) return;
      const idx = activeIdxRef.current;
      if (idx === null) return;
      const list = ayahsRef.current;
      const currentAyah = list[idx];
      const loop = loopRef.current;

      if (reciterRef.current.audioGranularity === 'surah') {
        setIsPlaying(false);
        setActiveAyahIndex(null);
        activeIdxRef.current = null;
        setActiveWordGlobalIndex(null);
        return;
      }

      if (loop.enabled && currentAyah) {
        const infinite = loop.repeatAyahCount >= 999;
        if (infinite || ayahRepeatDoneRef.current + 1 < loop.repeatAyahCount) {
          ayahRepeatDoneRef.current += 1;
          void playAyahAtIndex(idx);
          return;
        }
        ayahRepeatDoneRef.current = 0;

        const nextIdx = idx + 1;
        const nextItem = list[nextIdx];
        if (
          nextItem &&
          nextItem.surahNumber === currentAyah.surahNumber &&
          nextItem.numberInSurah <= loop.toAyah &&
          nextItem.numberInSurah >= loop.fromAyah
        ) {
          void playAyahAtIndex(nextIdx);
          return;
        }

        if (rangeRepeatDoneRef.current + 1 < loop.repeatRangeCount) {
          rangeRepeatDoneRef.current += 1;
          const startIdx = list.findIndex(
            (a) => a.surahNumber === currentAyah.surahNumber && a.numberInSurah >= loop.fromAyah
          );
          if (startIdx >= 0) {
            void playAyahAtIndex(startIdx);
            return;
          }
        }
        rangeRepeatDoneRef.current = 0;
        setIsPlaying(false);
        setActiveAyahIndex(null);
        activeIdxRef.current = null;
        setActiveWordGlobalIndex(null);
        return;
      }

      // Stop if the next ayah belongs to a different Surah on the same page
      const nextItem = list[idx + 1];
      if (nextItem && currentAyah && nextItem.surahNumber !== currentAyah.surahNumber) {
        setIsPlaying(false);
        setActiveAyahIndex(null);
        activeIdxRef.current = null;
        setActiveWordGlobalIndex(null);
        return;
      }

      // Continuous sequential playback (index + 1) within the current Surah until user stops or Surah ends
      if (idx + 1 < list.length) {
        void playAyahAtIndex(idx + 1);
      } else if (onRequestNextPage) {
        shouldContinueOnNextPageRef.current = true;
        onRequestNextPage();
      } else {
        setIsPlaying(false);
        setActiveAyahIndex(null);
        activeIdxRef.current = null;
        setActiveWordGlobalIndex(null);
      }
    };

    const handleError = () => {
      if (isSeekingToTargetRef.current || userStoppedRef.current) return;
      setIsBuffering(false);
      setIsPlaying(false);
      setAudioError('تعذر تشغيل الصوت لهذا القارئ.');
    };

    audio.addEventListener('loadedmetadata', handleLoadedMetadata);
    audio.addEventListener('timeupdate', handleTimeUpdate);
    audio.addEventListener('ended', handleEnded);
    audio.addEventListener('error', handleError);

    const smoothTrackerInterval = window.setInterval(() => {
      if (!audio.paused && !audio.ended) {
        handleTimeUpdate();
      }
    }, 50);

    if ('mediaSession' in navigator) {
      navigator.mediaSession.setActionHandler('play', () => void audio.play());
      navigator.mediaSession.setActionHandler('pause', () => audio.pause());
      navigator.mediaSession.setActionHandler('nexttrack', nextAyah);
      navigator.mediaSession.setActionHandler('previoustrack', prevAyah);
    }

    return () => {
      window.clearInterval(smoothTrackerInterval);
      audio.removeEventListener('loadedmetadata', handleLoadedMetadata);
      audio.removeEventListener('timeupdate', handleTimeUpdate);
      audio.removeEventListener('ended', handleEnded);
      audio.removeEventListener('error', handleError);
    };
  }, [
    nextAyah,
    onRequestNextPage,
    playAyahAtIndex,
    prevAyah,
    updatePageProgressForAyah,
    updateWordHighlightInAyah,
  ]);

  useEffect(() => {
    if (prevPageKeyRef.current && prevPageKeyRef.current !== pageKey) {
      if ((shouldContinueOnNextPageRef.current || isPlaying) && !userStoppedRef.current) {
        shouldContinueOnNextPageRef.current = false;
        if (ayahs.length > 0) {
          if (reciterRef.current.audioGranularity === 'surah') {
            const firstAyah = ayahs[0];
            const expectedUrl = getReciterAudioUrl(
              reciterRef.current,
              firstAyah.surahNumber,
              firstAyah.numberInSurah
            );
            if (loadedSurahUrlRef.current === expectedUrl) {
              activeIdxRef.current = 0;
              setActiveAyahIndex(0);
            } else {
              void playAyahAtIndex(0);
            }
          } else {
            void playAyahAtIndex(0);
          }
        }
      } else {
        setActiveAyahIndex(null);
        activeIdxRef.current = null;
        setActiveWordGlobalIndex(null);
        setPageProgress(0);
      }
    }
    prevPageKeyRef.current = pageKey;
  }, [ayahs, isPlaying, pageKey, playAyahAtIndex]);

  const activeAyah = activeAyahIndex !== null ? ayahs[activeAyahIndex] ?? null : null;

  return {
    reciter,
    isPlaying,
    isBuffering,
    activeAyah,
    activeAyahIndex,
    activeWordGlobalIndex,
    currentTime,
    duration,
    pageProgress,
    audioError,
    audioLoop,
    updateAudioLoop,
    togglePlayPause,
    playSpecificAyah,
    seekToFraction,
    nextAyah,
    prevAyah,
    stopAudio,
  };
}