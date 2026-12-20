import { notify, preferences } from "./preferences";

const listen = document.querySelector<HTMLButtonElement>("#listen")!;
const stopButton = document.querySelector<HTMLButtonElement>("#stop")!;
const synth = window.speechSynthesis;
let current: SpeechSynthesisUtterance | undefined;
let reading = false;
function label(text: string) {
	listen.querySelector("span")!.textContent = text;
	stopButton.hidden = !reading;
}
export function stop() {
	current = undefined;
	reading = false;
	synth?.cancel();
	label("Anhören");
}
function speak(text: string, article: boolean) {
	stop();
	const voice = synth
		?.getVoices()
		.find((v) => v.localService && /^de(-|$)/i.test(v.lang));
	const fail = () => {
		stop();
		const message = "Auf diesem Gerät ist keine deutsche Stimme verfügbar.";
		if (article) notify(message);
		else document.getElementById("word-status")!.textContent = message;
	};
	if (!voice) return fail();
	const utterance = new SpeechSynthesisUtterance(text);
	current = utterance;
	utterance.voice = voice;
	utterance.lang = voice.lang;
	utterance.rate = Number(preferences.speed);
	utterance.onend = () => {
		if (current === utterance) stop();
	};
	utterance.onerror = () => {
		if (current === utterance) fail();
	};
	reading = article;
	if (article) label("Pause");
	synth.speak(utterance);
}
synth?.getVoices();
listen.onclick = () => {
	if (!reading) {
		speak(
			document.querySelector("h1")!.innerText +
				". " +
				document.querySelector<HTMLElement>(
					"[data-version]:not([hidden]) .story",
				)!.innerText,
			true,
		);
	} else if (synth.paused) {
		synth.resume();
		label("Pause");
	} else {
		synth.pause();
		label("Fortsetzen");
	}
};
stopButton.onclick = stop;
document.getElementById("pronounce")!.onclick = () =>
	speak(document.getElementById("lemma")!.innerText, false);
window.addEventListener("pagehide", stop);
document.addEventListener("preferences", () => {
	if (current && current.rate !== Number(preferences.speed)) stop();
});
