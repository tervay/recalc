// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { parseKnowledgeSource } from 'scripts/knowledge/source';
import { afterEach, expect, it } from 'vitest';

import { KnowledgeEditor } from '~/components/recalc/knowledgeEditor';

const source = `# Release notes
- team: 254
  year: 2025
  code: https://example.com/code
  discussion: https://example.com/thread
  tags: [wrist]

- team: 1678
  year: 2025
  cad: https://example.com/cad
  tags: []
`;

afterEach(cleanup);

it('exports the entire source with cumulative edits and new entries', async () => {
  render(<KnowledgeEditor source={source} />);
  const user = userEvent.setup();
  await user.selectOptions(screen.getByLabelText('Entry'), '0');
  await user.clear(screen.getByLabelText('Code URL'));
  await user.type(
    screen.getByLabelText('CAD URL'),
    'https://example.com/new-cad',
  );
  await user.type(
    screen.getByLabelText('Reveal Video URL'),
    'https://example.com/reveal',
  );
  await user.type(
    screen.getByLabelText('Behind the Bumpers URL'),
    'https://example.com/behind-the-bumpers',
  );
  const discussion = screen.getByLabelText('Discussion URLs (one per line)');
  expect(discussion).toHaveProperty('value', 'https://example.com/thread');
  await user.type(discussion, '\nhttps://example.com/follow-up');
  expect(
    parseKnowledgeSource(
      screen.getByRole<HTMLTextAreaElement>('textbox', {
        name: 'knowledge/teams.yaml',
      }).value,
    )[0].discussion,
  ).toEqual(['https://example.com/thread', 'https://example.com/follow-up']);
  await user.click(screen.getByRole('button', { name: 'Add entry' }));
  await user.type(screen.getByLabelText('Team number'), '1234');
  await user.clear(screen.getByLabelText('Year'));
  await user.type(screen.getByLabelText('Year'), '2026');
  await user.type(
    screen.getByLabelText('Binder URL'),
    'https://example.com/binder',
  );
  await user.click(
    within(screen.getByRole('group', { name: 'Arm' })).getByRole('button', {
      name: 'Telescope',
    }),
  );
  await user.click(
    within(screen.getByRole('group', { name: 'Intake' })).getByRole('button', {
      name: 'Slap Down',
    }),
  );
  await user.click(
    within(screen.getByRole('group', { name: 'Intake' })).getByRole('button', {
      name: 'Four Bar',
    }),
  );
  await user.click(
    within(screen.getByRole('group', { name: 'Intake' })).getByRole('button', {
      name: 'Rack & Pinion',
    }),
  );
  await user.click(
    within(screen.getByRole('group', { name: 'Hopper' })).getByRole('button', {
      name: 'Roller Floor',
    }),
  );
  await user.click(
    within(screen.getByRole('group', { name: 'Shooter' })).getByRole('button', {
      name: 'Hood',
    }),
  );
  const output = screen.getByRole<HTMLTextAreaElement>('textbox', {
    name: 'knowledge/teams.yaml',
  }).value;
  expect(output).toContain('# Release notes');
  expect(output).toContain(
    'tags: [telescope, slap-down, four-bar, rack-and-pinion, roller-floor, hood]',
  );
  expect(parseKnowledgeSource(output)).toEqual([
    {
      team: 254,
      year: 2025,
      cad: 'https://example.com/new-cad',
      reveal: 'https://example.com/reveal',
      behindTheBumpers: 'https://example.com/behind-the-bumpers',
      discussion: [
        'https://example.com/thread',
        'https://example.com/follow-up',
      ],
      tags: ['wrist'],
    },
    parseKnowledgeSource(source)[1],
    {
      team: 1234,
      year: 2026,
      binder: 'https://example.com/binder',
      tags: [
        'telescope',
        'slap-down',
        'four-bar',
        'rack-and-pinion',
        'roller-floor',
        'hood',
      ],
    },
  ]);
});

