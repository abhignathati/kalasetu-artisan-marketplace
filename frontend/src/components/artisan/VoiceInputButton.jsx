import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Mic, MicOff, Volume2, AlertCircle, CheckCircle2, RotateCcw, X, Loader2 } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

export const SUPPORTED_SPEECH_LANGUAGES = [
  { code: 'te', speechCode: 'te-IN', label: 'తెలుగు', name: 'Telugu' },
  { code: 'hi', speechCode: 'hi-IN', label: 'हिन्दी', name: 'Hindi' },
  { code: 'en', speechCode: 'en-IN', label: 'English', name: 'English' },
];

/**
 * VoiceInputButton
 * Enables multilingual speech-to-text recording (Telugu, Hindi, English)
 * for inputs and textareas across Basic Information, Craft Specifications, and Stories.
 *
 * Props:
 * - value: string (current field value)
 * - onChange: (newValue: string) => void
 * - language: 'te' | 'hi' | 'en'
 * - onLanguageChange: (langCode: string) => void
 * - mode: 'inline' (compact button for inputs) | 'bar' (rich toolbar for textareas)
 * - label: string (e.g. 'Speak Title', 'Speak Story')
 * - append: boolean (whether to append to existing text or replace)
 */
export default function VoiceInputButton({
  value = '',
  onChange,
  language,
  onLanguageChange,
  mode = 'inline',
  label = '',
  append = false,
  disabled = false,
}) {
  const { t, language: appLang } = useLanguage();
  const activeLangCode = language || appLang || 'te';
  const [isRecording, setIsRecording] = useState(false);
  const [duration, setDuration] = useState(0);
  const [interimText, setInterimText] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [justRecorded, setJustRecorded] = useState(false);
  const [isSupported, setIsSupported] = useState(true);

  const recognitionRef = useRef(null);
  const timerRef = useRef(null);
  const baseValueRef = useRef(value);

  // Check speech recognition support
  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setIsSupported(false);
    }
  }, []);

  // Sync base value when external value changes
  useEffect(() => {
    if (!isRecording) {
      baseValueRef.current = value;
    }
  }, [value, isRecording]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch (e) {
          // ignore
        }
      }
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
  }, []);

  const currentLangObj =
    SUPPORTED_SPEECH_LANGUAGES.find((l) => l.code === activeLangCode) || SUPPORTED_SPEECH_LANGUAGES[0];

  const formatTime = (secs) => {
    const m = Math.floor(secs / 60).toString().padStart(2, '0');
    const s = (secs % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  const startRecording = useCallback(() => {
    if (disabled) return;
    setErrorMsg('');
    setJustRecorded(false);
    setInterimText('');

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setErrorMsg('Speech recognition is not supported in this browser. Please use Chrome or Edge.');
      return;
    }

    try {
      const recognition = new SpeechRecognition();
      recognition.lang = currentLangObj.speechCode;
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;

      let accumulated = append && baseValueRef.current ? baseValueRef.current.trim() + ' ' : '';
      let speechReceived = false;

      recognition.onstart = () => {
        setIsRecording(true);
        setDuration(0);
        timerRef.current = setInterval(() => {
          setDuration((prev) => prev + 1);
        }, 1000);
      };

      recognition.onresult = (event) => {
        let interim = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const res = event.results[i];
          const text = res[0].transcript;
          if (res.isFinal) {
            accumulated += text + ' ';
            speechReceived = true;
          } else {
            interim += text;
          }
        }

        const currentCombined = (accumulated + interim).trim();
        if (currentCombined && onChange) {
          onChange(currentCombined);
        }
        setInterimText(interim);
      };

      recognition.onerror = (event) => {
        let msg = 'Voice recognition error';
        if (event.error === 'not-allowed') {
          msg = 'Microphone access denied. Please allow microphone in browser.';
        } else if (event.error === 'no-speech') {
          msg = 'No speech detected. Please speak closer to microphone.';
        } else if (event.error === 'network') {
          msg = 'Network error during speech recognition.';
        } else {
          msg = `Error: ${event.error}`;
        }
        setErrorMsg(msg);
      };

      recognition.onend = () => {
        setIsRecording(false);
        setInterimText('');
        if (timerRef.current) {
          clearInterval(timerRef.current);
          timerRef.current = null;
        }

        const finalResult = (accumulated + interimText).trim();
        if (finalResult && onChange) {
          onChange(finalResult);
          baseValueRef.current = finalResult;
          setJustRecorded(true);
          setTimeout(() => setJustRecorded(false), 3000);
        }
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch (err) {
      setErrorMsg(err.message || 'Unable to start microphone');
      setIsRecording(false);
    }
  }, [currentLangObj, append, disabled, onChange, interimText]);

  const stopRecording = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch (e) {
        // ignore
      }
    }
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setIsRecording(false);
  }, []);

  const toggleRecording = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (isRecording) {
      stopRecording();
    } else {
      startRecording();
    }
  };

  // -----------------------------------------------------------------
  // 1. INLINE MODE (Single-line inputs: Title, Dimensions, Materials)
  // -----------------------------------------------------------------
  if (mode === 'inline') {
    return (
      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
        <button
          type="button"
          onClick={toggleRecording}
          disabled={disabled || !isSupported}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.35rem',
            padding: '0.35rem 0.65rem',
            borderRadius: '6px',
            border: isRecording ? '1.5px solid #EF4444' : '1px solid #E2D9CC',
            backgroundColor: isRecording ? '#FEF2F2' : '#FFF7ED',
            color: isRecording ? '#DC2626' : '#B85C38',
            fontSize: '0.78rem',
            fontWeight: 700,
            cursor: disabled ? 'not-allowed' : 'pointer',
            transition: 'all 0.15s ease',
            boxShadow: isRecording ? '0 0 0 2px rgba(239, 68, 68, 0.2)' : 'none',
          }}
          title={isRecording ? 'Click to stop recording' : `Speak in ${currentLangObj.name}`}
        >
          {isRecording ? (
            <>
              <span
                style={{
                  width: '8px',
                  height: '8px',
                  borderRadius: '50%',
                  backgroundColor: '#EF4444',
                  animation: 'pulse 1s infinite',
                }}
              />
              <MicOff size={13} />
              <span>{formatTime(duration)}</span>
            </>
          ) : justRecorded ? (
            <>
              <CheckCircle2 size={13} color="#15803D" />
              <span style={{ color: '#15803D' }}>{t('voiceCapturedNotice') || 'Saved'}</span>
            </>
          ) : (
            <>
              <Mic size={13} />
              <span>{label || t('speakBtn') || 'Speak'}</span>
              <span
                style={{
                  fontSize: '0.68rem',
                  opacity: 0.8,
                  backgroundColor: 'rgba(184, 92, 56, 0.12)',
                  padding: '0.1rem 0.35rem',
                  borderRadius: '4px',
                }}
              >
                {currentLangObj.label}
              </span>
            </>
          )}
        </button>

        {errorMsg && (
          <span
            style={{ fontSize: '0.72rem', color: '#DC2626', display: 'inline-flex', alignItems: 'center', gap: '0.2rem' }}
            title={errorMsg}
          >
            <AlertCircle size={12} />
            <span style={{ maxWidth: '140px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {errorMsg}
            </span>
          </span>
        )}
      </div>
    );
  }

  // -----------------------------------------------------------------
  // 2. BAR MODE (Textareas: Story, Description)
  // -----------------------------------------------------------------
  return (
    <div
      style={{
        backgroundColor: isRecording ? '#FEF2F2' : '#FAF5EE',
        border: `1.5px solid ${isRecording ? '#FCA5A5' : '#EADDCF'}`,
        borderRadius: '8px',
        padding: '0.5rem 0.75rem',
        marginBottom: '0.5rem',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '0.6rem',
        transition: 'all 0.2s ease',
      }}
    >
      {/* Left: Record Button & Status */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
        <button
          type="button"
          onClick={toggleRecording}
          disabled={disabled || !isSupported}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.45rem',
            padding: '0.45rem 0.85rem',
            borderRadius: '6px',
            border: isRecording ? '1px solid #EF4444' : 'none',
            backgroundColor: isRecording ? '#EF4444' : '#B85C38',
            color: '#FFFFFF',
            fontSize: '0.82rem',
            fontWeight: 700,
            cursor: disabled ? 'not-allowed' : 'pointer',
            boxShadow: '0 2px 4px rgba(0,0,0,0.1)',
            transition: 'all 0.15s ease',
          }}
        >
          {isRecording ? (
            <>
              <MicOff size={14} />
              <span>{t('stopRecordingBtn') || 'Stop'} ({formatTime(duration)})</span>
            </>
          ) : (
            <>
              <Mic size={14} />
              <span>{label || t('speakBtn') || 'Record Voice'}</span>
            </>
          )}
        </button>

        {isRecording && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.78rem', color: '#DC2626', fontWeight: 600 }}>
            <span
              style={{
                width: '7px',
                height: '7px',
                borderRadius: '50%',
                backgroundColor: '#EF4444',
                animation: 'pulse 1s infinite',
              }}
            />
            <span>{currentLangObj.label}: Speak</span>
          </div>
        )}

        {justRecorded && !isRecording && (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.78rem', color: '#15803D', fontWeight: 600 }}>
            <CheckCircle2 size={14} /> {t('voiceCapturedNotice') || 'Voice captured into field'}
          </span>
        )}
      </div>

      {/* Center: Live interim transcript preview */}
      {interimText && (
        <div style={{ flex: 1, minWidth: '180px', fontSize: '0.8rem', color: '#78350F', fontStyle: 'italic', padding: '0 0.5rem' }}>
          “{interimText}”
        </div>
      )}

      {/* Right: Language Selector Pill */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
        <span style={{ fontSize: '0.72rem', color: '#64748B', fontWeight: 600 }}>{t('voiceDialectLabel') || 'Voice Dialect:'}</span>
        <div style={{ display: 'inline-flex', backgroundColor: '#FFFFFF', borderRadius: '6px', padding: '0.15rem', border: '1px solid #CBD5E1' }}>
          {SUPPORTED_SPEECH_LANGUAGES.map((lang) => (
            <button
              key={lang.code}
              type="button"
              onClick={() => onLanguageChange && onLanguageChange(lang.code)}
              style={{
                background: activeLangCode === lang.code ? '#B85C38' : 'transparent',
                color: activeLangCode === lang.code ? '#FFFFFF' : '#475569',
                border: 'none',
                borderRadius: '4px',
                padding: '0.2rem 0.45rem',
                fontSize: '0.72rem',
                fontWeight: activeLangCode === lang.code ? 700 : 500,
                cursor: 'pointer',
                transition: 'all 0.15s ease',
              }}
              title={`Record in ${lang.name}`}
            >
              {lang.label}
            </button>
          ))}
        </div>

        {value && !isRecording && (
          <button
            type="button"
            onClick={() => onChange && onChange('')}
            style={{
              background: 'none',
              border: 'none',
              color: '#94A3B8',
              cursor: 'pointer',
              padding: '0.25rem',
              borderRadius: '4px',
              display: 'flex',
              alignItems: 'center',
            }}
            title={t('clearTextBtn') || 'Clear text'}
          >
            <X size={14} />
          </button>
        )}
      </div>

      {errorMsg && (
        <div style={{ width: '100%', fontSize: '0.75rem', color: '#DC2626', display: 'flex', alignItems: 'center', gap: '0.3rem', marginTop: '0.25rem' }}>
          <AlertCircle size={13} />
          <span>{errorMsg}</span>
        </div>
      )}
    </div>
  );
}
