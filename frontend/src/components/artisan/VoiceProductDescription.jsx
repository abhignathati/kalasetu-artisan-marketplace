import { useState, useEffect, useRef, useCallback } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import {
  Mic,
  MicOff,
  RotateCcw,
  Volume2,
  AlertCircle,
  CheckCircle2,
  Globe,
  Trash2,
  Info,
} from 'lucide-react';

const SUPPORTED_LANGUAGES = [
  { code: 'te', speechCode: 'te-IN', label: 'తెలుగు', sub: 'Telugu', promptKey: 'micPromptTe' },
  { code: 'hi', speechCode: 'hi-IN', label: 'हिन्दी', sub: 'Hindi', promptKey: 'micPromptHi' },
  { code: 'en', speechCode: 'en-IN', label: 'English', sub: 'English', promptKey: 'micPromptEn' },
];

export default function VoiceProductDescription({
  language = 'en',
  onLanguageChange,
  transcript = '',
  onTranscriptChange,
  disabled = false,
}) {
  const { t } = useLanguage();
  const [isRecording, setIsRecording] = useState(false);
  const [duration, setDuration] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');
  const [interimText, setInterimText] = useState('');
  const [isSpeechSupported, setIsSpeechSupported] = useState(true);
  const [recordedSuccessfully, setRecordedSuccessfully] = useState(false);

  const recognitionRef = useRef(null);
  const timerRef = useRef(null);
  const baseTranscriptRef = useRef(transcript);

  // Check Web Speech API availability
  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setIsSpeechSupported(false);
    }
  }, []);

  // Sync ref when transcript changes from outside
  useEffect(() => {
    if (!isRecording) {
      baseTranscriptRef.current = transcript;
    }
  }, [transcript, isRecording]);

  // Clean up on unmount
  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch (e) {
          // ignore cleanup errors
        }
      }
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
  }, []);

  // Format seconds to MM:SS
  const formatDuration = (secs) => {
    const m = Math.floor(secs / 60).toString().padStart(2, '0');
    const s = (secs % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  const currentLangObj = SUPPORTED_LANGUAGES.find((l) => l.code === language) || SUPPORTED_LANGUAGES[2];

  // -------------------------------------------------------------
  // Start Voice Recording
  // -------------------------------------------------------------
  const startRecording = useCallback(() => {
    setErrorMsg('');
    setRecordedSuccessfully(false);
    setInterimText('');

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setErrorMsg(t('browserNotice', { lang: currentLangObj.label }));
      return;
    }

    try {
      const recognition = new SpeechRecognition();
      recognition.lang = currentLangObj.speechCode;
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;

      let localAccumulated = baseTranscriptRef.current ? baseTranscriptRef.current + ' ' : '';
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
            localAccumulated += text + ' ';
            speechReceived = true;
          } else {
            interim += text;
          }
        }

        const trimmed = localAccumulated.trim();
        if (speechReceived && trimmed) {
          onTranscriptChange(trimmed);
        }
        setInterimText(interim);
      };

      recognition.onerror = (event) => {
        let msg = t('valNetworkError');
        switch (event.error) {
          case 'not-allowed':
          case 'service-not-allowed':
            msg = t('micPermissionDenied');
            break;
          case 'no-speech':
            msg = t('noSpeechDetected');
            break;
          case 'audio-capture':
            msg = t('noMicFound');
            break;
          case 'network':
            msg = t('speechNetworkError');
            break;
          default:
            msg = `${t('error')}: ${event.error}`;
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

        const finalResult = (localAccumulated + interimText).trim();
        if (finalResult && finalResult.length > 0) {
          onTranscriptChange(finalResult);
          baseTranscriptRef.current = finalResult;
          setRecordedSuccessfully(true);
        } else if (!errorMsg && !speechReceived) {
          setErrorMsg(t('noSpeechDetected'));
        }
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch (err) {
      setErrorMsg(`${t('error')}: ${err.message || 'Unknown error'}`);
      setIsRecording(false);
    }
  }, [currentLangObj, onTranscriptChange, interimText, errorMsg, t]);

  // -------------------------------------------------------------
  // Stop Voice Recording
  // -------------------------------------------------------------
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

  const handleToggleRecord = () => {
    if (isRecording) {
      stopRecording();
    } else {
      startRecording();
    }
  };

  const handleClear = () => {
    onTranscriptChange('');
    baseTranscriptRef.current = '';
    setRecordedSuccessfully(false);
    setErrorMsg('');
  };

  return (
    <div
      style={{
        backgroundColor: '#fafaf9',
        border: '1.5px solid #e7e5e4',
        borderRadius: '14px',
        padding: '1.5rem',
        marginBottom: '1.75rem',
      }}
    >
      {/* Header & Accessibility Badge */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '0.75rem',
          borderBottom: '1px solid #e7e5e4',
          paddingBottom: '0.75rem',
          marginBottom: '1.25rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <div
            style={{
              width: '32px',
              height: '32px',
              borderRadius: '8px',
              backgroundColor: '#fef3c7',
              color: '#b45309',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Mic size={18} />
          </div>
          <div>
            <h3 style={{ fontSize: '1.05rem', color: '#1e293b', margin: 0, fontWeight: 700 }}>
              {t('voiceDescTitle')}
            </h3>
            <span style={{ fontSize: '0.78rem', color: '#64748b' }}>
              {t('voiceDescSubtitle')}
            </span>
          </div>
        </div>

        <span
          style={{
            fontSize: '0.75rem',
            fontWeight: 700,
            padding: '0.2rem 0.6rem',
            borderRadius: '9999px',
            backgroundColor: '#dbeafe',
            color: '#1e40af',
          }}
        >
          {t('accessibilityFeature')}
        </span>
      </div>

      {/* ------------------------------------------------------------- */}
      {/* STEP 1: LANGUAGE SELECTOR                                     */}
      {/* ------------------------------------------------------------- */}
      <div style={{ marginBottom: '1.25rem' }}>
        <label
          style={{
            display: 'block',
            fontSize: '0.85rem',
            fontWeight: 700,
            color: '#334155',
            marginBottom: '0.5rem',
          }}
        >
          {t('chooseSpeakingLang')}
        </label>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          {SUPPORTED_LANGUAGES.map((lang) => {
            const isSelected = language === lang.code;
            return (
              <button
                key={lang.code}
                type="button"
                disabled={isRecording || disabled}
                onClick={() => {
                  if (onLanguageChange) {
                    onLanguageChange(lang.code);
                    setErrorMsg('');
                  }
                }}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.45rem',
                  padding: '0.55rem 1.1rem',
                  borderRadius: '8px',
                  border: isSelected ? '2px solid #b45309' : '1px solid #d6d3d1',
                  backgroundColor: isSelected ? '#fffbeb' : '#ffffff',
                  color: isSelected ? '#92400e' : '#44403c',
                  cursor: isRecording || disabled ? 'not-allowed' : 'pointer',
                  fontWeight: isSelected ? 800 : 600,
                  fontSize: '0.9rem',
                  boxShadow: isSelected ? '0 1px 3px rgba(180, 83, 9, 0.15)' : 'none',
                  transition: 'all 0.15s ease',
                }}
              >
                <span>{lang.label}</span>
                <span style={{ fontSize: '0.75rem', color: isSelected ? '#b45309' : '#78716c', fontWeight: 500 }}>
                  ({lang.sub})
                </span>
                {isSelected && <CheckCircle2 size={15} color="#b45309" />}
              </button>
            );
          })}
        </div>
      </div>

      {/* Browser Support Warning Banner */}
      {!isSpeechSupported && (
        <div
          style={{
            backgroundColor: '#eff6ff',
            border: '1px solid #bfdbfe',
            borderRadius: '8px',
            padding: '0.75rem 1rem',
            marginBottom: '1rem',
            display: 'flex',
            alignItems: 'flex-start',
            gap: '0.5rem',
            fontSize: '0.84rem',
            color: '#1e40af',
          }}
        >
          <Info size={18} style={{ flexShrink: 0, marginTop: '2px' }} />
          <div>
            {t('browserNotice', { lang: currentLangObj.label })}
          </div>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* STEP 2: VOICE RECORDER CONTROLLER                             */}
      {/* ------------------------------------------------------------- */}
      <div
        style={{
          backgroundColor: '#ffffff',
          borderRadius: '12px',
          border: '1px solid #e2e8f0',
          padding: '1.5rem',
          textAlign: 'center',
          marginBottom: '1.25rem',
          boxShadow: '0 2px 4px rgba(0, 0, 0, 0.02)',
        }}
      >
        <p style={{ color: '#64748b', fontSize: '0.88rem', margin: '0 0 1rem 0' }}>
          {t(currentLangObj.promptKey)}
        </p>

        {/* Large Touch-Friendly Microphone Button */}
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '1.25rem', margin: '0.5rem 0 1rem' }}>
          <button
            type="button"
            onClick={handleToggleRecord}
            disabled={!isSpeechSupported || disabled}
            aria-label={isRecording ? t('stopBtn') : t('speakBtn')}
            style={{
              width: '84px',
              height: '84px',
              borderRadius: '50%',
              border: isRecording ? '4px solid #ef4444' : '3px solid #b45309',
              backgroundColor: isRecording ? '#dc2626' : '#b45309',
              color: '#ffffff',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: !isSpeechSupported || disabled ? 'not-allowed' : 'pointer',
              boxShadow: isRecording
                ? '0 0 0 8px rgba(239, 68, 68, 0.25), 0 8px 16px rgba(220, 38, 38, 0.3)'
                : '0 4px 12px rgba(180, 83, 9, 0.3)',
              transform: isRecording ? 'scale(1.04)' : 'scale(1)',
              transition: 'all 0.2s ease',
            }}
          >
            {isRecording ? <MicOff size={32} /> : <Mic size={32} />}
            <span style={{ fontSize: '0.68rem', fontWeight: 700, marginTop: '2px', textTransform: 'uppercase' }}>
              {isRecording ? t('stopBtn') : t('speakBtn')}
            </span>
          </button>
        </div>

        {/* Recording Status & Timer */}
        {isRecording ? (
          <div style={{ marginTop: '0.75rem' }}>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.5rem',
                backgroundColor: '#fef2f2',
                color: '#b91c1c',
                padding: '0.35rem 0.85rem',
                borderRadius: '9999px',
                fontSize: '0.85rem',
                fontWeight: 700,
              }}
            >
              <span
                style={{
                  width: '8px',
                  height: '8px',
                  borderRadius: '50%',
                  backgroundColor: '#dc2626',
                  animation: 'pulse 1s infinite',
                }}
              />
              <span>{t('listeningIn', { lang: currentLangObj.label, sub: currentLangObj.sub })}</span>
              <span style={{ fontFamily: 'monospace', fontWeight: 800 }}>{formatDuration(duration)}</span>
            </div>
            <p style={{ fontSize: '0.8rem', color: '#64748b', margin: '0.5rem 0 0' }}>
              {t('tapToStopHint')}
            </p>
          </div>
        ) : (
          <span style={{ fontSize: '0.82rem', color: '#64748b', display: 'block', marginTop: '0.4rem' }}>
            {transcript ? t('tapToRecordMoreHint') : t('tapToStartHint')}
          </span>
        )}

        {/* Interim live preview while artisan is talking */}
        {interimText && (
          <div
            style={{
              marginTop: '1rem',
              padding: '0.65rem 1rem',
              backgroundColor: '#fffbeb',
              borderRadius: '8px',
              border: '1px dashed #fde68a',
              color: '#92400e',
              fontSize: '0.88rem',
              fontStyle: 'italic',
            }}
          >
            "{interimText}..."
          </div>
        )}
      </div>

      {/* Error message */}
      {errorMsg && (
        <div
          style={{
            backgroundColor: '#fef2f2',
            border: '1px solid #fecaca',
            color: '#991b1b',
            padding: '0.75rem 1rem',
            borderRadius: '8px',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem',
            marginBottom: '1rem',
            fontSize: '0.86rem',
          }}
        >
          <AlertCircle size={18} style={{ flexShrink: 0 }} />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Success Notification */}
      {recordedSuccessfully && (
        <div
          style={{
            backgroundColor: '#dcfce7',
            border: '1px solid #bbf7d0',
            color: '#15803d',
            padding: '0.65rem 1rem',
            borderRadius: '8px',
            display: 'flex',
            alignItems: 'center',
            gap: '0.45rem',
            marginBottom: '1rem',
            fontSize: '0.85rem',
            fontWeight: 600,
          }}
        >
          <CheckCircle2 size={16} />
          <span>{t('transcriptionSuccess', { lang: currentLangObj.label })}</span>
        </div>
      )}

      {/* ------------------------------------------------------------- */}
      {/* STEP 3: TRANSCRIPT DISPLAY & EDITING                          */}
      {/* ------------------------------------------------------------- */}
      <div>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '0.4rem',
          }}
        >
          <label style={{ fontSize: '0.88rem', fontWeight: 700, color: '#334155' }}>
            {t('originalTranscriptLabel', { lang: currentLangObj.label })}
          </label>

          {transcript && (
            <div style={{ display: 'flex', gap: '0.5rem' }}>
              <button
                type="button"
                onClick={handleClear}
                disabled={isRecording || disabled}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.3rem',
                  fontSize: '0.78rem',
                  color: '#dc2626',
                  backgroundColor: 'transparent',
                  border: 'none',
                  cursor: 'pointer',
                  fontWeight: 600,
                }}
              >
                <Trash2 size={14} /> {t('clearTranscriptBtn')}
              </button>
            </div>
          )}
        </div>

        <textarea
          rows={4}
          value={transcript}
          onChange={(e) => onTranscriptChange(e.target.value)}
          placeholder={t('transcriptPlaceholder', { lang: currentLangObj.label })}
          disabled={isRecording || disabled}
          style={{
            width: '100%',
            padding: '0.85rem',
            fontSize: '0.95rem',
            lineHeight: 1.6,
            borderRadius: '8px',
            border: '1.5px solid #cbd5e1',
            boxSizing: 'border-box',
            fontFamily: 'inherit',
            resize: 'vertical',
            backgroundColor: '#ffffff',
            color: '#1e293b',
          }}
        />

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginTop: '0.35rem',
            fontSize: '0.76rem',
            color: '#64748b',
          }}
        >
          <span>
            {transcript
              ? t('wordCharCounter', {
                  words: transcript.trim().split(/\s+/).filter(Boolean).length,
                  chars: transcript.length,
                })
              : t('originalPreservedNote')}
          </span>
          <span style={{ fontWeight: 600, color: '#b45309' }}>
            {t('langHeaderLabel', {
              lang: currentLangObj.label,
              code: currentLangObj.code.toUpperCase(),
            })}
          </span>
        </div>
      </div>
    </div>
  );
}
