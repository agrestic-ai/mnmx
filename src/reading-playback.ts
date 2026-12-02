// The public packet can be opened offline and copied to another machine.
// It contains only the delivered media, title, neutral question and screening identity.
export function playbackPage(kind: 'audio' | 'video' | 'image', file: string, title: string, digest: string, question: string) {
  const config = JSON.stringify({kind, file, title, digest, question}).replaceAll('<', '\\u003c');
  return `<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>First reading</title>
<style>[hidden]{display:none!important}body{max-width:52rem;margin:2rem auto;padding:0 1rem;font:1rem/1.5 system-ui}img,video,audio{display:block;max-width:100%;margin:1rem 0}textarea{display:block;width:100%;min-height:5rem}label,button{display:block;margin:1rem 0}</style>
<h1></h1><main id="surface"></main><form>
<label><span id="question"></span><textarea id="reading" required></textarea></label>
<button type="button" id="seal">Save first reading</button>
<fieldset id="experience" hidden disabled><legend>Screening conditions</legend>
<label>How did you see the work? <select id="visualMethod" required><option value="">Choose</option><option value="continuous">Moving picture</option><option value="samples">Sampled frames or screenshots</option><option value="still">Still image</option><option value="none">Audio only</option><option value="other">Other</option></select></label>
<label>Which portions did you actually see? For sampled frames, give the interval or timestamps.<input id="visualExposure" required></label>
<label>What could you see, including any readable captions or labels?<textarea id="seen" required></textarea></label>
<label>Could you hear the soundtrack? <select id="audio" required><option value="">Choose</option><option value="heard">Yes</option><option value="not-heard">No</option><option value="unknown">Unsure</option></select></label>
<label>Which portions did you actually hear? Give times where possible, or enter “none.”<input id="audioExposure" required></label>
<label>What did you hear, or what limited playback?<textarea id="heard" required></textarea></label>
<button>Download screening response</button></fieldset><output id="message"></output></form>
<script>
const c = ${config};
const byId = id => document.getElementById(id);
document.querySelector('h1').textContent = document.title = c.title;
byId('question').textContent = c.question;
const p = document.createElement(c.kind === 'image' ? 'img' : c.kind);
p.controls = true; p.src = c.file; byId('surface').append(p);
const events = [];
for (const name of ['playing','pause','seeking','volumechange','ratechange','ended']) p.addEventListener(name, () =>
  events.push({event:name,time:p.currentTime,muted:p.muted,volume:p.volume,rate:p.playbackRate}));
const ranges = () => Array.from({length:p.played?.length || 0}, (_,i) => [p.played.start(i),p.played.end(i)]);
let firstReading;
byId('seal').onclick = () => {
  if (!byId('reading').value.trim() || !byId('reading').reportValidity()) return;
  if (c.kind === 'image' ? !p.naturalWidth : !ranges().length) {
    byId('message').textContent = 'Load the image or play the media before saving.'; return;
  }
  firstReading = {text:byId('reading').value, playedRanges:ranges(), time:p.currentTime || 0};
  byId('reading').readOnly = true;
  byId('seal').hidden = true;
  byId('experience').disabled = false;
  byId('experience').hidden = false;
  byId('message').textContent = 'First reading saved. Describe what you actually experienced.';
};
document.querySelector('form').onsubmit = e => {
  e.preventDefault();
  if (!firstReading) return;
  const record = {sha256:c.digest,title:c.title,exposure:{visualMethod:byId('visualMethod').value,visual:byId('visualExposure').value,audio:byId('audioExposure').value},reading:firstReading.text,seen:byId('seen').value,
    audio:byId('audio').value,heard:byId('heard').value,
    playback:{method:'browser',atFirstReading:{time:firstReading.time,playedRanges:firstReading.playedRanges},playedRanges:ranges(),durationSeconds:p.duration || null,events}};
  const url = URL.createObjectURL(new Blob([JSON.stringify(record,null,2)],{type:'application/json'}));
  const link = document.createElement('a'); link.href=url; link.download='screening-response.json'; link.click();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
  byId('message').textContent = 'Response saved.';
};
</script></html>`;
}