it('rejects invalid and duplicate entries without changing the export', async () => {
  render(<KnowledgeEditor source={source} />);
  const user = userEvent.setup();
  await user.click(screen.getByRole('button', { name: 'Add entry' }));
  await user.type(screen.getByLabelText('Team number'), '254');
  await user.clear(screen.getByLabelText('Year'));
  await user.type(screen.getByLabelText('Year'), '2025');
  expect(screen.getByRole('alert').textContent).toContain('needs at least one');
  await user.type(
    screen.getByLabelText('Code URL'),
    'https://example.com/duplicate',
  );
  expect(screen.getByRole('alert').textContent).toContain('already exists');
  expect(
    screen.getByRole<HTMLTextAreaElement>('textbox', {
      name: 'knowledge/teams.yaml',
    }).value,
  ).toBe(source);
});

it('keeps the original entry in the preview when a team number becomes invalid', async () => {
  render(<KnowledgeEditor source={source} />);
  const user = userEvent.setup();
  await user.selectOptions(screen.getByLabelText('Entry'), '0');
  await user.clear(screen.getByLabelText('Team number'));
  await user.type(screen.getByLabelText('Team number'), '1678');
  expect(screen.getByRole('alert').textContent).toContain('already exists');
  const output = screen.getByRole<HTMLTextAreaElement>('textbox', {
    name: 'knowledge/teams.yaml',
  });
  expect(output.value).toBe(source);
  await user.selectOptions(screen.getByLabelText('Entry'), '1');
  expect(output.value).toBe(source);
});

it('keeps selection correct when a live new entry is inserted before another season', async () => {
  render(
    <KnowledgeEditor
      source={source.replace('1678\n  year: 2025', '1678\n  year: 2026')}
    />,
  );
  const user = userEvent.setup();
  await user.type(screen.getByLabelText('Team number'), '1234');
  await user.clear(screen.getByLabelText('Year'));
  await user.type(screen.getByLabelText('Year'), '2025');
  await user.type(screen.getByLabelText('Code URL'), 'https://example.com/new');
  await user.selectOptions(screen.getByLabelText('Entry'), '1');
  expect(screen.getByLabelText<HTMLInputElement>('Team number').value).toBe(
    '1678',
  );
  await user.selectOptions(screen.getByLabelText('Entry'), '1');
  expect(screen.getByLabelText<HTMLInputElement>('Team number').value).toBe(
    '1234',
  );
  expect(screen.getByLabelText<HTMLInputElement>('Code URL').value).toBe(
    'https://example.com/new',
  );
});

it('reloads the editor when the underlying YAML changes', async () => {
  const { rerender } = render(<KnowledgeEditor source={source} />);
  const user = userEvent.setup();
  await user.selectOptions(screen.getByLabelText('Entry'), '0');
  const updatedSource = source.replace(
    'https://example.com/code',
    'https://example.com/updated',
  );
  rerender(<KnowledgeEditor source={updatedSource} />);
  expect(
    screen.getByRole<HTMLTextAreaElement>('textbox', {
      name: 'knowledge/teams.yaml',
    }).value,
  ).toBe(updatedSource);
  await user.selectOptions(screen.getByLabelText('Entry'), '0');
  expect(screen.getByLabelText<HTMLInputElement>('Code URL').value).toBe(
    'https://example.com/updated',
  );
});

it('steps through entries with the previous and next buttons', async () => {
  render(<KnowledgeEditor source={source} />);
  const user = userEvent.setup();
  const team = screen.getByLabelText<HTMLInputElement>('Team number');
  const prev = screen.getByRole<HTMLButtonElement>('button', {
    name: 'Previous entry',
  });
  const next = screen.getByRole<HTMLButtonElement>('button', {
    name: 'Next entry',
  });

  await user.click(next);
  expect(team.value).toBe('254');
  expect(prev.disabled).toBe(true);
  await user.click(next);
  expect(team.value).toBe('1678');
  expect(next.disabled).toBe(true);
  await user.click(prev);
  expect(team.value).toBe('254');
});
