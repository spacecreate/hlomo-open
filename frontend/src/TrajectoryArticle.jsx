import React from 'react';

const stages = [
  {
    id: 'spark',
    label: 'Stage 1 · The Honeymoon',
    title: 'The Spark',
    summary:
      'The group starts with high intent: heritage, safety, reunion, service. Participation is sincere. Shared purpose is visible.',
    lines: [
      'So glad we finally started this! Let\'s keep this space for our history.',
      'Agreed! I have so many old photos to share.',
      'Let\'s create a memory trail by decade. 70s first?'
    ]
  },
  {
    id: 'clutter',
    label: 'Stage 2 · The Clutter',
    title: 'The Logistics Fail',
    summary:
      'Operational noise arrives. Logistics bury narrative and context until memory is lost in message churn.',
    lines: [
      'Has anyone seen the photo of the old well? It was posted last week.',
      'Scroll up? I think it was after the discussion about bin collection.',
      'Can we keep this group for history only please?'
    ]
  },
  {
    id: 'silence',
    label: 'Stage 3 · The Silence',
    title: 'The Withdrawal',
    summary:
      'Meaningful voices mute or leave. The group becomes a channel for the loudest few.',
    lines: ['[35 unread messages about a lost cat]', '[The Heritage Lead leaves the group]']
  },
  {
    id: 'heavy-weather',
    label: 'Stage 4 · Heavy Weather',
    title: 'The Structural Risk',
    summary:
      'Crisis exposes structural gaps: rumor loops, legal exposure, and uncertainty with no clear steward.',
    lines: [
      'I heard the city is selling the park. Is this true??',
      'My cousin said they already signed papers. We need to protest!',
      'Who is in charge here? Does anyone actually know the truth?'
    ]
  }
];

export default function TrajectoryArticle() {
  return (
    <article>
      <header>
        <p>Trajectory Intelligence</p>
        <h1>The Arc of the Group: From Shared Vision to Digital Noise.</h1>
      </header>

      {stages.map((stage) => (
        <section key={stage.id}>
          <p>{stage.label}</p>
          <h2>{stage.title}</h2>
          <p>{stage.summary}</p>
          <ul>
            {stage.lines.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </section>
      ))}
    </article>
  );
}
