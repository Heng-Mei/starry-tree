// Silent Night, in 6/8. Durations are eighth notes.
const melody = [
  [67, 3], [69, 1], [67, 2], [64, 6], [67, 3], [69, 1], [67, 2], [64, 6],
  [74, 4], [74, 2], [71, 6], [72, 4], [72, 2], [67, 6],
  [69, 4], [69, 2], [72, 3], [71, 1], [69, 2], [67, 3], [69, 1], [67, 2], [64, 6],
  [69, 4], [69, 2], [72, 3], [71, 1], [69, 2], [67, 3], [69, 1], [67, 2], [64, 6],
  [74, 4], [74, 2], [77, 3], [74, 1], [71, 2], [72, 6], [76, 6],
  [72, 2], [67, 2], [64, 2], [67, 3], [65, 1], [62, 2], [60, 12],
];

export function musicBox(button) {
  let audio;
  function play() {
    const beat = .34, start = audio.currentTime;
    function chime(note, offset, volume) {
      const t = start + offset * beat;
      const bell = audio.createOscillator(), gain = audio.createGain();
      bell.frequency.value = 440 * 2 ** ((note - 69) / 12);
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(volume, t + .018);
      gain.gain.exponentialRampToValueAtTime(.0001, t + 3);
      bell.connect(gain).connect(audio.destination);
      bell.start(t);
      bell.stop(t + 3);
      return bell;
    }
    let at = 0;
    for (const [note, length] of melody) {
      chime(note + 12, at, .105);
      chime(note + 24, at, .019);
      at += length;
    }
    const bass = [48,48,48,48,43,43,48,48,41,41,48,48,41,41,48,48,43,43,48,48,48,43,48,48];
    bass.forEach((note, i) => {
      chime(note, i * 6, .065);
      chime(note + 7, i * 6 + 2, .032);
      const end = chime(note + 16, i * 6 + 4, .028);
      if (i === bass.length - 1) end.onended = play;
    });
  }
  button.onclick = async () => {
    if (!audio) {
      audio = new AudioContext();
      play();
      await audio.resume();
    } else if (audio.state === 'running') await audio.suspend();
    else await audio.resume();
    const playing = audio.state === 'running';
    button.setAttribute('aria-pressed', playing);
    button.title = button.ariaLabel = playing ? '暂停音乐' : '播放音乐';
  };
}
