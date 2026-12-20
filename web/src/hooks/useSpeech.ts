import { useCallback, useEffect, useState } from 'react';

/**
 * User-initiated French TTS hook using the browser Web Speech API.
 * Never auto-plays audio on page render to respect sensory predictability.
 */
export function useSpeech(silentMode: boolean, rate: number) {
  const [speakingText, setSpeakingText] = useState<string | null>(null);
  const [supported, setSupported] = useState(false);

  useEffect(() => {
    setSupported(typeof window !== 'undefined' && 'speechSynthesis' in window);
  }, []);

  const stop = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingText(null);
  }, []);

  const speak = useCallback(
    (text: string) => {
      if (silentMode || !supported || !text.trim()) return;
      const synth = window.speechSynthesis;
      synth.cancel();

      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = 'fr-FR';
      utter.rate = rate;

      const voices = synth.getVoices();
      const frVoice =
        voices.find((v) => v.lang.toLowerCase() === 'fr-fr') ||
        voices.find((v) => v.lang.toLowerCase().startsWith('fr'));
      if (frVoice) {
        utter.voice = frVoice;
      }

      utter.onstart = () => setSpeakingText(text);
      utter.onend = () => setSpeakingText(null);
      utter.onerror = () => setSpeakingText(null);

      synth.speak(utter);
    },
    [silentMode, supported, rate]
  );

  return { speak, stop, speakingText, supported };
}
