export interface DemoPromptOption {
  id: string;
  label: string;
  reply: string;
}

export const DEMO_ASSISTANT_PROMPTS: DemoPromptOption[] = [
  {
    id: 'explain-simple',
    label: 'Explain this opportunity in simple language.',
    reply:
      'Demo Assistant Summary (Static Fallback): Opportunities in Opportune list who can apply (eligibility), what you might receive (sourced benefits), and when it closes (deadline). For example, the MeritBridge Undergraduate STEM Grant (Demo) is a sample listing for 1st–2nd year STEM undergraduates. Because Opportune never guesses missing financial thresholds, items like income limits stay marked "Unknown / needs confirmation" until you verify them with the official provider.',
  },
  {
    id: 'check-requirements',
    label: 'What requirements should I check?',
    reply:
      'Demo Checklist Guidance (Static Fallback): Before starting any application, check three things directly on the provider page: (1) exact education stage/year cutoffs, (2) required documents such as transcripts or college ID cards, and (3) whether the stated deadline is final or rolling. Opportune separates objective rules (Matched / Not matched / Unknown) from preparation advice.',
  },
  {
    id: 'prepare-checklist',
    label: 'Help me prepare an application checklist.',
    reply:
      'Draft Checklist (For Your Review): 1. Confirm you meet the academic level and stream rules on the official notice. 2. Gather a clean PDF of your latest marksheet or bonafide letter (keep documents on your own device—Opportune does not collect them). 3. Draft a concise 200–300 word statement about what you want to learn. 4. Review everything 48 hours before the deadline.',
  },
  {
    id: 'build-missing-skills',
    label: 'How can I build the skills I am missing?',
    reply:
      'Readiness Suggestion (Demo): If an internship or fellowship lists JavaScript or Git and your profile does not yet include them, visit Readiness Pathways to start a focused 1–2 week step: practice core syntax, publish one small accessible project, and add a clear README. Building skills improves readiness, though it never guarantees selection or overrides official eligibility.',
  },
];
