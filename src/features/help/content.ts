/**
 * Words for the Help and safety page. Every line must be true of the app today (see CLAUDE.md business
 * rules): no insurance, guarantees, prices or retention periods, and the app takes no money.
 */
export const BEFORE_ARRIVES = [
  { title: "Check who is coming", body: "Once a handyman is assigned to your job (you choose one, or one accepts), the app shows their name and, for plumbers and electricians, their licence. Check them against the person at your door. Plumbers and electricians need an approved licence before they can accept jobs." },
  { title: "Your address stays private", body: "Only the handyman assigned to your job can see your address, and only until the job is marked done or cancelled. Other handymen never see it." },
  { title: "Keep contact in the app", body: "Please don’t share your phone number. Use the chat in the app. We hide phone numbers and similar details in messages, but it isn’t perfect, so don’t type them." },
  { title: "Pay after the work is done", body: "The app doesn’t take any money today: you pay the handyman directly. Before any work starts you approve the quote. Wait to pay until the work is done and you are happy with it." },
] as const;

export const IF_WRONG = [
  { title: "Report a problem", body: "Open the job and choose Report a problem at the bottom of the page. Tell us what happened. The HandySG team reviews it. Only you and HandySG staff can read what you write. You can report once a handyman is assigned to your job." },
  { title: "Cancelling", body: "You can cancel a job any time before work starts. Once the handyman has started the work you can’t cancel it in the app: use Report a problem instead. HandySG doesn’t charge a cancellation fee in the app today." },
  { title: "If you ever feel unsafe", body: "Step away and call 999 for the police or 995 for an ambulance. Report the problem in the app afterwards." },
] as const;

export const NO_CHANNEL = "In-app help: open the job and choose Report a problem.";

export const FAQ = [
  { title: "How do quotes work?", body: "Once a handyman is assigned (you choose an offer, or one accepts), they send a quote for labour and parts, unless you approved their quote when you chose them. It is on top of the fixed call-out fee. Nothing starts until you approve a quote. If they send a new quote, it replaces the one you were looking at." },
  { title: "What is the call-out fee?", body: "A fixed fee that you see before you book. It is part of the total you pay the handyman. The app doesn’t take it: you pay the handyman directly." },
  { title: "What if nobody accepts my job?", body: "The job is cancelled for you automatically. An urgent job is cancelled if nobody accepts within a set time after it opens. A scheduled job is cancelled when its time window ends. You get a notice in the app, and you can book again from the job." },
  { title: "Can I change the time?", body: "While your job is still open, edit the day and time from the job page (before offers arrive: while offers are waiting, editing is paused). Once a handyman is assigned, either of you can suggest a new time. Nothing changes unless the other side accepts, and they can decline. Once work has started the time can’t be changed." },
  { title: "Who sees my address?", body: "Only the handyman assigned to your job, and only until it is marked done or cancelled. Other handymen never see it." },
  { title: "How do ratings work?", body: "When a job is completed, you and the handyman can each give the other 1 to 5 stars, once, with no comment. The app shows only the average and how many ratings there are." },
  { title: "How do I delete my account?", body: "Go to Profile and choose Delete account. You need your password and a code we email you. The jobs you posted that are still unfinished are cancelled. You can also export your data from Profile first." },
] as const;
