import { useState } from 'react';
import Bot from '~icons/lucide/bot';
import CheckIcon from '~icons/lucide/check';
import CopyIcon from '~icons/lucide/copy';

import { Button } from '~/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '~/components/ui/card';
import { useAnalytics } from '~/hooks/useAnalytics';
import { buildJsonLd, buildWebPage } from '~/lib/jsonld';
import { CALCULATORS_WITHOUT_TOOLS, MCP_URL, TOOLS } from '~/lib/mcp/registry';
import { buildMeta, pageUrl } from '~/lib/seo';

import type { Route } from '.react-router/types/app/routes/+types/mcp';

const MCP_PATH = '/mcp';
const MCP_TITLE = 'Use ReCalc from an AI Agent | ReCalc';
const MCP_DESCRIPTION =
  'Connect Claude Code, Codex, or any MCP client to ReCalc and run FRC mechanism calculators from your agent.';

const SETUP = [
  {
    client: 'Claude Code',
    command: `claude mcp add --transport http recalc ${MCP_URL}`,
  },
  { client: 'Codex', command: `codex mcp add recalc --url ${MCP_URL}` },
];

export function meta(_: Route.MetaArgs) {
  return [
    ...buildMeta({
      path: MCP_PATH,
      title: MCP_TITLE,
      description: MCP_DESCRIPTION,
    }),
    {
      'script:ld+json': buildJsonLd(
        buildWebPage({
          url: pageUrl(MCP_PATH),
          name: MCP_TITLE,
          description: MCP_DESCRIPTION,
          breadcrumbLabel: 'AI agents',
        }),
      ),
    },
  ];
}

function CopyCommand({ client, command }: { client: string; command: string }) {
  const [copied, setCopied] = useState(false);
  const { track } = useAnalytics();
  const copy = () => {
    void navigator.clipboard.writeText(command).then(() => {
      track('copy-mcp-command', { client });
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  };
  return (
    <div className="flex items-center gap-2 rounded-lg border bg-muted/40 p-2">
      <code className="flex-1 overflow-x-auto px-2 font-mono text-sm whitespace-nowrap">
        {command}
      </code>
      <Button
        variant="ghost"
        size="icon"
        onClick={copy}
        aria-label={`Copy ${client} command`}
      >
        {copied ? <CheckIcon /> : <CopyIcon />}
      </Button>
    </div>
  );
}

export default function Mcp() {
  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-8">
      <div className="flex items-center gap-3">
        <div className="rounded-lg bg-primary/10 p-2">
          <Bot className="h-6 w-6 text-primary" />
        </div>
        <h1 className="text-3xl font-bold tracking-tight text-balance">
          Use ReCalc from an AI agent
        </h1>
      </div>
      <p className="leading-relaxed text-muted-foreground">
        ReCalc runs an MCP server, so coding agents can run the same calculators
        you use on this site. Run one command, then ask your agent a question.
        Every answer includes a link that opens the calculation on ReCalc.
      </p>

      <Card>
        <CardHeader>
          <CardTitle>Set up</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {SETUP.map(({ client, command }) => (
            <div key={client} className="space-y-2">
              <h2 className="font-semibold">{client}</h2>
              <CopyCommand client={client} command={command} />
            </div>
          ))}
          <div className="space-y-2">
            <h2 className="font-semibold">Other MCP clients</h2>
            <p className="text-sm text-muted-foreground">
              Add a Streamable HTTP server with the URL{' '}
              <code className="font-mono">{MCP_URL}</code>. No account or API
              key is needed.
            </p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Tools</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="space-y-4">
            {TOOLS.map((tool) => (
              <li key={tool.name} className="space-y-1">
                <div className="flex flex-wrap items-baseline gap-2">
                  <code className="font-mono text-sm font-semibold">
                    {tool.name}
                  </code>
                  <span className="text-sm text-muted-foreground">
                    {tool.description}
                  </span>
                </div>
                <p className="text-sm text-muted-foreground">Try:</p>
                <ul className="list-disc space-y-1 pl-5 text-sm italic">
                  {tool.examples.map((example) => (
                    <li key={example}>&ldquo;{example}&rdquo;</li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Limits</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm leading-relaxed text-muted-foreground">
          <p>
            Each tool runs one ReCalc calculator, except the release library,
            which searches the{' '}
            <a
              href="/knowledge"
              className="font-medium text-primary underline-offset-4 hover:underline"
            >
              Knowledge
            </a>{' '}
            page.
          </p>
          {CALCULATORS_WITHOUT_TOOLS.length > 0 && (
            <p>
              These calculators are not available to agents yet:{' '}
              {CALCULATORS_WITHOUT_TOOLS.map((id, i) => (
                <span key={id}>
                  {i > 0 && ', '}
                  <a
                    href={`/${id}`}
                    className="font-medium text-primary underline-offset-4 hover:underline"
                  >
                    {id}
                  </a>
                </span>
              ))}
              .
            </p>
          )}
          <p>
            Each connection can make up to 120 requests per minute. ReCalc
            counts which tools are called and by which kind of agent, without
            storing your inputs, IP address, or any identifier. See the{' '}
            <a
              href="/privacy"
              className="font-medium text-primary underline-offset-4 hover:underline"
            >
              privacy policy
            </a>
            .
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
