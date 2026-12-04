// 일빵뮤직 트랙 목록 설정 파일
// FL Studio 에서 작업한 음원 파일(.mp3 / .ogg / .wav)을 music/audio/ 폴더에 넣고
// 아래 배열의 해당 트랙 객체에 src 경로와 제목·장르·BPM·길이 정보를 채우면 바로 재생됩니다.
//
// 예시:
// {
//   id: 'track-01',
//   title: '새벽 작업실',
//   subtitle: 'FL Studio MIDI · Lo-fi Synth',
//   bpm: '92 BPM',
//   duration: '03:18',
//   src: 'audio/track-01.mp3',
//   note: '첫 번째 자작곡 메모'
// }

window.ILBBANG_TRACKS = [
  {
    id: 'track-01',
    title: '첫 번째 자작곡 (준비 중)',
    subtitle: 'FL Studio MIDI · 오리지널 트랙 01',
    bpm: '작업 예정',
    duration: '--:--',
    src: '',
    note: 'FL Studio 결제 및 작업 완료 후 음원 파일이 등록될 첫 번째 자리입니다.'
  },
  {
    id: 'track-02',
    title: '두 번째 자작곡 (준비 중)',
    subtitle: 'FL Studio MIDI · 오리지널 트랙 02',
    bpm: '작업 예정',
    duration: '--:--',
    src: '',
    note: '신시사이저와 드럼 시퀀싱으로 채워질 두 번째 자작곡 슬롯입니다.'
  },
  {
    id: 'track-03',
    title: '세 번째 자작곡 (준비 중)',
    subtitle: 'FL Studio MIDI · 오리지널 트랙 03',
    bpm: '작업 예정',
    duration: '--:--',
    src: '',
    note: '나만의 리듬과 멜로디를 담아 공개할 세 번째 자작곡 슬롯입니다.'
  }
];
