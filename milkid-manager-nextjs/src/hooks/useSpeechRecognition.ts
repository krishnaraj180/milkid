'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

export function useSpeechRecognition(maxSeconds = 30) {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [error, setError] = useState('');
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    setSupported(Boolean(win.SpeechRecognition || win.webkitSpeechRecognition));
    return () => {
      recognitionRef.current?.abort();
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  const stop = useCallback(() => {
    recognitionRef.current?.stop();
    if (timerRef.current) window.clearTimeout(timerRef.current);
    setListening(false);
  }, []);

  const start = useCallback(
    async (locale: 'ta-IN' | 'en-IN') => {
      setError('');
      const win = window as unknown as {
        SpeechRecognition?: new () => SpeechRecognitionInstance;
        webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
      };
      const Ctor = win.SpeechRecognition || win.webkitSpeechRecognition;
      if (!Ctor) {
        setError('Voice input is not supported in this browser. Please type your command.');
        return;
      }

      try {
        if (navigator.mediaDevices?.getUserMedia) {
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          stream.getTracks().forEach(track => track.stop());
        }
      } catch {
        setError('Microphone permission denied. Allow microphone access in your browser address bar.');
        return;
      }

      const rec = new Ctor();
      rec.lang = locale;
      rec.interimResults = false;
      rec.maxAlternatives = 1;

      rec.onresult = event => {
        const text = event.results?.[0]?.[0]?.transcript ?? '';
        setTranscript(text);
      };
      rec.onerror = event => {
        setError(
          event.error === 'not-allowed'
            ? 'Microphone permission denied.'
            : `Voice recognition error: ${event.error}`,
        );
        setListening(false);
      };
      rec.onend = () => {
        setListening(false);
        if (timerRef.current) window.clearTimeout(timerRef.current);
      };

      recognitionRef.current = rec;
      setListening(true);
      rec.start();

      timerRef.current = window.setTimeout(() => {
        rec.stop();
      }, maxSeconds * 1000);
    },
    [maxSeconds],
  );

  return { supported, listening, transcript, setTranscript, error, start, stop };
}
