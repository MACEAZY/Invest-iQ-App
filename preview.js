const waitlist = document.querySelector(".waitlist");
const waitlistEmail = waitlist.querySelector('input[type="email"]');
const waitlistButton = waitlist.querySelector('button[type="submit"]');

function updateWaitlistButton() {
  waitlistButton.disabled = !waitlistEmail.validity.valid;
}

waitlistEmail.addEventListener("input", updateWaitlistButton);
waitlistEmail.addEventListener("change", updateWaitlistButton);
window.addEventListener("pageshow", updateWaitlistButton);
updateWaitlistButton();

const questions = [
  {
    prompt: "What is the main role of chlorophyll in photosynthesis?",
    answers: ["Store glucose", "Absorb light energy", "Transport water"],
    correct: 1,
    explanation: "Chlorophyll absorbs the light energy plants use to make sugars.",
  },
  {
    prompt: "Which gas do plants take in for photosynthesis?",
    answers: ["Oxygen", "Nitrogen", "Carbon dioxide"],
    correct: 2,
    explanation: "Plants use carbon dioxide and water to make sugars.",
  },
];

const question = document.querySelector("#question");
const count = document.querySelector("#question-count");
const progress = document.querySelector("#progress");
const feedback = document.querySelector("#feedback");
const next = document.querySelector("#quiz-next");
const buttons = [...document.querySelectorAll(".answer")];
let active = 0;

function showQuestion() {
  const current = questions[active];
  question.textContent = current.prompt;
  count.textContent = `Question ${active + 1} of ${questions.length}`;
  progress.classList.toggle("is-complete", active === questions.length - 1);
  buttons.forEach((button, index) => {
    button.lastChild.textContent = ` ${current.answers[index]}`;
    button.disabled = false;
    button.classList.remove("correct", "incorrect");
  });
  feedback.textContent = "Choose an answer to see how you did.";
  next.hidden = true;
  buttons[0].focus({ preventScroll: true });
}

buttons.forEach((button, index) => {
  button.addEventListener("click", () => {
    const current = questions[active];
    const correct = index === current.correct;
    buttons[current.correct].classList.add("correct");
    if (!correct) button.classList.add("incorrect");
    feedback.textContent = `${correct ? "Correct!" : "Good try."} ${current.explanation}`;
    next.textContent = active === questions.length - 1 ? "Try again" : "Next question";
    next.hidden = false;
    next.focus({ preventScroll: true });
    buttons.forEach((answer) => { answer.disabled = true; });
  });
});

next.addEventListener("click", () => {
  active = (active + 1) % questions.length;
  showQuestion();
});

const sample = document.querySelector("#sample");
document.querySelector("#try-quiz").addEventListener("click", () => sample.showModal());
if (window.location.hash === "#sample") sample.showModal();
