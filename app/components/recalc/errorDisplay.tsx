import { useState } from 'react';
import { isRouteErrorResponse } from 'react-router';

import { Button } from '~/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '~/components/ui/card';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '~/components/ui/collapsible';
import { useT } from '~/i18n/react';

interface Props {
  error: unknown;
}

export function ErrorDisplay({ error }: Props) {
  const t = useT();
  const [stackOpen, setStackOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  let title = t('Unexpected Error');
  let message = t('An unexpected error occurred.');
  let stack: string | undefined;

  if (isRouteErrorResponse(error)) {
    title =
      error.status === 404
        ? t('404 Not Found')
        : t('Error {{status}}', { status: error.status });
    message =
      error.status === 404
        ? t('The requested page could not be found.')
        : error.statusText || message;
  } else if (error instanceof Error) {
    title = error.name;
    message = error.message;
    stack = error.stack;
  } else if (typeof error === 'string') {
    message = error;
  }

  const copyDetails = () => {
    const lines = [
      `${t('Error:')} ${title}`,
      `${t('Message:')} ${message}`,
      stack ? `\n${t('Stack:')}\n${stack}` : null,
    ]
      .filter(Boolean)
      .join('\n');
    void navigator.clipboard.writeText(lines).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  return (
    <main className="container mx-auto max-w-3xl p-4 pt-16">
      <Card>
        <CardHeader>
          <CardTitle className="font-mono text-destructive">{title}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm">{message}</p>

          <p className="text-sm text-muted-foreground">
            {t('Please consider reporting this on')}{' '}
            <a
              href="https://github.com/tervay/recalc/issues"
              target="_blank"
              rel="noreferrer"
              className="underline hover:text-foreground"
            >
              GitHub
            </a>{' '}
            {t('or')}{' '}
            <a
              href="https://www.chiefdelphi.com/t/recalc-an-online-mechanical-design-calculator-with-shareable-urls/390181"
              target="_blank"
              rel="noreferrer"
              className="underline hover:text-foreground"
            >
              Chief Delphi
            </a>{' '}
            {t('and include the error details using the button below.')}
          </p>

          {stack && (
            <Collapsible open={stackOpen} onOpenChange={setStackOpen}>
              <CollapsibleTrigger
                render={
                  <Button variant="outline" size="sm">
                    {stackOpen ? t('Hide stack trace') : t('Show stack trace')}
                  </Button>
                }
              />
              <CollapsibleContent>
                <pre className="mt-2 overflow-x-auto rounded bg-muted p-4 text-xs leading-relaxed">
                  <code>{stack}</code>
                </pre>
              </CollapsibleContent>
            </Collapsible>
          )}

          <div className="flex gap-2">
            <Button asChild>
              <a href="/">{t('Go home')}</a>
            </Button>
            <Button variant="outline" onClick={copyDetails}>
              {copied ? t('Copied!') : t('Copy error details')}
            </Button>
          </div>
        </CardContent>
      </Card>
    </main>
  );
}
