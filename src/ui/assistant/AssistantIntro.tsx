/** The short "how the assistant works" card: shown the first time the panel opens, and again from "How it works". */
const EXAMPLES = [
  'I just finished SPM and want to study business abroad',
  "I'm in A-Level. What's the cheapest way into medicine?",
  'Compare Foundation and Diploma routes for engineering',
];

export function AssistantIntro({ onStart }: { onStart: (firstMessage?: string) => void }) {
  return (
    <div className="assistant-intro">
      <h3 className="assistant-intro__title">Hi, I&apos;m your Pathway Assistant</h3>
      <ol className="assistant-intro__steps">
        <li>
          <strong>Tell me about you.</strong> What you&apos;ve finished or are studying, where you&apos;d like to study, the field, and roughly what you can
          spend.
        </li>
        <li>
          <strong>I&apos;ll ask if anything is unclear.</strong> Tap an answer or type your own. I won&apos;t guess.
        </li>
        <li>
          <strong>You stay in control.</strong> I show the route as a card first. Nothing changes on your canvas until you tap <em>Add to my pathways</em>, and
          you can ask me to change it.
        </li>
      </ol>
      <p className="assistant-intro__note">
        Good to know: I only help with higher-education pathways, and only use this app&apos;s university and fee data, so figures are estimates. I can see your
        starting point, results and pathways. There&apos;s a monthly usage limit shared by everyone; if it&apos;s reached I pause until next month.
      </p>
      <div className="assistant-intro__examples" aria-label="Examples to try">
        {EXAMPLES.map((example) => (
          <button key={example} type="button" className="assistant-chip" onClick={() => onStart(example)}>
            {example}
          </button>
        ))}
      </div>
      <button type="button" className="assistant-intro__start" onClick={() => onStart()}>
        Got it, let&apos;s start
      </button>
    </div>
  );
}
