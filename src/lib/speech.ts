// 発音（Web Speech API）。非対応ブラウザでは canSpeak() が false になり、ボタンを出さない。

export function canSpeak(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof window.SpeechSynthesisUtterance === 'function'
  );
}

/** 英語音声で読み上げる。連打しても重ならないよう、前の読み上げは止める */
export function speak(text: string): void {
  if (!canSpeak()) return;
  const synth = window.speechSynthesis;
  // 読み上げ中のときだけ止める（何も無いときの cancel 直後は無音になるブラウザがある）
  if (synth.speaking || synth.pending) synth.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = 'en-US';
  utterance.rate = 0.9;
  // Android Chrome は言語を en_US のように返すので、そろえてから比べる。無ければ lang の指定に任せる
  const voices = synth.getVoices().filter((v) => v.lang.replace('_', '-') === 'en-US');
  const voice = voices.find((v) => v.localService) ?? voices[0];
  if (voice) utterance.voice = voice;
  synth.speak(utterance);
}

/** 読み上げを止める（次の単語へ進んだとき・画面を離れたとき） */
export function stopSpeaking(): void {
  if (!canSpeak()) return;
  const synth = window.speechSynthesis;
  if (synth.speaking || synth.pending) synth.cancel();
}
